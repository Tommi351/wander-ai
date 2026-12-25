"use client";

import { ItineraryDay } from "@/lib/validations";
import TimelineDayCard from "@/components/itinerary/TimelineDayCard";

type Props = {
  timeline: ItineraryDay[];
  tripId: string;
};

const TimelineDayList = ({ timeline, tripId }: Props) => {
  return (
    <div className="space-y-8">
      {timeline.map((day) => (
        <TimelineDayCard key={day.dayNumber} day={day} tripId={tripId} />
      ))}
    </div>
  );
};

export default TimelineDayList;
