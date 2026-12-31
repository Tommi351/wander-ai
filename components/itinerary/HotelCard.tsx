"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { HotelItem } from "@/lib/validations";
import { getTripStatus } from "@/lib/queries/trip.queries";
import { Hotel, Star, MessageSquare } from "lucide-react";
import { resolveItemBookingUrl } from "@/lib/travel/booking.links";
import { updateItemBookingAction } from "@/lib/actions/booking.action";

interface HotelCardProps {
  tripId: string;
  item: HotelItem;
  destination?: string;
  travelers?: number;
}

const HotelCard = ({
  tripId,
  item: initialItem,
  destination,
  travelers,
}: HotelCardProps) => {
  const [polledItem, setPolledItem] = useState<HotelItem | null>(null);
  const [isBooked, setOptimisticBooked] = useOptimistic(initialItem.isBooked);
  const [isPending, startTransition] = useTransition();

  const item =
    polledItem && polledItem.id === initialItem.id ? polledItem : initialItem;

  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    if (item.source === "API_HYDRATED") return;

    if (!tripId || tripId === "undefined") {
      console.error(
        `❌ HotelCard Execution Blocked: Received invalid Trip ID token [${tripId}]`,
      );
      return;
    }

    let isCancelled = false;

    const pollingInterval = setInterval(async () => {
      try {
        const dynamicItinerary = await getTripStatus(tripId);
        if (isCancelled || !dynamicItinerary) return;

        const allTimelineItems = dynamicItinerary?.itinerary?.timeline.flatMap(
          (day) => day.items,
        );

        const freshData = allTimelineItems?.find(
          (i) => i.id === item.id && i.type === "accommodation",
        );

        if (freshData && freshData.source === "API_HYDRATED") {
          setPolledItem(freshData as HotelItem);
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

    return () => {
      isCancelled = true;
      clearInterval(pollingInterval);
    };
  }, [item.id, item.source, tripId]);

  const bookingLink = resolveItemBookingUrl(item, { destination, travelers });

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
      className={`flex-1 w-full flex flex-col justify-between min-w-0 sm:pl-2 rounded-xl transition-all duration-200 ${
        isBooked ? "bg-emerald-50/20" : ""
      }`}
    >
      <div className="w-full">
        {/* Header Metric Line Row */}
        <div className="flex flex-row items-center justify-between gap-x-2 gap-y-1 mb-1.5 w-full">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
            <Hotel className="h-3 w-3 text-slate-400" /> Accommodation Anchor
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {isBooked && (
              <span className="text-[9px] px-2 py-0.5 font-extrabold uppercase tracking-wider rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
                Booked ✓
              </span>
            )}

            {isHydrated && item.propertyClass && (
              <div className="flex items-center text-amber-400">
                {Array.from({ length: Math.min(item.propertyClass, 5) }).map(
                  (_, i) => (
                    <Star key={i} className="h-3 w-3 fill-current" />
                  ),
                )}
              </div>
            )}
          </div>
        </div>

        {/* Hotel Name Title Container */}
        <h4 className="text-lg font-black text-slate-800 tracking-tight leading-snug w-full block">
          {item.title}
        </h4>

        {/* Location Vector Layout */}
        <div className="flex items-start space-x-1.5 mt-2 w-full min-w-0">
          <span className="text-xs shrink-0 mt-0.5">📍</span>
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

      {/* Action and Timing Meta Control Footer: Clean 2-Row Split */}
      <div className="flex flex-col gap-2.5 mt-5 pt-3 border-t border-slate-100 w-full">
        {/* Row 1: Stay Duration Pills + Total Cost */}
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="flex flex-wrap gap-2">
            <span className="text-[10px] bg-slate-50 border border-slate-100/80 text-slate-600 px-2.5 py-1 rounded-md font-bold tracking-tight">
              {item.nights} Night(s)
            </span>
            <span className="text-[10px] bg-slate-50 border border-slate-100/80 text-slate-600 px-2.5 py-1 rounded-md font-bold tracking-tight">
              Out: {item.checkOut || "11:00 AM"}
            </span>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              Total Stay Cost
            </span>
            <span className="text-lg font-black text-slate-900 tracking-tight block leading-none">
              {item.cost === 0 ? "FREE" : `$${item.cost.toLocaleString()}`}
            </span>
          </div>
        </div>

        {/* Row 2: Booking Toggle + External Booking CTA */}
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            disabled={isPending}
            onClick={handleBookingToggle}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-lg border transition-all duration-150 shrink-0 cursor-pointer ${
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
            className="text-[11px] font-bold px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-900 text-white hover:bg-slate-800 transition-all duration-150 inline-flex items-center gap-1.5 shrink-0 shadow-xs"
          >
            <span>{bookingLink.label}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default HotelCard;
