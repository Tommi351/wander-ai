"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { History, RotateCcw, Check, Loader2, ChevronDown } from "lucide-react";
import { restoreTripVersionAction } from "@/lib/actions/modify.action";
import { TripStatus } from "@/lib/generated/prisma";

export type TripVersionSummary = {
  id: string;
  versionNumber: number;
  changeSummary: string | null;
  createdBy: string | null;
  createdAt: Date | string;
};

type Props = {
  tripId: string;
  currentVersion: number;
  tripStatus: TripStatus;
  versions: TripVersionSummary[];
};

export default function VersionHistoryDropdown({
  tripId,
  currentVersion,
  tripStatus,
  versions,
}: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRestore = async (targetVersionNumber: number) => {
    if (tripStatus === "DRAFT" || restoringVersion !== null) return;

    setError(null);
    setRestoringVersion(targetVersionNumber);

    try {
      const res = await restoreTripVersionAction({
        tripId,
        targetVersionNumber,
        expectedVersion: currentVersion,
      });

      if (!res.success) {
        setError(res.error || "Could not restore version.");
        return;
      }

      setIsOpen(false);
      router.refresh();
    } catch {
      setError("Unexpected error restoring version.");
    } finally {
      setRestoringVersion(null);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
      >
        <History className="h-3.5 w-3.5 text-slate-500" />
        <span>v{currentVersion}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="border-b border-slate-100 px-2.5 py-2">
            <p className="text-xs font-semibold text-slate-900">
              Version History
            </p>
            <p className="text-[11px] text-slate-500">
              Restore any previous snapshot non-destructively
            </p>
          </div>

          {error && (
            <div className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="mt-1 max-h-64 space-y-1 overflow-y-auto">
            {versions.length === 0 ? (
              <p className="px-2.5 py-3 text-xs text-slate-400">
                No version snapshots recorded yet.
              </p>
            ) : (
              versions.map((ver) => {
                const isCurrent = ver.versionNumber === currentVersion;
                const isRestoring = restoringVersion === ver.versionNumber;

                return (
                  <div
                    key={ver.id}
                    className={`flex items-start justify-between gap-2 rounded-lg p-2.5 text-xs ${
                      isCurrent ? "bg-slate-50" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">
                          v{ver.versionNumber}
                        </span>
                        {ver.createdBy && (
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                            {ver.createdBy}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="flex items-center gap-0.5 text-[10px] font-medium text-emerald-600">
                            <Check className="h-3 w-3" /> Active
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-slate-600">
                        {ver.changeSummary || "Itinerary snapshot"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {new Date(ver.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>

                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={
                          tripStatus === "DRAFT" || restoringVersion !== null
                        }
                        onClick={() => handleRestore(ver.versionNumber)}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isRestoring ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3 w-3" />
                        )}
                        Restore
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
