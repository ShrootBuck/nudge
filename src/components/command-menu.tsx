"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { searchProblems } from "@/app/actions";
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
  const [status, setStatus] = useState<SearchStatus>("idle");
  const requestSequence = useRef(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [setOpen]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const requestId = ++requestSequence.current;

    setResults([]);
    if (!open || normalizedQuery.length === 0) {
      setResults([]);
      setStatus("idle");
      return;
    }

    setStatus("loading");
    const delayDebounceFn = setTimeout(() => {
      void searchProblems(normalizedQuery)
        .then((data) => {
          if (requestSequence.current !== requestId) return;
          setResults(data);
          setStatus("success");
        })
        .catch(() => {
          if (requestSequence.current !== requestId) return;
          setResults([]);
          setStatus("error");
        });
    }, 200);

    return () => {
      clearTimeout(delayDebounceFn);
      requestSequence.current++;
    };
  }, [query, open]);

  const onSelect = (problem: SearchResult) => {
    setOpen(false);
    setQuery("");
    router.push(`/problem/${problem.contestId}/${problem.index}`);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Search problems"
      description="Search available Codeforces problems by ID, name, or problem URL."
      showCloseButton
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Problem ID, name, or Codeforces URL"
          maxLength={MAX_PROBLEM_INPUT_LENGTH}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList aria-busy={status === "loading"}>
          <CommandEmpty aria-live="polite">
            {status === "idle" && "Start typing to search"}
            {status === "loading" && "Searching…"}
            {status === "success" && (
              <div className="flex flex-col items-center gap-2">
                <span>No completed problems found</span>
                <Link
                  href="/request"
                  onClick={() => setOpen(false)}
                  className="underline underline-offset-4"
                >
                  Request a problem
                </Link>
              </div>
            )}
            {status === "error" && "Search failed. Try again"}
          </CommandEmpty>
          {results.length > 0 && (
            <CommandGroup heading="Results">
              {results.map((problem) => (
                <CommandItem
                  key={problem.id}
                  value={`${formatProblemId(problem.contestId, problem.index)} ${problem.name}`}
                  aria-label={`${formatProblemId(problem.contestId, problem.index)}: ${problem.name}`}
                  onSelect={() => onSelect(problem)}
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
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
