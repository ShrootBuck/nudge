import { Home } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 Not Found",
  description: "The page you're looking for doesn't exist.",
};

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[60vh] flex-1 items-center justify-center p-4"
    >
      <div className="mx-auto w-full max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">404</p>
        <h1 className="mt-4 text-3xl font-medium tracking-[-0.02em] text-balance sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-3 text-base/7 text-muted-foreground">
          We couldn&apos;t find the page you were looking for. It might have
          been moved or deleted.
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Home className="size-4" strokeWidth={1.5} />
          All problems
        </Link>
      </div>
    </main>
  );
}
