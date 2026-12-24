// @/lib/travel/services/activity.service.ts
import { resolveStringToCityCode } from "../../travel/utils";
import { SearchActivitiesToolInput } from "@/lib/validations";
import { adaptFoursquareToActivityItem } from "../adapters/foursquareActivites";

const FS_VERSION = "2025-06-17"; // Explicitly locked to the version header from specs
const BASE_URL =
  process.env.FOURSQUARE_BASE_URL || "https://places-api.foursquare.com";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let foursquareQueue: Promise<any> = Promise.resolve();

function enqueueFoursquare<T>(fn: () => Promise<T>): Promise<T> {
  const next = foursquareQueue.then(async () => {
    const result = await fn();
    await delay(1100); // Space Foursquare calls to ~2.8 req/sec
    return result;
  });
  foursquareQueue = next.catch(() => {});
  return next;
}

const makeFoursquareAPICall = async (
  endpoint: string,
  params: Record<string, any> = {},
  retries: number = 3, // Maximum allowance threshold of retry attempts
  delayMs: number = 1500, // Base kickoff backing window limit (1500ms)
) => {
  try {
    const url = new URL(`${BASE_URL}${endpoint}`);
    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null) {
        url.searchParams.append(key, params[key]);
      }
    });

    const response = await fetch(url.href, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.FOURSQUARE_API_KEY || ""}`,
        Accept: "application/json",
        "X-Places-Api-Version": FS_VERSION,
      },
    });

    if (response.status === 429 && retries > 0) {
      const errorBody = await response.text();
      const isQuotaExhausted =
        errorBody.toLowerCase().includes("credits") ||
        errorBody.toLowerCase().includes("billing") ||
        errorBody.toLowerCase().includes("tier limit");

      // Fail fast on billing/credit exhaustion so we don't burn 25s+ retrying per item
      if (isQuotaExhausted || retries <= 0) {
        throw new Error(`Foursquare API call failed: 429 ${errorBody}`);
      }

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterMs = retryAfterHeader
        ? Number(retryAfterHeader) * 1000
        : 0;
      // 🚀 THE ANTI-STAMPEDE SHIELD: Add a random variation between 200ms and 700ms!
      const jitter = Math.floor(Math.random() * 500) + 200;
      const nextBackoffWindow = Math.max(retryAfterMs, delayMs * 2) + jitter;
      console.warn(
        `⚠️ [Foursquare API Rate Controller] Hit HTTP 429 Throttling. Backing away for ${nextBackoffWindow}ms... (Retries left: ${retries})`,
      );

      await delay(nextBackoffWindow); // Wait the *next* (doubled) window
      return await makeFoursquareAPICall(
        endpoint,
        params,
        retries - 1,
        nextBackoffWindow,
      );
    }

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Foursquare ${response.status} body:`, errorBody);
      throw new Error(
        `Foursquare API call failed: ${response.status} ${errorBody}`,
      );
    }

    return await response.json();
  } catch (error) {
    console.error("Foursquare Client Network Error:", error);
    throw error;
  }
};

export const foursquareApi = {
  // 🔍 PASS 1: Search widely by text query first, only applying category filtering if query text is a generic keyword
  searchPlaces: (query: string, location: string): Promise<any> => {
    const searchConfigParams: Record<string, any> = {
      query,
      near: location,
      limit: 1,
      // 🚀 SINGLE PASS OVERRIDE: Pull everything you need in one single network pass!
      fields:
        // Core fields only — stays within Foursquare's free tier without requiring Pro credits
        "fsq_place_id,name,latitude,longitude,location,categories",
    };

    return makeFoursquareAPICall("/places/search", searchConfigParams);
  },
};

/**
 * 🎯 TWO-PASS CONCURRENT ACTIVITIES SERVICE TRACK
 */
export async function executeActivitySearchTool(
  input: SearchActivitiesToolInput,
  itemId: string,
  scheduledTime: string,
  passengerCount: number,
): Promise<any> {
  try {
    // 1. Resolve plain text city location context
    const targetCityName =
      resolveStringToCityCode(input.destination) || input.destination;

    // Use query string parameter to handle incoming prompt properties
    const queryText = (input.query || "").toLowerCase();

    // 2. Map category keywords to explicit Foursquare ID tags using a Hierarchy Assignment Pattern (13000 for Dining, 10000 for Landmarks)
    // 🧱 THE ROBUST FALLBACK HIERARCHY TAXONOMY ROUTER

    const normalCategory = String(input.category || "").toLowerCase();

    // 1. DISCOVERY PASS (Fetch the ID)
    console.log(
      `🏨 [Foursquare Service] Executing Single-Pass: Searching for "${input.query}" near [${targetCityName}]`,
    );
    const searchResults = await enqueueFoursquare(() =>
      foursquareApi.searchPlaces(input.query, targetCityName),
    );

    if (
      !searchResults ||
      !searchResults.results ||
      searchResults.results.length === 0
    ) {
      console.warn(
        `⚠️ [Activities Service] Zero venues matched query: [${queryText}]`,
      );
      return null;
    }

    // 🚀 Unpack index 0 flatly directly out of the search results array footprint!
    const detailedProfile = searchResults.results[0];

    console.log(
      `🏨 [Foursquare Service] Single-Pass Success. Extracted keys:`,
      Object.keys(detailedProfile),
    );

    // 3. Pipe the rich profile flat object straight into your adapter matrix and return the result!
    return adaptFoursquareToActivityItem(
      detailedProfile,
      itemId,
      scheduledTime,
      normalCategory,
      passengerCount,
    );
  } catch (error) {
    console.error(
      "❌ Critical network boundary failure inside executeActivitySearchTool:",
      error,
    );
    return null; // Gracefully contain the exception to protect concurrent tool calling thread!
  }
}
