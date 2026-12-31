import { AdminForm } from "@/components/admin/AdminForm";
import { Fieldset, Text } from "@/components/admin/Fields";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { saveAccount } from "./actions";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="grid gap-5">
      <h1 className="text-4xl">Mijn account</h1>
      <p className="text-sm text-muted">{user.email} · {user.role === "admin" ? "beheerder" : "redacteur"}</p>
      <AdminForm action={saveAccount}>
        <Fieldset legend="Naam">
          <Text name="name" label="Naam (staat bij je reviews)" value={user.name} />
        </Fieldset>
        <Fieldset legend="Wachtwoord wijzigen">
          <Text name="current" label="Huidig wachtwoord" type="password" />
          <Text name="next" label="Nieuw wachtwoord" type="password" hint={`Minstens ${MIN_PASSWORD_LENGTH} tekens. Leeg laten = niet wijzigen.`} />
          <Text name="repeat" label="Nieuw wachtwoord nog een keer" type="password" />
        </Fieldset>
      </AdminForm>
    </div>
  );
}
