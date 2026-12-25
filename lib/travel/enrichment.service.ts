import { prisma } from "../db";
import { Prisma } from "../generated/prisma";
import { runItineraryEnrichmentAgent } from "@/lib/ai/itineraryAgent";
import { CanonicalItinerary } from "../validations";

/**
 * 🛰️ Isolated Server Background Worker Loop:
 *
 * Processes slow external API roundtrips entirely out of the user's primary execution thread.
 */
export async function executeBackgroundHydration(
  tripId: string,
  baseItinerary: CanonicalItinerary,
  userId: string,
  expectedVersion?: number,
) {
  console.log(
    `🎬 Background Worker: Starting background hydration loop for Trip ID: ${tripId}`,
  );

  try {
    // 1. 🌟 THE REALIGNMENT PASS: Fetch the authoritative trip metadata FIRST!
    // We grab travelers immediately so your lower-level network drivers can scale their API payloads.
    const initialTripRecord = await prisma.trip.findUnique({
      where: { id: tripId, userId: userId },
      select: { travelers: true },
    });

    const passengerCount = initialTripRecord?.travelers || 1;

    // 2. Structure a text-based ledger history context so your agent loop knows what to parse
    const runtimeHistoryLog = [
      {
        role: "system" as const,
        content: `You are a background data compiler and premium curation engine. 
  Your job is to scan the provided itinerary layout, discover and evaluate raw external placeholder templates to extract flight, hotel, and activity parameters, invoke the search_flights, search_hotels, and search_activities tools to fetch live choices, and map real values to select the single best items matching the user's travel preferences and insert those values back into the history log ledger.
  
  CRITICAL RULES:
  - If the user selected a "mid-range" or "luxury" tier, completely AVOID ultra-low-cost budget providers or unrated boutique motels.
  - Prioritize globally recognized, high-integrity legacy brand names (e.g., WestJet, United Airlines, Delta Air Lines, Marriott, Hilton, Hyatt, Taj) over cheaper, obscure options.
  - When 'search_hotels' executes, look at the returned list of options, evaluate the name/rating metrics, select the absolute highest-end match that fits within the budget tier boundaries, and pass its zero-indexed position array row number directly into the 'selectedIndex' function parameter argument slot.
  - 🧗 ADVENTURE & ACTIVITIES GATE: For items where type is "activity", you MUST look at the placeholder text string inside the "query" property and execute 'search_activities' to fetch deep real-world landmark descriptions, addresses, photos, and ratings from Foursquare's core location indexes.`,
      },
      {
        role: "user" as const,
        content: `Please parse, cross-reference and enrich the flight, hotels, and activity placeholders inside this itinerary structural payload array: ${JSON.stringify(baseItinerary)}`,
      },
    ];

    // 2. Fire your parallelized agent tool-calling loop (the runItineraryEnrichmentAgent we optimized)
    // This executes TRAVEL_EXECUTION_MAP keys concurrently using Promise.all under the hood!
    const enrichedMessageLogs = await runItineraryEnrichmentAgent(
      runtimeHistoryLog,
      passengerCount,
      baseItinerary,
    );

    // 3. Extract successful tool response arrays out of the ledger log history
    // Keep the FINAL tool selection per item ID (in case the agent corrected a search)
    const latestToolOutputsById = new Map<string, any>();
    for (const msg of enrichedMessageLogs) {
      if (msg.role !== "tool") continue;
      try {
        const parsed = JSON.parse(msg.content as string);
        if (
          parsed &&
          typeof parsed === "object" &&
          parsed.id &&
          (parsed.type === "flight" ||
            parsed.type === "accommodation" ||
            parsed.type === "activity")
        ) {
          latestToolOutputsById.set(String(parsed.id), parsed);
        }
      } catch {
        // Ignore non-JSON tool messages
      }
    }

    const versionWhere = {
      id: tripId,
      userId,
      ...(expectedVersion !== undefined
        ? { currentVersion: expectedVersion }
        : {}),
    };

    if (latestToolOutputsById.size === 0) {
      console.log(
        "ℹ️ Background Worker: No live selections returned. Marking matching version COMPLETED.",
      );
      await prisma.trip.updateMany({
        where: versionWhere,
        data: { status: "COMPLETED" },
      });
      return;
    }

    // 4. Fetch the absolute latest itineraryJson state from Neon to prevent data race write overrides
    const cleanTripRecord = await prisma.trip.findFirst({
      where: versionWhere,
      select: { itineraryJson: true, currentVersion: true },
    });

    if (!cleanTripRecord || !cleanTripRecord.itineraryJson) {
      console.log(
        `⏭️ Background Worker: Version changed before commit for Trip ${tripId}. Discarding stale results.`,
      );
      return;
    }

    const currentItinerary =
      cleanTripRecord.itineraryJson as CanonicalItinerary;

    // 5. Immutably merge the live real world(flights, activities, hotels) enrichment adapter parameters straight over the matching placeholder objects
    const updatedTimeline = currentItinerary.timeline.map((day) => ({
      ...day,
      items: day.items.map((item) => {
        const matchedLiveData = latestToolOutputsById.get(item.id);
        if (matchedLiveData) {
          return {
            ...item,
            ...matchedLiveData,
            id: item.id,
            source: "API_HYDRATED" as const,
          };
        }
        return item;
      }),
    }));

    // Recalculate totalEstimatedCost from updated live + provisional item costs
    const recalculatedTotalCost =
      Math.round(
        updatedTimeline.reduce(
          (tripSum, day) =>
            tripSum +
            day.items.reduce((daySum, item) => daySum + (item.cost || 0), 0),
          0,
        ) * 100,
      ) / 100;

    const finalHydratedItinerary = {
      ...currentItinerary,
      totalEstimatedCost: recalculatedTotalCost,
      timeline: updatedTimeline,
    };

    // Version-fenced commit + update the matching TripVersion snapshot with hydrated data
    await prisma.$transaction(async (tx) => {
      const updated = await tx.trip.updateMany({
        where: versionWhere,
        data: {
          itineraryJson: finalHydratedItinerary as Prisma.InputJsonValue,
          status: "COMPLETED" as const,
        },
      });

      if (updated.count === 0) {
        console.log(
          `⏭️ Background Worker: Concurrent edit detected on Trip ${tripId}; skipped overwriting newer version.`,
        );
        return;
      }

      await tx.tripVersion.updateMany({
        where: {
          tripId,
          versionNumber: cleanTripRecord.currentVersion,
        },
        data: {
          itineraryJson: finalHydratedItinerary as Prisma.InputJsonValue,
        },
      });
    });

    console.log(
      `🎉 Background Worker: Hydration transaction cycle completed successfully for Trip ID: ${tripId} (v${cleanTripRecord.currentVersion})`,
    );
  } catch (error) {
    console.error(
      `❌ Background enrichment worker crashed inside isolated service file for trip ${tripId}:`,
      error,
    );
    throw error;
  }
}
