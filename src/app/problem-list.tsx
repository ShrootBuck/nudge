import { BadgeCheck, SearchX } from "lucide-react";
import Link from "next/link";
import { RatingMark } from "@/components/rating-mark";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import {
  type CodeforcesProblemId,
  problemLabel,
} from "@/lib/codeforces-problem";

export type ProblemListItem = {
  id: string;
  contestId: number;
  index: string;
  aliases?: CodeforcesProblemId[];
  name: string;
  rating: number | null;
  tags: string[];
  reviewStatus: string;
};

export function ProblemListEmpty({ message }: { message: string }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX />
        </EmptyMedia>
        <EmptyTitle>{message}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

export function ProblemList({
  problems,
  emptyMessage,
}: {
  problems: ProblemListItem[];
  emptyMessage: string;
}) {
  if (problems.length === 0) {
    return <ProblemListEmpty message={emptyMessage} />;
  }

  return (
    <Card className="gap-0 py-0">
      <ItemGroup className="gap-0">
        {problems.map((problem, i) => (
          // biome-ignore lint/a11y/useSemanticElements: ItemGroup is a div with role="list", so its rows use role="listitem".
          <div key={problem.id} role="listitem">
            {i > 0 && <ItemSeparator className="my-0" />}
            <Item
              className="rounded-none px-4 py-4 sm:px-5"
              render={
                <Link href={`/problem/${problem.contestId}/${problem.index}`} />
              }
            >
              <ItemMedia className="hidden w-16 justify-start self-start font-mono text-xs text-muted-foreground sm:flex">
                {problemLabel(problem)}
              </ItemMedia>
              <ItemContent className="min-w-0">
                <span className="font-mono text-xs text-muted-foreground sm:hidden">
                  {problemLabel(problem)}
                </span>
                <ItemTitle className="line-clamp-none flex! flex-wrap gap-x-2.5 gap-y-1 text-[15px]">
                  <span>{problem.name}</span>
                  {problem.reviewStatus === "VERIFIED" && (
                    <Badge variant="success">
                      <BadgeCheck data-icon="inline-start" />
                      Verified
                    </Badge>
                  )}
                </ItemTitle>
                {problem.tags.length > 0 && (
                  <ItemDescription className="text-xs">
                    {problem.tags.join(", ")}
                  </ItemDescription>
                )}
              </ItemContent>
              <ItemActions className="self-start">
                <RatingMark rating={problem.rating} />
              </ItemActions>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </Card>
  );
}
