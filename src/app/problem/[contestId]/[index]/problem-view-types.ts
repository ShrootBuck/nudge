import type { RunState } from "@prisma/client";
import { BadgeCheck, Ban, LoaderCircle, ShieldAlert, X } from "lucide-react";
import type { ComponentType } from "react";

export type ReviewStatus =
  | "UNREVIEWED"
  | "VERIFIED"
  | "INCORRECT"
  | "UNSOLVABLE";

export type ReviewOutcome = Exclude<ReviewStatus, "UNREVIEWED">;

export type ProblemView = {
  id: string;
  contestId: number;
  /** The contest's name, or a stand-in until the daily sync stores it. */
  contestName: string;
  /** A spoiler-free summary of the task, when generation wrote one. */
  summary: string | null;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
  reviewStatus: ReviewStatus;
  runState: RunState;
  modelDisplayName: string | null;
  transcriptDownloadUrl: string | null;
  lastGenerationError: string | null;
  hints: {
    id: string;
    order: number;
    /** Model-written plain-text label; null on hints stored without one. */
    title: string | null;
    /** Sanitized HTML rendered on the server by Pierre Words. */
    html: string;
  }[];
  editorial: {
    id: string;
    html: string;
  } | null;
  solution: {
    id: string;
    html: string;
  } | null;
};

export const HINT_LABELS = [
  "A gentle nudge",
  "Getting warmer",
  "On the right track",
  "Almost there",
  "The key insight",
];

const MIDDLE_HINT_LABELS = HINT_LABELS.slice(1, -1);

/**
 * Fallback for hints stored without a model-written title (the add_hint_titles
 * migration backfills existing rows with these same labels).
 * Problems have a variable number of hints, so labels follow position: the
 * first is always the gentle nudge, the last is always the key insight, and
 * the hints in between spread evenly across the intermediate labels.
 */
export function hintLabel(index: number, count: number) {
  if (index === 0) return HINT_LABELS[0];
  if (index === count - 1) return HINT_LABELS[HINT_LABELS.length - 1];
  const middleCount = count - 2;
  const position = middleCount === 1 ? 0.5 : (index - 1) / (middleCount - 1);
  return MIDDLE_HINT_LABELS[
    Math.round(position * (MIDDLE_HINT_LABELS.length - 1))
  ];
}

type GenerationState = {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  description: string;
  /** Text color for the icon and label. Surfaces stay neutral. */
  toneClassName: string;
  animate: boolean;
};

type ReviewState = {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  /** Text color for the icon and label. Surfaces stay neutral. */
  toneClassName: string;
  summary: string;
};

export function generationState(
  status: RunState,
  reviewStatus?: ReviewStatus,
): GenerationState {
  switch (status) {
    case "RUNNING":
      return {
        icon: LoaderCircle,
        label: "Generation in progress",
        description:
          "The model is working on this problem. Hints, editorial, and solution appear here when it finishes.",
        toneClassName: "text-amber-700 dark:text-amber-400",
        animate: true,
      };
    case "FAILED":
      if (reviewStatus === "UNSOLVABLE") {
        return {
          icon: Ban,
          label: "Unsolvable",
          description:
            "The active model reported that it cannot solve this problem reliably. It is parked until a local generation run replaces it.",
          toneClassName: "text-amber-700 dark:text-amber-400",
          animate: false,
        };
      }

      return {
        icon: ShieldAlert,
        label: "Generation failed",
        description:
          "This problem did not finish successfully. It should be retried before readers rely on it.",
        toneClassName: "text-rose-700 dark:text-rose-400",
        animate: false,
      };
    default:
      return {
        icon: ShieldAlert,
        label: "No content yet",
        description:
          "This problem is in the catalog, but its hints, editorial, and solution have not been generated yet.",
        toneClassName: "text-muted-foreground",
        animate: false,
      };
  }
}

export function reviewState(status: ReviewStatus): ReviewState {
  switch (status) {
    case "VERIFIED":
      return {
        icon: BadgeCheck,
        label: "Verified",
        toneClassName: "text-emerald-700 dark:text-emerald-400",
        summary: "Checked by hand against the available problem evidence",
      };
    case "INCORRECT":
      return {
        icon: X,
        label: "Solution incorrect",
        toneClassName: "text-rose-700 dark:text-rose-400",
        summary:
          "The generated solution was reviewed and does not currently pass. Treat the write-up as suspect until it is fixed.",
      };
    case "UNSOLVABLE":
      return {
        icon: Ban,
        label: "Unsolvable",
        toneClassName: "text-amber-700 dark:text-amber-400",
        summary:
          "This problem has been marked as currently unsolvable by AI. The model may claim a solution, but it does not reliably pass.",
      };
    default:
      return {
        icon: ShieldAlert,
        label: "Unreviewed",
        toneClassName: "text-muted-foreground",
        summary:
          "Generated by the model and not yet checked by hand. Double-check the details before relying on them.",
      };
  }
}

export function solutionSectionDescription(reviewStatus: ReviewStatus) {
  switch (reviewStatus) {
    case "VERIFIED":
      return "The full implementation, checked by hand";
    case "INCORRECT":
      return "Marked incorrect. Open it to see what went wrong";
    case "UNSOLVABLE":
      return "The model cannot solve this reliably, so this code may be wrong";
    default:
      return "The full implementation the model wrote";
  }
}
