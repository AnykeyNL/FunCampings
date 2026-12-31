import { z } from "zod";
import { AGE_POLICIES, AMENITIES, DOG_POLICIES, PROVINCES, SETTINGS } from "@/lib/amenities";

/**
 * What the AI returns for one camping. Kept flat and simple for structured output:
 * unknown text is "", an unknown number is -1.
 */
export const campingExtractionSchema = z.object({
  found: z.boolean().describe("false when the information is not about a camping in the Netherlands, or nothing usable was found"),
  name: z.string().describe("Official name of the camping"),
  town: z.string().describe("Town or village"),
  province: z.enum(["", ...PROVINCES]).describe("Dutch province; Friesland for Fryslân"),
  address: z.string().describe("Street and number, postcode and town"),
  lat: z.number().describe("Latitude in decimal degrees, -1 when unknown"),
  lng: z.number().describe("Longitude in decimal degrees, -1 when unknown"),
  agePolicy: z.enum(AGE_POLICIES).describe("all = children welcome; adults = adults only; unknown = not stated anywhere"),
  ageMin: z.number().describe("Minimum age for guests when the camping states one (e.g. 18), otherwise -1"),
  ageNoteNl: z.string().describe("One or two sentences on who the camping is for, only if there is something to say; otherwise empty"),
  ageNoteEn: z.string(),
  setting: z.enum(SETTINGS).describe("The landscape that fits best"),
  dogs: z.enum(DOG_POLICIES),
  amenities: z.array(z.enum(AMENITIES)).describe("Only what the sources confirm. pool = swimming pool; swim = natural swimming water (lake, pond, sea); rentals = cabins, tents or other places to rent; quiet = a calm camping without entertainment"),
  descriptionNl: z.string().describe("2-3 zinnen in eigen woorden over de sfeer: wat voor camping is dit?"),
  descriptionEn: z.string(),
  highlightsNl: z.array(z.string()).describe("3-4 korte punten, elk maximaal 10 woorden"),
  highlightsEn: z.array(z.string()),
  pitchesNl: z.string().describe('Aantal en soort plaatsen, bijvoorbeeld "Maximaal 60 plaatsen, campers tot 7 m"'),
  pitchesEn: z.string(),
  seasonNl: z.string().describe('Bijvoorbeeld "Ongeveer april tot oktober"'),
  seasonEn: z.string(),
  priceNl: z.string().describe('Richtprijs, bijvoorbeeld "Ongeveer €28 per nacht voor 2 personen"'),
  priceEn: z.string(),
  noteNl: z.string().describe("Iets wat de bezoeker moet weten en nergens anders past; meestal leeg"),
  noteEn: z.string(),
  website: z.string().describe("The camping's own website"),
  sources: z.array(z.object({ label: z.string().describe("Short name of the website"), url: z.string() })).describe("The pages the facts come from, at most 5"),
  confidence: z.number().describe("0-1: how sure you are that the facts are right"),
  notes: z.string().describe("Voor de redacteur, in het Nederlands: wat was onzeker of niet te vinden?"),
  followLinks: z.array(z.number()).describe("Numbers of links on the page to read for missing details (prices, contact, facilities); empty when not needed"),
});

export type CampingExtraction = z.infer<typeof campingExtractionSchema>;

/** Rough box around the Netherlands (European part). */
export const inNetherlands = (lat: number, lng: number) => lat > 50.7 && lat < 53.6 && lng > 3.3 && lng < 7.3;
