import { AdminForm } from "@/components/admin/AdminForm";
import { Area, Fieldset, Row, Select, Text } from "@/components/admin/Fields";
import { AmenityIcon } from "@/components/Icons";
import { AMENITIES, PROVINCES } from "@/lib/amenities";
import type { Source } from "@/lib/db/schema";
import nl from "@/dictionaries/nl.json";
import { saveCampingAction } from "./actions";

export type CampingFormValues = {
  id?: number;
  name: string;
  town: string;
  province: string;
  address: string;
  lat: number | null;
  lng: number | null;
  approx: boolean;
  agePolicy: string;
  ageMin: number | null;
  ageNoteNl: string;
  ageNoteEn: string;
  setting: string;
  dogs: string;
  amenities: string[];
  descriptionNl: string;
  descriptionEn: string;
  highlightsNl: string[];
  highlightsEn: string[];
  pitchesNl: string;
  pitchesEn: string;
  seasonNl: string;
  seasonEn: string;
  priceNl: string;
  priceEn: string;
  noteNl: string;
  noteEn: string;
  website: string;
  sources: Source[];
  status: string;
};

export const emptyCamping: CampingFormValues = {
  name: "", town: "", province: "", address: "", lat: null, lng: null, approx: false, agePolicy: "unknown", ageMin: null, ageNoteNl: "", ageNoteEn: "",
  setting: "meadow", dogs: "unknown", amenities: [], descriptionNl: "", descriptionEn: "", highlightsNl: [], highlightsEn: [], pitchesNl: "", pitchesEn: "",
  seasonNl: "", seasonEn: "", priceNl: "", priceEn: "", noteNl: "", noteEn: "", website: "", sources: [], status: "published",
};

const opts = (o: Record<string, string>): [string, string][] => Object.entries(o);

/** The one form for a camping: used for new campings, existing ones and AI suggestions. */
export function CampingForm({ values: v, candidateId, submitLabel }: { values: CampingFormValues; candidateId?: number; submitLabel?: string }) {
  return (
    <AdminForm action={saveCampingAction} submitLabel={submitLabel ?? (v.id ? "Opslaan" : "Camping toevoegen")}>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      {candidateId && <input type="hidden" name="candidateId" value={candidateId} />}
      <Fieldset legend="Waar">
        <Row>
          <Text name="name" label="Naam" required value={v.name} />
          <Text name="website" label="Website" type="url" value={v.website} placeholder="https://…" />
        </Row>
        <Text name="address" label="Adres" value={v.address} hint="Straat en nummer, postcode en plaats. Hiermee wordt de pin op de kaart gezet." />
        <Row>
          <Text name="town" label="Plaats" required value={v.town} />
          <Select name="province" label="Provincie" value={v.province} options={[["", "Kies…"], ...PROVINCES.map((p): [string, string] => [p, p])]} />
        </Row>
        <Row>
          <Text name="lat" label="Breedtegraad" value={v.lat} hint="Leeg laten = opzoeken via het adres. Bijvoorbeeld 52.0912" />
          <Text name="lng" label="Lengtegraad" value={v.lng} hint="Bijvoorbeeld 5.1214" />
        </Row>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="approx" defaultChecked={v.approx} /> De pin staat ongeveer goed (niet het exacte adres)
        </label>
      </Fieldset>

      <Fieldset legend="Voor wie">
        <Row>
          <Select name="agePolicy" label="Leeftijd" value={v.agePolicy} options={[["all", "Alle leeftijden"], ["adults", "Alleen volwassenen"], ["unknown", "Niet vermeld"]]} />
          <Text name="ageMin" label="Minimumleeftijd" type="number" value={v.ageMin} hint="Alleen bij 'Alleen volwassenen', als de camping een leeftijd noemt (bijvoorbeeld 18)." />
        </Row>
        <Row>
          <Area name="ageNoteNl" label="Toelichting leeftijd (NL)" rows={2} value={v.ageNoteNl} />
          <Area name="ageNoteEn" label="Toelichting leeftijd (EN)" rows={2} value={v.ageNoteEn} />
        </Row>
        <Row>
          <Select name="dogs" label="Honden" value={v.dogs} options={opts(nl.dogs)} />
          <Select name="setting" label="Landschap (bepaalt de tekening)" value={v.setting} options={opts(nl.setting)} />
        </Row>
      </Fieldset>

      <Fieldset legend="Wat is er">
        <p className="text-sm text-muted">Bezoekers kunnen hierop filteren.</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {AMENITIES.map((a) => (
            <label key={a} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-[15px]">
              <input type="checkbox" name="amenities" value={a} defaultChecked={v.amenities.includes(a)} />
              <AmenityIcon name={a} className="h-5 w-5" />
              {nl.amenity[a]}
            </label>
          ))}
        </div>
      </Fieldset>

      <Fieldset legend="Teksten">
        <p className="text-sm text-muted">Engelse velden die je leeg laat, krijgen de Nederlandse tekst.</p>
        <Row>
          <Area name="descriptionNl" label="Beschrijving (NL)" required rows={6} value={v.descriptionNl} hint="2-3 zinnen over de sfeer." />
          <Area name="descriptionEn" label="Beschrijving (EN)" rows={6} value={v.descriptionEn} />
        </Row>
        <Row>
          <Area name="highlightsNl" label="Dit valt op (NL)" rows={5} value={v.highlightsNl.join("\n")} hint="Eén punt per regel, maximaal 8." />
          <Area name="highlightsEn" label="Dit valt op (EN)" rows={5} value={v.highlightsEn.join("\n")} />
        </Row>
        <Row>
          <Text name="pitchesNl" label="Plaatsen (NL)" value={v.pitchesNl} />
          <Text name="pitchesEn" label="Plaatsen (EN)" value={v.pitchesEn} />
        </Row>
        <Row>
          <Text name="seasonNl" label="Seizoen (NL)" value={v.seasonNl} />
          <Text name="seasonEn" label="Seizoen (EN)" value={v.seasonEn} />
        </Row>
        <Row>
          <Text name="priceNl" label="Richtprijs (NL)" value={v.priceNl} />
          <Text name="priceEn" label="Richtprijs (EN)" value={v.priceEn} />
        </Row>
        <Row>
          <Area name="noteNl" label="Let op (NL)" rows={2} value={v.noteNl} />
          <Area name="noteEn" label="Let op (EN)" rows={2} value={v.noteEn} />
        </Row>
      </Fieldset>

      <Fieldset legend="Bronnen en status">
        <Area name="sources" label="Bronnen" rows={3} value={v.sources.map((s) => `${s.label} | ${s.url}`).join("\n")} hint="Eén per regel: Naam | https://…" />
        <Select name="status" label="Status" value={v.status} options={[["published", "Gepubliceerd"], ["draft", "Concept (niet zichtbaar)"], ["archived", "Gearchiveerd"]]} />
      </Fieldset>
    </AdminForm>
  );
}
