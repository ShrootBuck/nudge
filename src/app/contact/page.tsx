import { ArrowUpRight, Bug, Mail } from "lucide-react";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Contact",
  description: "Get in touch with the Nudge team.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <header className="py-12 sm:py-16">
          <h1 className="text-4xl/[1.1] font-medium tracking-[-0.02em] text-balance sm:text-5xl/[1.08]">
            Have a question, idea, or bug?
          </h1>
          <p className="mt-4 max-w-2xl text-base/7 text-muted-foreground sm:text-lg/8">
            Nudge is open source, and feedback from the people using it is
            welcome
          </p>
        </header>

        <section className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <ContactRow
            icon={Bug}
            title="Open an issue"
            description="Found a bug or have a feature request? Open an issue on the GitHub repo and I'll take a look."
            href="https://github.com/ShrootBuck/nudge/issues"
            linkLabel="GitHub issues"
          />
          <ContactRow
            icon={Mail}
            title="Send an email"
            description="For anything else, send an email and I'll get back to you as soon as I can."
            href="mailto:contact@zaydkrunz.com"
            linkLabel="contact@zaydkrunz.com"
          />
        </section>

        <section className="mt-16">
          <h2 className="text-lg font-medium">Want to contribute?</h2>
          <p className="mt-2 max-w-2xl text-base/7 text-muted-foreground">
            Nudge is fully open source. Whether it&apos;s fixing a typo,
            improving the hint quality, or adding a new feature, pull requests
            are welcome.
          </p>
          <a
            href="https://github.com/ShrootBuck/nudge"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            View repository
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

function ContactRow({
  icon: Icon,
  title,
  description,
  href,
  linkLabel,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-start gap-3 p-5">
      <Icon
        className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
        strokeWidth={1.5}
      />
      <div className="min-w-0">
        <h3 className="text-base font-medium">{title}</h3>
        <p className="mt-1 text-sm/6 text-muted-foreground">{description}</p>
        <a
          href={href}
          target={href.startsWith("mailto:") ? undefined : "_blank"}
          rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
          className="mt-3 inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground/40"
        >
          {linkLabel}
          <ArrowUpRight
            className="size-3.5 shrink-0 text-muted-foreground"
            strokeWidth={1.5}
          />
        </a>
      </div>
    </div>
  );
}
