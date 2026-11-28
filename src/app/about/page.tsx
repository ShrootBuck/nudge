import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/site-metadata";
import { HINT_LABELS } from "../problem/[contestId]/[index]/problem-view-types";

export const metadata: Metadata = createPageMetadata({
  title: "About",
  description:
    "Learn how Nudge uses AI to generate progressive hints and editorials for competitive programming problems.",
  path: "/about",
});

const STEPS = [
  {
    title: "Sync problems",
    description:
      "We pull completed problems from the Codeforces API and keep them ready for on-demand generation.",
  },
  {
    title: "Generate the writeup",
    description:
      "A model writes five progressive hints, a clean editorial, and a full solution for each problem.",
  },
  {
    title: "Read only what you need",
    description:
      "Hints open one at a time, so you reveal as much as it takes to keep making progress.",
  },
];

export default function AboutPage() {
  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <header className="py-12 sm:py-16">
          <h1 className="max-w-3xl text-4xl/[1.1] font-medium tracking-[-0.02em] text-balance sm:text-5xl/[1.08]">
            Learning competitive programming should feel like a conversation,
            not a spoiler
          </h1>
          <p className="mt-4 max-w-2xl text-base/7 text-muted-foreground sm:text-lg/8">
            Nudge generates progressive hints for Codeforces problems so you can
            get unstuck at your own pace, without jumping straight to the full
            solution
          </p>
        </header>

        <section>
          <h2 className="text-lg font-medium">How it works</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sync is automated. Generation runs locally.
          </p>

          <ol className="mt-6 grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {STEPS.map((step, i) => (
              <li key={step.title} className="p-5">
                <span className="flex size-6 items-center justify-center rounded-sm border border-border font-mono text-xs text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-base font-medium">{step.title}</h3>
                <p className="mt-2 text-sm/6 text-muted-foreground">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 grid gap-8 sm:grid-cols-[minmax(0,1fr)_16rem] sm:gap-12">
          <div>
            <h2 className="text-lg font-medium">Why progressive hints</h2>
            <p className="mt-4 text-base/7 text-muted-foreground">
              Reading a full editorial the moment you&apos;re stuck kills the
              learning. A small nudge in the right direction is usually enough
              to get you going again. Nudge gives you five levels of help, from
              the gentlest push to the key insight, so you&apos;re always in
              control of how much you see.
            </p>
          </div>

          <ol className="flex flex-col gap-3 self-start border-l border-border pl-5">
            {HINT_LABELS.map((label, i) => (
              <li key={label} className="flex items-center gap-3 text-sm">
                <span className="w-3 font-mono text-xs text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <span
                  className={
                    i === 0 ? "text-foreground" : "text-muted-foreground"
                  }
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16">
          <a
            href="https://github.com/ShrootBuck/nudge"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            View the source on GitHub
            <ArrowUpRight
              className="size-4 text-muted-foreground"
              strokeWidth={1.5}
            />
          </a>
        </section>
      </div>
    </main>
  );
}
