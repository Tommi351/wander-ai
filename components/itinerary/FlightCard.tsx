// components/itinerary/FlightCard.tsx
"use client";

import { useEffect, useState } from "react";
import { FlightItem } from "@/lib/validations"; // Links directly to your single-source Zod schemas!
import { getTripStatus } from "@/lib/queries/trip.queries";

interface FlightCardProps {
  tripId: string;
  item: FlightItem;
}

export function FlightCard({ tripId, item: initialItem }: FlightCardProps) {
  const [item, setItem] = useState<FlightItem>(initialItem);
  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    // 🛡️ Circuit Breaker: If the item arrived pre-hydrated, terminate the polling sequence instantly
    if (item.source === "API_HYDRATED") return;

    // 🛡️ Guard Rail 2: CRITICAL! Block execution immediately if tripId is invalid or undefined!
    // This completely stops your code from making invalid database queries.
    if (!tripId || tripId === "undefined") {
      console.error(
        `❌ FlightCard Execution Blocked: Received invalid Trip ID token [${tripId}]`,
      );
      return;
    }
    // 🔄 Poll your database status endpoint every 3 seconds to watch for the background worker's write
    const pollingInterval = setInterval(async () => {
      try {
        const dynamicItinerary = await getTripStatus(tripId);
        if (!dynamicItinerary) return;

        // Flatten down timeline items safely using your typed schema contracts
        const allTimelineItems = dynamicItinerary.itinerary?.timeline.flatMap(
          (day) => day.items,
        );

        // Primary Target Finder: Attempt to match by unique tracking token ID
        const freshData = allTimelineItems?.find(
          (i) => i.id === item.id && item.type === "flight",
        );

        // 🌟 SUCCESS BREAKOUT PATH: Break interval loop if ID reads API_HYDRATED
        if (freshData && freshData.source === "API_HYDRATED") {
          console.log(
            `🎉 Card Hydrator SUCCESS [${item.id}]: Precise ID match secured.`,
          );
          setItem(freshData as FlightItem);
          clearInterval(pollingInterval);
          return;
        }

        // Structural FailsafeMatch stuff
        const structuralFailsafeMatch = allTimelineItems?.find(
          (i) =>
            i.type === "flight" &&
            i.source === "API_HYDRATED" &&
            i.title === item.title,
        );

        if (structuralFailsafeMatch) {
          console.log(
            `🛡️ Card Hydrator FAILSAFE [${item.id}]: Direct ID failed, but structural fallback succeeded! Breaking loop.`,
          );
          setItem(structuralFailsafeMatch as FlightItem);
          clearInterval(pollingInterval);
          return;
        }

        if (
          dynamicItinerary.status === "FAILED" ||
          dynamicItinerary.status === "COMPLETED"
        ) {
          clearInterval(pollingInterval);
        }
      } catch (err) {
        console.error(
          `Failed background sync loop execution for item ${item.id}:`,
          err,
        );
      }
    }, 3000);

    return () => clearInterval(pollingInterval);
  }, [item.id, item.type, item.source, item.title, tripId]);

  return (
    <div className="w-full bg-white border border-slate-100 rounded-xl p-4 shadow-xs transition-all duration-200 hover:border-slate-200">
      {/* ✈️ Top Carrier Banner Row */}
      <div className="flex items-center justify-between border-b border-slate-50 pb-3 mb-3">
        <div className="flex items-center space-x-2">
          <span className="text-lg">✈️</span>
          <div>
            <h5 className="text-xs font-bold text-slate-800 tracking-tight">
              {isHydrated ? item.airline : "Provisional Air Transit"}
            </h5>
            <p className="text-[10px] font-semibold text-slate-400 font-mono mt-0.5">
              {isHydrated
                ? item.flightNumber
                : "Scheduling allocation active..."}
            </p>
          </div>
        </div>

        {/* Data Provenance Badge Indicator */}
        <span
          className={`text-[9px] px-2 py-0.5 font-extrabold uppercase tracking-wider rounded-sm ${
            isHydrated
              ? "bg-sky-50 text-sky-600 border border-sky-100"
              : "bg-amber-50 text-amber-600 border border-amber-100 animate-pulse"
          }`}
        >
          {isHydrated ? "Live Verified" : "AI Suggestion"}
        </span>
      </div>

      {/* 🧭 Middle Route Geometries and Scheduling Tracks */}
      <div className="grid grid-cols-3 items-center gap-2 py-1">
        {/* Departure Airport Anchor */}
        <div className="text-left">
          <span className="text-xs font-black text-slate-800 tracking-tight block uppercase">
            {isHydrated ? item.departureAirport : "Origin"}
          </span>
          <span className="text-[10px] text-slate-400 font-medium font-mono mt-0.5 block">
            {isHydrated && item.departureTime
              ? new Date(item.departureTime).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true, // 🌟 Ensures it matches the "08:30 AM" structure perfectly!
                })
              : "Provisional Time"}
          </span>
        </div>

        {/* Visual Line Spacer Vector */}
        <div className="flex flex-col items-center justify-center relative">
          <div className="w-full h-px border-t border-dashed border-slate-200 absolute top-1/2 left-0 transform -translate-y-1/2 z-0" />
          <div className="bg-white px-2 relative z-10 text-[9px] font-extrabold text-slate-400 tracking-widest">
            {isHydrated ? "DIRECT" : "ROUTING"}
          </div>
        </div>

        {/* Arrival Airport Anchor */}
        <div className="text-right">
          <span className="text-xs font-black text-slate-800 tracking-tight block uppercase">
            {isHydrated ? item.arrivalAirport : "Destination"}
          </span>
          <span className="text-[10px] text-slate-400 font-medium font-mono mt-0.5 block">
            {isHydrated && item.arrivalTime
              ? new Date(item.arrivalTime).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true, // 🌟 Ensures it matches the "08:30 AM" structure perfectly!
                })
              : "Provisional Time"}
          </span>
        </div>
      </div>

      {/* 💳 Bottom Cost and Phase 9 Transaction Row */}
      <div className="flex items-center justify-between border-t border-slate-50 pt-3 mt-3">
        <div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
            Est. Cost
          </span>
          {/* 🚀 CodeRabbit Fix: Condition handles single currency sign completely inside the string branches */}
          <span className="text-sm font-black text-emerald-600 mt-0.5 block">
            {item.cost === 0 ? "FREE" : `$${item.cost}`}
          </span>
        </div>

        {/* Dynamic Booking Hand-off CTA */}
        <button
          disabled={!isHydrated}
          className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border transition-all duration-150 ${
            isHydrated
              ? "bg-slate-900 border-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              : "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed"
          }`}
        >
          {isHydrated ? "Secure Seat" : "Locking Flight Rates..."}
        </button>
      </div>
    </div>
  );
}
