import { TimelineItem } from "@/lib/validations";
import { AIRLINE_BOOKING_URLS } from "./utils";

export interface ResolvedBookingLink {
  url: string;
  label: string;
  provider: string;
}

export const resolveItemBookingUrl = (
  item: TimelineItem,
  context?: { destination?: string; travelers?: number },
): ResolvedBookingLink => {
  if (item.type === "flight") {
    const normalizedAirline = item.airline?.trim().toLowerCase() ?? "";
    if (item.bookingUrl)
      return {
        url: item.bookingUrl,
        // Im confused with label
        label: item.airline ? `Book on ${item.airline}` : "Book Flight",
        provider: item.airline || "Airline",
      };

    const matchedEntry = normalizedAirline
      ? Object.entries(AIRLINE_BOOKING_URLS).find(
          ([key]) =>
            normalizedAirline === key || normalizedAirline.includes(key),
        )
      : undefined;

    if (matchedEntry) {
      return {
        url: matchedEntry[1],
        label: `Book on ${item.airline || "Airline"}`,
        provider: item.airline || "Airline",
      };
    }

    const originPart = item.departureAirport;
    const destPart = item.arrivalAirport || context?.destination;
    const datePart = item.departureTime?.slice(0, 10);
    const travelersPart = Math.max(context?.travelers || 1, 1);

    const travelArray = [
      "Flights",
      destPart,
      originPart,
      datePart,
      travelersPart,
    ];

    const travelQuery = travelArray.filter(Boolean).join(" ");

    return {
      url: `https://google.com/travel/flights?q=${encodeURIComponent(travelQuery)}`,
      label: "Search Flights",
      provider: "Google Flights",
    };
  }

  if (item.type === "accommodation") {
    const travelers = Math.max(context?.travelers || 1, 1);

    if (item.bookingUrl)
      try {
        const parsedUrl = new URL(item.bookingUrl);

        if (item.checkInDate)
          parsedUrl.searchParams.set("checkin", item.checkInDate);
        if (item.checkOutDate)
          parsedUrl.searchParams.set("checkout", item.checkOutDate);

        parsedUrl.searchParams.set("group_adults", String(travelers));

        return {
          url: parsedUrl.toString(),
          label: "Book on Booking.com",
          provider: "Booking.com",
        };
      } catch (error) {
        return {
          url: item.bookingUrl,
          // Im confused with label
          label: "Book on Booking.com",
          provider: "Booking.com",
        };
      }

    const fallbackUrl = new URL("https://booking.com/searchresults.html");
    const placeHint = context?.destination || item.location?.address || "";
    const searchQuery = [item.title, placeHint].filter(Boolean).join(" ");

    fallbackUrl.searchParams.set("ss", searchQuery);

    if (item.checkInDate)
      fallbackUrl.searchParams.set("checkin", item.checkInDate);
    if (item.checkOutDate)
      fallbackUrl.searchParams.set("checkout", item.checkOutDate);

    fallbackUrl.searchParams.set("group_adults", String(travelers));

    return {
      url: fallbackUrl.toString(),
      label: "Check Rates",
      provider: "Booking.com",
    };
  }

  // Activities & Dining
  if (item.bookingUrl) {
    return {
      url: item.bookingUrl,
      label: "Official Website",
      provider: "Venue",
    };
  }

  const venueQuery = [
    item.title,
    item.location?.address || context?.destination,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    url: `https://google.com/maps/search/?api=1&query=${encodeURIComponent(venueQuery)}`,
    label: "View & Reserve",
    provider: "Google Maps",
  };
};
