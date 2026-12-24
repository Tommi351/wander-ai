"use client";

import { useEffect, useState } from "react";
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

interface ActivityCardProps {
  tripId: string;
  item: ActivityItem;
}

export const ActivityCard = ({
  tripId,
  item: initialItem,
}: ActivityCardProps) => {
  const [item, setItem] = useState<ActivityItem>(initialItem);
  const isHydrated = item.source === "API_HYDRATED";

  useEffect(() => {
    if (item.source === "API_HYDRATED") return;
    if (!tripId || tripId === "undefined") {
      console.error(
        `❌ ActivityCard Execution Blocked: Invalid Trip ID [${tripId}]`,
      );
      return;
    }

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
          (i) => i.id === item.id && item.type === "activity",
        );

        // 🌟 SUCCESS BREAKOUT PATH: Break interval loop if ID reads API_HYDRATED
        if (freshData && freshData.source === "API_HYDRATED") {
          console.log(
            `🎉 Card Hydrator SUCCESS [${item.id}]: Precise ID match secured.`,
          );
          setItem(freshData as ActivityItem);
          clearInterval(pollingInterval);
          return;
        }

        // Structural FailsafeMatch stuff
        const structuralFailsafeMatch = allTimelineItems?.find(
          (i) =>
            i.type === "activity" &&
            i.source === "API_HYDRATED" &&
            i.title === item.title,
        );

        if (structuralFailsafeMatch) {
          console.log(
            `🛡️ Card Hydrator FAILSAFE [${item.id}]: Direct ID failed, but structural fallback succeeded! Breaking loop.`,
          );
          setItem(structuralFailsafeMatch as ActivityItem);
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

    return () => clearInterval(pollingInterval);
  }, [item.id, item.source, item.type, item.title, tripId]);

  // 🧱 DYNAMIC VISUAL BADGING THEMES PANEL MATRIX
  const getCategoryTheme = (category: string) => {
    switch (category) {
      case "Culinary":
        return {
          text: "🥞 Culinary Experience",
          color: "bg-orange-50 text-orange-700 border-orange-200/60",
        };
      case "Nightlife":
        return {
          text: "🪩 Nightlife & Drinks",
          color: "bg-indigo-50 text-indigo-700 border-indigo-200/60",
        };
      case "Shopping":
        return {
          text: "🛍️ Retail Shopping",
          color: "bg-pink-50 text-pink-700 border-pink-200/60",
        };
      case "Culture":
        return {
          text: "🏛️ Cultural Landmark",
          color: "bg-purple-50 text-purple-700 border-purple-200/60",
        };
      case "Adventure":
        return {
          text: "🧗 High Action Adventure",
          color: "bg-cyan-50 text-cyan-700 border-cyan-200/60",
        };
      case "Transit":
        return {
          text: "🚇 Local Transit Route",
          color: "bg-blue-50 text-blue-700 border-blue-200/60",
        };
      default:
        return {
          text: "📍 Local Sightseeing",
          color: "bg-slate-50 text-slate-700 border-slate-200/80",
        };
    }
  };

  const currentTheme = getCategoryTheme(item.category);

  return (
    <div
      className={`w-full max-w-4xl mx-auto bg-white border rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all duration-300 flex flex-col sm:flex-row gap-6 ${
        isHydrated
          ? "border-emerald-200 bg-emerald-50/10"
          : "border-slate-200/80"
      }`}
    >
      {/* 🖼️ Media Thumbnail Container Lane */}
      <div className="relative w-full sm:w-40 h-48 sm:h-40 bg-slate-100 rounded-xl overflow-hidden shrink-0 border border-slate-100/60 shadow-xs">
        {item.photoUrl ? (
          <Image
            src={item.photoUrl}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
            unoptimized
            width={160}
            height={160}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 bg-slate-50 gap-1.5">
            <Compass
              className={`h-6 w-6 ${!isHydrated && "animate-spin duration-3000"}`}
            />
            <span className="text-[8px] font-black uppercase tracking-wider text-slate-400">
              {isHydrated ? "No Media Found" : "Scraping Foursquare"}
            </span>
          </div>
        )}

        {/* Absolute Sourced Track Overlay Badging */}
        <div className="absolute top-2 left-2">
          <span
            className={`inline-block text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded shadow-xs ${
              isHydrated
                ? "bg-emerald-600 text-white"
                : "bg-amber-500 text-white animate-pulse"
            }`}
          >
            {isHydrated ? "Live Verified" : "AI Placeholder"}
          </span>
        </div>
      </div>

      {/* Main Content Layout Workspace Panel */}
      <div className="flex-1 w-full flex flex-col justify-between min-w-0 sm:pl-2">
        <div className="w-full">
          {/* Header Metric Line Row */}
          <div className="flex flex-row items-center justify-between gap-x-2 gap-y-1 mb-1.5 w-full">
            <span
              className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 border rounded-md ${currentTheme.color}`}
            >
              {currentTheme.text}
            </span>

            {/* Foursquare Live Rating Badge */}
            {isHydrated && item.rating && (
              <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/60 text-amber-800 font-extrabold text-[10px] px-1.5 py-0.5 rounded-md shrink-0">
                <Star className="h-2.5 w-2.5 fill-current text-amber-500" />{" "}
                {Number(item.rating).toFixed(1)} / 10
              </div>
            )}
          </div>

          {/* Activity Name Title */}
          <h4 className="text-lg font-black text-slate-800 tracking-tight leading-snug w-full block">
            {item.title}
          </h4>

          {/* Time & Duration Sub-Metadata Ribbon Line */}
          <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 font-bold tracking-tight">
            <span className="flex items-center gap-1 text-slate-600 bg-slate-50 border border-slate-100 rounded-md px-1.5 py-0.5">
              <Clock className="h-3 w-3 text-slate-400" /> {item.time}
            </span>
            <span className="bullet">•</span>
            <span>⏱️ Expected Duration: {item.duration || "2 Hours"}</span>
          </div>

          {/* Geocodable Location Vector */}
          <div className="flex items-start space-x-1.5 mt-2.5 w-full min-w-0">
            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 font-medium leading-relaxed whitespace-pre-line wrap-break-word flex-1 w-full">
              {item.location?.address ||
                "Resolving Foursquare coordinate address fields..."}
            </p>
          </div>
        </div>

        {/* Action and Timing Meta Control Row Footer */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-5 pt-3 border-t border-slate-100 w-full">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold tracking-tight bg-slate-50/50 border border-slate-100 rounded-md px-2 py-1">
            <ShieldCheck
              className={`h-3.5 w-3.5 ${isHydrated ? "text-emerald-600" : "text-slate-300"}`}
            />
            <span>
              {isHydrated
                ? "Foursquare Places Core Verified"
                : "Awaiting Background Mapping Gate"}
            </span>
          </div>

          {/* Financial cost tracking block */}
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-5">
            <div className="text-left sm:text-right">
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Group Cost
              </span>
              <span className="text-xl font-black text-slate-900 tracking-tight block leading-none">
                {item.cost === 0
                  ? "FREE ENTRY"
                  : `$${Math.round(item.cost).toLocaleString()}`}
              </span>
            </div>

            <a
              href={item.bookingUrl || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-[10px] font-bold px-4 py-2 rounded-lg border transition-all duration-150 shrink-0 flex items-center gap-1 ${
                isHydrated && item.bookingUrl
                  ? "bg-slate-900 border-slate-900 text-white hover:bg-slate-800 cursor-pointer shadow-xs active:scale-98"
                  : "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed pointer-events-none"
              }`}
            >
              {isHydrated && item.bookingUrl ? (
                <>
                  Visit Venue <ExternalLink className="h-3 w-3" />
                </>
              ) : (
                "No Venue Website"
              )}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityCard;
