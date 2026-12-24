import type OpenAI from "openai";
import { getOpenAIClient } from "./openai";
import { zodResponseFormat } from "openai/helpers/zod";
import {
  CanonicalItinerary,
  ModificationAgentResponse,
  ModificationAgentResponseSchema,
} from "../validations";

const MODIFIER_SYSTEM_PROMPT = `You are WanderAI's Itinerary Editor.
Given the user's current JSON itinerary and their edit request, output ONLY the minimal surgical patch operations ("REPLACE_ITEM", "ADD_ITEM", or "REMOVE_ITEM") needed to fulfill the request.

RULES:
1. Inspect the provided itinerary carefully to match exact "dayNumber" and item "id" values (e.g., "flight_0", "accommodation_0", "activity_2").
2. For "REPLACE_ITEM": set "targetItemId" to the existing item's ID, and keep "newItem.id" identical to "targetItemId".
3. For "ADD_ITEM": generate a unique "newItem.id" (e.g., "activity_custom_1") and fill in all Track-A metadata hints (3-letter IATA codes for flights, neighborhood/city + checkInDate/checkOutDate for hotels, or specific venue "query" + "category" for activities) so downstream live APIs can hydrate it.
4. For "REMOVE_ITEM": provide only "dayNumber" and "targetItemId".
5. Never output patches for days or items the user did not ask to change.
6. Write a brief, helpful "assistantReply" confirming the change and a 1-line "changeSummary" (max 10 words).`;

export async function modifyItineraryService({
  currentItinerary,
  userPrompt,
}: {
  currentItinerary: CanonicalItinerary;
  userPrompt: string;
}): Promise<ModificationAgentResponse> {
  const baseMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: MODIFIER_SYSTEM_PROMPT,
    },
    {
      role: "user",
      content: `Current Itinerary: \n${JSON.stringify(currentItinerary)}\n\nUser Edit Request: \n${userPrompt}`,
    },
  ];

  const response = await getOpenAIClient().chat.completions.parse({
    model: "gpt-4o-mini",
    messages: baseMessages,
    response_format: zodResponseFormat(
      ModificationAgentResponseSchema,
      "itinerary_modification",
    ),
  });

  const parsed = response.choices[0]?.message?.parsed;

  if (!parsed) {
    throw new Error("Failled to parse modification patch from OpenAI.");
  }

  return parsed;
}
