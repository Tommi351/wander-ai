import type OpenAI from "openai";
import { getOpenAIClient } from "./openai";
import { GeneratorServiceInput } from "@/types/global";
import { GENERATOR_SYSTEM_PROMPT } from "./prompts";
import {
  CanonicalItinerarySchema,
  LLMItineraryGenerationSchema,
  type CanonicalItinerary,
} from "../validations";
import { z } from "zod";
import { mapLLMItemToCanonicalItem } from "../mappers/itinerary.mapper";

const generatorJsonSchema = z.toJSONSchema(LLMItineraryGenerationSchema);

export const generateService = async ({
  tripId,
  finalSnapShot,
}: GeneratorServiceInput): Promise<CanonicalItinerary> => {
  // 🧭 1. Setup baseline system prompt and authoritative user context state rules
  const baseMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: GENERATOR_SYSTEM_PROMPT,
    },

    {
      role: "developer",
      content: `Trip Id:

${JSON.stringify(tripId)}

Use this information to determine
which trip you should make a itinerary for
`,
    },
    {
      role: "developer",
      content: `Final Authoritative Planner Snapshot:

${JSON.stringify(finalSnapShot)}

Think of this final snapshot as a culmination of the user's planned trip and their travel preferences 
for the trip.`,
    },
  ];

  const response = await getOpenAIClient().chat.completions.create(
    {
      model: "gpt-4o-mini",
      messages: baseMessages,
      temperature: 0.2,
      max_completion_tokens: 12000,
      top_p: 1.0,
      frequency_penalty: 0.0,
      presence_penalty: 0.0,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "generator_response",
          strict: true,
          schema: generatorJsonSchema,
        },
      },
    },
    {
      // 🛡️ EXTEND CONNECTION LIFETIME: Force the HTTP client to hold the line for up to 3 minutes!
      timeout: 180000,
    },
  );

  const choice = response.choices[0];

  console.log("📊 Generator Usage:", response.usage);

  if (choice?.finish_reason === "length") {
    throw new Error(
      "Generator hit max_completion_tokens limit; JSON truncated.",
    );
  }

  if (!choice?.message?.content) {
    throw new Error("Generator returned no itinerary.");
  }

  // 1. Validate the flat AI container format
  const rawLLMResponse = LLMItineraryGenerationSchema.parse(
    JSON.parse(choice.message.content),
  );

  // 2. THE CHRONOLOGICAL ADAPTER LAYER: Maps flat tokens into your strict relational schema
  const transformedTimeline = rawLLMResponse.timeline.map((day) => ({
    dayNumber: day.dayNumber,
    date: day.date,
    items: day.items.map((item) => mapLLMItemToCanonicalItem(item)),
  }));

  // 3. Construct the complete master payload tracking the entire layout truth
  const finalItineraryPayload: CanonicalItinerary = {
    destination: rawLLMResponse.destination,
    budgetTier: rawLLMResponse.budgetTier,
    totalEstimatedCost: rawLLMResponse.totalEstimatedCost,
    currency: rawLLMResponse.currency,
    notes: rawLLMResponse.notes,
    timeline: transformedTimeline,
  };

  // 4. Force run the final verification gate before database persistence
  return CanonicalItinerarySchema.parse(finalItineraryPayload);
};
