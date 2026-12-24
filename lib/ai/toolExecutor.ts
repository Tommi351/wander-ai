// lib/services/travel/toolExecutor.ts
import {
  SearchFlightsToolSchema,
  SearchHotelsToolSchema,
  SearchActivitesToolSchema,
} from "@/lib/validations"; // Keep the Zod edge validation gate active!
import { executeFlightSearchTool } from "@/lib/travel/services/duffel.service";
import {
  cleanToMilitaryTime,
  resolveStringToCityCode,
  resolveStringToIataCode,
} from "../travel/utils";
import { executeHotelSearchTool } from "@/lib/travel/services/booking.service";
import { executeActivitySearchTool } from "../travel/services/activity.service";

type TravelToolExecutor = (
  args: any,
  itemId: string,
  scheduledTime: string,
  passengerCount: number,
) => Promise<any>;

/**
 * 🛰️ Centralized Core Tool Execution Dictionary Matrix
 * Maps incoming function keys straight to deterministic backend service pipelines.
 * Eliminates switch statements completely!
 */
export const TRAVEL_EXECUTION_MAP: Record<string, TravelToolExecutor> = {
  search_flights: async (args, itemId, scheduledTime, passengerCount) => {
    try {
      // 🛡️ THE ARCHITECTURAL GUARD: Explicitly map every field to its correct contract shape!
      const sanitizedSlices =
        args.slices?.map((slice: any) => {
          // Detect and clean unverified text using fail-safe IATA helper
          const cleanOrigin = resolveStringToIataCode(slice.origin);
          const cleanDestination = resolveStringToIataCode(slice.destination);

          // Cleanse 'from' and 'to' nested sub-keys dynamically to satisfy TimeRangeFilterSchema constraints
          const rawDepartTime = slice.departure_time || null;
          const rawArrivalTime = slice.arrival_time || null;

          let depFrom = cleanToMilitaryTime(rawDepartTime?.from || "00:00");
          let depTo = cleanToMilitaryTime(rawDepartTime?.to || "23:59");
          let arrFrom = cleanToMilitaryTime(rawArrivalTime?.from || "00:00");
          let arrTo = cleanToMilitaryTime(rawArrivalTime?.to || "23:59");

          // If the LLM sends identical moments, open up wide structural ranges
          // This permanently bypasses Duffel's strict 422 mismatch validation rules.
          if (depFrom === depTo) {
            depFrom = "00:00";
            depTo = "23:59";
          }

          if (arrFrom === arrTo) {
            arrFrom = "00:00";
            arrTo = "23:59";
          }

          // 🌟 THE SOLUTION: Map parameters explicitly. Never spread un-sanitized 'any' shapes!
          return {
            origin: cleanOrigin,
            destination: cleanDestination,
            // Support both snake_case and camelCase parameters arriving from the LLM natively
            departure_date: slice.departure_date,
            departure_time: {
              from: depFrom,
              to: depTo,
            },
            arrival_time: {
              from: arrFrom,
              to: arrTo,
            },
          };
        }) || [];

      const sanitizedArgs = {
        ...args,
        id: itemId,
        time: scheduledTime,
        slices: sanitizedSlices,
        // Fix potential camelCase variations for cabin class as well
        cabinClass: args.cabinClass || args.cabin_class || "economy",
      };

      // ✅ Zod validation now runs flawlessly with zero hidden structural mutations!
      const validatedInput = SearchFlightsToolSchema.parse(sanitizedArgs);

      const resolvedPassengers = passengerCount ?? 1;

      // 🌟 FIX: Return the raw object directly! Let runItineraryEnrichmentAgent handle stringification.
      return await executeFlightSearchTool(
        validatedInput,
        itemId,
        scheduledTime,
        resolvedPassengers,
        10000,
      );
    } catch (error) {
      console.error("❌ Resilience Break inside search_flights:", error);
      // Return a structured message so OpenAI can read the failure context and try a different query!
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },

  // 🏨 Your upcoming hotel execution handlers can be dropped right here entirely on your own:
  search_hotels: async (args, itemId, scheduledTime, passengerCount) => {
    try {
      const targetCity = resolveStringToCityCode(args.destination);

      // THE FIX for index stuff: Capture the AI's chosen index, default safely to 0 if it leaves it out
      const targetIndex =
        args.selectedIndex !== undefined ? Number(args.selectedIndex) : 0;

      const sanitizedArgs = {
        ...args,
        id: itemId,
        time: scheduledTime,
        destination: targetCity,
        guests: passengerCount || args.guests || 1,
        rooms: args.rooms || 1,
        selectedIndex: targetIndex, // 🚀 Inject the index into your Zod parsing pipeline!
      };

      console.log("🏨 [Debug] Validating hotel input arguments...");
      const validatedInput = SearchHotelsToolSchema.parse(sanitizedArgs);

      // Forward everything down to your decoupled service layer function wrapper
      console.log("🏨 [Debug] Invoking executeHotelSearchTool API pass...");
      const result = await executeHotelSearchTool(
        validatedInput,
        itemId,
        scheduledTime,
        passengerCount,
      );

      console.log(
        "🏨 [Debug] executeHotelSearchTool raw returned result:",
        result,
      );
      return result;
    } catch (error) {
      console.error("❌ Resilience Break inside search_hotels:", error);
      // Return a structured message so OpenAI can read the failure context and try a different query!
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },

  search_activities: async (args, itemId, scheduledTime, passengerCount) => {
    try {
      const targetCity = resolveStringToCityCode(args.destination);

      const sanitizedArgs = {
        ...args,
        id: itemId,
        time: scheduledTime,
        destination: targetCity,
        query: args.query, // Pass specific landmark keyword ("Grand Palace")
        category: args.category || "Sightseeing",
      };

      console.log("🏨 [Debug] Validating activity input arguments...");
      const validatedInput = SearchActivitesToolSchema.parse(sanitizedArgs);

      // Forward everything down to your decoupled service layer function wrapper
      console.log("🏨 [Debug] Invoking executeActivitySearchTool API pass...");
      const result = await executeActivitySearchTool(
        validatedInput,
        itemId,
        scheduledTime,
        passengerCount,
      );

      console.log(
        "🏨 [Debug] executeActivitySearchTool raw returned result:",
        result,
      );
      return result;
    } catch (error) {
      console.error("❌ Resilience Break inside search_activities:", error);
      // Return a structured message so OpenAI can read the failure context and try a different query!
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
};

/**
 * 🧭 Global Traffic Cop Lookup Handler
 * Ingests the untrusted AI parameters and executes the matching dictionary key instantly.
 */
export async function handleToolExecutionRouter(
  functionName: string,
  rawArgumentsString: string,
  itemId: string,
  scheduledTime: string,
  passengerCount: number,
): Promise<any> {
  try {
    const parsedArgs = JSON.parse(rawArgumentsString);
    const executor = TRAVEL_EXECUTION_MAP[functionName];

    if (!executor) {
      console.warn(
        `Tool Executor received unregistered key command: ${functionName}`,
      );
      return null;
    }

    // Execute the object key method directly in O(1) time complexity space!
    return await executor(parsedArgs, itemId, scheduledTime, passengerCount);
  } catch (error) {
    console.error(
      `Critical boundary crash inside Tool Executor for function ${functionName}:`,
      error,
    );
    return null;
  }
}
