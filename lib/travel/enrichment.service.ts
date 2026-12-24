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
    const toolOutputs = enrichedMessageLogs
      .filter((msg) => msg.role === "tool")
      .map((msg) => {
        try {
          return JSON.parse(msg.content as string);
        } catch {
          return null;
        }
      })
      .filter(
        (output) =>
          output !== null &&
          typeof output === "object" &&
          (output.type === "flight" ||
            output.type === "accommodation" ||
            output.type === "activity"),
      );

    if (toolOutputs.length === 0) {
      console.log(
        "ℹ️ Background Worker: No live flight, hotel, or activity selections returned by tool layers. Keeping provisional Track A items.",
      );

      // 🌟 THE LIFECYCLE FIX: Explicitly mutate the trip status cell to break the frontend deadlock!
      // This tells your long-polling components that processing is 100% complete.
      await prisma.trip.update({
        where: { id: tripId, userId: userId },
        data: {
          status: "COMPLETED", // 🚀 Switches state to unblock client-side routers!
        },
      });
      return;
    }

    // 4. Fetch the absolute latest itineraryJson state from Neon to prevent data race write overrides
    const cleanTripRecord = await prisma.trip.findUnique({
      where: { id: tripId, userId: userId },
      select: { itineraryJson: true },
    });

    if (!cleanTripRecord || !cleanTripRecord.itineraryJson) return;
    const currentItinerary =
      cleanTripRecord.itineraryJson as CanonicalItinerary;

    // 5. Immutably merge the live real world(flights, activities, hotels) enrichment adapter parameters straight over the matching placeholder objects
    const updatedTimeline = currentItinerary.timeline.map((day) => ({
      ...day,
      items: day.items.map((item) => {
        // Cross-reference using the unique structural tracking ID string tokens
        const matchedLiveData = toolOutputs.find(
          (liveData) => liveData.id === item.id,
        );

        // 🌟 ADD THIS TEMPORARY DEBUG TRACKER LOG FOR BOTH ACCOMMODATION AND ACTIVITY:
        if (item.type === "accommodation") {
          console.log(
            `🔍 [ID Check] Timeline Item ID is: "${item.id}". Available tool IDs are:`,
            toolOutputs.map((t) => t.id),
          );
        }

        if (item.type === "activity") {
          console.log(
            `🔍 [ID Check] Timeline Item ID is: "${item.id}". Available tool IDs are:`,
            toolOutputs.map((t) => t.id),
          );
        }

        if (matchedLiveData) {
          console.log(
            `🎯 Background Worker: Hydrated item [${item.id}] successfully with live verified ${matchedLiveData.type === "flight" ? "Duffel" : "Booking.com"} data!`,
          );
          return {
            ...item,
            ...matchedLiveData,
            id: item.id, // 🌟 THE FIX: Hard-force the exact same original ID string to prevent situation where users isn't redirected to tripDetails page
            source: "API_HYDRATED" as const, // Promoted to verified data track status flag!
          };
        }
        return item;
      }),
    }));

    // 6. Commit the final structural payload artifact back to your Neon database row
    await prisma.trip.update({
      where: { id: tripId, userId: userId },
      data: {
        itineraryJson: {
          ...currentItinerary,
          timeline: updatedTimeline,
        } as Prisma.InputJsonValue,
        status: "COMPLETED" as const,
      },
    });

    console.log(
      `🎉 Background Worker: Hydration transaction cycle completed successfully for Trip ID: ${tripId}`,
    );
  } catch (error) {
    console.error(
      `❌ Background enrichment worker crashed inside isolated service file for trip ${tripId}:`,
      error,
    );

    throw error;
  }
}
