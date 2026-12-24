// @/lib/travel/services/booking.service.ts
import {
  Destination,
  HotelData,
  HotelSearchParams,
} from "../../../types/global";
import { adaptRapidApiToHotelItem } from "../adapters/bookingHotels";
import { resolveStringToCityCode } from "../../travel/utils"; // 🌟 Import your text-to-city resolver!
import { SearchHotelsToolInput } from "@/lib/validations";

const API_KEY = process.env.SEARCHAPI_KEY;
const BASE_URL =
  process.env.SEARCHAPI_BASE_URL || "https://searchapi.io/api/v1/search";

if (!API_KEY) {
  throw new Error(
    "SEARCHAPI_KEY environment variable is required. Please set it in your .env file.",
  );
}

/**
 * Halts execution thread completely for a specified time window.
 */
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const makeSearchApiCall = async (
  params: Record<string, string | number | undefined>,
  retries: number = 2, // Maximum allowance threshold of retry attempts
  delayMs: number = 500, // Base kickoff backing window limit (400ms)
) => {
  try {
    const url = new URL(`${BASE_URL}`);
    url.searchParams.append("engine", "booking");
    url.searchParams.append("api_key", API_KEY);

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    });

    const response = await fetch(url.href, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (response.status === 402 || response.status === 403) {
      console.warn(
        `⚠️ [SearchApi Hotel Service] Quota or auth limit (${response.status}). Falling back to AI hotel estimate.`,
      );
      return null;
    }

    // 🛡️ THE CONCURRENCY SHIELD: Intercept HTTP 429 rate throttles instantly!
    if (response.status === 429 && retries > 0) {
      const nextBackoffWindow = delayMs * 2; // Progressively double the waiting time for each retry (Exponential)
      console.warn(
        `⚠️ [API Rate Controller] Hit HTTP 429 Throttling. Backing away for ${delayMs}ms... (Retries left: ${retries})`,
      );

      await delay(delayMs); // Halt the execution thread to let the third-party gateway clear
      return await makeSearchApiCall(params, retries - 1, nextBackoffWindow); // Recursively retry the task!
    }

    if (!response.ok) {
      throw new Error(
        `SearchAPI call failed: ${response.status} ${response.statusText}`,
      );
    }
    return await response.json();
  } catch (error) {
    console.error("API Error:", error);
    throw error;
  }
};

/**
 * 🏨 THE ARCHITECTURAL ENGINE: Handles date math and API orchestration.
 * Keeps your background tool executors lightweight and production-stable!
 */
export async function executeHotelSearchTool(
  input: SearchHotelsToolInput,
  itemId: string,
  scheduledTime: string,
  passengerCount: number,
): Promise<any> {
  try {
    // 1. Resolve plain text city name cleanly (e.g., converts airport codes to "Bangkok")
    const targetCityName =
      resolveStringToCityCode(input.destination) || input.destination;

    // 2. Compute night limits accurately using JavaScript Date objects
    const start = new Date(input.checkInDate);
    const end = new Date(input.checkOutDate);
    const computedNights = Math.max(
      Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
      1,
    );

    // 3. Single-pass SearchApi.io Booking.com request
    const payload = await makeSearchApiCall({
      q: targetCityName,
      check_in_date: input.checkInDate,
      check_out_date: input.checkOutDate,
      adults: passengerCount || input.guests || 1,
      rooms: input.rooms || 1,
      currency: "USD",
      language: "en-us",
      sort_by: "review_score",
    });

    if (
      !payload ||
      !Array.isArray(payload.properties) ||
      payload.properties.length === 0
    ) {
      console.warn(
        `⚠️ [Hotel Service] Zero SearchApi properties returned for [${targetCityName}]`,
      );
      return null;
    }
    // 6. Pipe everything straight into your adapter
    const chosenIndex =
      input.selectedIndex !== undefined ? Number(input.selectedIndex) : 0;
    return adaptRapidApiToHotelItem(
      payload,
      itemId,
      scheduledTime,
      chosenIndex,
      input.checkInDate,
      input.checkOutDate,
      computedNights,
    );
  } catch (error) {
    console.error(error);
    return null;
  }
}
