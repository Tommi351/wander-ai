"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/lib/generated/prisma/client";
import { requireUser } from "@/auth";
import { prisma } from "@/lib/db";
import { CanonicalItinerarySchema } from "@/lib/validations";

const UpdateItemBookingSchema = z.object({
  tripId: z.string().min(1),
  itemId: z.string().min(1),
  dayNumber: z.number().int().positive().optional(),
  isBooked: z.boolean(),
  confirmationNumber: z.string().nullable().optional(),
});

export const updateItemBookingAction = async (
  rawInput: z.input<typeof UpdateItemBookingSchema>,
) => {
  const parsedInput = UpdateItemBookingSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    return { success: false, error: "Invalid booking update payload." };
  }

  const { tripId, itemId, dayNumber, isBooked, confirmationNumber } =
    parsedInput.data;

  try {
    const user = await requireUser();

    for (let attempt = 0; attempt < 2; attempt++) {
      const trip = await prisma.trip.findUnique({
        where: {
          id: tripId,
          userId: user.id,
        },
        select: {
          id: true,
          updatedAt: true,
          itineraryJson: true,
        },
      });

      if (!trip || !trip.itineraryJson) {
        return { success: false, error: "Trip not found or unauthorized." };
      }

      const parsedItinerary = CanonicalItinerarySchema.parse(
        trip.itineraryJson,
      );

      let itemFound = false;

      const updatedTimeline = parsedItinerary.timeline.map((day) => {
        if (dayNumber !== undefined && day.dayNumber !== dayNumber) {
          return day;
        }

        return {
          ...day,
          items: day.items.map((item) => {
            if (!itemFound && item.id === itemId) {
              itemFound = true;
              const nextConfirmationNumber = !isBooked
                ? null
                : confirmationNumber !== undefined
                  ? confirmationNumber?.trim() || null
                  : item.confirmationNumber;

              return {
                ...item,
                isBooked,
                confirmationNumber: nextConfirmationNumber,
              };
            }
            return item;
          }),
        };
      });

      if (!itemFound) {
        return { success: false, error: "Itinerary item not found." };
      }

      const validatedUpdatedItinerary = CanonicalItinerarySchema.parse({
        ...parsedItinerary,
        timeline: updatedTimeline,
      });

      const writeResult = await prisma.trip.updateMany({
        where: {
          id: tripId,
          userId: user.id,
          updatedAt: trip.updatedAt,
        },
        data: {
          itineraryJson:
            validatedUpdatedItinerary as unknown as Prisma.InputJsonValue,
        },
      });

      if (writeResult.count > 0) {
        revalidatePath(`/trips/${tripId}`);
        return { success: true, isBooked };
      }
    }

    return {
      success: false,
      error: "Concurrent update conflict. Please retry.",
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update booking status.",
    };
  }
};
