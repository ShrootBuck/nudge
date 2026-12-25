/** @jsxImportSource @opentui/react */
import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import type { OpenCodePreflight } from "../../src/lib/ai/opencode";
import { previewNextGeneration } from "../../src/lib/generation-api";
import { siteApiUrl } from "../../src/lib/site-api";
import type { BatchSettings, GenerationBatch } from "../generation-batch";
import { Monitor } from "./monitor";
import { Setup } from "./setup";
import { color, Wordmark } from "./theme";

export async function openDashboard(
  controller: AbortController,
  interrupt: () => void,
) {
  const { signal } = controller;
  const { host, origin } = siteApiUrl("/");
  const renderer = await createCliRenderer({
    exitOnCtrlC: false,
    exitSignals: [],
    consoleMode: "disabled",
    backgroundColor: color.base,
  });
  const root = createRoot(renderer);
  let batch: GenerationBatch | undefined;

  renderer.keyInput.on("keypress", (key) => {
    if (key.ctrl && key.name === "c") interrupt();
    if (!key.ctrl && !key.meta && key.name === "q" && !key.repeated) {
      if (batch) batch.gate.toggleQuit();
      else controller.abort();
    }
  });
  root.render(
    <box
      width="100%"
      height="100%"
      justifyContent="center"
      alignItems="center"
      gap={1}
    >
      <Wordmark />
      <text fg={color.muted}>Checking OpenCode…</text>
    </box>,
  );

  return {
    async configure(details: OpenCodePreflight) {
      const settings = Promise.withResolvers<BatchSettings>();
      let busy = false;
      const abort = () => settings.reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      function draw(
        preview?: Awaited<ReturnType<typeof previewNextGeneration>>,
      ) {
        root.render(
          <Setup
            host={host}
            details={details}
            preview={preview}
            onStart={(values) => {
              if (busy) return;
              busy = true;
              settings.resolve(values);
            }}
            onRefresh={refresh}
          />,
        );
      }
      function refresh() {
        if (busy) return;
        busy = true;
        draw();
        void previewNextGeneration(signal).then((preview) => {
          if (signal.aborted) return;
          busy = false;
          draw(preview);
        }, settings.reject);
      }
      try {
        refresh();
        return await settings.promise;
      } finally {
        signal.removeEventListener("abort", abort);
      }
    },
    showBatch(details: OpenCodePreflight, running: GenerationBatch) {
      batch = running;
      root.render(
        <Monitor
          details={details}
          host={host}
          target={origin}
          batch={running}
        />,
      );
    },
    async close() {
      renderer.destroy();
      await renderer.closed;
    },
  };
}
