import { z } from "zod";
import { TripStatus } from "./generated/prisma";
import { kMaxLength } from "buffer";

export const CreateTripSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required"),
    destination: z.string().trim().min(1, "Destination is required"),
    origin: z.string().trim().optional().nullable(),
    startDate: z
      .preprocess((val) => (val === "" ? null : val), z.coerce.date())
      .nullable()
      .optional()
      .refine(
        (date) => !date || date >= new Date(new Date().setHours(0, 0, 0, 0)),
        {
          message: "Start date cannot be in the past",
        },
      ),
    endDate: z
      .preprocess((val) => (val === "" ? null : val), z.coerce.date())
      .nullable()
      .optional(),
    // Coerces string inputs from forms (like "1500") into a clean float for Prisma
    budget: z
      .preprocess(
        (val) => (val === "" || val === undefined ? null : val),
        z.coerce.number(),
      )
      .pipe(z.number().positive("Budget must be a positive number"))
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return data.endDate >= data.startDate;
    },
    {
      message: "End date cannot be before the start date",
      path: ["endDate"],
    },
  );

// 1. For HTML / React Form state.
// TypeScript will know startDate/endDate can be strings or empty strings.
export type CreateTripFormInput = z.input<typeof CreateTripSchema>;

// 2. For API payload or AI processing.
// TypeScript guarantees these are real Date objects or undefined.
export type CreateTripData = z.infer<typeof CreateTripSchema>;

export const UpdateTripSchema = z
  .object({
    title: z.string().min(1, "Title cannot be empty").optional(),
    destination: z.string().min(1, "Destination cannot be empty").optional(),
    origin: z.string().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    budget: z.number().positive("Budget must be a positive number").optional(),
    status: z.enum(TripStatus).optional(),
    // Assuming the client passes a parsed JSON object for updates
    itineraryJson: z.any().optional(),
  })
  .partial()
  .refine(
    (data) => {
      // Enforce validation if they attempt to update dates
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: "End date must be after the start date",
      path: ["endDate"],
    },
  );

// 1. For HTML / React Form state.
// TypeScript will know startDate/endDate can be strings or empty strings.
export type UpdateTripFormInput = z.input<typeof UpdateTripSchema>;

// 2. For API payload or AI processing.
// TypeScript guarantees these are real Date objects or undefined.
export type UpdateTripData = z.infer<typeof UpdateTripSchema>;

export const CreateMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message is too long (max 2000 characters)"),
});

export type CreateMessageFormInput = z.input<typeof CreateMessageSchema>;

export type CreateMessageData = z.infer<typeof CreateMessageSchema>;

export const UserPreferencesSchema = z.object({
  pace: z.enum(["relaxed", "moderate", "fast-paced"]).nullable(),

  travelStyle: z
    .enum(["backpacking", "balanced", "luxury", "family", "business"])
    .nullable(),

  priority: z
    .array(z.enum(["food", "culture", "nature", "nightlife", "adventure"]))
    .nullable(),

  dietaryRestrictions: z.array(z.string().trim().min(1)).nullable(),

  spendingFlexibility: z.enum(["strict", "moderate", "flexible"]).nullable(),

  planningStyle: z.enum(["detailed", "minimal", "surprise-me"]).nullable(),

  weatherPreference: z
    .enum(["warm", "cold", "mixed", "noPreference"])
    .nullable(),

  avoidCategories: z.array(z.string().trim().min(1)).nullable(),
});

// What the AI must receive
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const StoredUserPreferencesSchema = z.object({
  pace: z.enum(["relaxed", "moderate", "fast-paced"]).nullable().optional(),

  travelStyle: z
    .enum(["backpacking", "balanced", "luxury", "family", "business"])
    .nullable()
    .optional(),

  priority: z
    .array(z.enum(["food", "culture", "nature", "nightlife", "adventure"]))
    .nullable()
    .optional(),

  dietaryRestrictions: z.array(z.string().trim().min(1)).nullable().optional(),

  spendingFlexibility: z
    .enum(["strict", "moderate", "flexible"])
    .nullable()
    .optional(),

  planningStyle: z
    .enum(["detailed", "minimal", "surprise-me"])
    .nullable()
    .optional(),

  weatherPreference: z
    .enum(["warm", "cold", "mixed", "noPreference"])
    .nullable()
    .optional(),

  avoidCategories: z.array(z.string().trim().min(1)).nullable().optional(),
});

// What the user actually selected
export type StoredUserPreferences = z.infer<typeof StoredUserPreferencesSchema>;

export const PLANNER_UI_TYPES = [
  "origin",
  "destination",
  "dates",
  "groupSize",
  "budget",
  "duration",
  "interests",
  "travelPreferences",
  "final",
] as const;

export const PlannerMessageMetadataSchema = z.object({
  ui: z
    .object({
      type: z.enum(PLANNER_UI_TYPES),
    })
    .optional(),
});

export const AITripPlanningResponseSchema = z.object({
  message: z.string().trim(),

  ui: z.object({
    type: z.enum(PLANNER_UI_TYPES),
  }),

  updatedTripData: z.object({
    origin: z.string().trim().min(1).nullable(),

    destination: z.string().trim().min(1).nullable(),

    // 🌟 THE CLEAN WRAPPER: Group your calendar parameters under a single key!
    dates: z
      .object({
        startDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable(),
        endDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable(),
      })
      .nullable(),

    travelers: z.number().int().positive().nullable(),

    budgetTier: z.enum(["budget", "mid-range", "luxury"]).nullable(),

    duration: z.number().int().positive().nullable(),

    interests: z.array(z.string().trim().min(1)),
  }),

  travelPreferences: UserPreferencesSchema,

  isComplete: z.boolean(),
});

export type AITripPlanningResponse = z.infer<
  typeof AITripPlanningResponseSchema
>;

// Tools
const TimeRangeFilterSchema = z
  .object({
    from: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .describe("Start time in 24-hour military format (e.g., '08:00')"),
    to: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .describe("End time in 24-hour military format (e.g., '22:00')"),
  })
  .optional()
  .nullable()
  .default(null);

export const SearchFlightsToolSchema = z.object({
  // 🌟 ADD THESE TWO CONTROL FIELDS TO PRESERVE PIPELINE PROVENANCE:
  id: z.string(), // Forces the model to pass the original item ID (e.g., "flight_0")
  time: z.string(), // Forces the model to preserve the original display time (e.g., "08:30 AM")

  slices: z
    .array(
      z.object({
        origin: z.string().length(3).toUpperCase(),
        destination: z.string().length(3).toUpperCase(),
        departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        departure_time: TimeRangeFilterSchema,
        arrival_time: TimeRangeFilterSchema,
      }),
    )
    .min(1)
    .max(5),
  cabinClass: z
    .enum(["economy", "premium_economy", "business", "first"])
    .default("economy"),
});

export type SearchFlightsToolInput = z.infer<typeof SearchFlightsToolSchema>;

export const SearchHotelsToolSchema = z.object({
  // 🌟 Pipeline Provenance Identity Anchors
  id: z
    .string()
    .describe(
      "The original item ID string from the timeline node layout (e.g., 'accommodation_0')",
    ),
  time: z
    .string()
    .describe(
      "The presentation time string from the timeline node layout (e.g., '03:00 PM')",
    ),

  // Core Search Properties
  destination: z
    .string()
    .min(2)
    .describe("Plain text city name (e.g., 'Tokyo' or 'Paris')"),
  checkInDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe("Check-in date formatted as YYYY-MM-DD"),
  checkOutDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe("Check-out date formatted as YYYY-MM-DD"),

  // Optional primitives with secure fallbacks
  guests: z.number().int().positive().default(1),
  rooms: z.number().int().positive().default(1),

  // 🌟 ALIGN THE GATEWAY: Accepts the AI's index selections flawlessly!
  selectedIndex: z.number().int().min(0).optional().default(0),
});

export type SearchHotelsToolInput = z.infer<typeof SearchHotelsToolSchema>;

export const SearchActivitesToolSchema = z.object({
  // 🌟 CONTROL PIPELINE PROVENANCE: Handcuff the ID exclusively to activity arrays
  id: z
    .string()
    .describe(
      "The original, unmodified unique item ID string from the timeline node layout. This MUST correspond to an activity element ONLY (e.g., 'activity_0', 'activity_1'). You are strictly forbidden from passing flight or accommodation IDs into this tool.",
    ),

  time: z
    .string()
    .describe(
      "The presentation display time string from the timeline node layout node matching this specific item (e.g., '03:00 PM', '07:30 PM').",
    ),

  // Core Search Properties matching Foursquare's 'near' target
  destination: z
    .string()
    .min(2)
    .describe(
      "Plain text city name or locality serving as the geographic anchor for the local place search (e.g., 'Tokyo', 'Paris'). Maps straight to Foursquare's 'near' filter.",
    ),

  // 🚀 THE ANTI-LEAK PERIMETER: Enforce explicit venue keyword constraints
  query: z
    .string()
    .min(2)
    .describe(
      "The highly specific target venue name, point of interest, landmark, or local attraction keyword string to search for (e.g., 'Sukiyabashi Jiro', 'Meiji Shrine', 'Tokyo Disneyland'). This MUST be a local experience name. You are strictly forbidden from passing flight names or hotel listings into this field.",
    ),

  category: z
    .enum([
      "Sightseeing",
      "Culinary",
      "Nightlife",
      "Shopping",
      "Transit",
      "Adventure",
      "Culture",
    ])
    .default("Sightseeing")
    .describe(
      "The classification category tag mapping closest to the experience target context profile.",
    ),
});

export type SearchActivitiesToolInput = z.infer<
  typeof SearchActivitesToolSchema
>;

// 🌍 Shared Location Blueprint (Fully nullable until Phase 7)
export const GeoLocationSchema = z
  .object({
    lat: z.number().nullable().default(null),
    lng: z.number().nullable().default(null),
    address: z.string().nullable().default(null),
  })
  .nullable()
  .default(null);

// 🌐 The Dual-Track Flagging Metric
export const VerificationSourceSchema = z.enum([
  "AI_SUGGESTION",
  "API_HYDRATED",
  "CACHE_MATCH",
]);

export const BaseItemSchema = z.object({
  isBooked: z.boolean().default(false),
  confirmationNumber: z.string().nullable().default(null),
});

// ✈️ Track-Safe Flight Blueprint
export const FlightItemSchema = z.object({
  ...BaseItemSchema.shape,
  id: z.string(), // E.g., "flight_suggested_1" or "flight_amadeus_xyz"
  type: z.literal("flight"),
  time: z.string(),
  title: z.string(), // E.g., "Flight to Lisbon"
  cost: z.number().nonnegative(),
  bookingUrl: z.string().nullable(), // Nullable because AI can't invent real links!
  source: VerificationSourceSchema.default("AI_SUGGESTION"),

  // Optional/Nullable primitives until Phase 7 Background Hydration kicks in and Skyscanner API is used
  flightNumber: z.string().nullable().default(null),
  airline: z.string().nullable().default(null),
  departureAirport: z.string().nullable().default(null), // e.g., "ORD"
  arrivalAirport: z.string().nullable().default(null), // e.g., "NRT"
  departureTime: z.string().nullable().default(null), // ISO String
  arrivalTime: z.string().nullable().default(null), // ISO String

  // 🛰️ The single critical Phase 9 token
  offerId: z.string().nullable().default(null),
});

// 🏨 Track-Safe Accommodation Blueprint
export const HotelItemSchema = z.object({
  ...BaseItemSchema.shape,
  id: z.string(),
  type: z.literal("accommodation"),
  time: z.string().default("03:00 PM"), // Check-in time anchor
  title: z.string(), // Hotel Name
  cost: z.number().nonnegative(), // Price mapping
  location: GeoLocationSchema,
  bookingUrl: z.string().nullable(), // Nullable or optional until Phase 7
  source: VerificationSourceSchema.default("AI_SUGGESTION"),

  // PHASE 7 DATACRAWLER VISUAL & RATINGS KEYS:
  reviewCount: z.number().int().nonnegative().nullable().default(null),
  reviewScore: z.number().min(0).max(10).nullable().default(null),
  reviewScoreWord: z.string().nullable().default(null),
  propertyClass: z.number().int().min(0).max(5).nullable().default(null), // Hotel Stars
  photoUrl: z.string().nullable().default(null), // Primary image container link

  // PHASE 7 HOTEL PRIMITIVES:
  checkInDate: z.string().nullable().default(null), // e.g., "2026-11-12"
  checkOutDate: z.string().nullable().default(null), // e.g., "2026-11-15"
  checkIn: z.string().default("03:00 PM"), // e.g., "02:00 PM" (from API)
  checkOut: z.string().default("11:00 AM"), // e.g., "12:00 PM" (from API)
  pricePerNight: z.number().nonnegative().optional(),
  nights: z.number().int().positive().default(1),
});

// 🍽️ Track-Safe Activity Blueprint
export const ActivityItemSchema = z.object({
  ...BaseItemSchema.shape,
  id: z.string(),
  type: z.literal("activity"),
  time: z.string(),
  title: z.string(), // Maps to venue name
  cost: z.number().nonnegative(),
  location: GeoLocationSchema,
  bookingUrl: z.string().nullable(), // Nullable/Optional until Phase 7
  source: VerificationSourceSchema.default("AI_SUGGESTION"),

  // Extended UI Metadata/Phase 7 primitives
  query: z.string().nullable().default(null),
  duration: z.string().default("2 Hours"),
  category: z.string().default("Sightseeing"),
  rating: z.number().nonnegative().nullable().default(null), // 🚀 NEW: Leverage Foursquare's raw live rating float!
  photoUrl: z.string().nullable().default(null), // 🚀 NEW: Standardize visual image asset injection mapping!
});

// 👑 Option 3 Style Discriminated Union for Timeline Loop Rendering
export const TimelineItemSchema = z.discriminatedUnion("type", [
  FlightItemSchema,
  HotelItemSchema,
  ActivityItemSchema,
]);

// 📅 Clean Scannable Day Schema (Matches Option 2 Flattening)
export const ItineraryDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  date: z.string(), // YYYY-MM-DD
  items: z.array(TimelineItemSchema),
});

// 🏆 THE CANONICAL MASTER ITINERARY CONTRACT (Saves to database column)
export const CanonicalItinerarySchema = z.object({
  destination: z.string(),
  budgetTier: z.enum(["budget", "mid-range", "luxury"]),
  totalEstimatedCost: z.number().nonnegative(),
  currency: z.string().default("USD"),
  notes: z.string().default(""),

  // The core loop array
  timeline: z.array(ItineraryDaySchema),
});

export const LLMItineraryGenerationSchema = z.object({
  destination: z.string(),
  budgetTier: z.enum(["budget", "mid-range", "luxury"]),
  totalEstimatedCost: z.number().nonnegative(),
  currency: z.string().default("USD"),
  notes: z.string().default(""),
  timeline: z.array(
    z.object({
      dayNumber: z.number().int().positive(),
      date: z.string(),
      items: z.array(
        z.object({
          id: z.string(), // e.g., "flight_0", "accommodation_0", "activity_0"
          type: z.enum(["flight", "accommodation", "activity"]),
          time: z.string(), // e.g., "08:30 AM"
          title: z.string(), // Keep concise (3–6 words)
          cost: z.number().nonnegative(),
          address: z.string().nullable().default(null),

          // Flight Track-A Hints (null for non-flights)
          airline: z.string().nullable().default(null),
          flightNumber: z.string().nullable().default(null),
          departureAirport: z.string().nullable().default(null),
          arrivalAirport: z.string().nullable().default(null),
          departure_time: TimeRangeFilterSchema,
          arrival_time: TimeRangeFilterSchema,
          departureTime: z.string().nullable().default(null),
          arrivalTime: z.string().nullable().default(null),

          // Accommodation Track-A Hints (null for non-accommodations)
          checkInDate: z.string().nullable().default(null), // YYYY-MM-DD
          checkOutDate: z.string().nullable().default(null), // YYYY-MM-DD
          nights: z.number().int().positive().nullable().default(1),

          // Activity Track-A Hints (null for non-activities)
          query: z.string().nullable().default(null),
          duration: z.string().default("2 Hours"),
          category: z.enum([
            "Sightseeing",
            "Culinary",
            "Nightlife",
            "Shopping",
            "Transit",
            "Culture",
            "Adventure",
          ]),
        }),
      ),
    }),
  ),
});

export type GeoLocation = z.infer<typeof GeoLocationSchema>;
export type FlightItem = z.infer<typeof FlightItemSchema>;
export type HotelItem = z.infer<typeof HotelItemSchema>;
export type ActivityItem = z.infer<typeof ActivityItemSchema>;
export type TimelineItem = z.infer<typeof TimelineItemSchema>;
export type ItineraryDay = z.infer<typeof ItineraryDaySchema>;
export type TravelItinerary = z.infer<typeof CanonicalItinerarySchema>;
// This ensures TravelItinerary and CanonicalItinerary are perfectly unified!
export type CanonicalItinerary = TravelItinerary;

// Versioning Stuff
// Reuse the exact slim item schema from Track A so OpenAI strict mode is 100% happy
const PatchItemSchema =
  LLMItineraryGenerationSchema.shape.timeline.element.shape.items.element;

const ReplaceItemPatch = z.object({
  type: z.literal("REPLACE_ITEM"),
  dayNumber: z.number().int().positive(),
  targetItemId: z.string(), // Exact existing ID from the itinerary
  newItem: PatchItemSchema,
});

const AddItemPatch = z.object({
  type: z.literal("ADD_ITEM"),
  dayNumber: z.number().int().positive(),
  newItem: PatchItemSchema,
});

const removeItemPatch = z.object({
  type: z.literal("REMOVE_ITEM"),
  dayNumber: z.number().int().positive(),
  targetItemId: z.string(), // Exact existing ID to delete (e.g., "activity_4")
});

export const PatchSchema = z.discriminatedUnion("type", [
  ReplaceItemPatch,
  AddItemPatch,
  removeItemPatch,
]);

export const ModificationAgentResponseSchema = z.object({
  assistantReply: z.string(), // Friendly confirmation message shown to the user in chat
  changeSummary: z.string(), // Short Git-style log saved to TripVersion (e.g., "Added Ichiran Ramen on Day 3")
  patches: z.array(PatchSchema),
});

export type ModificationAgentResponse = z.infer<
  typeof ModificationAgentResponseSchema
>;
