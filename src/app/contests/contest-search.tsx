"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CatalogSearchInput } from "@/components/catalog-search-input";
import { useCatalogTracking } from "@/components/use-catalog-tracking";
import { MAX_CONTEST_SEARCH_LENGTH } from "@/lib/contest-search";

export function ContestSearch({
  query,
  resultCount,
}: {
  query: string;
  resultCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [value, setValue] = useState(query);
  const [isPending, startTransition] = useTransition();
  const trackUpdate = useCatalogTracking("contests", isPending, resultCount);

  useEffect(() => {
    setValue(query);
  }, [query]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  // A new search starts from the first page.
  function navigate(term: string) {
    const trimmed = term.trim();
    const params = trimmed
      ? new URLSearchParams({ q: trimmed }).toString()
      : "";
    trackUpdate(params, "search");
    const href = params ? `${pathname}?${params}` : pathname;
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  }

  function handleChange(term: string) {
    setValue(term);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => navigate(term), 300);
  }

  function submit(term: string) {
    clearTimeout(timeoutRef.current);
    setValue(term);
    navigate(term);
  }

  return (
    <CatalogSearchInput
      label="Search contests by name, ID, or Codeforces URL"
      placeholder="Name, ID, or Codeforces URL"
      maxLength={MAX_CONTEST_SEARCH_LENGTH}
      value={value}
      isPending={isPending}
      onChange={handleChange}
      onSearch={submit}
    />
  );
}
