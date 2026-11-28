"use client";

import { Home, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[60vh] flex-1 items-center justify-center p-4"
    >
      <div className="mx-auto w-full max-w-md text-center">
        <TriangleAlert
          className="mx-auto size-6 text-rose-700 dark:text-rose-400"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <h1 className="mt-4 text-2xl font-medium tracking-[-0.01em] sm:text-3xl">
          This page didn&apos;t load
        </h1>
        <p className="mt-3 text-base/7 text-muted-foreground">
          The failure may be temporary, so try again first.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Button size="lg" onClick={unstable_retry} className="px-4">
            <RefreshCw data-icon="inline-start" strokeWidth={1.5} />
            Try again
          </Button>
          <Button
            variant="outline"
            size="lg"
            nativeButton={false}
            render={<Link href="/" />}
            className="px-4"
          >
            <Home data-icon="inline-start" strokeWidth={1.5} />
            All problems
          </Button>
        </div>
      </div>
    </main>
  );
}
