/** @jsxImportSource @opentui/react */
import type { ScrollBoxRenderable } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useEffect, useRef, useState } from "react";
import type { GenerationBatch, GenerationJob } from "../generation-batch";
import {
  color,
  Header,
  type HeaderProps,
  Hint,
  Problem,
  spinner,
} from "./theme";
import { useLinkClick } from "./use-link-click";

function elapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}

function jobStatus(job: GenerationJob, now: number) {
  switch (job.result?.outcome) {
    case "succeeded":
      return { fg: color.green, text: "✓ Saved" };
    case "unsolvable":
      return { fg: color.purple, text: "– Unsolvable" };
    case "failed":
      return { fg: color.red, text: "× Failed" };
    default: {
      const last = job.activity.at(-1);
      const stage = last?.kind === "warning" ? "Running" : last?.message;
      return { fg: color.blue, text: `${spinner(now)} ${stage}` };
    }
  }
}

function status(batch: GenerationBatch) {
  if (batch.signal.aborted) return "Interrupting";
  if (batch.finishedAt) return batch.failed ? "Failed" : "Finished";
  if (batch.gate.stopped || batch.gate.quitting) return "Finishing";
  if (batch.exhausted) return "Queue empty";
  if (batch.gate.paused) return "Claims paused";
  return "Running";
}

function Progress({
  batch,
  now,
  width,
}: {
  batch: GenerationBatch;
  now: number;
  width: number;
}) {
  const { runCount, parallel } = batch.settings;
  const settled = batch.completed + batch.failedAttempts;
  const caption = status(batch);
  const time = elapsed((batch.finishedAt ?? now) - batch.startedAt);
  const count = `${settled}/${runCount}`;
  const size = Math.max(
    0,
    width - caption.length - time.length - count.length - 8,
  );
  const filled = Math.floor((size * settled) / runCount);
  const live = batch.jobs.reduce(
    (sum, job) => sum + (job.result ? 0 : (job.tokens ?? 0)),
    0,
  );
  const short = width < 66;
  return (
    <box flexShrink={0}>
      <box flexDirection="row" gap={2} height={1}>
        <text fg={batch.signal.aborted ? color.red : color.brand}>
          <b>● {caption}</b>
        </text>
        <text fg={color.text}>
          <b>{count}</b>
        </text>
        <text fg={color.line} flexGrow={1} wrapMode="none">
          <span fg={color.brand}>{"━".repeat(filled)}</span>
          {"━".repeat(size - filled)}
        </text>
        <text fg={color.text}>{time}</text>
      </box>
      <box
        flexDirection="row"
        flexWrap="wrap"
        columnGap={short ? 2 : 3}
        marginTop={width < 55 ? 0 : 1}
      >
        <text fg={color.blue}>
          {batch.active}/{Math.min(parallel, runCount)} active
        </text>
        <text fg={color.green}>{batch.completed - batch.unsolvable} saved</text>
        <text fg={color.purple}>
          {batch.unsolvable} {short ? "unsolv." : "unsolvable"}
        </text>
        <text fg={batch.failedAttempts ? color.red : color.muted}>
          {batch.failedAttempts} failed
        </text>
        <text fg={color.muted} flexGrow={1} textAlign="right">
          {(batch.totalTokens + live).toLocaleString()} tokens
        </text>
      </box>
    </box>
  );
}

type JobsProps = {
  jobs: GenerationJob[];
  now: number;
  selected: number;
  select: (index: number) => void;
  rows: number;
  wide: boolean;
};

function Jobs({ jobs, now, selected, select, rows, wide }: JobsProps) {
  const { width } = useTerminalDimensions();
  const start = Math.max(
    0,
    Math.min(jobs.length - rows, selected - Math.floor(rows / 2)),
  );
  return (
    <box
      backgroundColor={color.panel}
      width={wide ? "48%" : "100%"}
      paddingY={wide ? 1 : 0}
      flexShrink={0}
      onMouseScroll={(e) =>
        select(selected + (e.scroll?.direction === "up" ? -1 : 1))
      }
    >
      <box
        flexDirection="row"
        justifyContent="space-between"
        paddingX={2}
        marginBottom={wide ? 1 : 0}
      >
        <text fg={color.muted}>
          <b>JOBS</b>
        </text>
        <text fg={color.dim}>
          {selected + 1} of {jobs.length}
        </text>
      </box>
      {jobs.slice(start, start + rows).map((job, i) => {
        const active = start + i === selected;
        const state = jobStatus(job, now);
        return (
          // biome-ignore lint/a11y/noStaticElementInteractions: OpenTUI box with arrow-key navigation.
          <box
            key={job.claim.claimId}
            backgroundColor={active ? color.raised : color.panel}
            onMouseDown={() => select(start + i)}
            height={wide ? 2 : 1}
            paddingRight={2}
            border={["left"]}
            borderColor={active ? color.brand : color.panel}
            paddingLeft={1}
          >
            <box flexDirection="row" gap={2}>
              <text fg={active ? color.brand : color.text} flexShrink={0}>
                <b>{job.label}</b>
              </text>
              <text
                fg={active ? color.text : color.muted}
                flexGrow={1}
                flexBasis={0}
                flexShrink={1}
                truncate
                wrapMode="none"
              >
                {width >= 48 ? job.claim.problem.name : ""}
              </text>
              {!wide && (
                <text fg={state.fg} width={16} truncate wrapMode="none">
                  {state.text.replace("Uploading transcript", "Uploading")}
                </text>
              )}
              <text fg={color.muted} flexShrink={0}>
                {elapsed((job.finishedAt ?? now) - job.startedAt)}
              </text>
            </box>
            {wide && (
              <box flexDirection="row" justifyContent="space-between">
                <text fg={state.fg} truncate wrapMode="none" flexShrink={1}>
                  {state.text}
                </text>
                <text fg={color.dim}>
                  {job.tokens === null ? "—" : job.tokens.toLocaleString()}{" "}
                  tokens
                </text>
              </box>
            )}
          </box>
        );
      })}
    </box>
  );
}

function Inspector({
  job,
  now,
  compact,
  target,
}: {
  job: GenerationJob;
  now: number;
  compact: boolean;
  target: string;
}) {
  const log = useRef<ScrollBoxRenderable>(null);
  const linkClick = useLinkClick();
  const { problem, selectionReason } = job.claim;
  const state = jobStatus(job, now);
  useKeyboard((key) => {
    if (key.name === "pageup") log.current?.scrollBy(-1, "viewport");
    if (key.name === "pagedown") log.current?.scrollBy(1, "viewport");
    if (key.name === "end") log.current?.scrollTo(Infinity);
  });
  return (
    <box
      flexGrow={1}
      flexBasis={0}
      backgroundColor={color.panel}
      paddingX={2}
      paddingY={compact ? 0 : 1}
    >
      <Problem problem={problem} tags={!compact} />
      {!compact && (
        <text
          {...linkClick}
          fg={color.dim}
          truncate
          wrapMode="none"
          flexShrink={0}
        >
          {selectionReason} · attempt {problem.generationAttempts}
          {"  ·  "}
          <a
            fg={color.blue}
            href={`${target}/problem/${problem.contestId}/${problem.index}`}
          >
            Nudge ↗
          </a>
          {job.transcriptUrl && (
            <a fg={color.blue} href={job.transcriptUrl}>
              {" "}
              Transcript ↗
            </a>
          )}
        </text>
      )}
      <box
        flexDirection="row"
        flexShrink={0}
        gap={2}
        marginTop={compact ? 0 : 1}
        marginBottom={compact ? 0 : 1}
      >
        <text
          fg={state.fg}
          truncate
          wrapMode="none"
          flexGrow={1}
          flexShrink={1}
        >
          <b>{state.text}</b>
        </text>
        <text fg={color.muted}>
          {job.tools} {job.tools === 1 ? "tool" : "tools"} ·{" "}
          {job.tokens?.toLocaleString() ?? "—"} tokens
        </text>
      </box>
      <scrollbox
        ref={log}
        stickyScroll
        stickyStart="bottom"
        flexGrow={1}
        flexBasis={0}
        scrollbarOptions={{
          showArrows: false,
          trackOptions: {
            foregroundColor: color.dim,
            backgroundColor: color.raised,
          },
        }}
      >
        {job.activity.map((entry) => (
          <text
            key={entry.id}
            fg={entry.kind === "warning" ? color.red : color.muted}
          >
            <span fg={color.dim}>{elapsed(entry.time - job.startedAt)} </span>
            {entry.kind === "tool" ? (
              <span fg={color.brand}>◇ </span>
            ) : (
              <span fg={color.line}>│ </span>
            )}
            {entry.message}
          </text>
        ))}
        {job.result && (
          <text fg={state.fg}>
            <span fg={color.dim}>
              {elapsed((job.finishedAt ?? now) - job.startedAt)}{" "}
            </span>
            {job.result.outcome === "failed" ? job.result.error : state.text}
          </text>
        )}
      </scrollbox>
    </box>
  );
}

export function Monitor({
  batch,
  details,
  host,
  target,
}: HeaderProps & { batch: GenerationBatch; target: string }) {
  const { width, height } = useTerminalDimensions();
  const [now, setNow] = useState(Date.now);
  const [pinned, setPinned] = useState<number | null>(null);
  // Sample the worker state on the same clock as the spinner. A burst of
  // concurrent tool events doesn't need one React render per event.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 140);
    return () => clearInterval(timer);
  }, []);
  const { jobs, gate } = batch;
  const active = jobs.findLastIndex((job) => !job.result);
  const selected = pinned ?? (active < 0 ? jobs.length - 1 : active);
  const job = jobs[selected];
  const multiple = batch.settings.runCount > 1;
  const wide = width >= 100 && height >= 21;
  const compact = width < 65 || height < 21;
  const rows = wide
    ? Math.floor((height - 16) / 2)
    : Math.max(1, Math.min(6, Math.floor((height - 13) / 2)));
  const select = (index: number) => {
    if (jobs.length) setPinned(Math.max(0, Math.min(jobs.length - 1, index)));
  };
  useKeyboard((key) => {
    if (key.ctrl || key.meta) return;
    if (key.name === "p" && !key.repeated) gate.togglePause();
    if (key.name === "up" || key.name === "k") select(selected - 1);
    if (key.name === "down" || key.name === "j") select(selected + 1);
    if (key.name === "home") select(0);
    if (key.name === "end" || key.name === "escape") setPinned(null);
  });

  return (
    <box
      width="100%"
      height="100%"
      backgroundColor={color.base}
      paddingX={compact ? 1 : 2}
      paddingY={compact ? 0 : 1}
      gap={height < 16 ? 0 : 1}
    >
      <Header details={details} host={host} compact={compact} />
      <Progress batch={batch} now={now} width={width - (compact ? 2 : 4)} />
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection={wide ? "row" : "column"}
        gap={1}
      >
        {multiple && job && (
          <Jobs
            jobs={jobs}
            selected={selected}
            select={select}
            now={now}
            rows={rows}
            wide={wide}
          />
        )}
        {job ? (
          <Inspector
            key={job.claim.claimId}
            job={job}
            now={now}
            compact={(!wide && multiple) || compact}
            target={target}
          />
        ) : (
          <text fg={color.muted}>
            {spinner(now)} Claiming the next problem…
          </text>
        )}
      </box>
      <box
        flexDirection="row"
        flexWrap="wrap"
        columnGap={width < 85 ? 2 : 3}
        flexShrink={0}
      >
        {multiple && <Hint keys="↑↓" label="jobs" />}
        {pinned !== null && <Hint keys="End" label="follow" />}
        {!compact && <Hint keys="PgUp/Dn" label="log" />}
        {!gate.stopped && !batch.signal.aborted && (
          <>
            {multiple && !gate.quitting && (
              <Hint keys="p" label={gate.paused ? "resume" : "pause"} />
            )}
            <Hint keys="q" label={gate.quitting ? "cancel quit" : "finish"} />
          </>
        )}
        <Hint keys="Ctrl+C" label="abort" />
      </box>
    </box>
  );
}
