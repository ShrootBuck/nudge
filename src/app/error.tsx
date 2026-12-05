"use client";

import { Home, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // Server errors carry a digest and are reported by onRequestError.
    if (posthog.__loaded && !error?.digest) posthog.captureException(error);
  }, [error]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[60vh] flex-1 items-center justify-center p-4"
    >
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlert />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="text-2xl font-medium">This page didn&apos;t load</h1>
          </EmptyTitle>
          <EmptyDescription>
            The failure may be temporary, so try again first.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button onClick={unstable_retry}>
            <RefreshCw data-icon="inline-start" />
            Try again
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/" />}
          >
            <Home data-icon="inline-start" />
            All problems
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
