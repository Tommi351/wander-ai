"use client";

import { useEffect, useState } from "react";
import { HotelItem } from "@/lib/validations";
import { getTripStatus } from "@/lib/queries/trip.queries";
import { Hotel, Star, MessageSquare } from "lucide-react";
import Image from "next/image";

interface HotelCardProps {
  tripId: string;
  item: HotelItem;
}
const HotelCard = ({ tripId, item: initialItem }: HotelCardProps) => {
  const [item, setItem] = useState<HotelItem>(initialItem);
  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    // 🛡️ Circuit Breaker: If the item arrived pre-hydrated, terminate the polling sequence instantly
    if (item.source === "API_HYDRATED") return;

    // 🛡️ Guard Rail 2: CRITICAL! Block execution immediately if tripId is invalid or undefined!
    // This completely stops your code from making invalid database queries.
    if (!tripId || tripId === "undefined") {
      console.error(
        `❌ HotelCard Execution Blocked: Received invalid Trip ID token [${tripId}]`,
      );
      return;
    }

    // 🔄 Poll your database status endpoint every 3 seconds to watch for the background worker's write
    const pollingInterval = setInterval(async () => {
      try {
        // Get dynamic itinerary
        const dynamicItinerary = await getTripStatus(tripId);

        if (!dynamicItinerary) return;

        // Flatten down timeline items safely using your typed schema contracts
        const allTimelineItems = dynamicItinerary?.itinerary?.timeline.flatMap(
          (day) => day.items,
        );

        // Primary Target Finder: Attempt to match by unique tracking token ID
        const freshData = allTimelineItems?.find(
          (i) => i.id === item.id && item.type === "accommodation",
        );

        // 🌟 SUCCESS BREAKOUT PATH: Break interval loop if ID reads API_HYDRATED
        if (freshData && freshData.source === "API_HYDRATED") {
          console.log(
            `🎉 Card Hydrator SUCCESS [${item.id}]: Precise ID match secured.`,
          );
          setItem(freshData as HotelItem);
          clearInterval(pollingInterval);
          return;
        }

        // Structural FailsafeMatch stuff
        const structuralFailsafeMatch = allTimelineItems?.find(
          (i) =>
            i.type === "accommodation" &&
            i.source === "API_HYDRATED" &&
            i.title === item.title,
        );

        if (structuralFailsafeMatch) {
          console.log(
            `🛡️ Card Hydrator FAILSAFE [${item.id}]: Direct ID failed, but structural fallback succeeded! Breaking loop.`,
          );
          setItem(structuralFailsafeMatch as HotelItem);
          clearInterval(pollingInterval);
          return;
        }

        if (
          dynamicItinerary.status === "COMPLETED" ||
          dynamicItinerary.status === "FAILED"
        ) {
          clearInterval(pollingInterval);
        }
      } catch (err) {
        console.error(`Failed background sync for item ${item.id}:`, err);
      }
    }, 3000);

    return () => clearInterval(pollingInterval);
  }, [item.id, item.type, item.source, item.title, tripId]);
  return (
    <div className="flex-1 w-full flex flex-col justify-between min-w-0 sm:pl-2">
      <div className="w-full">
        {/* Header Metric Line Row */}
        <div className="flex flex-row items-center justify-between gap-x-2 gap-y-1 mb-1.5 w-full">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
            <Hotel className="h-3 w-3 text-slate-400" /> Accommodation Anchor
          </span>

          {/* Dynamic Rating Stars render row */}
          {isHydrated && item.propertyClass && (
            <div className="flex items-center text-amber-400 shrink-0">
              {Array.from({ length: Math.min(item.propertyClass, 5) }).map(
                (_, i) => (
                  <Star key={i} className="h-3 w-3 fill-current" />
                ),
              )}
            </div>
          )}
        </div>

        {/* Hotel Name Title Container */}
        <h4 className="text-lg font-black text-slate-800 tracking-tight leading-snug w-full block">
          {item.title}
        </h4>

        {/* Location Vector Layout */}
        <div className="flex items-start space-x-1.5 mt-2 w-full min-w-0">
          <span className="text-xs shrink-0 mt-0.5">📍</span>
          {/* 🚀 FLEX-GROW RADICAL EXPANSION: Ensure text stretches out across the entire center layout grid */}
          <p className="text-xs text-slate-500 font-medium leading-relaxed whitespace-pre-line wrap-break-word flex-1 w-full">
            {item.location?.address || "Address parsing allocation active..."}
          </p>
        </div>

        {/* Dynamic Review Sub-Module Tracker Section */}
        {isHydrated && item.reviewScore !== null && (
          <div className="flex items-center gap-2 mt-3 bg-slate-50 border border-slate-100 rounded-lg p-1.5 w-fit">
            <div className="bg-emerald-600 text-white font-black text-xs px-1.5 py-0.5 rounded shadow-xs">
              {item.reviewScore.toFixed(1)}
            </div>
            <div className="text-[10px] font-bold text-slate-700">
              {item.reviewScoreWord || "Excellent"}
            </div>
            <div className="text-[9px] text-slate-400 flex items-center gap-0.5 font-medium">
              <MessageSquare className="h-2.5 w-2.5" /> (
              {item.reviewCount?.toLocaleString()} reviews)
            </div>
          </div>
        )}
      </div>

      {/* Action and Timing Meta Control Row Footer */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-5 pt-3 border-t border-slate-100 w-full">
        <div className="flex gap-2">
          <span className="text-[10px] bg-slate-50 border border-slate-100/80 text-slate-600 px-2.5 py-1 rounded-md font-bold tracking-tight">
            {item.nights} Night(s)
          </span>
          <span className="text-[10px] bg-slate-50 border border-slate-100/80 text-slate-600 px-2.5 py-1 rounded-md font-bold tracking-tight">
            Out: {item.checkOut || "11:00 AM"}
          </span>
        </div>

        {/* Financial cost tracking block */}
        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-4">
          <div className="text-left sm:text-right">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              Total Stay Cost
            </span>
            <span className="text-xl font-black text-slate-900 tracking-tight block leading-none">
              {item.cost === 0 ? "FREE" : `$${item.cost.toLocaleString()}`}
            </span>
          </div>

          <button
            disabled={!isHydrated}
            className={`text-[10px] font-bold px-4 py-2 rounded-lg border transition-all duration-150 shrink-0 ${
              isHydrated
                ? "bg-slate-900 border-slate-900 text-white hover:bg-slate-800 cursor-pointer shadow-xs active:scale-98"
                : "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed"
            }`}
          >
            {isHydrated ? "Select Room" : "Locking Rates..."}
          </button>
        </div>
      </div>
    </div>
  );
};

export default HotelCard;
