"use client";

import { PlannerSubmission, PlannerUIEvent } from "@/types/global";
import { useState } from "react";
import { resolveStringToCityCode } from "@/lib/travel/utils";

interface DestinationFormProps {
  data: PlannerSubmission;
  onSubmit: (event: PlannerUIEvent) => void;
}

const TRENDING_PLACES = [
  { display: "Tokyo, Japan", mainCity: "Tokyo" },
  { display: "Paris, France", mainCity: "Paris" },
  { display: "Rome, Italy", mainCity: "Rome" },
  { display: "Bali, Indonesia", mainCity: "Bali" },
];

export function DestinationForm({ data, onSubmit }: DestinationFormProps) {
  // Destination State: Tracks user input for travel destination
  const [destination, setDestination] = useState(
    data.tripData.destination ?? "",
  );

  // Error STATE: Tracks validation alerts dynamically!
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorAlert(null); // Reset alert boundary
    if (!destination.trim()) return;

    // Run your clean local look-up engine
    const cleanDestination = resolveStringToCityCode(destination.trim());

    // 🛡️ THE SECURITY GUARD GATED PATHWAY:
    // If the helper returns null, stop execution and notify the user!
    if (!cleanDestination) {
      setErrorAlert(
        `"⚠️ We couldn't recognize "${destination}". Please enter a major city or airport code (e.g. Chicago, LAX).`,
      );
      return;
    }

    onSubmit({ type: "destination", value: cleanDestination });
  };

  return (
    /* PLACE 1: Outer layout container (needs a vertical column flow and subtle spacing gap) */
    <div className="flex flex-col gap-2">
      {/* Search Input Input Row Form */}
      <form onSubmit={handleSubmit} className="flex gap-2 w-full">
        {/* PLACE 2: The Destination Input field (Think: light background, smooth focus borders, clean rounding) */}
        <input
          type="text"
          value={destination}
          onChange={(e) => {
            setDestination(e.target.value);
            if (errorAlert) setErrorAlert(null); // Surgically clear alerts on next user typing keystroke
          }}
          placeholder="Where is your dream destination?"
          className={`flex-1 px-3 py-2.5 text-sm border rounded-xl bg-slate-50 focus:bg-white focus:outline-none transition-colors ${
            errorAlert
              ? "border-red-500 focus:border-red-500 bg-red-50/10"
              : "border-slate-200 focus:border-blue-500"
          }`}
        />

        {/* PLACE 3: The Submit Action Button (Think: dark or distinct accent fill color, disabled state checks matching height) */}
        <button
          type="submit"
          disabled={!destination.trim()}
          className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
        >
          Explore
        </button>
      </form>

      {/* 🌟 DYNAMIC ERROR PRESENTATION ROW */}
      {errorAlert && (
        <p className="text-xs font-semibold text-red-500 bg-red-50 border border-red-100 p-2.5 rounded-xl animate-fade-in">
          {errorAlert}
        </p>
      )}

      {/* Recommended Suggestion Layer */}
      <div className="flex flex-col gap-2">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Trending Destinations
        </label>

        {/* PLACE 4: The Trending Suggestions Grid Layout (Turn this container into a 2-column grid layout with spacing) */}
        <div className="grid grid-cols-2 gap-2">
          {TRENDING_PLACES.map((place) => (
            <button
              key={place.mainCity}
              type="button"
              onClick={() => {
                onSubmit({
                  type: "destination",
                  value: place.mainCity,
                });
              }}
              className="p-3 text-left border border-slate-200 bg-white rounded-xl hover:border-blue-400 hover:bg-blue-50/30 transition-all font-medium text-sm text-slate-700 cursor-pointer"
            >
              📍 {place.display}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DestinationForm;
