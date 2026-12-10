"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { MAX_CONTEST_SEARCH_LENGTH } from "@/lib/contest-search";

export function ContestSearch({
  query,
  resultLabel,
}: {
  query: string;
  resultLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [value, setValue] = useState(query);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setValue(query);
  }, [query]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  // A new search starts from the first page.
  function navigate(term: string) {
    const trimmed = term.trim();
    const href = trimmed
      ? `${pathname}?${new URLSearchParams({ q: trimmed })}`
      : pathname;
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  }

  function handleChange(term: string) {
    setValue(term);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => navigate(term), 300);
  }

  function clear() {
    clearTimeout(timeoutRef.current);
    setValue("");
    navigate("");
  }

  return (
    <div aria-busy={isPending}>
      <InputGroup className="h-10 rounded-lg border-border bg-background">
        <label htmlFor="contest-search" className="sr-only">
          Search contests by name, ID, or Codeforces URL
        </label>
        <InputGroupInput
          id="contest-search"
          placeholder="Contest name, ID, or Codeforces URL"
          maxLength={MAX_CONTEST_SEARCH_LENGTH}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          className="text-base placeholder:text-muted-foreground md:text-sm"
        />
        <InputGroupAddon align="inline-start" aria-hidden="true">
          <Search />
        </InputGroupAddon>
        {value && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Clear search"
              onClick={clear}
            >
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <p
        aria-live="polite"
        className="mt-2 text-xs text-muted-foreground tabular-nums"
      >
        {resultLabel}
      </p>
    </div>
  );
}
