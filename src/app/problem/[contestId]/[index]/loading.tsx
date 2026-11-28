import { Skeleton } from "@/components/ui/skeleton";

export default function ProblemLoading() {
  return (
    <main id="main-content" tabIndex={-1} aria-busy="true" className="pb-20">
      <output className="sr-only">Loading problem...</output>
      <div
        className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
        aria-hidden="true"
      >
        <Skeleton className="mb-8 h-5 w-24" />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-10 w-full max-w-lg" />
            <Skeleton className="h-5 w-full max-w-md" />
            <div className="mt-2 flex gap-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-7 w-20" />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-4">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </div>
    </main>
  );
}
