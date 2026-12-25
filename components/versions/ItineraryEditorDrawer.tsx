"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Send, X, Loader2, MessageSquarePlus } from "lucide-react";
import { modifyItineraryAction } from "@/lib/actions/modify.action";
import { TripStatus } from "@/lib/generated/prisma";
import { getTripStatus } from "@/lib/queries/trip.queries";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Props = {
  tripId: string;
  currentVersion: number;
  tripStatus: TripStatus;
};

const QUICK_PROMPTS = [
  "Swap my hotel for a boutique stay",
  "Add a local ramen spot on Day 2",
  "Find a cheaper flight option",
];

export default function ItineraryEditorDrawer({
  tripId,
  currentVersion,
  tripStatus,
}: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Want to tweak your trip? Ask me to swap a hotel, add a restaurant, or remove an activity.",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isLocked = tripStatus === "DRAFT" || isSubmitting;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    if (tripStatus !== "DRAFT") return;

    const interval = setInterval(async () => {
      const res = await getTripStatus(tripId);
      if (res?.status === "COMPLETED" || res?.status === "FAILED") {
        clearInterval(interval);
        router.refresh();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [tripId, tripStatus, router]);

  const handleSubmit = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || isLocked) return;

    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: query }]);
    setIsSubmitting(true);

    try {
      const res = await modifyItineraryAction({
        tripId,
        userPrompt: query,
        expectedVersion: currentVersion,
      });

      if (!res.success) {
        setError(res.error || "Failed to update itinerary.");
        setIsSubmitting(false);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.assistantReply || "Itinerary updated!",
        },
      ]);

      if (res.didModify) {
        router.refresh();
      }
    } catch {
      setError("Network error while updating your itinerary.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="sticky bottom-4 z-20 mt-6 flex justify-end">
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-lg transition hover:bg-slate-800"
        >
          <Sparkles className="h-4 w-4 text-amber-400" />
          Edit Itinerary with AI
        </button>
      </div>
    );
  }

  return (
    <div className="sticky bottom-4 z-30 mt-6 rounded-2xl border border-slate-200 bg-white shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
          <span className="text-sm font-semibold text-slate-900">
            AI Trip Editor
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            v{currentVersion}
          </span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close editor"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Hydration Lock Banner */}
      {tripStatus === "DRAFT" && (
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Hydrating live prices &amp; venues... Edits unlock automatically once
          complete.
        </div>
      )}

      {/* Message History */}
      <div className="max-h-60 space-y-3 overflow-y-auto p-4 text-sm">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${
                msg.role === "user"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-800"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {isSubmitting && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Applying surgical update...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompt Chips */}
      {messages.length <= 2 && tripStatus === "COMPLETED" && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {QUICK_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleSubmit(chip)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 transition hover:border-slate-300 hover:bg-slate-100"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="flex items-center gap-2 border-t border-slate-100 p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLocked}
          placeholder={
            tripStatus === "DRAFT"
              ? "Waiting for live hydration..."
              : "e.g., Swap hotel to Park Hyatt or add dinner on Day 3..."
          }
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLocked || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </div>
  );
}
