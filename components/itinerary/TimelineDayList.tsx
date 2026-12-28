"use client";

import { ItineraryDay } from "@/lib/validations";
import TimelineDayCard from "@/components/itinerary/TimelineDayCard";

type Props = {
  timeline: ItineraryDay[];
  tripId: string;
  destination?: string;
  travelers?: number;
};

const TimelineDayList = ({
  timeline,
  tripId,
  destination,
  travelers,
}: Props) => {
  return (
    <div className="space-y-8">
      {timeline.map((day) => (
        <TimelineDayCard
          key={day.dayNumber}
          day={day}
          tripId={tripId}
          destination={destination}
          travelers={travelers}
        />
      ))}
    </div>
  );
};

export default TimelineDayList;
