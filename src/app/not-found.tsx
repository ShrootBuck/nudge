import { FileQuestion, Home } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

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
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileQuestion />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="text-2xl font-medium">Page not found</h1>
          </EmptyTitle>
          <EmptyDescription>
            We couldn&apos;t find the page you were looking for. It might have
            been moved or deleted.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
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
