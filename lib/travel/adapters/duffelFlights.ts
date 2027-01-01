// lib/services/travel/adapters/duffelFlights.ts
import { FlightItem } from "@/lib/validations"; // Links straight to your original, unmodified schema!
import {
  DuffelResponse,
  OfferRequest,
  OfferSliceSegment,
} from "@duffel/api/types";

/**
 * 🪓 Flat Zod Flight Schema Adapter
 * Translates a raw Duffel live multi-offer collection payload directly into a clean,
 * database-ready FlightItem document matching your exact, original schema contracts.
 */
export function adaptDuffelToFlightItem(
  offerRequest: DuffelResponse<OfferRequest>,
  itemId: string,
  scheduledTime: string,
): FlightItem | null {
  // 🛡️ Structural Guard: If the data payload is empty or invalid, fail safely with a null fallback
  if (
    !offerRequest ||
    !offerRequest.data ||
    !offerRequest.data.offers ||
    offerRequest.data.offers.length === 0
  ) {
    return null;
  }

  // 1. Sort all incoming multi-carrier offers strictly by price (lowest to highest)
  const sortedOffers = [...offerRequest.data.offers].sort((a: any, b: any) => {
    return Number(a.total_amount) - Number(b.total_amount);
  });

  // 2. Select the absolute optimal choice (The Cheapest Flight Offer)
  const bestOffer = sortedOffers[0];

  // Navigate into the primary outbound slice leg to compile transit data
  const primarySlice = bestOffer.slices?.[0];
  const segments = primarySlice?.segments || [];

  if (segments.length === 0) return null;

  const firstSegment = segments[0];
  const lastSegment = segments[segments.length - 1];

  // Determine the active carrier branding details
  const carrier = firstSegment?.operating_carrier || bestOffer.owner || {};
  const airlineName = carrier.name || "Global Carrier";

  // Clean connection tracker strings (e.g., "UA-101" or "UA-101 ➔ ANA-202" if layovers exist)
  const combinedFlightNumbers = segments
    .map(
      (seg: OfferSliceSegment) =>
        `${seg.operating_carrier?.iata_code || "XY"}-${seg.operating_carrier_flight_number}`,
    )
    .join(" ➔ ");

  // 3. Return your exact, database-compliant contract shape matching FlightItemSchema!
  return {
    id: itemId,
    type: "flight",
    time: scheduledTime,
    title: `Flight to Destination: ${airlineName}`,
    cost: Number(bestOffer.total_amount) || 0,
    bookingUrl: null, // Hard hand-off reservation link left null for Phase 9 checkout
    source: "API_HYDRATED", // 🚀 Overwrites the suggestion flag completely! Mark provenance as code-verified!

    // Hydrate your schema primitives directly with 100% type safety
    flightNumber: combinedFlightNumbers,
    airline: airlineName,
    departureAirport: firstSegment?.origin?.iata_code || null,
    arrivalAirport: lastSegment?.destination?.iata_code || null,
    departureTime: firstSegment?.departing_at || null,
    arrivalTime: lastSegment?.arriving_at || null,

    // The golden key required for Phase 9 checkout automation
    isBooked: false,
    confirmationNumber: null,
    offerId: bestOffer.id || null,
  };
}
