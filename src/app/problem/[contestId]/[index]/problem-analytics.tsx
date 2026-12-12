"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  type EventProperties,
  type ProblemEvent,
  problemSource,
  track,
} from "@/lib/analytics";
import { formatProblemId } from "@/lib/codeforces-problem";
import type { ProblemView } from "./problem-view-types";

/** One instance per problem page. Progress survives closing a panel or switching tabs. */
export function problemTracker(
  problem: ProblemView,
  capture: (event: ProblemEvent, details: EventProperties) => void = track,
) {
  const metadata = {
    problem_id: formatProblemId(problem.contestId, problem.index),
    contest_id: problem.contestId,
    problem_index: problem.index,
    rating: problem.rating,
    tags: problem.tags,
    review_status: problem.reviewStatus,
    generation_state: problem.runState,
    model: problem.modelDisplayName,
    has_content: !!(problem.editorial && problem.solution),
    hint_count: problem.hints.length,
  };
  const hints = new Set<number>();
  let editorial = false;
  let solution = false;
  let viewed = false;
  let restored = false;
  let source = "unattributed";
  let visibleMs = 0;
  let started: number | null = null;

  function record(event: ProblemEvent, details: EventProperties = {}) {
    capture(event, {
      ...metadata,
      source,
      restored,
      hints_seen: hints.size,
      furthest_hint: Math.max(0, ...hints),
      editorial_seen: editorial,
      solution_seen: solution,
      visible_ms: Math.round(
        visibleMs + (started === null ? 0 : performance.now() - started),
      ),
      ...details,
    });
  }

  function reveal(section: number | "editorial" | "solution") {
    const first_help = !hints.size && !editorial && !solution;
    if (typeof section === "number") {
      const is_reopen = hints.has(section);
      hints.add(section);
      record("hint_revealed", { hint_number: section, is_reopen, first_help });
    } else {
      const is_reopen = section === "editorial" ? editorial : solution;
      if (section === "editorial") editorial = true;
      else solution = true;
      record(`${section}_opened`, { is_reopen, first_help });
    }
  }

  function visibility(visible: boolean) {
    if (visible) {
      started ??= performance.now();
      if (!viewed) {
        viewed = true;
        source = problemSource(
          `/problem/${problem.contestId}/${problem.index}`,
        );
        record("problem_viewed");
      }
    } else if (started !== null) {
      visibleMs += performance.now() - started;
      started = null;
    }
  }

  // Next can restore a hidden route with its original open panels. Count
  // the new view and its source while retaining the reader's actual progress.
  function leave() {
    if (viewed) restored = true;
    viewed = false;
    visibleMs = 0;
    started = null;
  }

  return { record, reveal, visibility, leave };
}

const TrackingContext = createContext<ReturnType<typeof problemTracker> | null>(
  null,
);

export function useProblemTracking() {
  const tracker = useContext(TrackingContext);
  if (!tracker) throw new Error("Problem analytics provider missing");
  return tracker;
}

export function ProblemAnalytics({
  problem,
  children,
}: {
  problem: ProblemView;
  children: React.ReactNode;
}) {
  const [tracker] = useState(() => problemTracker(problem));
  useEffect(() => {
    const update = () => tracker.visibility(!document.hidden);
    // Allow the SDK's history handler to rotate $pageview_id first.
    const timer = window.setTimeout(update, 0);
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      window.clearTimeout(timer);
      tracker.leave();
    };
  }, [tracker]);
  return <TrackingContext value={tracker}>{children}</TrackingContext>;
}
