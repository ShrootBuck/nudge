import { Skeleton } from "@/components/ui/skeleton";

export function CatalogSkeleton() {
  return (
    <main id="main-content" tabIndex={-1} aria-busy="true" className="pb-16">
      <output className="sr-only">Loading problems...</output>
      <div
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
        aria-hidden="true"
      >
        <div className="flex flex-col gap-6 pt-8 pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="flex min-w-0 max-w-2xl flex-1 flex-col gap-3">
            <Skeleton className="h-8 w-full max-w-lg sm:h-9" />
            <Skeleton className="h-5 w-full max-w-md" />
          </div>
          <div className="flex shrink-0 items-end gap-8">
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-16" />
            <Skeleton className="h-10 w-52 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:p-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="mt-10 flex flex-col gap-4">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      </div>
    </main>
  );
}
