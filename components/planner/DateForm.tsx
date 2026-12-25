// components/planner/DateForm.tsx
"use client";

import React, { useState } from "react";
import { PlannerSubmission, PlannerUIEvent } from "@/types/global";

interface DateFormProps {
  data: PlannerSubmission;
  onSubmit: (event: PlannerUIEvent) => void;
}

export function DateForm({ data, onSubmit }: DateFormProps) {
  // Read any pre-existing dates from our global state payload to ensure seamless state hydration
  const [startDate, setStartDate] = useState(
    data.tripData.dates?.startDate ?? "",
  );
  const [endDate, setEndDate] = useState(data.tripData.dates?.endDate ?? "");
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  // 🛡️ Get tomorrow's date string in YYYY-MM-DD formatting to act as our native minimum calendar gate
  const tomorrow = new Date();

  // 2. Add 1 to the current day of the month
  tomorrow.setDate(tomorrow.getDate() + 1);

  const tomorrowString = tomorrow.toISOString().split("T")[0];

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorAlert(null);

    if (!startDate || !endDate) {
      setErrorAlert(
        "⚠️ Both departure and return calendar dates are required fields.",
      );
      return;
    }

    const checkIn = new Date(startDate);
    const checkOut = new Date(endDate);

    // 🛡️ FRONTEND GATE 1: Protect against complete backwards date paradox errors
    if (checkOut <= checkIn) {
      setErrorAlert(
        "⚠️ Paradox Alert: Your checkout date cannot be scheduled before or on your departure day.",
      );
      return;
    }

    // 🛡️ FRONTEND GATE 2: Enforce the Duffel International Seating Lockout Rule natively!
    const today = new Date();
    const dayDifference = Math.ceil(
      (checkIn.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (dayDifference < 7) {
      setErrorAlert(
        "⚠️ Live Supplier Lock: Global premium flight rate calculations require a minimum advanced booking horizon of 7 days. Please advance your trip dates further into the future to verify live pricing.",
      );
      return;
    }

    // Pass the clean parameters directly down the Structured UI Action path
    onSubmit({
      type: "dates",
      value: { startDate, endDate },
    });
  };

  return (
    <div className="w-full bg-white border border-slate-100 rounded-2xl p-4 shadow-xs space-y-4 max-w-sm animate-fade-in">
      <div className="border-b border-slate-50 pb-2 flex items-center space-x-2">
        <span className="text-base">📅</span>
        <h4 className="text-xs font-black text-slate-800 tracking-tight uppercase">
          Select Travel Window Boundaries
        </h4>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-2 gap-2.5">
          {/* Departure Input Grid */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Departure
            </label>
            <input
              type="date"
              min={tomorrowString}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (errorAlert) setErrorAlert(null);
              }}
              className={`w-full px-3 py-2 text-xs font-semibold font-mono border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:border-blue-500 transition-all ${
                errorAlert
                  ? "border-red-400 focus:ring-red-400"
                  : "border-slate-200 focus:ring-blue-100"
              }`}
            />
          </div>

          {/* Return Input Grid */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Return
            </label>
            <input
              type="date"
              min={startDate || tomorrowString}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                if (errorAlert) setErrorAlert(null);
              }}
              className={`w-full px-3 py-2 text-xs font-semibold font-mono border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:border-blue-500 transition-all ${
                errorAlert
                  ? "border-red-400 focus:ring-red-400"
                  : "border-slate-200 focus:ring-blue-100"
              }`}
            />
          </div>
        </div>

        {/* 🚨 DYNAMIC BANNER WARNING EXECUTOR */}
        {errorAlert && (
          <p className="text-[11px] leading-relaxed font-semibold text-red-500 bg-red-50/60 border border-red-100 p-2.5 rounded-xl animate-shake">
            {errorAlert}
          </p>
        )}

        <button
          type="submit"
          disabled={!startDate || !endDate}
          className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-50 disabled:text-slate-400 text-white text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center space-x-1"
        >
          <span>Confirm Selection window</span>
          <span className="text-[10px] tracking-widest text-slate-400 font-mono">
            ➔
          </span>
        </button>
      </form>
    </div>
  );
}

export default DateForm;
