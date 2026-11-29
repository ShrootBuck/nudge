"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
    <span className="flex min-w-0 items-center gap-2 border-l border-border pl-4">
      <span className="hidden shrink-0 text-xs text-muted-foreground lg:inline">
        Model:
      </span>
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge
              variant="outline"
              className="h-6 max-w-full min-w-0 cursor-help font-mono"
            />
          }
        >
          <span className="truncate">{currentModel}</span>
        </TooltipTrigger>
        <TooltipContent>
          Nudge uses {currentModel} to write hints, editorials, and solutions
        </TooltipContent>
      </Tooltip>
    </span>
  );
}
