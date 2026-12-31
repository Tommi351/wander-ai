import { TimelineItem } from "@/lib/validations";
import { AIRLINE_BOOKING_URLS } from "./utils";

export interface ResolvedBookingLink {
  url: string;
  label: string;
  provider: string;
}

const isSafeHttpsUrl = (rawUrl: string): URL | null => {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
};

const isBookingComHost = (hostname: string): boolean => {
  const lower = hostname.toLowerCase();
  return lower === "booking.com" || lower.endsWith(".booking.com");
};

export const resolveItemBookingUrl = (
  item: TimelineItem,
  context?: { destination?: string; travelers?: number },
): ResolvedBookingLink => {
  if (item.type === "flight") {
    const safeDirectUrl = item.bookingUrl
      ? isSafeHttpsUrl(item.bookingUrl)
      : null;

    if (safeDirectUrl) {
      return {
        url: safeDirectUrl.toString(),
        label: item.airline ? `Book on ${item.airline}` : "Book Flight",
        provider: item.airline || "Airline",
      };
    }

    const normalizedAirline = item.airline?.trim().toLowerCase() ?? "";
    const directAirlineUrl = normalizedAirline
      ? AIRLINE_BOOKING_URLS[normalizedAirline]
      : undefined;

    if (directAirlineUrl) {
      return {
        url: directAirlineUrl,
        label: `Book on ${item.airline || "Airline"}`,
        provider: item.airline || "Airline",
      };
    }

    const originPart = item.departureAirport
      ? `from ${item.departureAirport}`
      : "";
    const destPart =
      item.arrivalAirport || context?.destination
        ? `to ${item.arrivalAirport || context?.destination}`
        : "";
    const datePart = item.departureTime
      ? `on ${item.departureTime.slice(0, 10)}`
      : "";
    const travelersCount = Math.max(context?.travelers || 1, 1);
    const travelersPart = `${travelersCount} ${travelersCount === 1 ? "adult" : "adults"}`;

    const travelQuery = [
      "Flights",
      originPart,
      destPart,
      datePart,
      travelersPart,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      url: `https://google.com/travel/flights?q=${encodeURIComponent(travelQuery)}`,
      label: "Search Flights",
      provider: "Google Flights",
    };
  }

  if (item.type === "accommodation") {
    const travelers = Math.max(context?.travelers || 1, 1);
    const safeHotelUrl = item.bookingUrl
      ? isSafeHttpsUrl(item.bookingUrl)
      : null;

    if (safeHotelUrl && isBookingComHost(safeHotelUrl.hostname)) {
      if (item.checkInDate) {
        safeHotelUrl.searchParams.set("checkin", item.checkInDate);
      }
      if (item.checkOutDate) {
        safeHotelUrl.searchParams.set("checkout", item.checkOutDate);
      }
      safeHotelUrl.searchParams.set("group_adults", String(travelers));

      return {
        url: safeHotelUrl.toString(),
        label: "Book on Booking.com",
        provider: "Booking.com",
      };
    }

    const fallbackUrl = new URL("https://booking.com/searchresults.html");
    const placeHint = context?.destination || item.location?.address || "";
    const searchQuery = [item.title, placeHint].filter(Boolean).join(" ");

    fallbackUrl.searchParams.set("ss", searchQuery);
    if (item.checkInDate) {
      fallbackUrl.searchParams.set("checkin", item.checkInDate);
    }
    if (item.checkOutDate) {
      fallbackUrl.searchParams.set("checkout", item.checkOutDate);
    }
    fallbackUrl.searchParams.set("group_adults", String(travelers));

    return {
      url: fallbackUrl.toString(),
      label: "Check Rates",
      provider: "Booking.com",
    };
  }

  // Activities & Dining
  const safeVenueUrl = item.bookingUrl ? isSafeHttpsUrl(item.bookingUrl) : null;
  if (safeVenueUrl) {
    return {
      url: safeVenueUrl.toString(),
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
