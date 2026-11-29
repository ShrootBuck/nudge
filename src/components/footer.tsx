import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { GitHubIcon } from "@/components/github-icon";
import { Button } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/nav-links";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 text-center text-sm text-muted-foreground sm:justify-start sm:text-left">
            <BrandMark className="size-5 shrink-0" />
            <span>
              Nudge, built by{" "}
              <a
                href="https://zaydkrunz.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground/40"
              >
                Zayd Krunz
              </a>
            </span>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 sm:justify-end"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              className="text-muted-foreground"
              render={
                <a
                  href="https://github.com/ShrootBuck/nudge"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <GitHubIcon />
              <span className="sr-only">GitHub</span>
            </Button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
