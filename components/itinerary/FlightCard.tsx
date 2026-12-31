// components/itinerary/FlightCard.tsx
"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { FlightItem } from "@/lib/validations";
import { getTripStatus } from "@/lib/queries/trip.queries";
import { resolveItemBookingUrl } from "@/lib/travel/booking.links";
import { updateItemBookingAction } from "@/lib/actions/booking.action";

interface FlightCardProps {
  tripId: string;
  item: FlightItem;
  destination?: string;
  travelers?: number;
}

export function FlightCard({
  tripId,
  item: initialItem,
  destination,
  travelers,
}: FlightCardProps) {
  const [polledItem, setPolledItem] = useState<FlightItem | null>(null);
  const [isBooked, setOptimisticBooked] = useOptimistic(initialItem.isBooked);
  const [isPending, startTransition] = useTransition();

  const item =
    polledItem && polledItem.id === initialItem.id ? polledItem : initialItem;
  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    if (item.source === "API_HYDRATED") return;
    if (!tripId || tripId === "undefined") return;

    let isCancelled = false;

    const pollingInterval = setInterval(async () => {
      try {
        const dynamicItinerary = await getTripStatus(tripId);
        if (isCancelled || !dynamicItinerary) return;

        const allTimelineItems = dynamicItinerary.itinerary?.timeline.flatMap(
          (day) => day.items,
        );

        const freshData = allTimelineItems?.find(
          (i) => i.id === item.id && i.type === "flight",
        );

        if (freshData && freshData.source === "API_HYDRATED") {
          setPolledItem(freshData as FlightItem);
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
        console.error(`Failed background sync for flight ${item.id}:`, err);
      }
    }, 3000);

    return () => {
      isCancelled = true;
      clearInterval(pollingInterval);
    };
  }, [item.id, item.source, tripId]);

  const bookingLink = resolveItemBookingUrl(item, { destination, travelers });
  const isMultiSegment = Boolean(item.flightNumber?.includes("/"));

  const handleBookingToggle = () => {
    const nextBooked = !isBooked;
    startTransition(async () => {
      setOptimisticBooked(nextBooked);
      try {
        const res = await updateItemBookingAction({
          tripId,
          itemId: item.id,
          isBooked: nextBooked,
        });
        if (!res.success) {
          setOptimisticBooked(!nextBooked);
        }
      } catch (error) {
        console.error("Network error updating booking status: ", error);
      }
    });
  };

  return (
    <div
      className={`w-full bg-white border rounded-xl p-4 shadow-xs transition-all duration-200 ${
        isBooked
          ? "border-emerald-200 bg-emerald-50/20"
          : "border-slate-100 hover:border-slate-200"
      }`}
    >
      {/* Top Carrier Banner Row */}
      <div className="flex items-center justify-between border-b border-slate-50 pb-3 mb-3">
        <div className="flex items-center space-x-2">
          <span className="text-lg">✈️</span>
          <div>
            <h5 className="text-xs font-bold text-slate-800 tracking-tight">
              {item.airline || item.title || "Provisional Air Transit"}
            </h5>
            <p className="text-[10px] font-semibold text-slate-400 font-mono mt-0.5">
              {item.flightNumber || "Scheduled Flight"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isBooked && (
            <span className="text-[9px] px-2 py-0.5 font-extrabold uppercase tracking-wider rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
              Booked ✓
            </span>
          )}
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
      </div>

      {/* Middle Route Geometries */}
      <div className="grid grid-cols-3 items-center gap-2 py-1">
        <div className="text-left">
          <span className="text-xs font-black text-slate-800 tracking-tight block uppercase">
            {item.departureAirport || "Origin"}
          </span>
          <span className="text-[10px] text-slate-400 font-medium font-mono mt-0.5 block">
            {item.departureTime
              ? new Date(item.departureTime).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })
              : item.time || "Provisional"}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center relative">
          <div className="w-full h-px border-t border-dashed border-slate-200 absolute top-1/2 left-0 transform -translate-y-1/2 z-0" />
          <div className="bg-white px-2 relative z-10 text-[9px] font-extrabold text-slate-400 tracking-widest">
            {isHydrated
              ? isMultiSegment
                ? "CONNECTING"
                : "DIRECT"
              : "ROUTING"}
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs font-black text-slate-800 tracking-tight block uppercase">
            {item.arrivalAirport || "Destination"}
          </span>
          <span className="text-[10px] text-slate-400 font-medium font-mono mt-0.5 block">
            {item.arrivalTime
              ? new Date(item.arrivalTime).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })
              : "Scheduled"}
          </span>
        </div>
      </div>

      {/* Bottom Cost and Phase 9 Booking Actions */}
      <div className="flex items-center justify-between border-t border-slate-50 pt-3 mt-3 gap-2">
        <div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
            Est. Cost
          </span>
          <span className="text-sm font-black text-emerald-600 mt-0.5 block">
            {item.cost === 0 ? "FREE" : `$${item.cost}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBookingToggle}
            disabled={isPending}
            className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-all duration-150 cursor-pointer ${
              isBooked
                ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {isBooked ? "Booked ✓" : "Mark Booked"}
          </button>

          <a
            href={bookingLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] font-bold px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-900 text-white hover:bg-slate-800 transition-all duration-150 inline-flex items-center gap-1"
          >
            <span>{bookingLink.label}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
}
