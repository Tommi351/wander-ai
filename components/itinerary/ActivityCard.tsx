"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { ActivityItem } from "@/lib/validations";
import { getTripStatus } from "@/lib/queries/trip.queries";
import {
  MapPin,
  Clock,
  Star,
  ExternalLink,
  ShieldCheck,
  Compass,
} from "lucide-react";
import Image from "next/image";
import { resolveItemBookingUrl } from "@/lib/travel/booking.links";
import { updateItemBookingAction } from "@/lib/actions/booking.action";

interface ActivityCardProps {
  tripId: string;
  item: ActivityItem;
  destination?: string;
  travelers?: number;
}

export const ActivityCard = ({
  tripId,
  item: initialItem,
  destination,
  travelers,
}: ActivityCardProps) => {
  const [polledItem, setPolledItem] = useState<ActivityItem | null>(null);
  const [isBooked, setOptimisticBooked] = useOptimistic(initialItem.isBooked);
  const [isPending, startTransition] = useTransition();

  const item =
    polledItem && polledItem.id === initialItem.id ? polledItem : initialItem;

  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    if (item.source === "API_HYDRATED") return;
    if (!tripId || tripId === "undefined") {
      console.error(
        `❌ ActivityCard Execution Blocked: Invalid Trip ID [${tripId}]`,
      );
      return;
    }

    let isCancelled = false;

    const pollingInterval = setInterval(async () => {
      try {
        const dynamicItinerary = await getTripStatus(tripId);
        if (isCancelled || !dynamicItinerary) return;

        const allTimelineItems = dynamicItinerary.itinerary?.timeline.flatMap(
          (day) => day.items,
        );

        const freshData = allTimelineItems?.find(
          (i) => i.id === item.id && i.type === "activity",
        );

        if (freshData && freshData.source === "API_HYDRATED") {
          setPolledItem(freshData as ActivityItem);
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
          `Failed background sync loop execution for activity ${item.id}:`,
          err,
        );
      }
    }, 4000);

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

  const getCategoryTheme = (category: string) => {
    switch (category) {
      case "Culinary":
        return {
          text: "🥞 Culinary",
          color: "bg-orange-50 text-orange-700 border-orange-200/60",
        };
      case "Nightlife":
        return {
          text: "🪩 Nightlife",
          color: "bg-indigo-50 text-indigo-700 border-indigo-200/60",
        };
      case "Shopping":
        return {
          text: "🛍️ Shopping",
          color: "bg-pink-50 text-pink-700 border-pink-200/60",
        };
      case "Culture":
        return {
          text: "🏛️ Culture",
          color: "bg-purple-50 text-purple-700 border-purple-200/60",
        };
      case "Adventure":
        return {
          text: "🧗 Adventure",
          color: "bg-cyan-50 text-cyan-700 border-cyan-200/60",
        };
      case "Transit":
        return {
          text: "🚇 Transit",
          color: "bg-blue-50 text-blue-700 border-blue-200/60",
        };
      default:
        return {
          text: "📍 Sightseeing",
          color: "bg-slate-50 text-slate-700 border-slate-200/80",
        };
    }
  };

  const currentTheme = getCategoryTheme(item.category);

  return (
    <div
      className={`w-full bg-white border rounded-2xl p-4 shadow-xs hover:shadow-sm transition-all duration-300 flex flex-col gap-3.5 ${
        isBooked
          ? "border-emerald-300 bg-emerald-50/20"
          : isHydrated
            ? "border-emerald-200/80"
            : "border-slate-200/80"
      }`}
    >
      {/* Top Section: Compact Media + Core Info */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative w-full sm:w-28 h-36 sm:h-28 bg-slate-100 rounded-xl overflow-hidden shrink-0 border border-slate-100">
          {item.photoUrl ? (
            <Image
              src={item.photoUrl}
              alt={item.title}
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
              unoptimized
              width={112}
              height={112}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 bg-slate-50 gap-1 p-2 text-center">
              <Compass
                className={`h-5 w-5 ${!isHydrated && "animate-spin duration-3000"}`}
              />
              <span className="text-[8px] font-black uppercase tracking-wider text-slate-400">
                {isHydrated ? "No Media" : "Loading"}
              </span>
            </div>
          )}

          <div className="absolute top-1.5 left-1.5">
            <span
              className={`inline-block text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded shadow-xs ${
                isHydrated
                  ? "bg-emerald-600 text-white"
                  : "bg-amber-500 text-white animate-pulse"
              }`}
            >
              {isHydrated ? "Verified" : "AI Draft"}
            </span>
          </div>
        </div>

        {/* Details Column */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            {/* Badges Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
              <span
                className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 border rounded-md ${currentTheme.color}`}
              >
                {currentTheme.text}
              </span>

              <div className="flex items-center gap-1.5">
                {isBooked && (
                  <span className="text-[9px] px-2 py-0.5 font-extrabold uppercase tracking-wider rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Booked ✓
                  </span>
                )}

                {isHydrated && item.rating && (
                  <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/60 text-amber-800 font-extrabold text-[10px] px-1.5 py-0.5 rounded-md">
                    <Star className="h-2.5 w-2.5 fill-current text-amber-500" />
                    {Number(item.rating).toFixed(1)}
                  </div>
                )}
              </div>
            </div>

            <h4 className="text-base font-black text-slate-800 tracking-tight leading-snug">
              {item.title}
            </h4>

            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-slate-500 font-semibold">
              <span className="inline-flex items-center gap-1 text-slate-700 bg-slate-50 border border-slate-100 rounded-md px-1.5 py-0.5">
                <Clock className="h-3 w-3 text-slate-400" /> {item.time}
              </span>
              <span>• {item.duration || "2 Hours"}</span>
            </div>
          </div>

          <div className="flex items-start gap-1.5 mt-2">
            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 font-medium leading-relaxed wrap-break-word">
              {item.location?.address ||
                "Resolving Foursquare coordinate address..."}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Footer: Clean 2-Row Split so Buttons Never Squish */}
      <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold bg-slate-50 border border-slate-100 rounded-md px-2 py-1">
            <ShieldCheck
              className={`h-3.5 w-3.5 shrink-0 ${isHydrated ? "text-emerald-600" : "text-slate-300"}`}
            />
            <span>
              {isHydrated ? "Foursquare Verified" : "Pending Verification"}
            </span>
          </div>

          <div className="text-right">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              Est. Cost
            </span>
            <span className="text-base font-black text-slate-900 leading-none">
              {item.cost === 0
                ? "FREE ENTRY"
                : `$${Math.round(item.cost).toLocaleString()}`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={handleBookingToggle}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-lg border transition-all duration-150 cursor-pointer ${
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
            className="text-[11px] font-bold px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-900 text-white hover:bg-slate-800 transition-all duration-150 inline-flex items-center gap-1.5 shadow-xs"
          >
            <span>{bookingLink.label}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default ActivityCard;
