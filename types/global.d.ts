import { TripStatus } from "@/lib/generated/prisma";
import { BudgetTier } from "@/lib/generated/prisma";
import type { AITripPlanningResponse } from "@/lib/validations";
import type { PLANNER_UI_TYPES } from "`@/lib/validations`";

// 👤 USER & PROFILE ENTITIES
import { UserPreferences } from "@/lib/validations"; // 🔥 Import the Zod-inferred one instead!

export interface UserProfile {
  id: string;
  fullName: string | null;
  email: string;
  preferences: UserPreferences;
}

// TRIP ENTITIES
interface Trip {
  id: string;
  title: string;

  origin: string | null;
  destination: string;

  startDate: Date | null;
  endDate: Date | null;

  travelers: number | null;

  budget: number | null;
  budgetTier: BudgetTier | null;

  interests: string[];

  status: TripStatus;

  conversation?: {
    id: string;
  } | null;

  updatedAt: Date;

  itineraryJson: TravelItinerary | null;
}

export interface TripVersionSummary {
  id: string;
  versionNumber: number;
  changeSummary: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface TripDTO {
  id: string;
  title: string;

  origin: string | null;
  destination: string;

  startDate: string | null;
  endDate: string | null;

  travelers: number | null;

  budget: number | null;
  budgetTier: "budget" | "mid-range" | "luxury" | null;

  interests: string[];

  status: TripStatus;
  conversationId: string | null;
  updatedAt: string;

  itineraryJson: TravelItinerary | null;

  currentVersion: number;
  versions?: TripVersionSummary[];
}

export interface TripCard {
  trip: TripDTO;
}

export interface TripListProps {
  trips: TripDTO[];
}

// 💬 CHAT ENTITIES
export interface PlannerMessageMetadata {
  ui?: {
    type: PlannerUIType;
  };
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: "USER" | "ASSISTANT" | "SYSTEM" | "DEVELOPER";
  content: string;
  createdAt: Date;
  metadata?: PlannerMessageMetadata | null;
}

export interface MessageBubbleProps {
  message: ConversationMessage;
  onUISubmit: (value: PlannerUIEvent) => void;
  tripState: PlannerSubmission;
}

export interface MessageListProps {
  messages: ConversationMessage[];
  tripState: PlannerSubmission;
  onUISubmit: (event: PlannerUIEvent) => void;
}

// AI Types
export interface TripPlanningState {
  tripData: {
    origin: string | null;
    destination: string | null;
    dates: {
      startDate: string | null;
      endDate: string | null;
    } | null;
    travelers: number | null;
    duration: number | null;

    budgetTier: "budget" | "mid-range" | "luxury" | null;

    interests: string[];
  };

  travelPreferences: UserPreferences | null;

  complete: boolean;
}

// Planner AI Inputs
export interface PlannerServiceInput {
  conversationHistory: OpenAI.Chat.ChatCompletionMessageParam[];

  currentTripState: TripPlanningState;

  userPreferences: UserPreferences | null;
}

export type PlannerActionResult =
  | {
      success: true;
      message: string;
      ui?: {
        type: PlannerUIType;
      };
      updatedTripData?: Partial<AITripPlanningResponse["updatedTripData"]>;
      travelPreferences: AITripPlanningResponse["travelPreferences"];
      isComplete: boolean;
      savedUserMessage: ConversationMessage;
      assistantMessage: ConversationMessage & {
        ui?: {
          type: PlannerUIType;
        };
      };
    }
  | {
      success: false;
      savedUserMessage: ConversationMessage | null;
      assistantMessage: null;
      error: string;
    };

export type PlannerUIEvent =
  | {
      type: "origin";
      value: string;
    }
  | {
      type: "destination";
      value: string;
    }
  | { type: "dates"; value: { startDate: string; endDate: string } }
  | {
      type: "groupSize";
      value: number;
    }
  | {
      type: "budget";
      value: "budget" | "mid-range" | "luxury";
    }
  | {
      type: "duration";
      value: number;
    }
  | {
      type: "interests";
      value: string[];
    }
  | {
      type: "travelPreferences";
      value: AITripPlanningResponse["travelPreferences"];
    }
  | {
      type: "final";
      value: PlannerSubmission;
    };

export type PlannerUIType = (typeof PLANNER_UI_TYPES)[number];

export type PlannerUIRendererProps = {
  type: PlannerUIType;
  data: PlannerSubmission;
  onSubmit: (event: PlannerUIEvent) => void;
};

export type ExtractedPreferences = NonNullable<
  PlannerSubmission["travelPreferences"]
>;

export type PlannerSubmission = {
  tripData: Partial<AITripPlanningResponse["updatedTripData"]>;
  travelPreferences: AITripPlanningResponse["travelPreferences"] | null;
};

// Generator AI Inputs
export type GeneratorServiceInput = {
  tripId: string;
  finalSnapShot: PlannerSubmission;
};

export type GeneratorSubmission = {
  tripData: Required<NonNullable<AITripPlanningResponse["updatedTripData"]>>;
  travelPreferences: AITripPlanningResponse["travelPreferences"] | null;
};

// Hotel Tool types

// destination types
export type DestinationData = {
  dest_type: string; // e.g. "city", "district"
  cc1: string; // country code
  city_name: string;
  label: string; // full display label
  longitude: number;
  latitude: number;
  type: string; // "ci" or "di"
  region: string;
  city_ufi: number | null; // may be null
  name: string;
  roundtrip: string;
  country: string;
  image_url: string;
  dest_id: string;
  nr_hotels: number;
  lc: string; // language code
  hotels: number;
};

export type Destination = {
  status: boolean;
  message: string;
  timestamp: number;
  tripId: string;
  data: DestinationData[];
};

// hotel types
export interface PriceBreakdown {
  grossPrice: Price;
  strikethroughPrice?: Price;
  benefitBadges: any[]; // can be typed later if schema is known
  taxExceptions: any[]; // can be typed later if schema is known
}

export interface Price {
  currency: string; // e.g. "INR" or "USD"
  value: number;
}

export interface TimeRange {
  fromTime: string; // e.g. "14:00"
  untilTime: string; // e.g. "00:00"
}

export interface HotelProperty {
  id: number;
  name: string;
  ufi: number;
  countryCode: string;
  currency: string;
  latitude: number;
  longitude: number;
  position: number;
  rankingPosition: number;
  reviewCount: number;
  reviewScore: number;
  reviewScoreWord: string;
  accuratePropertyClass: number;
  propertyClass: number;
  qualityClass: number;
  isPreferred?: boolean;
  isFirstPage: boolean;
  wishlistName: string;
  checkin: TimeRange;
  checkout: TimeRange;
  checkinDate: string; // YYYY-MM-DD
  checkoutDate: string; // YYYY-MM-DD
  photoUrls: string[];
  mainPhotoId: number;
  priceBreakdown: PriceBreakdown;
  blockIds: string[];
  optOutFromGalleryChanges: number;
}

export interface HotelInfo {
  description: string;
  languagecode: string;
  descriptiontype_id: number;
  hotel_id: string;
}

export interface HotelInfoData {
  status: boolean;
  message: string;
  timestamp: number;
  data: HotelInfo[];
}

export interface HotelInfoParams {
  hotel_id: string;
  languagecode: string;
}

export interface Hotel {
  accessibilityLabel: string;
  property: HotelProperty;
}

export interface HotelData {
  data: {
    hotels: Hotel[];
  };
}

export interface HotelSearchParams {
  arrival_date: string;
  departure_date: string;
  dest_id: string;
  search_type: string;
  adults: number;
  children_age?: number[] | string;
  room_qty: number;
  currency_code: string;
  location: string;
  languagecode: string;
  temperature_unit: string;
  units: string;
  page_number: number;
}

export type Booking = {
  tripId: string;
  destination: Destination;
  hotels: HotelData[];
  selectedHotel?: Hotel;
  bookingConfirmedOrCanceled?: boolean;
};

export const BookingAnnotation = SupervisorAnnotation;

export type BookingState = typeof BookingAnnotation.State;
export type BookingUpdate = typeof BookingAnnotation.Update;
