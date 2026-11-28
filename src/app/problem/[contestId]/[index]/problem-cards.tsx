"use client";

import { type ComponentType, useId, useState } from "react";
import { cn } from "@/lib/utils";
import { ProblemMarkdown } from "./problem-markdown";
import { HINT_LABELS, type ProblemView } from "./problem-view-types";

export function AnimatedCollapse({
  open,
  id,
  children,
}: {
  open: boolean;
  id?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      id={id}
      className="animate-in fade-in slide-in-from-top-1 overflow-hidden duration-200"
    >
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        open && "rotate-180",
      )}
    >
      <path
        d="M4 6L8 10L12 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** One rung of the hint ladder. The open rung lights up in the brand color. */
export function HintCard({
  hint,
  index,
}: {
  hint: ProblemView["hints"][0];
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className={cn("transition-colors", open && "bg-muted/40")}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.03] sm:px-5"
      >
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-sm font-mono text-xs tabular-nums transition-colors",
            open
              ? "bg-brand text-brand-foreground"
              : "border border-border text-muted-foreground",
          )}
        >
          {hint.order}
        </span>

        <span
          className={cn(
            "min-w-0 flex-1 text-[15px]",
            open ? "font-medium text-foreground" : "text-foreground/85",
          )}
        >
          {HINT_LABELS[index] ?? `Hint ${hint.order}`}
        </span>

        <ChevronIcon open={open} />
      </button>

      {open && (
        <div
          id={panelId}
          className="animate-in fade-in slide-in-from-top-1 min-w-0 pt-1 pr-4 pb-5 pl-13 duration-200 sm:pr-5 sm:pl-14"
        >
          <ProblemMarkdown html={hint.html} />
        </div>
      )}
    </div>
  );
}

export function SectionIntro({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 p-4 sm:p-5">
      <Icon
        className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
        strokeWidth={1.5}
      />
      <div className="min-w-0">
        <h2 className="text-base font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function CollapsibleSection({
  open,
  onToggle,
  title,
  description,
  icon: Icon,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  children: React.ReactNode;
}) {
  const panelId = useId();

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-foreground/[0.03] sm:p-5"
        >
          <Icon
            className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
            strokeWidth={1.5}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">{title}</span>
            <span className="mt-1 block text-sm font-normal text-muted-foreground">
              {description}
            </span>
          </span>
          <span className="mt-0.5">
            <ChevronIcon open={open} />
          </span>
        </button>
      </h2>

      <AnimatedCollapse open={open} id={panelId}>
        <div className="min-w-0 border-t border-border px-4 py-6 sm:px-5 sm:py-7">
          {children}
        </div>
      </AnimatedCollapse>
    </section>
  );
}
