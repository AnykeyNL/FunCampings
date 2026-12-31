import Link from "next/link";
import { EmptyTent } from "@/components/Art";

export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-xl justify-items-center gap-4 px-5 pb-10 pt-36 text-center">
      <EmptyTent className="h-32 w-48" />
      <h1 className="text-5xl">Verdwaald in het bos</h1>
      <p className="text-lg text-muted">Deze pagina bestaat niet (meer). · This page does not exist (any more).</p>
      <Link href="/" className="pop rounded-full bg-orange px-6 py-3 text-lg font-bold">
        ← Terug naar de kaart
      </Link>
    </div>
  );
}
