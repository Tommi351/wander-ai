// components/planner/OriginForm.tsx
"use client";

import { PlannerSubmission, PlannerUIEvent } from "@/types/global";
import { useState } from "react";
import { resolveStringToIataCode } from "@/lib/travel/utils";

interface OriginFormProps {
  data: PlannerSubmission;
  onSubmit: (event: PlannerUIEvent) => void;
}

// 🌟 THE FIX SECTION 1: Map your text targets to explicit, pre-verified tokens immediately!
const POPULAR_HUBS = [
  { display: "New York (JFK)", code: "JFK" },
  { display: "London (LHR)", code: "LHR" },
  { display: "Los Angeles (LAX)", code: "LAX" },
  { display: "Chicago (ORD)", code: "ORD" },
];

export function OriginForm({ data, onSubmit }: OriginFormProps) {
  // City State: Tracks user input for origin of travel
  const [city, setCity] = useState(data.tripData.origin ?? "");

  // Error STATE: Tracks validation alerts dynamically!
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorAlert(null); // Reset alert boundary
    if (!city.trim()) return;

    // Run your clean local look-up engine
    const cleanOrigin = resolveStringToIataCode(city.trim());

    // 🛡️ THE SECURITY GUARD GATED PATHWAY:
    // If the helper returns null, stop execution and notify the user!
    if (!cleanOrigin) {
      setErrorAlert(
        `"⚠️ We couldn't recognize "${city}". Please enter a major city or airport code (e.g. Chicago, LAX).`,
      );
      return;
    }

    onSubmit({
      type: "origin",
      value: cleanOrigin, // Saves "JFK" or "ORD" directly to your Neon database row cell!
    });
  };

  return (
    <div className="w-full space-y-3 p-1">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            if (errorAlert) setErrorAlert(null); // Clear errors when typing clears
          }}
          placeholder="Enter city or airport code..."
          className={`flex-1 px-3 py-2.5 text-sm border rounded-xl bg-slate-50 focus:bg-white focus:outline-none transition-colors ${
            errorAlert
              ? "border-red-500 focus:border-red-500"
              : "border-slate-200 focus:border-blue-500"
          }`}
        />
        <button
          type="submit"
          disabled={!city.trim()}
          className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
        >
          Next
        </button>
      </form>

      {/* 🌟 DYNAMIC ERROR PRESENTATION ROW */}
      {errorAlert && (
        <p className="text-xs font-semibold text-red-500 bg-red-50 border border-red-100 p-2.5 rounded-xl animate-fade-in">
          {errorAlert}
        </p>
      )}

      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Popular Starting Hubs
        </p>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_HUBS.map((hub) => (
            <button
              key={hub.code}
              type="button"
              onClick={() => {
                onSubmit({
                  type: "origin",
                  value: hub.code,
                });
              }}
              className="text-xs bg-slate-100 border border-slate-200/60 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              🛫 {hub.display}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default OriginForm;
