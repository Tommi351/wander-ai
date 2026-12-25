import { Inngest, eventType, staticSchema } from "inngest";
import { GeneratorSubmission } from "@/types/global";
import { CanonicalItinerary } from "../validations";

export const inngest = new Inngest({
  id: "wander-ai",
});

export const tripGenerateRequested = eventType("trip/generate.requested", {
  schema: staticSchema<{
    tripId: string;
    userId: string;
    generatedServiceInput: GeneratorSubmission;
  }>(),
});

export const tripHydrateRequested = eventType("trip/hydrate.requested", {
  schema: staticSchema<{
    tripId: string;
    userId: string;
    validatedItinerary: CanonicalItinerary;
    version?: number;
  }>(),
});
