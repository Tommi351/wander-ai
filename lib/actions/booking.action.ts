"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/lib/generated/prisma/client";
import { requireUser } from "@/auth";
import { prisma } from "@/lib/db";
import { CanonicalItinerarySchema } from "../validations";

export const updateItemBookingAction = async ({
  tripId,
  itemId,
  isBooked,
  confirmationNumber,
}: {
  tripId: string;
  itemId: string;
  isBooked: boolean;
  confirmationNumber?: string | null;
}) => {
  try {
    const user = await requireUser();

    const trip = await prisma.trip.findUnique({
      where: {
        id: tripId,
        userId: user.id,
      },
      select: {
        id: true,
        itineraryJson: true,
      },
    });

    if (!trip || !trip.itineraryJson) {
      return { success: false, error: "Trip not found or unauthorized." };
    }

    const parsedItinerary = CanonicalItinerarySchema.parse(trip.itineraryJson);

    let itemFound = false;

    const updatedTimeline = parsedItinerary.timeline.map((day) => ({
      ...day,
      items: day.items.map((item) => {
        if (item.id === itemId) {
          itemFound = true;
          return {
            ...item,
            isBooked,
            confirmationNumber: isBooked
              ? confirmationNumber?.trim() || null
              : null,
          };
        }
        return item;
      }),
    }));

    if (!itemFound) {
      return { success: false, error: "Itinerary item not found" };
    }

    await prisma.trip.update({
      where: { id: tripId, userId: user.id },
      data: {
        itineraryJson: {
          ...parsedItinerary,
          timeline: updatedTimeline,
        } as Prisma.InputJsonValue,
      },
    });

    revalidatePath(`/trips/${tripId}`);

    return { success: true, isBooked };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};
