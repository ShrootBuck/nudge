import Link from "next/link";
import { Suspense } from "react";
import { BrandMark } from "@/components/brand-mark";
import { GitHubIcon } from "@/components/github-icon";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { NAV_LINKS } from "@/lib/nav-links";

const REPOSITORY_URL = "https://github.com/ShrootBuck/nudge";
const FOOTER_LINK_TEXT =
  "text-foreground underline decoration-border underline-offset-4 transition-colors";

// Coolify passes SOURCE_COMMIT to the image build (see Dockerfile), and
// next.config.ts inlines it as NUDGE_BUILD_COMMIT. A build-time value needs no
// request-time boundary, so every page can stay fully static.
function SiteVersion() {
  const commit = process.env.NUDGE_BUILD_COMMIT;
  if (!commit || !/^[a-f0-9]{40}$/i.test(commit)) return null;

  return (
    <span className="inline-flex basis-full items-center justify-center gap-2 min-[375px]:basis-auto sm:gap-3">
      <Separator
        aria-hidden="true"
        orientation="vertical"
        className="hidden h-3.5 data-vertical:self-center min-[375px]:block"
      />
      <a
        href={`${REPOSITORY_URL}/commit/${commit}`}
        title={`View commit ${commit} on GitHub`}
        target="_blank"
        rel="noopener noreferrer"
        className="group"
      >
        Version{" "}
        <span
          className={`${FOOTER_LINK_TEXT} group-hover:decoration-foreground/40`}
        >
          {commit.slice(0, 7)}
        </span>
      </a>
    </span>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 text-center text-sm text-muted-foreground sm:justify-start sm:gap-x-3 sm:text-left">
            <span className="inline-flex items-center gap-2">
              <BrandMark className="size-5 shrink-0" />
              <span>
                Nudge, built by{" "}
                <a
                  href="https://zaydkrunz.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${FOOTER_LINK_TEXT} hover:decoration-foreground/40`}
                >
                  Zayd Krunz
                </a>
              </span>
            </span>
            <Suspense fallback={null}>
              <SiteVersion />
            </Suspense>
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
                  href={REPOSITORY_URL}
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
