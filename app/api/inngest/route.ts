import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/clients";
import {
  generateTripBlueprint,
  hydrateTripApis,
} from "@/lib/inngest/functions";

export const maxDuration = 300;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [generateTripBlueprint, hydrateTripApis],
});
