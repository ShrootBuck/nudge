import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, ratingRank } from "@/lib/utils";

/**
 * A rating in mono with a dot in its Codeforces rank color. The tooltip names
 * the rank, so the color is never the only explanation.
 */
export function RatingMark({
  rating,
  className,
}: {
  rating: number | null;
  className?: string;
}) {
  const rank = ratingRank(rating);
  const label = rating === null ? "Unrated" : `${rank.name} (${rank.range})`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className={cn(
              "inline-flex items-center gap-2 font-mono text-xs tabular-nums text-muted-foreground",
              className,
            )}
          />
        }
      >
        <span
          aria-hidden="true"
          className={cn("size-2 shrink-0 rounded-full", rank.dot)}
        />
        <span className="underline-hint">{rating ?? "Unrated"}</span>
        {rating !== null && <span className="sr-only">, {rank.name}</span>}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
