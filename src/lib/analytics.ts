import posthog, { type CaptureResult } from "posthog-js";
import {
  formatProblemId,
  parseCodeforcesProblem,
  parseContestId,
} from "./codeforces-problem";
import { contestIdFromSearch } from "./contest-search";

export type ProblemEvent =
  | "problem_viewed"
  | "problem_tag_clicked"
  | "hint_revealed"
  | "editorial_opened"
  | "solution_opened"
  | "code_copied"
  | "code_copy_failed"
  | "code_download_requested"
  | "codeforces_clicked"
  | "transcript_download_requested"
  | "report_opened"
  | "report_failed";

export type ProductEvent =
  | ProblemEvent
  | "page_interacted"
  | "search_opened"
  | "search_completed"
  | "search_failed"
  | "filters_changed"
  | "list_paginated"
  | "contest_selected"
  | "problem_selected"
  | "random_problem_failed"
  | "external_link_clicked";

export type EventProperties = Record<
  string,
  string | number | boolean | string[] | null
>;

let interactedPath: string | undefined;

function analyticsEnabled() {
  try {
    return posthog.__loaded && !posthog.has_opted_out_capturing();
  } catch {
    return false;
  }
}

export function canTrackReport() {
  return analyticsEnabled() && interactedPath === location.pathname;
}

export function track(event: ProductEvent, properties: EventProperties = {}) {
  if (!analyticsEnabled()) return;
  try {
    return posthog.capture(event, {
      ...properties,
      input_observed: location.pathname === interactedPath,
    });
  } catch {
    // An SDK failure must never interrupt navigation, reporting or copying code.
  }
}

/** Classify a search without recording arbitrary text, pasted URLs or group IDs. */
export function searchKind(query: string) {
  const value = query.trim();
  if (!value) return "none";
  if (parseContestId(value)) return "number";
  if (/^\d+\s+[a-z]{2,}$/i.test(value)) return "text";
  if (parseCodeforcesProblem(value)) {
    return /codeforces\.com\//i.test(value) ? "problem_url" : "problem_id";
  }
  return contestIdFromSearch(value) ? "contest_url" : "text";
}

/** Missing coverage is actionable for public problem IDs, not raw search strings. */
export function searchDetails(query: string): EventProperties {
  const query_kind = searchKind(query);
  const problem =
    query_kind === "problem_id" || query_kind === "problem_url"
      ? parseCodeforcesProblem(query)
      : null;
  if (
    problem &&
    problem.contestId <= 99_999 &&
    /^(?:[A-Z]\d?|\d{2})$/.test(problem.index)
  ) {
    return {
      query_kind,
      searched_problem_id: formatProblemId(problem.contestId, problem.index),
    };
  }
  return { query_kind };
}

// In addition to the SDK's URL masking, scrub referrers, previous URLs,
// persisted first-touch properties and replay DOM links. Keep campaign tags.
export function redactSearch(value: string) {
  return value.replace(
    /([?&](?:q|tags?|search|query)=)[^&#]*/gi,
    "$1[redacted]",
  );
}

export function sanitizeEvent(event: CaptureResult) {
  for (const properties of [
    event.properties,
    event.$set,
    event.$set_once,
    event.properties.$set,
    event.properties.$set_once,
  ]) {
    if (!properties) continue;
    for (const [name, value] of Object.entries(properties)) {
      if (name.endsWith("search_keyword") || name.endsWith("ph_keyword"))
        delete properties[name];
      else if (typeof value === "string" && value.includes("?")) {
        properties[name] = redactSearch(value);
      }
    }
  }
  return event;
}

type Source =
  | "catalog"
  | "contests"
  | "contest"
  | "related"
  | "command"
  | "random";

// Carry the selection across a same-tab App Router transition without
// decorating public links, cookies or new tabs with attribution state.
let selection: { path: string; source: Source; time: number } | undefined;

export function problemSource(path: string) {
  const previous = selection;
  selection = undefined;
  return previous?.path === path && performance.now() - previous.time < 15_000
    ? previous.source
    : "unattributed";
}

export function trackSelection(
  path: string,
  source: Source,
  details: EventProperties = {},
  sameTab = true,
) {
  const problem = path.match(/^\/problem\/(\d+)\/([A-Z0-9]{1,10})$/);
  if (problem) {
    if (sameTab) selection = { path, source, time: performance.now() };
    track("problem_selected", {
      ...details,
      source,
      problem_id: formatProblemId(Number(problem[1]), problem[2]),
      contest_id: Number(problem[1]),
    });
    return;
  }
  const contest = path.match(/^\/contest\/(\d+)$/);
  if (contest) {
    track("contest_selected", {
      ...details,
      source,
      contest_id: Number(contest[1]),
    });
  }
}

// List rows are server components. Observe real link activations, including
// keyboard and middle-click, without hydrating every row or counting prefetch.
function trackLink(event: MouseEvent) {
  if (
    !event.isTrusted ||
    event.button > 1 ||
    !(event.target instanceof Element)
  )
    return;
  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  const url = new URL(link.href, location.href);
  const path = location.pathname;
  if (url.origin !== location.origin) {
    if (url.hostname === "codeforces.com" && path.startsWith("/contest/")) {
      track("codeforces_clicked", {
        placement: "contest",
        contest_id: Number(path.split("/")[2]),
      });
    } else if (
      url.hostname === "github.com" ||
      url.protocol === "mailto:" ||
      url.hostname === "zaydkrunz.com"
    ) {
      const destination =
        url.protocol === "mailto:"
          ? "email"
          : url.hostname === "zaydkrunz.com"
            ? "author"
            : url.pathname.endsWith("/issues")
              ? "github_issues"
              : url.pathname.includes("/commit/")
                ? "github_commit"
                : "github_repo";
      track("external_link_clicked", { destination });
    }
    return;
  }
  const source =
    path === "/"
      ? "catalog"
      : path === "/contests"
        ? "contests"
        : path.startsWith("/contest/")
          ? "contest"
          : path.startsWith("/problem/")
            ? "related"
            : null;
  if (!source) return;
  const search = new URLSearchParams(location.search);
  const details = {
    query_kind: searchKind(search.get("q") ?? ""),
    page: Number(search.get("page")) || 1,
  };
  if (
    url.pathname === path &&
    ["#problem-list", "#contest-list"].includes(url.hash)
  ) {
    track("list_paginated", {
      ...details,
      source,
      target_page: Number(url.searchParams.get("page")) || 1,
    });
  } else {
    trackSelection(
      url.pathname,
      source,
      details,
      !event.button &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        link.target !== "_blank",
    );
  }
}

export function observeInteractions() {
  // One positive input signal per pageview. It is evidence of interaction,
  // never a claim that every other session is a bot or every click is human.
  posthog.on("eventCaptured", (event) => {
    if (event.event === "$pageview") interactedPath = undefined;
  });
  function observe(event: Event) {
    if (
      !event.isTrusted ||
      document.hidden ||
      interactedPath === location.pathname
    )
      return;
    if (
      event instanceof KeyboardEvent &&
      ["Meta", "Control", "Shift", "Alt"].includes(event.key)
    )
      return;
    interactedPath = location.pathname;
    if (!track("page_interacted", { input_type: event.type }))
      interactedPath = undefined;
  }
  for (const type of ["click", "auxclick", "keydown", "wheel", "touchmove"]) {
    document.addEventListener(type, observe, { capture: true, passive: true });
  }
  document.addEventListener("click", trackLink, true);
  document.addEventListener("auxclick", trackLink, true);
}
