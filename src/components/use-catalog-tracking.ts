"use client";

import { useCallback, useEffect, useRef } from "react";
import { type EventProperties, searchDetails, track } from "@/lib/analytics";

export type CatalogAction = "search" | "tags" | "rating" | "sort" | "reset";

/** Count the latest committed set of results, not keystrokes or shared links. */
export function useCatalogTracking(
  source: "catalog" | "contests",
  pending: boolean,
  resultCount: number,
  filters?: EventProperties,
) {
  const request = useRef<{
    params: string;
    action: CatalogAction;
    started: number;
  } | null>(null);

  useEffect(() => {
    if (!request.current || pending) return;
    const { params, action, started } = request.current;
    request.current = null;
    if (new URLSearchParams(location.search).toString() !== params) return;
    const query = new URLSearchParams(params).get("q") ?? "";
    if (action === "search" && !query) return;
    track(action === "search" ? "search_completed" : "filters_changed", {
      ...filters,
      source,
      action,
      ...searchDetails(query),
      result_count: resultCount,
      latency_ms: Math.round(performance.now() - started),
    });
  }, [pending, resultCount, source, filters]);

  return useCallback((params: string, action: CatalogAction) => {
    if (params !== new URLSearchParams(location.search).toString()) {
      request.current = { params, action, started: performance.now() };
    }
  }, []);
}
