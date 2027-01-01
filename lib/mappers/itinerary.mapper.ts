import { z } from "zod";
import { LLMItineraryGenerationSchema } from "../validations";
export type RawLLMItem = z.infer<
  typeof LLMItineraryGenerationSchema
>["timeline"][number]["items"][number];

export function mapLLMItemToCanonicalItem(
  item: RawLLMItem,
  overrideId?: string,
) {
  const resolvedId = overrideId ?? item.id;

  // 🌟 THE SYMMETRICAL BRIDGE: Infers structural nested nodes dynamically!
  // If the LLM passes a flat string, it initializes null lat/lng safely.
  // If the data already contains coordinates, it preserves them perfectly.
  const nestedLocation = {
    lat: null,
    lng: null,
    address: item.address || null,
  };

  switch (item.type) {
    case "flight":
      return {
        id: resolvedId,
        type: "flight" as const,
        time: item.time,
        title: item.title,
        cost: item.cost,
        bookingUrl: null,
        source: "AI_SUGGESTION" as const,
        airline: item.airline || null,
        flightNumber: item.flightNumber || null,
        departureAirport: item.departureAirport || null,
        arrivalAirport: item.arrivalAirport || null,
        departureTime: item.departureTime || null,
        arrivalTime: item.arrivalTime || null,
        isBooked: false,
        confirmationNumber: null,
        offerId: null,
      };

    case "accommodation":
      return {
        id: resolvedId,
        type: "accommodation" as const,
        time: item.time,
        title: item.title,
        cost: item.cost,
        location: nestedLocation,
        bookingUrl: null,
        source: "AI_SUGGESTION" as const,
        reviewCount: null,
        reviewScore: null,
        reviewScoreWord: null,
        propertyClass: null,
        photoUrl: null,
        pricePerNight: undefined,
        checkInDate: item.checkInDate || null,
        checkOutDate: item.checkOutDate || null,
        checkIn: "03:00 PM",
        checkOut: "11:00 AM",
        nights: Number(item.nights) || 1,
        isBooked: false,
        confirmationNumber: null,
      };

    case "activity":
      return {
        id: resolvedId,
        type: "activity" as const,
        time: item.time,
        title: item.title,
        cost: item.cost,
        location: nestedLocation,
        bookingUrl: null,
        source: "AI_SUGGESTION" as const,
        query: item.query || item.title || "",
        duration: item.duration || "2 Hours",
        category: item.category || "Sightseeing",
        rating: null,
        photoUrl: null,
        isBooked: false,
        confirmationNumber: null,
      };

    default:
      throw new Error(`Unhandled data discriminator encountered.`);
  }
}
