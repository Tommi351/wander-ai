interface GeoTarget {
  iata: string;
  mainCity: string;
}

const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const matchesWholeWord = (input: string, term: string) => {
  const pattern = new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
  return pattern.test(input);
};

export const AIRLINE_BOOKING_URLS: Record<string, string> = {
  // North America (Canada & US)
  "air canada": "https://aircanada.com",
  westjet: "https://westjet.com",
  "porter airlines": "https://flyporter.com",
  "air transat": "https://airtransat.com",
  united: "https://united.com",
  "united airlines": "https://united.com",
  delta: "https://delta.com",
  "delta air lines": "https://delta.com",
  american: "https://aa.com",
  "american airlines": "https://aa.com",
  alaska: "https://alaskaair.com",
  "alaska airlines": "https://alaskaair.com",
  jetblue: "https://jetblue.com",
  southwest: "https://southwest.com",

  // Europe
  "british airways": "https://britishairways.com",
  lufthansa: "https://lufthansa.com",
  "air france": "https://airfrance.com",
  klm: "https://klm.com",
  swiss: "https://swiss.com",
  iberia: "https://iberia.com",
  "virgin atlantic": "https://virginatlantic.com",
  icelandair: "https://icelandair.com",
  "turkish airlines": "https://turkishairlines.com",

  // Asia-Pacific & Middle East
  "japan airlines": "https://jal.co.jp",
  ana: "https://ana.co.jp",
  "all nippon airways": "https://ana.co.jp",
  "cathay pacific": "https://cathaypacific.com",
  "singapore airlines": "https://singaporeair.com",
  "korean air": "https://koreanair.com",
  qantas: "https://qantas.com",
  "air new zealand": "https://airnewzealand.com",
  emirates: "https://emirates.com",
  "qatar airways": "https://qatarairways.com",
  "etihad airways": "https://etihad.com",
};

/**
 * 🗺️ Enterprise Global Geographic Core Map Matrix:
 *
 * This tracks standard cities, explicit airport codes, and critical country gateway fallbacks.
 * All dictionary tracking keys MUST be strictly lowercased for O(1) text flattening matching loops.
 */
const GLOBAL_GEOGRAPHIC_MAP: Record<string, GeoTarget> = {
  // --- North America Vectors ---
  chicago: { iata: "ORD", mainCity: "Chicago" },
  ord: { iata: "ORD", mainCity: "Chicago" },
  "los angeles": { iata: "LAX", mainCity: "Los Angeles" },
  lax: { iata: "LAX", mainCity: "Los Angeles" },
  edmonton: { iata: "YEG", mainCity: "Edmonton" },
  yeg: { iata: "YEG", mainCity: "Edmonton" },
  "new york": { iata: "JFK", mainCity: "New York" },
  jfk: { iata: "JFK", mainCity: "New York" },
  ewr: { iata: "EWR", mainCity: "Newark" },
  lga: { iata: "LGA", mainCity: "New York" },
  miami: { iata: "MIA", mainCity: "Miami" },
  mia: { iata: "MIA", mainCity: "Miami" },
  "san francisco": { iata: "SFO", mainCity: "San Francisco" },
  sfo: { iata: "SFO", mainCity: "San Francisco" },
  toronto: { iata: "YYZ", mainCity: "Toronto" },
  yyz: { iata: "YYZ", mainCity: "Toronto" },
  vancouver: { iata: "YVR", mainCity: "Vancouver" },
  yvr: { iata: "YVR", mainCity: "Vancouver" },

  // --- Europe Vectors & Real-World Fallbacks ---
  paris: { iata: "CDG", mainCity: "Paris" },
  cdg: { iata: "CDG", mainCity: "Paris" },
  ory: { iata: "ORY", mainCity: "Paris" },
  london: { iata: "LHR", mainCity: "London" },
  lhr: { iata: "LHR", mainCity: "London" },
  lgw: { iata: "LGW", mainCity: "London" },
  nice: { iata: "NCE", mainCity: "Nice" },
  nce: { iata: "NCE", mainCity: "Nice" },
  rome: { iata: "FCO", mainCity: "Rome" },
  fco: { iata: "FCO", mainCity: "Rome" },
  barcelona: { iata: "BCN", mainCity: "Barcelona" },
  bcn: { iata: "BCN", mainCity: "Barcelona" },
  madrid: { iata: "MAD", mainCity: "Madrid" },
  mad: { iata: "MAD", mainCity: "Madrid" },
  amsterdam: { iata: "AMS", mainCity: "Amsterdam" },
  ams: { iata: "AMS", mainCity: "Amsterdam" },
  frankfurt: { iata: "FRA", mainCity: "Frankfurt" },
  fra: { iata: "FRA", mainCity: "Frankfurt" },

  // --- Asia & Oceania Vectors ---
  tokyo: { iata: "NRT", mainCity: "Tokyo" },
  nrt: { iata: "NRT", mainCity: "Tokyo" },
  hnd: { iata: "HND", mainCity: "Tokyo" },
  bangkok: { iata: "BKK", mainCity: "Bangkok" },
  bkk: { iata: "BKK", mainCity: "Bangkok" },
  singapore: { iata: "SIN", mainCity: "Singapore" },
  sin: { iata: "SIN", mainCity: "Singapore" },
  seoul: { iata: "ICN", mainCity: "Seoul" },
  icn: { iata: "ICN", mainCity: "Seoul" },
  sydney: { iata: "SYD", mainCity: "Sydney" },
  syd: { iata: "SYD", mainCity: "Sydney" },
  bali: { iata: "DPS", mainCity: "Bali" },
  dps: { iata: "DPS", mainCity: "Bali" },
  "hong kong": { iata: "HKG", mainCity: "Hong Kong" },
  hkg: { iata: "HKG", mainCity: "Hong Kong" },

  // 🌟 NATIVE COUNTRY-TO-GATEWAY HUB DEFAULT ENTRIES:
  // If the AI drops a loose country string into your functions without specifying a city,
  // these mapping records insulate your third-party API modules from fatal data crashes.
  france: { iata: "CDG", mainCity: "Paris" },
  japan: { iata: "NRT", mainCity: "Tokyo" },
  thailand: { iata: "BKK", mainCity: "Bangkok" },
  uk: { iata: "LHR", mainCity: "London" },
  "united kingdom": { iata: "LHR", mainCity: "London" },
  italy: { iata: "FCO", mainCity: "Rome" },
  spain: { iata: "BCN", mainCity: "Barcelona" },

  // 🌟 GEOGRAPHIC NO-RUNWAY EDGE CASE DEFENSE:
  // Automatically routes any Monaco selections straight to the nearest major functional commercial airport hub!
  monaco: { iata: "NCE", mainCity: "Monaco" },
};

export function resolveStringToIataCode(inputString: string): string | null {
  if (!inputString) return null;

  const cleanInput = inputString.toLowerCase().trim();

  // 1. Direct Look-Up check
  if (GLOBAL_GEOGRAPHIC_MAP[cleanInput]) {
    return GLOBAL_GEOGRAPHIC_MAP[cleanInput].iata;
  }

  // 2. Fuzzy subset scanner check
  for (const [cityNameKey, targetPayload] of Object.entries(
    GLOBAL_GEOGRAPHIC_MAP,
  )) {
    if (
      cleanInput === cityNameKey ||
      cleanInput === targetPayload.iata.toLowerCase() ||
      matchesWholeWord(cleanInput, cityNameKey) ||
      matchesWholeWord(cleanInput, targetPayload.iata)
    ) {
      return targetPayload.iata;
    }
  }

  // 🌟 THE REGEX CHECK: If the user passed a loose string containing a clean 3-letter IATA code, isolate it
  const explicitThreeLetterCheck = cleanInput.replace(/[^a-z]/gi, "");
  if (explicitThreeLetterCheck.length === 3) {
    return explicitThreeLetterCheck.toUpperCase();
  }

  // Return literal null instead of forcing a fake default city!
  return null;
}

/**
 * 🏨 resolveStringToCityName Companion Utility:
 *
 * Transforms loose text or region text down to a strict plain-text City Name
 * explicitly recognized by Booking.com hotel search parameters.
 */
export function resolveStringToCityCode(inputString: string): string | null {
  if (!inputString) return null;

  const cleanInput = inputString.toLowerCase().trim();

  if (GLOBAL_GEOGRAPHIC_MAP[cleanInput]) {
    return GLOBAL_GEOGRAPHIC_MAP[cleanInput].mainCity;
  }

  for (const [cityNameKey, targetPayload] of Object.entries(
    GLOBAL_GEOGRAPHIC_MAP,
  )) {
    if (
      cleanInput === cityNameKey ||
      cleanInput === targetPayload.iata.toLowerCase() ||
      matchesWholeWord(cleanInput, cityNameKey) ||
      matchesWholeWord(cleanInput, targetPayload.iata)
    ) {
      return targetPayload.mainCity;
    }
  }

  // 3. THE FAIL-SAFE FIX: Explicitly drop null so our DestinationForm knows to throw an alert banner!
  return null;
}

/**
 * 🧭 Local Helper: Normalizes fuzzy time structures down to a strict "HH:MM" 24-hour layout token contract
 */
export function cleanToMilitaryTime(timeString: any): string {
  if (!timeString || typeof timeString !== "string") return "00:00";

  let clean = timeString.trim().toUpperCase();

  // FIX: If the model passes a flat hour number string like "18" or "9 PM",
  // append trailing zero-minutes automatically so it parses cleanly!

  if (!clean.includes(":")) {
    // Isolate the base number tokens out of the string layout safely
    const baseHourMatch = clean.match(/^(\d+)/);
    if (baseHourMatch) {
      const suffix = clean.includes("PM")
        ? " PM"
        : clean.includes("AM")
          ? " AM"
          : "";
      clean = `${baseHourMatch[1]}:00${suffix}`;
    }
  }

  // 1. Handle AM/PM notation conversions cleanly (e.g., "08:30 AM" -> "08:30", "08:30 PM" -> "20:30")
  const isPM = clean.includes("PM");
  const isAM = clean.includes("AM");
  clean = clean.replace(/(AM|PM)/g, "").trim();

  const parts = clean.split(":");
  if (parts.length !== 2) return "08:00"; // Fallback to safe standard default if structure is broken

  let hours = parseInt(parts[0], 10);
  let minutes = parseInt(parts[1], 10);

  if (isNaN(hours) || hours < 0 || hours > 23) hours = 8;
  if (isNaN(minutes) || minutes < 0 || minutes > 59) minutes = 0;

  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;

  // 🌟 Ensure zero-padded strings to satisfy the strict /^\d{2}:\d{2}$/ regex pattern!
  const paddedHours = String(hours).padStart(2, "0");
  const paddedMinutes = String(minutes).padStart(2, "0");

  return `${paddedHours}:${paddedMinutes}`;
}
