"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/lib/generated/prisma/client";
import { requireUser } from "@/auth";
import { prisma } from "@/lib/db";
import { modifyItineraryService } from "@/lib/ai/modifier";
import { mapLLMItemToCanonicalItem } from "@/lib/mappers/itinerary.mapper";
import { CanonicalItinerarySchema } from "@/lib/validations";
import { inngest, tripHydrateRequested } from "@/lib/inngest/clients";

export const modifyItineraryAction = async ({
  tripId,
  userPrompt,
  expectedVersion,
}: {
  tripId: string;
  userPrompt: string;
  expectedVersion: number;
}) => {
  try {
    // 1. Authenticate user locally via Clerk JWT + Prisma
    const user = await requireUser();

    // 2. Fetch the trip (scoped to userId for security)
    const trip = await prisma.trip.findUnique({
      where: {
        id: tripId,
        userId: user.id,
      },
      select: {
        id: true,
        status: true,
        currentVersion: true,
        itineraryJson: true,
      },
    });

    if (!trip) {
      return { success: false, error: "Trip not found or unauthorized." };
    }

    // 3. Hydration Guard: prevent race conditions while Track B is still writing
    if (trip.status === "DRAFT") {
      return {
        success: false,
        error:
          "Please wait for live prices to finish loading before making edits",
      };
    }

    // 4. Early version check before burning OpenAI tokens
    if (trip.currentVersion !== expectedVersion) {
      return {
        success: false,
        error:
          "CONCURRENCY_CONFLICT: Itinerary was updated elsewhere. Please refresh.",
      };
    }

    // 5. Parse raw JSON into a validated CanonicalItinerary
    const currentItinerary = CanonicalItinerarySchema.parse(trip.itineraryJson);

    // 6. Call Modifier AI to modify the itinerary and create a new version
    const modResult = await modifyItineraryService({
      currentItinerary,
      userPrompt,
    });

    // Early Return if user just asked a question or AI decided no changes were needed
    if (modResult.patches.length === 0) {
      return {
        success: true,
        assistantReply: modResult.assistantReply,
        didModify: false, // Tells the UI: no DB change happened
      };
    }

    // Validate all patch targets so the LLM don't create bogus versions
    for (const patch of modResult.patches) {
      const targetDay = currentItinerary.timeline.find(
        (d) => d.dayNumber === patch.dayNumber,
      );
      if (!targetDay) {
        return {
          success: false,
          error: `Could not apply edit: Day ${patch.dayNumber} does not exist in this itinerary.`,
        };
      }

      if (patch.type === "REPLACE_ITEM" || patch.type === "REMOVE_ITEM") {
        const itemExists = targetDay.items.some(
          (i) => i.id === patch.targetItemId,
        );
        if (!itemExists) {
          return {
            success: false,
            error:
              "Could not apply edit because the referenced itinerary item was not found.",
          };
        }
      }
    }

    // Stage 3: Patch Applier and Normalization
    let updatedTimeline = [...currentItinerary.timeline];

    for (const patch of modResult.patches) {
      updatedTimeline = updatedTimeline.map((day) => {
        if (day.dayNumber !== patch.dayNumber) return day;

        if (patch.type === "REPLACE_ITEM") {
          return {
            ...day,
            items: day.items.map((item) =>
              item.id === patch.targetItemId
                ? mapLLMItemToCanonicalItem(patch.newItem, patch.targetItemId)
                : item,
            ),
          };
        }

        if (patch.type === "ADD_ITEM") {
          const uniqueId = `${patch.newItem.type}_${Date.now()}_${Math.floor(Math.random() * 100)}`;
          return {
            ...day,
            items: [
              ...day.items,
              mapLLMItemToCanonicalItem(patch.newItem, uniqueId),
            ],
          };
        }

        if (patch.type === "REMOVE_ITEM") {
          return {
            ...day,
            items: day.items.filter((item) => item.id !== patch.targetItemId),
          };
        }

        return day;
      });
    }

    // Recalculate totalEstimatedCost across all days
    const recalculatedEstimatedCost =
      Math.round(
        updatedTimeline.reduce(
          (tripSum, day) =>
            tripSum +
            day.items.reduce((daySum, item) => daySum + (item.cost || 0), 0),
          0,
        ) * 100,
      ) / 100;

    const validatedItinerary = CanonicalItinerarySchema.parse({
      ...currentItinerary,
      totalEstimatedCost: recalculatedEstimatedCost,
      timeline: updatedTimeline,
    });

    const needsHydration = validatedItinerary.timeline.some((day) =>
      day.items.some((item) => item.source === "AI_SUGGESTION"),
    );

    const nextVersion = expectedVersion + 1;

    // Stage 4. Save the new itinerary and only create a TripVersion row if the currentVersion hasn't changed
    await prisma.$transaction(async (tx) => {
      const updated = await tx.trip.updateMany({
        where: {
          id: tripId,
          userId: user.id,
          currentVersion: expectedVersion,
        },
        data: {
          itineraryJson: validatedItinerary as Prisma.InputJsonValue,
          currentVersion: { increment: 1 },
          status: needsHydration ? "DRAFT" : "COMPLETED",
        },
      });

      // This ensures two edits at once don't clobber each other
      if (updated.count === 0) {
        throw new Error("Concurrency Conflict");
      }

      // Ensure baseline snapshot (expectedVersion) exists so legacy trips can always undo
      await tx.tripVersion.upsert({
        where: {
          tripId_versionNumber: { tripId, versionNumber: expectedVersion },
        },
        update: {},
        create: {
          tripId,
          versionNumber: expectedVersion,
          itineraryJson: currentItinerary as Prisma.InputJsonValue,
          changeSummary: "Initial itinerary",
          createdBy: "ai",
        },
      });

      // Create the version snapshot
      await tx.tripVersion.create({
        data: {
          tripId,
          versionNumber: expectedVersion + 1,
          itineraryJson: validatedItinerary as Prisma.InputJsonValue,
          changeSummary: modResult.changeSummary,
          createdBy: "ai",
        },
      });
    });

    // Stage 5: Conditional Track B Re-hydration (only for added/replaced items)
    if (needsHydration) {
      try {
        await inngest.send(
          tripHydrateRequested.create({
            tripId,
            userId: user.id,
            validatedItinerary,
            version: nextVersion,
          }),
        );
      } catch (inngestErr) {
        console.error(
          "⚠️ Inngest unreachable during modify; unlocking trip safely:",
          inngestErr,
        );
        await prisma.trip.updateMany({
          where: { id: tripId, userId: user.id, currentVersion: nextVersion },
          data: { status: "COMPLETED" },
        });
      }
    }

    // Stage 6: Return the result to the UI
    revalidatePath(`/trips/${tripId}`);

    return {
      success: true,
      assistantReply: modResult.assistantReply,
      didModify: true,
      needsHydration,
      newVersion: nextVersion,
    };
  } catch (error) {
    console.error("Failed to modify itinerary: ", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while updating your itinerary.",
    };
  }
};

export const restoreTripVersionAction = async ({
  tripId,
  targetVersionNumber,
  expectedVersion,
}: {
  tripId: string;
  targetVersionNumber: number;
  expectedVersion: number;
}) => {
  try {
    // 1. Authenticate user
    const user = await requireUser();

    // 2. Load current trip state & enforce Hydration Guard + Optimistic Lock
    const trip = await prisma.trip.findUnique({
      where: {
        id: tripId,
        userId: user.id,
      },
      select: {
        id: true,
        status: true,
        currentVersion: true,
      },
    });

    if (!trip) {
      return { success: false, error: "Trip not found or unauthorized." };
    }

    if (trip.status === "DRAFT") {
      return {
        success: false,
        error:
          "Please wait for live prices to finish loading before restoring a version.",
      };
    }

    if (trip.currentVersion !== expectedVersion) {
      return {
        success: false,
        error:
          "CONCURRENCY_CONFLICT: Itinerary was updated elsewhere. Please refresh.",
      };
    }

    if (targetVersionNumber === expectedVersion) {
      return {
        success: false,
        error: "You are already viewing this version.",
      };
    }

    // 3. Fetch the historical TripVersion snapshot using your composite unique key
    const targetVersion = await prisma.tripVersion.findUnique({
      where: {
        tripId_versionNumber: {
          tripId,
          versionNumber: targetVersionNumber,
        },
      },
    });

    if (!targetVersion) {
      return {
        success: false,
        error: `Version ${targetVersionNumber} was not found.`,
      };
    }

    // 4. Validate the snapshot against CanonicalItinerarySchema before restoring
    const restoredItinerary = CanonicalItinerarySchema.parse(
      targetVersion.itineraryJson,
    );

    // Check if the restored snapshot still has any unhydrated items
    const needsHydration = restoredItinerary.timeline.some((day) =>
      day.items.some((item) => item.source === "AI_SUGGESTION"),
    );

    const nextVersion = expectedVersion + 1;

    // 5. Commit forward as a new TripVersion inside an atomic transaction
    await prisma.$transaction(async (tx) => {
      const updated = await tx.trip.updateMany({
        where: {
          id: tripId,
          userId: user.id,
          currentVersion: expectedVersion,
        },
        data: {
          itineraryJson: restoredItinerary as Prisma.InputJsonValue,
          currentVersion: { increment: 1 },
          status: needsHydration ? "DRAFT" : "COMPLETED",
        },
      });

      if (updated.count === 0) {
        throw new Error(
          "CONCURRENCY_CONFLICT: Itinerary was updated elsewhere. Please refresh.",
        );
      }

      await tx.tripVersion.create({
        data: {
          tripId,
          versionNumber: nextVersion,
          itineraryJson: restoredItinerary as Prisma.InputJsonValue,
          changeSummary: `Restored Version ${targetVersionNumber}`,
          createdBy: "user",
        },
      });
    });

    // 6. If the restored snapshot had unhydrated items, trigger Track B
    if (needsHydration) {
      try {
        await inngest.send(
          tripHydrateRequested.create({
            tripId,
            userId: user.id,
            validatedItinerary: restoredItinerary,
            version: nextVersion,
          }),
        );
      } catch (inngestErr) {
        console.error(
          "⚠️ Inngest unreachable during modify; unlocking trip safely:",
          inngestErr,
        );
        await prisma.trip.updateMany({
          where: { id: tripId, userId: user.id, currentVersion: nextVersion },
          data: { status: "COMPLETED" },
        });
      }
    }

    revalidatePath(`/trips/${tripId}`);

    return {
      success: true,
      newVersion: nextVersion,
      needsHydration,
    };
  } catch (error) {
    console.error("Failed to restore trip version:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while restoring that version.",
    };
  }
};
