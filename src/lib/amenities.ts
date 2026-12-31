/** Things a camping can have; the filters on the home page and the icons on a camping page use these keys. */
export const AMENITIES = ["pool", "sauna", "hottub", "swim", "campfire", "restaurant", "rentals", "kids", "quiet", "carfree", "dogs"] as const;
export type Amenity = (typeof AMENITIES)[number];
export const isAmenity = (v: string): v is Amenity => (AMENITIES as readonly string[]).includes(v);

export const AGE_POLICIES = ["all", "adults", "unknown"] as const;
export type AgePolicy = (typeof AGE_POLICIES)[number];
export const SETTINGS = ["forest", "coast", "meadow", "lake", "city"] as const;
export type Landscape = (typeof SETTINGS)[number];
export const DOG_POLICIES = ["yes", "no", "ask", "unknown"] as const;
export type DogPolicy = (typeof DOG_POLICIES)[number];

export const PROVINCES = [
  "Drenthe",
  "Flevoland",
  "Friesland",
  "Gelderland",
  "Groningen",
  "Limburg",
  "Noord-Brabant",
  "Noord-Holland",
  "Overijssel",
  "Utrecht",
  "Zeeland",
  "Zuid-Holland",
] as const;
