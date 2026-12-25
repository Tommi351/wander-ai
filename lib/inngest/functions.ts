import {
  inngest,
  tripHydrateRequested,
  tripGenerateRequested,
} from "./clients";
import { prisma } from "../db";
import { generateService } from "../ai/generator";
import { executeBackgroundHydration } from "../travel/enrichment.service";
import { Prisma } from "../generated/prisma";

// FUNCTION 1: Track A — AI Blueprinting
export const generateTripBlueprint = inngest.createFunction(
  {
    id: "generate-trip-blueprint",
    retries: 2,
    idempotency: "event.data.tripId",
    concurrency: [
      { limit: 2 }, // Max 2 concurrent trip generation globally
      { limit: 1, key: "event.data.userId" },
    ],
    triggers: [tripGenerateRequested],
    onFailure: async ({ event }) => {
      const { tripId, userId } = event.data.event.data;
      await prisma.trip.update({
        where: { id: tripId, userId },
        data: { status: "FAILED" },
      });
    },
  },
  async ({ event, step }) => {
    const { tripId, userId, generatedServiceInput } = event.data;

    const validatedItinerary = await step.run(
      "generate-ai-blueprint",
      async () => {
        return await generateService({
          tripId,
          finalSnapShot: generatedServiceInput,
        });
      },
    );

    // Step 2: Persist draft to Prisma independently (won't re-run LLM if DB retries)
    await step.run("save-draft-blueprint", async () => {
      await prisma.$transaction([
        prisma.trip.update({
          where: { id: tripId, userId },
          data: {
            itineraryJson: validatedItinerary as Prisma.InputJsonValue,
            status: "DRAFT",
            currentVersion: 1,
          },
        }),
        prisma.tripVersion.upsert({
          where: {
            tripId_versionNumber: { tripId, versionNumber: 1 },
          },
          update: {
            itineraryJson: validatedItinerary as Prisma.InputJsonValue,
          },
          create: {
            tripId,
            versionNumber: 1,
            itineraryJson: validatedItinerary as Prisma.InputJsonValue,
            changeSummary: "Initial itinerary blueprint",
            createdBy: "ai",
          },
        }),
      ]);
    });

    // Step 3: Hand off cleanly to Track B's dedicated Inngest function
    await step.sendEvent("trigger-track-b-hydration", {
      name: "trip/hydrate.requested",
      data: {
        tripId,
        userId,
        validatedItinerary,
        version: 1,
      },
    });

    return { success: true, tripId };
  },
);

// FUNCTION 2: Track B — Standalone API Hydration
export const hydrateTripApis = inngest.createFunction(
  {
    id: "hydrate-trip-apis",
    retries: 3,
    concurrency: [
      { limit: 2 }, // Max 2 concurrent trip hydrations globally
      { limit: 1, key: "event.data.userId" },
    ],
    triggers: [tripHydrateRequested],
    onFailure: async ({ event }) => {
      const { tripId, userId, version } = event.data.event.data;
      // 🌟 THE OBSERVED RECOVERY TRIGGER:
      // If the thread explodes, atomically brand the cell row as FAILED!
      // This alerts the long-polling frontend loaders to stop spinning instantly.
      await prisma.trip.updateMany({
        where: {
          id: tripId,
          userId: userId,
          ...(version !== undefined ? { currentVersion: version } : {}),
        },
        data: { status: "FAILED" as const },
      });
    },
  },
  async ({ event, step }) => {
    const { tripId, userId, validatedItinerary, version } = event.data;

    await step.run("execute-background-hydration", async () => {
      await executeBackgroundHydration(
        tripId,
        validatedItinerary,
        userId,
        version,
      );
    });

    return { success: true, tripId };
  },
);
