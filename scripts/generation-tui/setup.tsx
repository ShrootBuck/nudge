/** @jsxImportSource @opentui/react */
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useRef, useState } from "react";
import type { previewNextGeneration } from "../../src/lib/generation-api";
import type { BatchSettings } from "../generation-batch";
import { color, Header, type HeaderProps, Hint, Problem } from "./theme";

type Props = HeaderProps & {
  preview?: Awaited<ReturnType<typeof previewNextGeneration>>;
  onStart: (settings: BatchSettings) => void;
  onRefresh: () => void;
};

function settings(values: string[]) {
  const [runCount, parallel] = values.map(Number);
  return runCount > 0 &&
    parallel > 0 &&
    Number.isSafeInteger(runCount) &&
    Number.isSafeInteger(parallel)
    ? { runCount, parallel }
    : null;
}

export function Setup({ details, host, preview, onStart, onRefresh }: Props) {
  const { width, height } = useTerminalDimensions();
  const compact = height < 20 || width < 62;
  // A terminal can deliver digits, Tab and Enter in a single read. Enter
  // must submit all those edits even before React commits the next frame.
  const draft = useRef({ values: ["1", "1"], field: 0, replace: true });
  const [{ values, field }, render] = useState(draft.current);
  const valid = !!settings(values);
  const update = (patch: Partial<typeof draft.current>) => {
    draft.current = { ...draft.current, ...patch };
    render(draft.current);
  };
  const focus = (field: number) => update({ field, replace: true });

  useKeyboard((key) => {
    if (key.ctrl || key.meta) return;
    const { values, field, replace } = draft.current;
    const value = values[field];
    const edit = (text: string, fresh = false) => {
      update({ values: values.with(field, text), replace: fresh });
    };
    if (key.name === "tab" || key.name === "up" || key.name === "down") {
      focus(1 - field);
    } else if (key.name === "left" || key.name === "right") {
      edit(
        String(Math.max(1, Number(value) + (key.name === "right" ? 1 : -1))),
        true,
      );
    } else if (key.name === "backspace") {
      edit(value.slice(0, -1));
    } else if (/^\d$/.test(key.sequence)) {
      const next = (replace ? "" : value) + key.sequence;
      if (Number.isSafeInteger(Number(next))) edit(String(Number(next)));
    } else if (key.name === "r" && preview !== undefined) {
      onRefresh();
    } else if (key.name === "return" && preview && !key.repeated) {
      const batch = settings(values);
      if (batch) onStart(batch);
    }
  });

  return (
    <box
      width="100%"
      height="100%"
      backgroundColor={color.base}
      justifyContent="center"
      alignItems="center"
      paddingX={2}
    >
      <box width="100%" maxWidth={76} gap={compact ? 1 : 2}>
        <Header details={details} host={host} compact={compact} />
        <box
          backgroundColor={color.panel}
          paddingX={2}
          paddingY={compact ? 0 : 1}
          gap={compact ? 0 : 1}
        >
          <box flexDirection="row" justifyContent="space-between">
            <text fg={color.muted}>
              <b>NEXT IN QUEUE</b>
            </text>
            {preview && (
              <text fg={color.blue}>
                {preview.selectionReason}{" "}
                <span fg={color.dim}>
                  · attempt {preview.problem.generationAttempts + 1}
                </span>
              </text>
            )}
          </box>
          {preview ? (
            <Problem problem={preview.problem} tags={height >= 15} />
          ) : (
            <text fg={color.text}>
              {preview === null
                ? "No eligible problems. Press r to refresh."
                : "Checking the queue…"}
            </text>
          )}
        </box>
        <box flexDirection={width < 46 ? "column" : "row"} gap={1}>
          {["Batch size", "Parallel jobs"].map((label, index) => {
            const selected = index === field;
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: OpenTUI box with keyboard field selection.
              <box
                key={label}
                flexGrow={1}
                flexBasis={0}
                flexDirection="row"
                alignItems="center"
                height={compact ? 1 : 3}
                paddingX={1}
                gap={1}
                onMouseDown={() => focus(index)}
                backgroundColor={selected ? color.select : color.panel}
                border={["left"]}
                borderColor={selected ? color.brand : color.line}
              >
                <text
                  fg={selected ? color.brand : color.muted}
                  flexGrow={1}
                  truncate
                  wrapMode="none"
                >
                  {label}
                </text>
                <text fg={color.text}>
                  <b>{values[index]}</b>
                  <span fg={color.brand}>{selected ? "▏" : " "}</span>
                </text>
              </box>
            );
          })}
        </box>
        <box gap={1}>
          {!valid && (
            <text fg={color.red}>
              Enter a positive whole number in both fields.
            </text>
          )}
          <box
            flexDirection="row"
            flexWrap="wrap"
            columnGap={width >= 72 ? 3 : 2}
          >
            <Hint keys="Enter" label="Start" primary={valid && !!preview} />
            <Hint keys="Tab" label="field" />
            <Hint keys="← →" label="adjust" />
            <Hint keys="r" label="refresh" />
            <Hint keys="q" label="quit" />
          </box>
        </box>
      </box>
    </box>
  );
}
