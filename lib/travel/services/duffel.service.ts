// lib/travel/services/duffel.service.ts
import { Duffel } from "@duffel/api";
import { SearchFlightsToolInput } from "@/lib/validations"; // Colocated schema reference
import { adaptDuffelToFlightItem } from "@/lib/travel/adapters/duffelFlights";
import { CreateOfferRequestSlice } from "@duffel/api/types";

// Initialize the official enterprise SDK using your secured environment access token string
const duffel = new Duffel({
  token: process.env.DUFFEL_API_KEY || "",
});

/**
 * 🛰️ Duffel Flight Service Engine
 * Executes real-time background lookups against the live global airline registries
 * utilizing anonymized target data structures to protect consumer privacy.
 */
export async function executeFlightSearchTool(
  input: SearchFlightsToolInput,
  itemId: string,
  scheduledTime: string,
  passengerCount: number,
  supplierTimeoutMs?: number,
): Promise<any> {
  try {
    // 🛡️ Circuit Breaker Guard: If token is missing, gracefully drop back to Track A
    if (!process.env.DUFFEL_API_KEY || !duffel) {
      console.warn("⚠️ Missing DUFFEL_API_KEY. Falling back to Track A.");
      return null;
    }

    const sanitizedSlices: CreateOfferRequestSlice[] = input.slices.map(
      (slice: any) => {
        const depFrom = slice.departure_time?.from || "00:00";
        const depTo = slice.departure_time?.to || "23:59";
        const arrFrom = slice.arrival_time?.from || "00:00";
        const arrTo = slice.arrival_time?.to || "23:59";

        const hasDepFilter = depFrom !== "00:00" || depTo !== "23:59";
        const hasArrFilter = arrFrom !== "00:00" || arrTo !== "23:59";

        return {
          origin: slice.origin,
          destination: slice.destination,
          departure_date: slice.departure_date,
          // Provide the object if a filter exists, otherwise explicitly provide null
          departure_time:
            hasDepFilter && depFrom !== depTo
              ? { from: depFrom, to: depTo }
              : null,
          arrival_time:
            hasArrFilter && arrFrom !== arrTo
              ? { from: arrFrom, to: arrTo }
              : null,
        };
      },
    );

    const resolvedPassengers = passengerCount || 1;

    const dynamicPassengers = Array.from(
      { length: resolvedPassengers },
      () => ({
        type: "adult" as const,
      }),
    );

    console.log(
      `📡 Duffel API Outbound: Requesting ${resolvedPassengers} verified seats for flight item [${itemId}]`,
    );

    // 1. Construct the relational Offer Request payload completely behind the scenes
    const offerRequest = await duffel.offerRequests.create({
      slices: sanitizedSlices,
      // 🚀 Anonymized Passenger Tracking: We do NOT demand passport details or names during chat!
      passengers: dynamicPassengers,
      cabin_class: input.cabinClass, // economy, premium_economy, business, first
      supplier_timeout: supplierTimeoutMs ?? 10000,
      return_offers: true, // Forces Duffel to bundle offer metrics instantly inside the same HTTP roundtrip
    });

    // 2. Pipe the raw carrier responses straight into your flat Zod adapter
    return adaptDuffelToFlightItem(offerRequest, itemId, scheduledTime);
  } catch (error) {
    // 🛡️ Circuit Breaker Catch: Log the issue but return null so the system falls back to AI suggestions smoothly
    console.error(
      "❌ Critical network boundary failure inside executeFlightSearchTool:",
      error,
    );
    return null;
  }
}
