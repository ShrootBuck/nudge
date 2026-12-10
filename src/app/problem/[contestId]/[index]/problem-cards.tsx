"use client";

import { ChevronDown, Lightbulb } from "lucide-react";
import posthog from "posthog-js";
import type { ComponentType } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ProblemMarkdown } from "./problem-markdown";
import { hintLabel, type ProblemView } from "./problem-view-types";

type IconType = ComponentType<{ className?: string }>;

/** The hint ladder. Each hint opens on its own; an open hint lights up. */
export function ProblemHints({
  hints,
  problemId,
}: {
  hints: ProblemView["hints"];
  problemId: string;
}) {
  return (
    <Card className="gap-0 py-0">
      <SectionHeader
        icon={Lightbulb}
        title="Hints"
        description="Open one at a time, only as far as you need"
        className="border-b py-4 sm:py-5"
      />
      <Accordion multiple keepMounted>
        {hints.map((hint, i) => (
          <AccordionItem
            key={hint.id}
            value={hint.id}
            onOpenChange={(open) => {
              if (open && posthog.__loaded)
                posthog.capture("hint_revealed", {
                  problem_id: problemId,
                  hint_number: hint.order,
                });
            }}
          >
            <AccordionTrigger className="items-center gap-3 rounded-none px-4 py-3 text-[15px] font-normal hover:bg-muted/50 hover:no-underline aria-expanded:font-medium sm:px-5">
              <span className="flex flex-1 items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-sm border font-mono text-xs text-muted-foreground tabular-nums group-aria-expanded/accordion-trigger:border-transparent group-aria-expanded/accordion-trigger:bg-brand group-aria-expanded/accordion-trigger:text-brand-foreground">
                  {hint.order}
                </span>
                {hint.title ?? hintLabel(i, hints.length)}
              </span>
            </AccordionTrigger>
            <AccordionContent className="pr-4 pb-5 pl-13 sm:pr-5 sm:pl-14">
              <ProblemMarkdown html={hint.html} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Card>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
  className,
}: {
  icon: IconType;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <CardHeader className={className}>
      <CardTitle className="flex items-center gap-3">
        <Icon className="size-[18px] text-muted-foreground" />
        <h2>{title}</h2>
      </CardTitle>
      <CardDescription className="pl-[30px]">{description}</CardDescription>
    </CardHeader>
  );
}

/** A card whose header opens and closes its body. */
export function CollapsibleSection({
  id,
  icon,
  title,
  description,
  aside,
  keepMounted,
  open,
  onOpenChange,
  children,
}: {
  id?: string;
  icon: IconType;
  title: string;
  description: string;
  aside?: React.ReactNode;
  keepMounted?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-20 gap-0 py-0">
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <CollapsibleTrigger className="group/trigger flex w-full cursor-pointer items-start gap-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
          <SectionHeader
            icon={icon}
            title={title}
            description={description}
            className="flex-1 py-4 sm:py-5"
          />
          <span className="flex items-center gap-3 py-4 pr-4 sm:py-5 sm:pr-5">
            {aside}
            <ChevronDown className="size-4 text-muted-foreground transition-transform duration-200 group-data-panel-open/trigger:rotate-180" />
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent
          keepMounted={keepMounted}
          className="border-t px-4 py-6 sm:px-5 sm:py-7"
        >
          {children}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
