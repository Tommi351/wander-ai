import type OpenAI from "openai";
import { getOpenAIClient } from "./openai";
import { TRAVEL_TOOLS_REGISTRY } from "@/lib/ai/tools";
import { TRAVEL_EXECUTION_MAP } from "@/lib/ai/toolExecutor";
import { CanonicalItinerary } from "../validations";

const MAX_STEPS = 10;

// 🚀 1. Type Guard for checking if the tool is a function
function isFunctionTool(
  tool: OpenAI.Chat.ChatCompletionTool,
): tool is OpenAI.Chat.ChatCompletionTool & { function: { name: string } } {
  return tool.type === "function" && "function" in tool;
}

export async function runItineraryEnrichmentAgent(
  messageHistory: OpenAI.Chat.ChatCompletionMessageParam[],
  passengerCount: number,
  currentItineraryState: CanonicalItinerary, // 🚀 1. INJECT THE LIVE DB ITINERARY STATE!
): Promise<OpenAI.Chat.ChatCompletionMessageParam[]> {
  const client = await getOpenAIClient();

  console.log(
    "Agent Core: Executing isolated background tool orchestration...",
  );

  console.log("Agent Core: Analyzing database states for Registry Gating...");

  // 🔬 2. SCAN THE LIVE CHRONOLOGICAL PAYLOAD ROWS FOR COMPLETED ITEMS
  let hasUnhydratedFlights = false;
  let hasUnhydratedHotels = false;
  let hasUnhydratedActivities = false;

  currentItineraryState.timeline.forEach((day) => {
    day.items.forEach((item) => {
      if (item.type === "flight" && item.source !== "API_HYDRATED") {
        hasUnhydratedFlights = true;
      }
      if (item.type === "accommodation" && item.source !== "API_HYDRATED") {
        hasUnhydratedHotels = true;
      }
      if (item.type === "activity" && item.source !== "API_HYDRATED") {
        hasUnhydratedActivities = true;
      }
    });
  });

  // 🧱 3. DYNAMICALLY ASSEMBLE YOUR FILTERED TOOL CATALOG
  // Clone your core registry array so we don't accidentally mutate your global definition configuration!
  let dynamicToolsList = [...TRAVEL_TOOLS_REGISTRY];

  if (!hasUnhydratedFlights) {
    console.log(
      "🛡️ [Registry Gate] 0 flights require hydration. Disabling search_flights tool context.",
    );
    dynamicToolsList = dynamicToolsList.filter(
      (t) => isFunctionTool(t) && t.function.name !== "search_flights",
    );
  }

  if (!hasUnhydratedHotels) {
    console.log(
      "🛡️ [Registry Gate] 0 accommodations require hydration. Disabling search_hotels tool context.",
    );
    dynamicToolsList = dynamicToolsList.filter(
      (t) => isFunctionTool(t) && t.function.name !== "search_hotels",
    );
  }

  if (!hasUnhydratedActivities) {
    console.log(
      "🛡️ [Registry Gate] 0 accommodations require hydration. Disabling search_activities tool context.",
    );
    dynamicToolsList = dynamicToolsList.filter(
      (t) => isFunctionTool(t) && t.function.name !== "search_activities",
    );
  }

  // If everything is already hydrated, short-circuit instantly and save your tokens!
  if (dynamicToolsList.length === 0) {
    console.log(
      "🎉 [Registry Gate] Total timeline hydration complete. Bypassing OpenAI execution entirely.",
    );
    return messageHistory;
  }

  // 4. Fall straight into the multi-step concurrency loops
  for (let step = 0; step < MAX_STEPS; step++) {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: messageHistory,
      tools: dynamicToolsList, // Pass the clean and filtered tool list
      tool_choice: "auto",
      temperature: 0.2,
    });

    const assistantMessage = response.choices[0]?.message;

    if (!assistantMessage) continue;

    messageHistory.push(assistantMessage);

    const toolCalls = assistantMessage.tool_calls;

    // Happy Path: If the model has completed its data collection pass, return the log context!
    if (!toolCalls || toolCalls.length === 0) {
      console.log(
        `🎯 Agent Core: Data Enrichment finished successfully in ${step + 1} steps.`,
      );
      return messageHistory;
    }

    // Replace the sequential "for (const toolCall of toolCalls)" with a parallel execution map
    const toolExecutionPromises = toolCalls.map(async (toolCall) => {
      if (toolCall.type !== "function") return null;

      const toolName = toolCall.function.name;
      let rawArgs: Record<string, unknown>;

      try {
        rawArgs = JSON.parse(toolCall.function.arguments || "{}");
      } catch (parseError) {
        console.warn(
          `⚠️ [Itinerary Agent] Malformed JSON arguments for ${toolName}:`,
          toolCall.function.arguments,
        );
        return {
          role: "tool" as const,
          tool_call_id: toolCall.id,
          error: parseError,
          content: JSON.stringify({
            error: "Invalid JSON arguments. Please retry with valid JSON.",
          }),
        };
      }

      console.log(
        `✈️ Agent Core Interceptor (Parallel): Executing [${toolName}]`,
      );
      const executor = TRAVEL_EXECUTION_MAP[toolName];

      let toolOutput;
      if (!executor) {
        toolOutput = { success: false, error: `Tool ${toolName} not found.` };
      } else {
        // 🌟 THE CLEAN HARMONIZATION: Extract the original item properties straight from the AI parameters!
        const itemId =
          typeof rawArgs.id === "string" && rawArgs.id.trim()
            ? rawArgs.id
            : `fallback_${crypto.randomUUID()}`;
        const itemTime =
          typeof rawArgs.time === "string" && rawArgs.time.trim()
            ? rawArgs.time
            : "08:00 AM";

        // Inject your aggressive supplier timeout restriction directly into the executor call!
        toolOutput = await executor(rawArgs, itemId, itemTime, passengerCount);
      }

      return {
        role: "tool" as const,
        tool_call_id: toolCall.id,
        content: JSON.stringify(toolOutput),
      };
    });

    // Resolve all tools simultaneously in parallel space
    const resolvedToolMessages = await Promise.all(toolExecutionPromises);

    // Append the valid tool messages back into the array history ledger
    for (const msg of resolvedToolMessages) {
      if (msg) messageHistory.push(msg);
    }
  }

  console.warn(
    "⚠️ Agent Core: Reached maximum background operational steps boundary limit.",
  );
  return messageHistory;
}
