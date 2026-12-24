"use server";

import { prisma } from "../db";
import { requireUser } from "@/auth";
import { toTripDTO } from "../utils";
import { TripDTO } from "@/types/global";
import { CanonicalItinerary, CanonicalItinerarySchema } from "../validations";

export interface PollingStatusResult {
  status: "DRAFT" | "ACTIVE" | "COMPLETED" | "FAILED" | "ARCHIVED" | string;
  isHydrated: boolean;
  itinerary: CanonicalItinerary | null;
}

export const getTrips = async (): Promise<TripDTO[]> => {
  const user = await requireUser();

  try {
    const trips = await prisma.trip.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        destination: true,
        travelers: true,
        budgetTier: true,
        interests: true,
        origin: true,
        startDate: true,
        endDate: true,
        budget: true,
        status: true,
        updatedAt: true,
        conversation: {
          select: {
            id: true,
          },
        },
        // 🔥 Performance Optimization: We explicitly set this to false/omitted during SQL loading
        // to prevent Postgres from extracting megabytes of text data on index dashboard pages.
      },
    });

    return trips.map((trip) => {
      return toTripDTO({
        ...trip,
        itineraryJson: null,
      } as any);
    });
  } catch (err) {
    console.error("Critical: Failed to fetch user trip index:", err);
    throw new Error("Failed to fetch user trips");
  }
};

export const getTripById = async (tripId: string) => {
  const user = await requireUser();

  try {
    const trip = await prisma.trip.findFirst({
      where: {
        id: tripId,
        userId: user.id,
      },
      include: {
        conversation: true,
        versions: {
          orderBy: { versionNumber: "desc" },
          select: {
            id: true,
            versionNumber: true,
            changeSummary: true,
            createdBy: true,
            createdAt: true,
          },
        },
      },
    });

    return trip ? toTripDTO(trip) : null;
  } catch (err) {
    console.error(`Critical: Failed to fetch trip ID ${tripId}:`, err);
    throw new Error("Failed to find user trip");
  }
};

export const getTripStatus = async (
  tripId: string,
): Promise<PollingStatusResult | null> => {
  const user = await requireUser();

  // 🛡️ Gateway Check 1: Short-circuit immediately if the string token is broken
  if (!tripId || tripId === "undefined") {
    console.warn(
      "⚠️ Query Interceptor: Aborting getTripStatus loop due to empty string token.",
    );
    return null;
  }

  try {
    const trip = await prisma.trip.findFirst({
      where: {
        id: tripId,
        userId: user.id,
      },
      select: {
        status: true,
        itineraryJson: true,
      },
    });

    // 🛡️ Gateway Check 2: If no trip record matches in Neon, fail safely without throwing a crash error
    if (!trip || !trip.itineraryJson) {
      console.warn(
        `⚠️ Query Interceptor: No database layout records found matching Trip ID: [${tripId}]`,
      );
      return null;
    }

    let parsedItinerary = null;
    let isHydrated = false;

    // Parse the data directly using your existing schema.
    // This handles the type conversion from a Prisma JSON value to CanonicalItinerary perfectly.
    if (
      trip.itineraryJson &&
      typeof trip.itineraryJson === "object" &&
      "timeline" in trip.itineraryJson
    ) {
      parsedItinerary = CanonicalItinerarySchema.parse(trip.itineraryJson);

      // 🌟 THE ARCHITECTURAL REPAIR: Ensure the source flag check guards BOTH item types!
      isHydrated = parsedItinerary.timeline.some((day) =>
        day.items.some(
          (item) =>
            (item.type === "flight" || item.type === "accommodation") &&
            item.source === "API_HYDRATED",
        ),
      );
    }

    return {
      status: trip.status, // Holds DRAFT, COMPLETED, or FAILED
      isHydrated,
      itinerary: parsedItinerary,
    };
  } catch (err) {
    console.error(
      `Critical: Failed to poll dynamic real world hydration fields for trip ID: ${tripId}:`,
      err,
    );
    return null;
  }
};
