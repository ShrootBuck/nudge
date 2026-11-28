"use client";

import { useEffect, useState } from "react";

export function CurrentModel() {
  const [currentModel, setCurrentModel] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/current-model", {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (
          !controller.signal.aborted &&
          data !== null &&
          typeof data === "object" &&
          "currentModel" in data &&
          typeof data.currentModel === "string"
        ) {
          setCurrentModel(data.currentModel);
        }
      } catch {
        // This optional badge should never prevent navigation or reading a page.
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  if (!currentModel) return null;

  return (
    <span
      className="flex min-w-0 items-center gap-2 border-l border-border pl-4"
      title={`Nudge currently uses ${currentModel} to generate hints, editorials, and code writeups.`}
    >
      <span className="hidden shrink-0 text-xs text-muted-foreground lg:inline">
        Model:
      </span>
      <span className="inline-flex h-6 min-w-0 items-center rounded-md border border-border bg-muted/60 px-2 font-mono text-xs text-foreground">
        <span className="truncate">{currentModel}</span>
      </span>
    </span>
  );
}
