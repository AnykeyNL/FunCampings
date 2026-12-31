import { requireUser } from "@/lib/auth/session";
import { CampingForm, emptyCamping } from "../CampingForm";

export default async function NewCampingPage() {
  await requireUser();
  return (
    <div className="grid gap-5">
      <h1 className="text-4xl">Nieuwe camping</h1>
      <CampingForm values={emptyCamping} />
    </div>
  );
}
