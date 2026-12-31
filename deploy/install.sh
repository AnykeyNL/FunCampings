#!/usr/bin/env bash
# FunCampings installer for a clean Ubuntu server (written for Ubuntu 26.04 LTS).
#
# Installs Node.js, PostgreSQL, nginx and certbot, builds the site, runs it as a
# locked-down systemd service behind nginx with a Let's Encrypt certificate, stores
# uploaded photos on local disk, sets up the firewall, fail2ban, automatic security
# updates and daily backups, and fills the database with the starting list of campings.
#
# Usage (as root, after the domain's DNS A/AAAA records point at this server):
#   curl -fsSLO https://raw.githubusercontent.com/AnykeyNL/FunCampings/main/deploy/install.sh
#   sudo DOMAIN=example.nl EMAIL=you@example.com bash install.sh
#
# Options (environment variables):
#   DOMAIN       required, e.g. example.nl
#   EMAIL        required, Let's Encrypt account e-mail (expiry warnings)
#   WITH_WWW     1 (default) to also serve and certify www.DOMAIN; 0 to skip (use 0 for a subdomain)
#   REPO_URL     git URL to install from (default: the public GitHub repo over HTTPS).
#                With an SSH URL (git@github.com:...) for a private repository, the script
#                creates a read-only deploy key and tells you where to add it.
#   BRANCH       branch to deploy (default: main)
#   NODE_MAJOR   Node.js major version (default: 24)
#   STAGING      1 to use Let's Encrypt's staging server while testing
#
# Safe to run again: it keeps the existing database, secrets, uploads and certificate,
# and updates the code, rebuilds and restarts.
#
# After installing:
#   sudo funcampings-admin create-user you@example.com   first admin account (prints a password)
#   sudo funcampings-update                              update to the newest version in the repo
#   (or use the button under admin > Systeem)

set -Eeuo pipefail
trap 'echo "!! install failed on line $LINENO" >&2' ERR

DOMAIN="${DOMAIN:-}"
EMAIL="${EMAIL:-}"
WITH_WWW="${WITH_WWW:-1}"
REPO_URL="${REPO_URL:-https://github.com/AnykeyNL/FunCampings.git}"
BRANCH="${BRANCH:-main}"
NODE_MAJOR="${NODE_MAJOR:-24}"
STAGING="${STAGING:-0}"

APP_USER=funcampings
BASE_DIR=/opt/funcampings
REPO_DIR=$BASE_DIR/repo
APP_DIR=$BASE_DIR/current
UPDATE_DIR=/var/lib/funcampings-update
CONF_DIR=/etc/funcampings
ENV_FILE=$CONF_DIR/funcampings.env
DATA_DIR=/var/lib/funcampings
UPLOADS_DIR=$DATA_DIR/uploads
BACKUP_DIR=/var/backups/funcampings
ACME_DIR=/var/www/letsencrypt
APP_PORT=3000
DB_NAME=funcampings
DB_USER=funcampings

log() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }
die() { echo "!! $*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "Run as root (sudo)."
[[ -n $DOMAIN ]] || die "Set DOMAIN, e.g. DOMAIN=example.nl"
[[ -n $EMAIL ]] || die "Set EMAIL for Let's Encrypt, e.g. EMAIL=you@example.com"
[[ $DOMAIN =~ ^[a-z0-9.-]+$ ]] || die "DOMAIN looks wrong: $DOMAIN"

. /etc/os-release
[[ ${ID:-} == ubuntu ]] || die "This script is written for Ubuntu (found ${ID:-unknown})."
[[ ${VERSION_ID%%.*} -ge 24 ]] || die "Ubuntu 24.04 or newer is required (found $VERSION_ID)."

SERVER_NAMES="$DOMAIN"
[[ $WITH_WWW == 1 ]] && SERVER_NAMES="$DOMAIN www.$DOMAIN"

export DEBIAN_FRONTEND=noninteractive

log "Installing system packages"
apt-get update -q
apt-get upgrade -yq
apt-get install -yq ca-certificates curl gnupg git nginx postgresql certbot ufw \
  unattended-upgrades openssl bind9-dnsutils build-essential openssh-client fail2ban

log "Installing Node.js $NODE_MAJOR"
if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') -lt $NODE_MAJOR ]]; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update -q
  apt-get install -yq nodejs
fi
node --version

log "Firewall: allow SSH, HTTP and HTTPS"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null

log "Automatic security updates"
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null

log "fail2ban: block addresses that keep guessing SSH passwords"
systemctl enable --now fail2ban >/dev/null 2>&1 || true

log "App user and folders"
id -u $APP_USER >/dev/null 2>&1 || useradd --system --create-home --home-dir /opt/funcampings --shell /usr/sbin/nologin $APP_USER
install -d -o $APP_USER -g $APP_USER -m 0755 $BASE_DIR $BASE_DIR/releases $DATA_DIR $UPLOADS_DIR $DATA_DIR/requests
# Written only by the root-run updater; the app may read it.
install -d -o root -g $APP_USER -m 0750 $UPDATE_DIR
install -d -o root -g $APP_USER -m 0750 $CONF_DIR
install -d -o root -g root -m 0700 $BACKUP_DIR
install -d -m 0755 $ACME_DIR

log "PostgreSQL database"
systemctl enable --now postgresql
if [[ ! -f $ENV_FILE ]]; then
  DB_PASS=$(openssl rand -hex 24)
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN
    CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASS';
  ELSE
    ALTER ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASS';
  END IF;
END \$\$;
SQL
  if [[ -z $(runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'") ]]; then
    runuser -u postgres -- createdb -O $DB_USER $DB_NAME
  fi

  log "Writing $ENV_FILE (secrets are generated once and kept on re-runs)"
  umask 027
  cat > $ENV_FILE <<ENV
# FunCampings runtime settings. Keep this file private; it is included in backups.
NODE_ENV=production
PORT=$APP_PORT
SITE_URL=https://$DOMAIN
DATABASE_URL=postgres://$DB_USER:$DB_PASS@127.0.0.1:5432/$DB_NAME
# Uploaded photos live here and are served by nginx at /uploads/.
UPLOADS_DIR=$UPLOADS_DIR
# Key used to encrypt AI provider API keys stored in the database. Do not lose or change it.
ENCRYPTION_KEY=$(openssl rand -base64 32)
# Self-update (admin > System): git checkout to compare against, and where to ask the updater to run.
FUNCAMPINGS_REPO_DIR=$REPO_DIR
FUNCAMPINGS_RELEASE_DIR=$APP_DIR
UPDATE_BRANCH=$BRANCH
UPDATE_REQUEST_FILE=$DATA_DIR/requests/update
UPDATE_STATUS_FILE=$UPDATE_DIR/status.json
UPDATE_LOG_FILE=$UPDATE_DIR/update.log
ENV
  umask 022
  chown root:$APP_USER $ENV_FILE
  chmod 0640 $ENV_FILE
fi

log "Repository access"
can_read_repo() { runuser -u $APP_USER -- git ls-remote --exit-code --heads "$REPO_URL" "$BRANCH" >/dev/null 2>&1; }
if [[ $REPO_URL == git@* || $REPO_URL == ssh://* ]]; then
SSH_DIR=$BASE_DIR/.ssh
install -d -o $APP_USER -g $APP_USER -m 0700 $SSH_DIR
# GitHub's published host key (fingerprint SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU).
echo "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl" > $SSH_DIR/known_hosts
if [[ ! -f $SSH_DIR/id_ed25519 ]]; then
  runuser -u $APP_USER -- ssh-keygen -q -t ed25519 -N "" -C "funcampings-deploy@$(hostname)" -f $SSH_DIR/id_ed25519
fi
chown $APP_USER:$APP_USER $SSH_DIR/known_hosts
chmod 0644 $SSH_DIR/known_hosts

if ! can_read_repo; then
  cat <<KEY

  This server needs read access to the private repository.
  On GitHub open the repository, then Settings > Deploy keys > Add deploy key.
  Title: FunCampings server ($(hostname))
  Key:
  
  $(cat $SSH_DIR/id_ed25519.pub)

  Leave "Allow write access" off and click "Add key".
KEY
  if [[ -t 0 ]]; then
    until can_read_repo; do
      read -r -p "  Press Enter once the key is added (Ctrl+C to stop)... " _
      can_read_repo || echo "  Still no access to $REPO_URL ($BRANCH). Check the key and the branch name."
    done
  else
    die "No access to $REPO_URL yet. Add the key above and run the script again."
  fi
fi
else
  can_read_repo || die "Cannot read $REPO_URL (branch $BRANCH). Check the address, the branch name and the network."
fi
echo "   Repository access OK."

log "Fetching the code ($BRANCH)"
if [[ -d $REPO_DIR/.git ]]; then
  runuser -u $APP_USER -- git -C $REPO_DIR remote set-url origin "$REPO_URL"
else
  runuser -u $APP_USER -- git clone --quiet --no-checkout "$REPO_URL" $REPO_DIR
fi
runuser -u $APP_USER -- git -C $REPO_DIR fetch --quiet origin "$BRANCH"

log "Installing the updater"
# A root-owned copy, so the app user cannot change what runs as root.
runuser -u $APP_USER -- git -C $REPO_DIR show "origin/$BRANCH:deploy/update.sh" > /usr/local/sbin/funcampings-update
chown root:root /usr/local/sbin/funcampings-update
chmod 0755 /usr/local/sbin/funcampings-update
log "Installing the admin tool"
# sudo funcampings-admin create-user you@example.com  (also: reset-password, list-users)
cat > /usr/local/sbin/funcampings-admin <<ADMIN
#!/usr/bin/env bash
set -euo pipefail
[[ \$EUID -eq 0 ]] || { echo "Run with sudo: sudo funcampings-admin \$*" >&2; exit 1; }
args=\$(printf ' %q' "\$@")
exec runuser -u $APP_USER -- bash -c "set -a; . '$ENV_FILE'; set +a; cd '$BASE_DIR/current' && exec node_modules/.bin/tsx scripts/admin.ts\$args"
ADMIN
chmod 0755 /usr/local/sbin/funcampings-admin

cat > $CONF_DIR/update.conf <<CONF
APP_USER=$APP_USER
BASE_DIR=$BASE_DIR
REPO_DIR=$REPO_DIR
BRANCH=$BRANCH
ENV_FILE=$ENV_FILE
UPDATE_DIR=$UPDATE_DIR
REQUEST_FILE=$DATA_DIR/requests/update
APP_PORT=$APP_PORT
CONF
chmod 0644 $CONF_DIR/update.conf

log "systemd service"
cat > /etc/systemd/system/funcampings.service <<UNIT
[Unit]
Description=FunCampings website
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
# Port $APP_PORT is closed by the firewall; only nginx talks to it. (Binding to 127.0.0.1
# with --hostname breaks Next.js rewrites, so we rely on ufw instead.)
ExecStart=/usr/bin/node $APP_DIR/node_modules/next/dist/bin/next start --port $APP_PORT
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
RestrictNamespaces=true
LockPersonality=true
CapabilityBoundingSet=
ReadWritePaths=$BASE_DIR/releases $REPO_DIR $DATA_DIR

[Install]
WantedBy=multi-user.target
UNIT

# The admin asks for an update by touching the request file; systemd then runs the
# updater as root (it builds as the app user, switches releases, restarts, rolls back on failure).
cat > /etc/systemd/system/funcampings-update.service <<UNIT
[Unit]
Description=FunCampings self-update
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/funcampings-update --from-request
TimeoutStartSec=30min
UNIT
cat > /etc/systemd/system/funcampings-update.path <<UNIT
[Unit]
Description=Watch for FunCampings update requests

[Path]
PathModified=$DATA_DIR/requests/update
Unit=funcampings-update.service

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable funcampings funcampings-update.path >/dev/null
systemctl start funcampings-update.path

log "Building and starting the site"
/usr/local/sbin/funcampings-update --force

log "Checking DNS for $SERVER_NAMES"
MY_IPS=$(hostname -I; curl -fs4 --max-time 5 https://api.ipify.org || true; curl -fs6 --max-time 5 https://api64.ipify.org || true)
for name in $SERVER_NAMES; do
  resolved=$(dig +short A "$name"; dig +short AAAA "$name")
  if [[ -z $resolved ]]; then
    echo "   warning: $name has no DNS record yet; the certificate request will fail."
  elif ! grep -qwFf <(echo "$resolved") <(echo "$MY_IPS" | tr ' ' '\n'); then
    echo "   warning: $name points to ${resolved//$'\n'/ } which does not look like this server."
  fi
done

write_nginx_http_only() {
  cat > /etc/nginx/sites-available/funcampings <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $SERVER_NAMES;
    location /.well-known/acme-challenge/ { root $ACME_DIR; }
    location / { proxy_pass http://127.0.0.1:$APP_PORT; }
}
NGINX
}

write_nginx_ssl() {
  WWW_BLOCK=""
  if [[ $WITH_WWW == 1 ]]; then
    WWW_BLOCK="
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name www.$DOMAIN;
    ssl_certificate     /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    return 301 https://$DOMAIN\$request_uri;
}"
  fi
  cat > /etc/nginx/sites-available/funcampings <<NGINX
# Managed by deploy/install.sh. Re-running the installer overwrites this file.
upstream funcampings_app {
    server 127.0.0.1:$APP_PORT;
    keepalive 16;
}

server {
    listen 80;
    listen [::]:80;
    server_name $SERVER_NAMES;
    location /.well-known/acme-challenge/ { root $ACME_DIR; }
    location / { return 301 https://$DOMAIN\$request_uri; }
}
$WWW_BLOCK

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name $DOMAIN;

    ssl_certificate     /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;

    # The app itself sends the Content-Security-Policy and the other security headers.
    add_header Strict-Transport-Security "max-age=31536000" always;

    client_max_body_size 20m;

    gzip on;
    gzip_comp_level 5;
    gzip_types text/plain text/css text/calendar application/javascript application/json image/svg+xml application/xml;

    # Photos stored on this server's disk. Only image files are served from here.
    location /uploads/ {
        root $DATA_DIR;
        location ~* \\.(webp|jpg|jpeg|png|avif)\$ {
            expires 30d;
            add_header Cache-Control "public, max-age=2592000" always;
            add_header X-Content-Type-Options "nosniff" always;
            add_header Content-Security-Policy "default-src 'none'" always;
            add_header Strict-Transport-Security "max-age=31536000" always;
        }
        location ~ . { return 404; }
    }

    # Slow down password guessing on the admin login.
    location = /admin/login {
        limit_req zone=funcampings_login burst=10 nodelay;
        limit_req_status 429;
        proxy_pass http://funcampings_app;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";
    }

    # Fingerprinted build files never change.
    location /_next/static/ {
        proxy_pass http://funcampings_app;
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    location / {
        proxy_pass http://funcampings_app;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";
        # Looking up a camping with AI can take a few minutes.
        proxy_read_timeout 330s;
    }
}
NGINX
}

log "nginx and Let's Encrypt certificate"
cat > /etc/nginx/conf.d/funcampings.conf <<'NGINX'
# Managed by deploy/install.sh.
server_tokens off;
limit_req_zone $binary_remote_addr zone=funcampings_login:10m rate=20r/m;
NGINX
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/funcampings /etc/nginx/sites-enabled/funcampings
CERT=/etc/letsencrypt/live/$DOMAIN/fullchain.pem
# A test certificate from an earlier STAGING=1 run is replaced by a real one.
replace_staging=()
if [[ -f $CERT && $STAGING != 1 ]] && grep -qi staging <<<"$(openssl x509 -in "$CERT" -noout -issuer)"; then
  echo "   Replacing the Let's Encrypt test (staging) certificate with a real one."
  replace_staging=(--force-renewal --break-my-certs)
fi
if [[ ! -f $CERT || ${#replace_staging[@]} -gt 0 ]]; then
  write_nginx_http_only
  nginx -t && systemctl reload nginx
  domains=(-d "$DOMAIN")
  [[ $WITH_WWW == 1 ]] && domains+=(-d "www.$DOMAIN")
  staging=()
  [[ $STAGING == 1 ]] && staging=(--staging)
  certbot certonly --webroot -w $ACME_DIR "${domains[@]}" "${staging[@]}" "${replace_staging[@]}" \
    --cert-name "$DOMAIN" --email "$EMAIL" --agree-tos --no-eff-email --non-interactive
fi
write_nginx_ssl
nginx -t && systemctl reload nginx

# Renewal runs from certbot's systemd timer; reload nginx after each renewal.
install -d /etc/letsencrypt/renewal-hooks/deploy
cat > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh <<'HOOK'
#!/bin/sh
systemctl reload nginx
HOOK
chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
systemctl enable --now certbot.timer >/dev/null 2>&1 || true

log "Daily backups to $BACKUP_DIR (database, uploads, settings; 14 days kept)"
cat > /etc/cron.daily/funcampings-backup <<BACKUP
#!/bin/sh
set -e
stamp=\$(date +%F)
runuser -u postgres -- pg_dump -Fc $DB_NAME > $BACKUP_DIR/db-\$stamp.dump
tar -czf $BACKUP_DIR/uploads-\$stamp.tar.gz -C $DATA_DIR uploads
cp $ENV_FILE $BACKUP_DIR/funcampings-\$stamp.env
chmod 600 $BACKUP_DIR/*
find $BACKUP_DIR -type f -mtime +14 -delete
BACKUP
chmod 0755 /etc/cron.daily/funcampings-backup

log "Health check"
for _ in $(seq 1 30); do
  curl -fs -o /dev/null "http://127.0.0.1:$APP_PORT/" && break
  sleep 2
done
if curl -fsS -o /dev/null --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" 2>/dev/null; then
  echo "   https://$DOMAIN is up."
else
  echo "   The app runs locally, but https://$DOMAIN did not answer yet. Check: journalctl -u funcampings -n 50"
fi

cat <<DONE

FunCampings is installed.
  Site:      https://$DOMAIN
  Logs:      journalctl -u funcampings -f
  Admin:     https://$DOMAIN/admin  (first account: sudo funcampings-admin create-user you@example.com)
  Update:    admin > Systeem, or: sudo funcampings-update
  Reinstall: sudo DOMAIN=$DOMAIN EMAIL=$EMAIL bash $APP_DIR/deploy/install.sh
  Settings:  $ENV_FILE
  Photos:    $UPLOADS_DIR
  Backups:   $BACKUP_DIR (copy them off this server too)
DONE
