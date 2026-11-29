import { ArrowUpRight, Bug, Mail } from "lucide-react";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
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

        <ItemGroup>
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
        </ItemGroup>

        <section className="mt-16">
          <h2 className="text-lg font-medium">Want to contribute?</h2>
          <p className="mt-2 max-w-2xl text-base/7 text-muted-foreground">
            Nudge is fully open source. Whether it&apos;s fixing a typo,
            improving the hint quality, or adding a new feature, pull requests
            are welcome.
          </p>
          <Button
            variant="outline"
            nativeButton={false}
            className="mt-6"
            render={
              <a
                href="https://github.com/ShrootBuck/nudge"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            View repository
            <ArrowUpRight data-icon="inline-end" />
          </Button>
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
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  const external = !href.startsWith("mailto:");
  return (
    <Item variant="outline" role="listitem" className="bg-card p-5">
      <ItemMedia variant="icon" className="text-muted-foreground">
        <Icon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="text-base">{title}</ItemTitle>
        <ItemDescription className="line-clamp-none">
          {description}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="basis-full pl-10.5 sm:basis-auto sm:pl-0">
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <a
              href={href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
            />
          }
        >
          {linkLabel}
          <ArrowUpRight data-icon="inline-end" />
        </Button>
      </ItemActions>
    </Item>
  );
}
