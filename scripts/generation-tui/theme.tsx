/** @jsxImportSource @opentui/react */
import type { OpenCodePreflight } from "../../src/lib/ai/opencode";
import { toProblemLabel } from "../../src/lib/generate-content/execution";
import type { GenerationClaim } from "../../src/lib/generation-contract";
import { cfProblemsetUrl } from "../../src/lib/utils";
import { useLinkClick } from "./use-link-click";

export const color = {
  base: "#11151c",
  panel: "#1a202a",
  raised: "#232b36",
  select: "#33302a",
  brand: "#f4c95d",
  ink: "#17212b",
  text: "#f4f1ea",
  muted: "#a2afc1",
  dim: "#79879c",
  line: "#394352",
  green: "#55dba5",
  red: "#ff807e",
  blue: "#87bdff",
  purple: "#c7a7ff",
};

export type HeaderProps = {
  details: Pick<OpenCodePreflight, "displayName" | "version">;
  host: string;
};

export function Wordmark() {
  return (
    <text fg={color.brand} flexShrink={0} wrapMode="none">
      {
        "█▄  █ █   █ █▀▀▄ ▄▀▀▀ █▀▀▀\n█ ▀▄█ █   █ █  █ █ ▀█ █▀▀\n█   █ ▀▄▄▄▀ █▄▄▀ ▀▄▄█ █▄▄▄"
      }
    </text>
  );
}

export function Header({
  details,
  host,
  compact,
}: HeaderProps & { compact: boolean }) {
  return (
    <box flexDirection="row" gap={2} height={compact ? 1 : 3} flexShrink={0}>
      {compact ? (
        <text fg={color.brand}>
          <b>Nudge</b>
        </text>
      ) : (
        <Wordmark />
      )}
      <box flexGrow={1} flexShrink={1} justifyContent="space-between">
        {!compact && (
          <text fg={color.text}>
            <b>Generations</b>
          </text>
        )}
        <text fg={color.muted} truncate wrapMode="none">
          {details.displayName}
        </text>
      </box>
      <box alignItems="flex-end" maxWidth="45%" justifyContent="space-between">
        <text fg={color.muted} wrapMode="none" truncate>
          <span fg={color.green}>● </span>
          {host}
        </text>
        {!compact && <text fg={color.dim}>OpenCode {details.version}</text>}
      </box>
    </box>
  );
}

export function Problem({
  problem,
  tags = true,
}: {
  problem: GenerationClaim["problem"];
  tags?: boolean;
}) {
  const url = cfProblemsetUrl(problem.contestId, problem.index);
  const linkClick = useLinkClick();
  return (
    <box flexShrink={0}>
      <box flexDirection="row" gap={2} height={1}>
        <text
          fg={color.text}
          {...linkClick}
          flexGrow={1}
          flexShrink={1}
          truncate
          wrapMode="none"
        >
          <a href={url} fg={color.brand}>
            <b>{toProblemLabel(problem)}</b>
          </a>
          {"  "}
          <b>{problem.name}</b>
        </text>
        <text fg={color.muted} flexShrink={0}>
          {problem.rating === null ? "Unrated" : `★ ${problem.rating}`}
        </text>
      </box>
      {tags && problem.tags.length > 0 && (
        <text fg={color.muted} truncate wrapMode="none">
          {problem.tags.join(" · ")}
        </text>
      )}
    </box>
  );
}

export function Hint({
  keys,
  label,
  primary = false,
}: {
  keys: string;
  label: string;
  primary?: boolean;
}) {
  return (
    <text
      fg={primary ? color.ink : color.muted}
      bg={primary ? color.brand : undefined}
      wrapMode="none"
    >
      <b fg={primary ? color.ink : color.text}>
        {primary ? " " : ""}
        {keys}
      </b>{" "}
      {label}
      {primary ? " " : ""}
    </text>
  );
}

export function spinner(now: number) {
  return "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"[Math.floor(now / 140) % 10];
}
