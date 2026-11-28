import { cn, ratingBand } from "@/lib/utils";

/** A rating in mono with a dot in its Codeforces rank color. */
export function RatingMark({
  rating,
  className,
}: {
  rating: number | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-mono text-xs tabular-nums text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0 rounded-full", ratingBand(rating))}
      />
      {rating ?? "Unrated"}
    </span>
  );
}
