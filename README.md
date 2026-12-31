# FunCampings

A guide to fun, small-scale campings in the Netherlands, in Dutch (`/`) and English (`/en`).

- **Map first.** The home page is a map of the Netherlands with every camping as a pin, next to search and filters (age policy, pool, sauna, hot tub, swimming water, campfire, and more, plus province).
- **A page per camping** with a description, what it has, practical facts, a mini map, nearby campings, and room for photos and reviews.
- **Admin** at `/admin` (Dutch) to edit campings, upload photos, add reviews and add new campings with AI.
- **Self-contained.** The map, fonts and illustrations are served from your own server. Visitors' browsers make no requests to third parties.

## Run in a container (Coolify)

The `Dockerfile` runs the site on any Docker platform. The platform's proxy takes care of HTTPS, certificates and the www redirect.

- **Port:** 3000. **Volume:** `/data/uploads` for photos. **Database:** its own PostgreSQL.
- **Environment:** `DATABASE_URL`, `SITE_URL` (for example `https://example.nl`) and `ENCRYPTION_KEY` (`openssl rand -base64 32`; keep a copy and never change it).
- **First start:** updates the database, loads the starting list of campings and builds the pages from it, which takes a minute or two. `/api/health` answers 200 when the site is ready.
- **Admin account:** run `node_modules/.bin/tsx scripts/admin.ts create-user you@example.com` in the container's terminal.

Updates and backups are done by the platform, so the update button under **Systeem** does not work here. `deploy/install.sh` below is for a server that runs only this site.

## Install on Ubuntu 26.04

Point the domain's DNS records at the server first, then run as root:

```bash
curl -fsSLO https://raw.githubusercontent.com/AnykeyNL/FunCampings/main/deploy/install.sh
sudo DOMAIN=example.nl EMAIL=you@example.com bash install.sh
```

Use `WITH_WWW=0` for a subdomain. The script is safe to run again.

It installs Node.js, PostgreSQL, nginx and certbot, builds the site, loads the starting list of campings, requests a Let's Encrypt certificate and starts the site as a systemd service. Then create your admin account:

```bash
sudo funcampings-admin create-user you@example.com
```

It prints a one-time password; change it after logging in at `https://example.nl/admin`.

## Update from the repo

Either open **Systeem** in the admin, click **Controleer op updates** and start the update there, or run:

```bash
sudo funcampings-update
```

It fetches `main`, builds in a fresh folder, applies database changes and switches over only when the build succeeded. If a build fails, the running site stays as it was.

## Adding campings with AI

1. In the admin open **AI-instellingen** and paste an Anthropic API key (optionally an OpenAI key). Keys are stored encrypted. Set a monthly budget there too.
2. Open **Toevoegen met AI** and type the name of a camping, or paste a link to its website.
3. The AI looks the camping up on the web and fills in the form: texts in Dutch and English, age policy, amenities, facts and sources. The pin position comes from the Dutch national address service (PDOK).
4. You check the result and click **Goedkeuren en op de site zetten**. Nothing is published without your approval.

The default model is Claude Opus 5.6, which Anthropic only offers to organisations with 30-day data retention. You can pick another model in the settings.

## Photos and reviews

Open a camping in the admin. Uploaded photos are resized and converted to WebP, which also removes location data. The first photo replaces the illustration at the top of the camping's page. Reviews use a rating of one to five tents.

## Security

- HTTPS only, with HSTS, a strict Content-Security-Policy and other security headers.
- Admin passwords are hashed with scrypt; sessions are HttpOnly, Secure, SameSite=Strict cookies; login attempts are rate-limited in the app and in nginx, and fail2ban watches SSH.
- Every admin page and action checks the login. All form input is validated on the server.
- Uploads are re-encoded as images, and nginx serves only image files from the upload folder.
- Links pasted for the AI are fetched with protection against requests to internal addresses.
- The app runs as its own unprivileged user in a locked-down systemd unit; the firewall only opens SSH, HTTP and HTTPS; security updates install automatically.
- The database is backed up daily to `/var/backups/funcampings`. Copy the backups off the server too.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and ENCRYPTION_KEY
set -a; . ./.env.local; set +a   # the two commands below read these settings from the shell
npm run db:migrate           # creates the tables and loads the 61 starting campings
npm run admin -- create-user you@example.com
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Built with Next.js, PostgreSQL (Drizzle), Tailwind CSS and Leaflet. Map data: CBS/PDOK and Natural Earth.
