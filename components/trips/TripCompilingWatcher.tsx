"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getTripStatus } from "@/lib/queries/trip.queries";
import TravelLoader from "./TravelLoader";

export default function TripCompilingWatcher({ tripId }: { tripId: string }) {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const checkStatus = async () => {
      const data = await getTripStatus(tripId);
      if (!active) return;
      if (data?.itinerary || data?.status === "FAILED") {
        clearInterval(interval);
        router.refresh(); // Re-runs TripDetails Server Component with the new itineraryJson!
      }
    };

    checkStatus(); // Check immediately on mount
    const interval = setInterval(checkStatus, 2000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [tripId, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-slate-50">
      <TravelLoader />
    </div>
  );
}
