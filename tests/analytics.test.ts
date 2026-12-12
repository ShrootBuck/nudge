import { expect, test } from "bun:test";
import { problemTracker } from "../src/app/problem/[contestId]/[index]/problem-analytics";
import type { ProblemView } from "../src/app/problem/[contestId]/[index]/problem-view-types";
import {
  type EventProperties,
  problemSource,
  redactSearch,
  sanitizeEvent,
  searchDetails,
  searchKind,
  trackSelection,
} from "../src/lib/analytics";

const problem: ProblemView = {
  id: "internal",
  contestId: 921,
  contestName: "Example",
  index: "01",
  name: "Example",
  summary: null,
  rating: 1400,
  tags: ["dp"],
  reviewStatus: "VERIFIED",
  runState: "SUCCEEDED",
  modelDisplayName: "test",
  transcriptDownloadUrl: "/private",
  lastGenerationError: null,
  hints: [1, 2, 3].map((order) => ({
    id: String(order),
    order,
    title: null,
    html: "private",
  })),
  editorial: { id: "e", html: "private" },
  solution: { id: "s", html: "private" },
};

function collect(view = problem) {
  const events: EventProperties[] = [];
  const tracker = problemTracker(view, (event, details) =>
    events.push({ event, ...details }),
  );
  return { tracker, events };
}

test("a visible problem counts once, with progress distinct from reopenings and skipped hints", () => {
  const { tracker, events } = collect();
  trackSelection("/problem/921/01", "command");
  tracker.visibility(false);
  expect(events).toHaveLength(0);
  tracker.visibility(true);
  tracker.reveal(1);
  tracker.visibility(false);
  tracker.visibility(true);
  tracker.reveal(1);
  tracker.reveal(3);
  tracker.reveal("editorial");
  tracker.reveal("solution");
  tracker.record("codeforces_clicked");
  expect(events).toHaveLength(7);
  expect(events[0]).toMatchObject({
    event: "problem_viewed",
    source: "command",
    problem_id: "921/01",
    hint_count: 3,
    has_content: true,
  });
  expect(events[1]).toMatchObject({
    event: "hint_revealed",
    hint_number: 1,
    hints_seen: 1,
    first_help: true,
    is_reopen: false,
  });
  expect(events[2]).toMatchObject({
    is_reopen: true,
    hints_seen: 1,
    first_help: false,
  });
  expect(events[3]).toMatchObject({
    furthest_hint: 3,
    hints_seen: 2,
    is_reopen: false,
  });
  expect(events[4]).toMatchObject({
    event: "editorial_opened",
    first_help: false,
    solution_seen: false,
  });
  expect(events[5]).toMatchObject({
    event: "solution_opened",
    editorial_seen: true,
  });
  expect(events[6]).toMatchObject({ hints_seen: 2, solution_seen: true });
  expect(JSON.stringify(events)).not.toContain("private");
  expect(problemSource("/problem/921/01")).toBe("unattributed");
});

test("Next route restores use the new source and preserve already revealed content", () => {
  const { tracker, events } = collect();
  tracker.visibility(true);
  tracker.reveal(2);
  tracker.leave();
  trackSelection("/problem/921/01", "contest");
  tracker.visibility(true);
  expect(events[2]).toMatchObject({
    event: "problem_viewed",
    restored: true,
    source: "contest",
    hints_seen: 1,
  });
  tracker.reveal(2);
  expect(events[3]).toMatchObject({ is_reopen: true });
});

test("solution-first visits, new tabs and unavailable writeups stay separate", () => {
  trackSelection("/problem/921/01", "catalog", {}, false);
  const { tracker, events } = collect();
  tracker.visibility(true);
  tracker.reveal("solution");
  tracker.reveal("solution");
  tracker.reveal(2);
  expect(events[1]).toMatchObject({
    source: "unattributed",
    first_help: true,
    hints_seen: 0,
  });
  expect(events[2]).toMatchObject({ first_help: false, is_reopen: true });
  expect(events[3]).toMatchObject({ first_help: false, solution_seen: true });
  const empty = collect({
    ...problem,
    hints: [],
    editorial: null,
    solution: null,
    runState: "IDLE",
  });
  empty.tracker.visibility(true);
  expect(empty.events[0]).toMatchObject({
    has_content: false,
    hint_count: 0,
    solution_seen: false,
  });
});

test("search classifications never contain the text of a query", () => {
  expect(
    searchDetails(
      "https://codeforces.com/contest/921/problem/A1?token=private",
    ),
  ).toEqual({ query_kind: "problem_url", searched_problem_id: "921A1" });
  expect(searchDetails("4389/PRIVATE")).toEqual({ query_kind: "problem_id" });
  expect(searchDetails("test@example.com")).toEqual({ query_kind: "text" });
  expect(searchKind("2 Arrays")).toBe("text");
  expect(searchKind("921/01")).toBe("problem_id");
  expect(searchKind("921")).toBe("number");
  expect(searchKind("https://codeforces.com/contest/921")).toBe("contest_url");
  expect(
    searchKind(
      "https://codeforces.com/group/private/contest/921/problem/01?token=private",
    ),
  ).toBe("problem_url");
});

test("SDK URL, referrer and keyword fields drop searches while retaining attribution", () => {
  const url =
    "https://nudge.wiki/?utm_source=club&q=private&tags=private&utm_campaign=winter";
  expect(redactSearch(url)).toBe(
    "https://nudge.wiki/?utm_source=club&q=[redacted]&tags=[redacted]&utm_campaign=winter",
  );
  const clean = sanitizeEvent({
    uuid: "uuid",
    event: "$pageview",
    properties: {
      $current_url: url,
      $session_entry_url: url,
      $referrer: "https://google.com/?q=private",
      ph_keyword: "private",
      $session_entry_ph_keyword: "private",
      $set_once: { $initial_current_url: url },
    },
    $set: { $search_keyword: "private" },
    $set_once: { $initial_referrer: url },
  });
  expect(JSON.stringify(clean)).not.toContain("private");
  expect(clean.properties.$current_url).toContain("utm_source=club");
});
