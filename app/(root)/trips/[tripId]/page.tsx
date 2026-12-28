import { getTripById } from "@/lib/queries/trip.queries";
import { notFound } from "next/navigation";
import TimelineDayList from "@/components/itinerary/TimelineDayList"; // Upcoming Phase 5 layout component
import { ItineraryMapView } from "@/components/maps/ItineraryMapView"; // Upcoming Phase 6 layout component
import { StickyDashboardHeader } from "@/components/itinerary/StickyDashboardHeader";
import TripCompilingWatcher from "@/components/trips/TripCompilingWatcher";
import ItineraryEditorDrawer from "@/components/versions/ItineraryEditorDrawer";
import VersionHistoryDropdown from "@/components/versions/VersionHistoryDropdown";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{
    tripId: string;
  }>;
};

const TripDetails = async ({ params }: Props) => {
  const { tripId } = await params;

  // 1. Fetch the completely synchronized, Zod-validated Trip DTO from your query layer
  const trip = await getTripById(tripId);

  if (!trip) {
    return notFound();
  }

  // Correct the logic gate to display the loader ONLY if it's still generating (DRAFT)
  // or handle database row breakdown faliure gracefully
  const hasItinerary =
    trip.itineraryJson &&
    typeof trip.itineraryJson === "object" &&
    "timeline" in trip.itineraryJson &&
    Array.isArray(trip.itineraryJson.timeline) &&
    trip.itineraryJson.timeline.length > 0;

  // Add a defensive check to catch failed background worker
  if (trip.status === "FAILED") {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-red-50 text-red-600 font-medium">
        Itinerary compilation failed. Please return to the planner and try
        again.
      </div>
    );
  }

  if (!hasItinerary) {
    return <TripCompilingWatcher tripId={tripId} />;
  }

  // At this point, trip.status is guaranteed to be COMPLETED
  const { itineraryJson } = trip;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50">
      {/* LEFT LANE: Chronological Itinerary Timeline Panel (Phase 5 Workspace) */}
      <div className="relative w-full md:w-[45%] h-full overflow-y-auto border-r border-slate-200 bg-white p-8 pb-24 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-4">
          <StickyDashboardHeader
            itineraryJson={itineraryJson}
            tripTitle={trip.title}
          />
          <VersionHistoryDropdown
            tripId={tripId}
            currentVersion={trip.currentVersion}
            tripStatus={trip.status}
            versions={trip.versions ?? []}
          />
        </div>

        {/* Chronological Loop Engine */}
        <TimelineDayList
          timeline={itineraryJson.timeline}
          tripId={tripId}
          destination={itineraryJson.destination}
          travelers={trip.travelers ?? undefined}
        />

        {/* Phase 8: Follow-Up Edit Drawer */}
        <ItineraryEditorDrawer
          tripId={tripId}
          currentVersion={trip.currentVersion}
          tripStatus={trip.status}
        />
      </div>

      {/* RIGHT LANE: Interactive Geo-Anchored Map Frame Panel (Phase 6 Workspace) */}
      <div className="hidden md:block md:w-[55%] h-full bg-slate-100">
        <ItineraryMapView timeline={itineraryJson.timeline} />
      </div>
    </div>
  );
};

export default TripDetails;
