import { TripPlanningState } from "@/types/global";
import { differenceInDays } from "../utils";
import { BudgetTier, type Trip } from "../generated/prisma";

export const toTripPlanningState = (trip: Trip | null): TripPlanningState => {
  const PLANNER_BUDGET_TIER_MAP: Record<
    BudgetTier,
    "budget" | "mid-range" | "luxury"
  > = {
    [BudgetTier.BUDGET]: "budget",
    [BudgetTier.MID_RANGE]: "mid-range",
    [BudgetTier.LUXURY]: "luxury",
  };

  if (!trip) {
    return {
      tripData: {
        origin: null,
        destination: null,
        dates: null,
        travelers: null,
        duration: null,
        budgetTier: null,
        interests: [],
      },

      travelPreferences: null,

      complete: false,
    };
  }

  // 🛡️ Format helper: Convert Prisma DateTime objects back to pristine YYYY-MM-DD strings for the AI!
  const formatDateString = (date: Date | null) => {
    if (!date) return null;
    return date.toISOString().split("T")[0]; // Extracts exactly "YYYY-MM-DD" safely
  };

  return {
    tripData: {
      origin: trip.origin,

      destination: trip.destination,

      dates:
        trip.startDate || trip.endDate
          ? {
              startDate: formatDateString(trip.startDate),
              endDate: formatDateString(trip.endDate),
            }
          : null,

      travelers: trip.travelers,

      duration:
        trip.startDate && trip.endDate
          ? differenceInDays(trip.endDate, trip.startDate)
          : null,

      budgetTier: trip.budgetTier
        ? PLANNER_BUDGET_TIER_MAP[trip.budgetTier]
        : null,

      interests: trip.interests,
    },

    travelPreferences: null,

    complete: trip.status === "COMPLETED",
  };
};
