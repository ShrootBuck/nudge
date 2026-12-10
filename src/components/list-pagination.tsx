import { ChevronFirst, ChevronLast } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

/** Page links for a server-paginated list: first, last, and the current page's neighbors. */
export function ListPagination({
  label,
  currentPage,
  totalPages,
  hrefForPage,
  resultsId,
}: {
  label: string;
  currentPage: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
  resultsId: string;
}) {
  if (totalPages <= 1) return null;

  const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage === 4) pages.push(2);
    if (currentPage > 4) pages.push("ellipsis-left");
    for (
      let i = Math.max(2, currentPage - 1);
      i <= Math.min(totalPages - 1, currentPage + 1);
      i++
    ) {
      pages.push(i);
    }
    if (currentPage < totalPages - 3) pages.push("ellipsis-right");
    if (currentPage === totalPages - 3) pages.push(totalPages - 1);
    pages.push(totalPages);
  }

  const pageHref = (page: number) => `${hrefForPage(page)}#${resultsId}`;

  return (
    <Pagination aria-label={label} className="mt-6">
      <PaginationContent className="max-w-full flex-wrap justify-center gap-0.5 sm:gap-1">
        <PaginationItem className="sm:hidden">
          <PaginationLink
            aria-label="Go to first page"
            href={currentPage > 1 ? pageHref(1) : undefined}
          >
            <ChevronFirst />
          </PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationPrevious
            href={currentPage > 1 ? pageHref(currentPage - 1) : undefined}
          />
        </PaginationItem>
        <PaginationItem className="px-1 text-center text-sm text-muted-foreground tabular-nums sm:hidden">
          <span aria-current="page">
            Page {currentPage.toLocaleString("en-US")} of{" "}
            {totalPages.toLocaleString("en-US")}
          </span>
        </PaginationItem>
        {pages.map((p) => (
          <PaginationItem key={p} className="hidden sm:block">
            {p === "ellipsis-left" || p === "ellipsis-right" ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink
                href={pageHref(p)}
                isActive={p === currentPage}
                aria-label={`Page ${p}`}
                size="default"
                className="min-w-8 tabular-nums"
              >
                {p}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            href={
              currentPage < totalPages ? pageHref(currentPage + 1) : undefined
            }
          />
        </PaginationItem>
        <PaginationItem className="sm:hidden">
          <PaginationLink
            aria-label="Go to last page"
            href={currentPage < totalPages ? pageHref(totalPages) : undefined}
          >
            <ChevronLast />
          </PaginationLink>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

export function parsePageParam(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}
