"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { searchContests, searchProblems } from "@/app/actions";
import { RatingMark } from "@/components/rating-mark";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  searchDetails,
  searchKind,
  track,
  trackSelection,
} from "@/lib/analytics";
import {
  formatProblemId,
  MAX_PROBLEM_INPUT_LENGTH,
} from "@/lib/codeforces-problem";

type SearchResult = {
  id: string;
  contestId: number;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
};

type ContestResult = Awaited<ReturnType<typeof searchContests>>[number];

type SearchStatus = "idle" | "loading" | "success" | "error";

export function CommandMenu({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [contests, setContests] = useState<ContestResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const requestSequence = useRef(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (!open) track("search_opened", { trigger: "shortcut" });
        setOpen(true);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, setOpen]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const requestId = ++requestSequence.current;

    setResults([]);
    setContests([]);
    if (!open || normalizedQuery.length === 0) {
      setStatus("idle");
      return;
    }

    setStatus("loading");
    const delayDebounceFn = setTimeout(() => {
      const started = performance.now();
      void Promise.all([
        searchProblems(normalizedQuery),
        searchContests(normalizedQuery),
      ])
        .then(([problemData, contestData]) => {
          if (requestSequence.current !== requestId) return;
          track("search_completed", {
            source: "command",
            ...searchDetails(normalizedQuery),
            result_count: problemData.length + contestData.length,
            problem_count: problemData.length,
            contest_count: contestData.length,
            latency_ms: Math.round(performance.now() - started),
          });
          setResults(problemData);
          setContests(contestData);
          setStatus("success");
        })
        .catch(() => {
          if (requestSequence.current !== requestId) return;
          track("search_failed", {
            source: "command",
            query_kind: searchKind(normalizedQuery),
          });
          setStatus("error");
        });
    }, 200);

    return () => {
      clearTimeout(delayDebounceFn);
      requestSequence.current++;
    };
  }, [query, open]);

  const go = (href: string) => {
    trackSelection(href, "command", { query_kind: searchKind(query) });
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const contestGroup = contests.length > 0 && (
    <CommandGroup heading="Contests">
      {contests.map((contest) => (
        <CommandItem
          key={contest.id}
          value={`contest ${contest.id}`}
          aria-label={contest.name}
          onSelect={() => go(`/contest/${contest.id}`)}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">
              {contest.id}
            </span>
            <span className="min-w-0 truncate">{contest.name}</span>
            <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {contest.problemCount}{" "}
              {contest.problemCount === 1 ? "problem" : "problems"}
            </span>
          </div>
        </CommandItem>
      ))}
    </CommandGroup>
  );
  // A bare contest ID or contest URL is most likely after the contest itself.
  const contestsFirst = looksLikeContest(query.trim());

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Search problems and contests"
      description="Search available Codeforces problems and contests by ID, name, or URL."
      showCloseButton
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Problem, contest, or Codeforces URL"
          maxLength={MAX_PROBLEM_INPUT_LENGTH}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList aria-busy={status === "loading"}>
          <CommandEmpty aria-live="polite">
            {status === "idle" && "Start typing to search"}
            {status === "loading" && "Searching…"}
            {status === "success" && "No problems or contests found"}
            {status === "error" && "Search failed. Try again"}
          </CommandEmpty>
          {contestsFirst && contestGroup}
          {results.length > 0 && (
            <CommandGroup heading="Problems">
              {results.map((problem) => (
                <CommandItem
                  key={problem.id}
                  value={`${formatProblemId(problem.contestId, problem.index)} ${problem.name}`}
                  aria-label={`${formatProblemId(problem.contestId, problem.index)}: ${problem.name}`}
                  onSelect={() =>
                    go(`/problem/${problem.contestId}/${problem.index}`)
                  }
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">
                      {formatProblemId(problem.contestId, problem.index)}
                    </span>
                    <span className="min-w-0 truncate">{problem.name}</span>
                    {problem.rating !== null && (
                      <RatingMark
                        rating={problem.rating}
                        className="ml-auto shrink-0"
                      />
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {!contestsFirst && contestGroup}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

function looksLikeContest(query: string) {
  return (
    /^\d+$/.test(query) ||
    /codeforces\.com\/contest\/\d+\/?(?:[?#].*)?$/i.test(query)
  );
}
