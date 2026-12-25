// lib/services/travel/tools.ts
import { ChatCompletionTool } from "openai/resources/chat/completions";

/**
 * 🧭 Unified OpenAI Structural Tool Configurations Matrix:
 *
 * Passed straight to completions.create() dynamically.
 */
export const TRAVEL_TOOLS_REGISTRY: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_flights",
      description:
        "Invisible background utility tool to fetch real, active flight availability and pricing from global carrier registries. Use this whenever the user locks down a clear transit leg or outbound/inbound journey route path.",
      parameters: {
        type: "object",
        properties: {
          // 🌟 THE IDENTITY TRACKER PROVENANCE GATES:
          id: {
            type: "string",
            description:
              "The exact, unmodified structural template item ID string token from the source timeline node layout (e.g., 'flight_0').",
          },
          time: {
            type: "string",
            description:
              "The exact presentation display time string token from the source timeline node layout (e.g., '08:30 AM').",
          },
          slices: {
            type: "array",
            description:
              "The chronological collection of travel legs or slices making up the journey.",
            items: {
              type: "object",
              properties: {
                origin: {
                  type: "string",
                  description: "The strict 3-letter IATA code (e.g., ORD).",
                },
                destination: {
                  type: "string",
                  description: "The strict 3-letter IATA code (e.g., NRT).",
                },
                departure_date: {
                  type: "string",
                  description: "Strict ISO YYYY-MM-DD format.",
                },
                departure_time: {
                  type: "object",
                  description:
                    "Required preferred departure window rules constraint criteria.",
                  properties: {
                    // 🌟 CHANGED TO 'from' TO MATCH YOUR ZOD CONTRACT
                    from: {
                      type: "string",
                      description:
                        "Start time in 24-hour military format (e.g., '08:00')",
                    },
                    // 🌟 CHANGED TO 'to' TO MATCH YOUR ZOD CONTRACT
                    to: {
                      type: "string",
                      description:
                        "End time in 24-hour military format (e.g., '22:00')",
                    },
                  },
                  required: ["from", "to"], // Enforce keys for the object definition window
                },
                arrival_time: {
                  type: "object",
                  description:
                    "Required preferred arrival window rules constraint criteria.",
                  properties: {
                    from: {
                      type: "string",
                      description:
                        "Start time in 24-hour military format (e.g., '08:00')",
                    },
                    to: {
                      type: "string",
                      description:
                        "End time in 24-hour military format (e.g., '22:00')",
                    },
                  },
                  required: ["from", "to"], // Enforce keys for the object definition window
                },
              },
              required: ["origin", "destination", "departure_date"],
            },
          },
          cabinClass: {
            type: "string",
            enum: ["economy", "premium_economy", "business", "first"],
          },
        },
        // 🌟 FORCE THE MODEL TO PASS DATA PROVENANCE PROPERTIES:
        required: ["id", "time", "slices"],
      },
    },
  },
  // 🏨 Your upcoming Booking.com hotel schemas and Foursquare activities schema will append flatly right under here entirely on your own!
  {
    type: "function",
    function: {
      name: "search_hotels",
      description:
        "Invisible background utility tool to fetch live accommodation listings, nightly rates, star ratings, and real-time room availability from destination networks. Use this whenever the user locks down a stay destination or lodging anchor point.",
      parameters: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description:
              "The exact, unmodified structural template item ID string token from the source timeline node layout (e.g., 'accommodation_0'). Ensure this uses a hotel token, never a flight token or activity token",
          },
          time: {
            type: "string",
            description:
              "The exact presentation display time string token from the source timeline node layout (e.g., '08:30 AM').",
          },
          destination: {
            type: "string",
            description:
              "The city destination name text string (e.g., 'Mumbai' or 'Tokyo'). Do NOT supply specific hotel names here, only the context city.",
          },
          checkInDate: {
            type: "string",
            description:
              "Strict ISO YYYY-MM-DD check-in date matching the calendar timeline day configuration.",
          },
          checkOutDate: {
            type: "string",
            description:
              "Strict ISO YYYY-MM-DD check-out date matching the calendar timeline departure day configuration.",
          },
          guests: {
            type: "number",
            description:
              "Total integer count of adult travelers occupying the accommodation rooms.",
          },
          rooms: {
            type: "number",
            description:
              "Total integer count of hotel rooms required for the stay group.",
          },
        },
        // Force the AI to provide the tracking tokens and search essentials
        required: ["id", "time", "destination", "checkInDate", "checkOutDate"],
      },
    },
  },

  // Foursquare Activities Schema
  // @/lib/ai/tools.ts

  {
    type: "function" as const,
    function: {
      name: "search_activities",
      description:
        "Invisible background utility tool to fetch live landmark metadata, precise coordinate clusters, official category tags, and real-time street routing addresses from destination place networks. Use this whenever the user locks down their itinerary milestones, sightseeing nodes, or culinary points of interest.",
      parameters: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description:
              "The exact, unmodified structural template item ID token from the source timeline node layout (e.g., 'activity_0').",
          },
          time: {
            type: "string",
            description:
              "The exact presentation display time string token from the source timeline node layout (e.g., '08:30 AM').",
          },
          destination: {
            type: "string",
            description:
              "The plain-text target destination city name representing the world locality where the event takes place. Maps directly to Foursquare's 'near' parameter (e.g., 'Bangkok'). Do NOT pass airport IATA codes here.",
          },
          query: {
            type: "string",
            description:
              "The specific landmark theme, monument, or point of interest name mentioned in the provisional itinerary title text. Maps directly to Foursquare's 'query' parameter (e.g., 'Grand Palace').",
          },
          category: {
            type: "string",
            enum: [
              "Sightseeing",
              "Culinary",
              "Nightlife",
              "Shopping",
              "Transit",
              "Culture",
              "Adventure",
            ],
            description:
              "The action discriminator classification context tag matching the nature of the target event entry.",
          },
        },
        required: ["id", "destination", "query", "category"],
        additionalProperties: false,
      },
    },
  },
];
