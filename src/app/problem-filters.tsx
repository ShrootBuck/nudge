"use client";

import {
  Check,
  ChevronDown,
  ListFilter,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { MAX_PROBLEM_INPUT_LENGTH } from "@/lib/codeforces-problem";
import { cn } from "@/lib/utils";
import {
  DEFAULT_PROBLEM_SORT,
  PROBLEM_SORT_OPTIONS,
  type ProblemSort,
  problemSortLabel,
} from "./problem-sort";
import { MAX_RATING, MIN_RATING, RATING_STEP } from "./rating-constants";

export function ProblemFilters({
  query,
  tags,
  minRating,
  maxRating,
  sort,
  availableTags,
  totalCount,
  maxTagFilters,
}: {
  query: string;
  tags: string[];
  minRating: number;
  maxRating: number;
  sort: ProblemSort;
  availableTags: string[];
  totalCount: number;
  maxTagFilters: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paramsRef = useRef(searchParams.toString());
  const tagsRef = useRef(tags);
  const [searchValue, setSearchValue] = useState(query);
  const [isPending, startTransition] = useTransition();

  // Local slider state for smooth dragging; commits to URL on release.
  const [sliderValue, setSliderValue] = useState<[number, number]>([
    minRating,
    maxRating,
  ]);

  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [ratingPopoverOpen, setRatingPopoverOpen] = useState(false);
  const [sortDialogOpen, setSortDialogOpen] = useState(false);
  const [sortPopoverOpen, setSortPopoverOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    // Portals stay visible when their trigger is hidden by a breakpoint.
    // Close them before they can lose their anchor or trap focus offscreen.
    const closeOverlays = () => {
      setTagDialogOpen(false);
      setTagPopoverOpen(false);
      setRatingDialogOpen(false);
      setRatingPopoverOpen(false);
      setSortDialogOpen(false);
      setSortPopoverOpen(false);
    };
    desktop.addEventListener("change", closeOverlays);
    return () => desktop.removeEventListener("change", closeOverlays);
  }, []);

  useEffect(() => {
    setSearchValue(query);
  }, [query]);

  useEffect(() => {
    paramsRef.current = searchParams.toString();
  }, [searchParams]);

  useEffect(() => {
    tagsRef.current = tags;
  }, [tags]);

  useEffect(() => {
    setSliderValue([minRating, maxRating]);
  }, [minRating, maxRating]);

  useEffect(() => {
    return () => clearTimeout(searchTimeoutRef.current);
  }, []);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(paramsRef.current);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      params.delete("page");
      // Drop legacy single-tag param if we're writing the new one.
      if ("tags" in updates) params.delete("tag");
      const qs = params.toString();
      paramsRef.current = qs;
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router],
  );

  function handleSearch(term: string) {
    setSearchValue(term);
    clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      updateParams({ q: term || null });
    }, 300);
  }

  function clearSearch() {
    clearTimeout(searchTimeoutRef.current);
    setSearchValue("");
    updateParams({ q: null });
  }

  function commitRating(next: readonly number[]) {
    const [nextMin, nextMax] = next;
    updateParams({
      minRating: nextMin === MIN_RATING ? null : String(nextMin),
      maxRating: nextMax === MAX_RATING ? null : String(nextMax),
    });
  }

  function toggleTag(tag: string) {
    const currentTags = tagsRef.current;
    if (!currentTags.includes(tag) && currentTags.length >= maxTagFilters) {
      return;
    }
    const next = currentTags.includes(tag)
      ? currentTags.filter((t) => t !== tag)
      : [...currentTags, tag];
    tagsRef.current = next;
    updateParams({ tags: next.length === 0 ? null : next.join(",") });
  }

  function clearTags() {
    tagsRef.current = [];
    updateParams({ tags: null });
  }

  function updateSort(nextSort: ProblemSort) {
    setSortDialogOpen(false);
    setSortPopoverOpen(false);
    updateParams({
      sort: nextSort === DEFAULT_PROBLEM_SORT ? null : nextSort,
    });
  }

  function clearFilters() {
    clearTimeout(searchTimeoutRef.current);
    setSearchValue("");
    setSliderValue([MIN_RATING, MAX_RATING]);
    setSortDialogOpen(false);
    setSortPopoverOpen(false);
    setRatingDialogOpen(false);
    setRatingPopoverOpen(false);
    setTagDialogOpen(false);
    setTagPopoverOpen(false);
    tagsRef.current = [];
    updateParams({
      q: null,
      tags: null,
      minRating: null,
      maxRating: null,
      sort: null,
    });
  }

  function resetRating() {
    setSliderValue([MIN_RATING, MAX_RATING]);
    updateParams({ minRating: null, maxRating: null });
  }

  const committedRatingActive =
    minRating !== MIN_RATING || maxRating !== MAX_RATING;
  const sliderRatingActive =
    sliderValue[0] !== MIN_RATING || sliderValue[1] !== MAX_RATING;
  const activeFilterCount =
    (query ? 1 : 0) +
    (committedRatingActive ? 1 : 0) +
    (tags.length > 0 ? 1 : 0);
  const sortLabel = problemSortLabel(sort);

  // Push selected tags to the top of the tag list for nicer UX.
  const sortedTagList = useMemo(() => {
    const selected = new Set(tags);
    const others = availableTags.filter((t) => !selected.has(t));
    return [...tags.filter((t) => availableTags.includes(t)), ...others];
  }, [availableTags, tags]);

  const sortTriggerContent = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <ListFilter
          data-icon="inline-start"
          className="text-muted-foreground"
        />
        <span className="truncate">{sortLabel}</span>
      </span>
      <ChevronDown data-icon="inline-end" />
    </>
  );

  const ratingTriggerContent = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <SlidersHorizontal
          data-icon="inline-start"
          className="text-muted-foreground"
        />
        <span className="truncate tabular-nums">
          {sliderRatingActive
            ? `${sliderValue[0]}–${sliderValue[1]}`
            : "Rating"}
        </span>
      </span>
      <ChevronDown data-icon="inline-end" />
    </>
  );

  const tagTriggerContent = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <Tag data-icon="inline-start" className="text-muted-foreground" />
        <span className="truncate">Tags</span>
        {tags.length > 0 && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {tags.length}
          </span>
        )}
      </span>
      <ChevronDown data-icon="inline-end" />
    </>
  );

  const sortMenu = (
    <Command>
      <CommandList className="max-h-[min(22rem,calc(100dvh-8rem))]">
        <CommandGroup heading="Sort by">
          {PROBLEM_SORT_OPTIONS.map((option) => (
            <CommandItem
              key={option.value}
              value={option.value}
              onSelect={() => updateSort(option.value)}
              data-checked={option.value === sort}
              aria-label={`${option.label}${option.value === sort ? ", current sort" : ""}`}
              className="cursor-pointer"
            >
              <div className="min-w-0">
                <div className="truncate">{option.label}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {option.description}
                </div>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );

  const ratingPanel = (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium">Rating range</div>
          <div className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
            {sliderValue[0]}–{sliderValue[1]}
          </div>
        </div>
        {sliderRatingActive && (
          <Button variant="ghost" size="xs" onClick={resetRating}>
            Reset
          </Button>
        )}
      </div>
      <Slider
        min={MIN_RATING}
        max={MAX_RATING}
        step={RATING_STEP}
        minStepsBetweenValues={0}
        thumbLabels={["Minimum rating", "Maximum rating"]}
        value={sliderValue}
        onValueChange={(value) => {
          if (Array.isArray(value)) {
            setSliderValue([value[0], value[1]] as [number, number]);
          }
        }}
        onValueCommitted={(value) => {
          if (Array.isArray(value)) {
            commitRating(value);
          }
        }}
      />
      <div className="flex justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
        <span>{MIN_RATING}</span>
        <span>{MAX_RATING}</span>
      </div>
    </div>
  );

  const tagMenu = (
    <Command
      // cmdk needs explicit filter for our string items
      filter={(value, search) =>
        value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
      }
    >
      <CommandInput placeholder="Search tags" />
      <CommandList className="max-h-[min(22rem,calc(100dvh-9rem))]">
        <CommandEmpty>No tags found</CommandEmpty>
        <CommandGroup heading={`Match any, up to ${maxTagFilters}`}>
          {sortedTagList.map((tag) => {
            const selected = tags.includes(tag);
            const disabled = !selected && tags.length >= maxTagFilters;
            return (
              <CommandItem
                key={tag}
                value={tag}
                onSelect={() => toggleTag(tag)}
                disabled={disabled}
                aria-label={`${tag}${selected ? ", selected" : ""}`}
                className="cursor-pointer"
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded border",
                    selected
                      ? "border-foreground bg-foreground text-background"
                      : "border-border",
                  )}
                >
                  {selected && <Check />}
                </span>
                <span className="truncate">{tag}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );

  return (
    <div className="flex flex-col gap-4" aria-busy={isPending}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1">
          <InputGroup className="h-10 rounded-lg border-border bg-background">
            <label htmlFor="problem-search" className="sr-only">
              Search problems by name, ID, or Codeforces URL
            </label>
            <InputGroupInput
              id="problem-search"
              placeholder="Problem ID, name, or Codeforces URL"
              maxLength={MAX_PROBLEM_INPUT_LENGTH}
              value={searchValue}
              onChange={(e) => handleSearch(e.target.value)}
              className="text-base placeholder:text-muted-foreground md:text-sm"
            />
            <InputGroupAddon align="inline-start" aria-hidden="true">
              <Search />
            </InputGroupAddon>
            {searchValue && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Clear search"
                  onClick={clearSearch}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <div
            aria-live="polite"
            className="mt-2 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
          >
            <span>
              <span className="tabular-nums">
                {totalCount.toLocaleString("en-US")}
              </span>{" "}
              {totalCount === 1 ? "match" : "matches"}
            </span>
            {activeFilterCount > 0 && (
              <span>
                {activeFilterCount} active filter
                {activeFilterCount === 1 ? "" : "s"}
              </span>
            )}
            {isPending && <span>Updating…</span>}
            {(activeFilterCount > 0 || sort !== DEFAULT_PROBLEM_SORT) && (
              <Button variant="ghost" size="xs" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-2 md:grid-cols-3 xl:shrink-0 xl:grid-cols-[13rem_9rem_8rem]">
          <div className="col-span-2 md:col-span-1">
            <div className="md:hidden">
              <Dialog open={sortDialogOpen} onOpenChange={setSortDialogOpen}>
                <DialogTrigger
                  render={
                    <Button
                      variant="outline"
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {sortTriggerContent}
                </DialogTrigger>
                <DialogContent
                  className="max-h-[calc(100dvh-2rem)] overflow-hidden p-0 sm:max-w-md"
                  showCloseButton={false}
                >
                  <DialogHeader className="sr-only">
                    <DialogTitle>Sort problems</DialogTitle>
                    <DialogDescription>
                      Choose how the problem list should be sorted.
                    </DialogDescription>
                  </DialogHeader>
                  {sortMenu}
                  <DialogFooter className="m-0" showCloseButton />
                </DialogContent>
              </Dialog>
            </div>

            <div className="hidden md:block">
              <Popover open={sortPopoverOpen} onOpenChange={setSortPopoverOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {sortTriggerContent}
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 p-0" sideOffset={6}>
                  {sortMenu}
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div>
            <div className="md:hidden">
              <Dialog
                open={ratingDialogOpen}
                onOpenChange={setRatingDialogOpen}
              >
                <DialogTrigger
                  render={
                    <Button
                      variant={committedRatingActive ? "secondary" : "outline"}
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {ratingTriggerContent}
                </DialogTrigger>
                <DialogContent
                  className="max-h-[calc(100dvh-2rem)] overflow-hidden p-0 sm:max-w-md"
                  showCloseButton={false}
                >
                  <DialogHeader className="sr-only">
                    <DialogTitle>Filter by rating</DialogTitle>
                    <DialogDescription>
                      Pick the Codeforces rating range.
                    </DialogDescription>
                  </DialogHeader>
                  {ratingPanel}
                  <DialogFooter className="m-0" showCloseButton />
                </DialogContent>
              </Dialog>
            </div>

            <div className="hidden md:block">
              <Popover
                open={ratingPopoverOpen}
                onOpenChange={setRatingPopoverOpen}
              >
                <PopoverTrigger
                  render={
                    <Button
                      variant={committedRatingActive ? "secondary" : "outline"}
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {ratingTriggerContent}
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-[min(20rem,calc(100vw-2rem))] p-0"
                  sideOffset={6}
                >
                  {ratingPanel}
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div>
            <div className="md:hidden">
              <Dialog open={tagDialogOpen} onOpenChange={setTagDialogOpen}>
                <DialogTrigger
                  render={
                    <Button
                      variant={tags.length > 0 ? "secondary" : "outline"}
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {tagTriggerContent}
                </DialogTrigger>
                <DialogContent
                  className="max-h-[calc(100dvh-2rem)] overflow-hidden p-0 sm:max-w-md"
                  showCloseButton={false}
                >
                  <DialogHeader className="sr-only">
                    <DialogTitle>Filter by tags</DialogTitle>
                    <DialogDescription>
                      Choose one or more Codeforces tags.
                    </DialogDescription>
                  </DialogHeader>
                  {tagMenu}
                  <DialogFooter className="m-0" showCloseButton />
                </DialogContent>
              </Dialog>
            </div>

            <div className="hidden md:block">
              <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant={tags.length > 0 ? "secondary" : "outline"}
                      size="lg"
                      className="h-10 w-full min-w-0 justify-between gap-2 px-3"
                    />
                  }
                >
                  {tagTriggerContent}
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-[min(20rem,calc(100vw-2rem))] p-0"
                  sideOffset={6}
                >
                  {tagMenu}
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </div>

      {(tags.length > 0 || committedRatingActive) && (
        <div className="flex flex-wrap items-center gap-2">
          {committedRatingActive && (
            <Badge
              variant="outline"
              className="h-7 cursor-pointer gap-1.5 border-border bg-background pr-1.5 pl-2.5 text-xs"
              render={
                <button
                  type="button"
                  aria-label={`Remove ${minRating} to ${maxRating} rating filter`}
                  onClick={resetRating}
                />
              }
            >
              <span className="tabular-nums">
                {minRating}–{maxRating}
              </span>
              <X data-icon="inline-end" className="text-muted-foreground" />
            </Badge>
          )}

          {tags.map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className="h-7 cursor-pointer gap-1.5 border-border bg-background pr-1.5 pl-2.5 text-xs"
              render={
                <button
                  type="button"
                  aria-label={`Remove ${tag} tag filter`}
                  onClick={() => toggleTag(tag)}
                />
              }
            >
              {tag}
              <X data-icon="inline-end" className="text-muted-foreground" />
            </Badge>
          ))}

          {tags.length > 1 && (
            <Button variant="ghost" size="xs" onClick={clearTags}>
              Clear tags
            </Button>
          )}
        </div>
      )}

      {tags.length === 0 && availableTags.length === 0 && (
        <div className="text-xs text-muted-foreground">No tags yet</div>
      )}
    </div>
  );
}
