import { emitKeypressEvents } from "node:readline";

/** Controls admission of new work; never interrupts an already claimed job. */
export class BatchGate {
  paused = false;
  stopped = false;
  quitting = false;
  private wake: (() => void) | undefined;

  togglePause() {
    if (this.stopped || this.quitting) return;
    this.paused = !this.paused;
    this.wake?.();
  }

  toggleQuit() {
    if (this.stopped) return;
    this.quitting = !this.quitting;
    this.wake?.();
  }

  onIdle() {
    if (this.quitting) this.wake?.();
  }

  stop() {
    this.quitting = false;
    this.stopped = true;
    this.wake?.();
  }

  async waitForNext(signal: AbortSignal, isIdle: () => boolean) {
    const wake = () => this.wake?.();
    signal.addEventListener("abort", wake);
    try {
      while (
        (this.paused || this.quitting) &&
        !this.stopped &&
        !signal.aborted
      ) {
        if (this.quitting && isIdle()) {
          this.stop();
          break;
        }
        await new Promise<void>((resolve) => {
          this.wake = resolve;
        });
      }
      signal.throwIfAborted();
      return !this.stopped;
    } finally {
      this.wake = undefined;
      signal.removeEventListener("abort", wake);
    }
  }
}

export function attachBatchKeyboard(
  gate: BatchGate,
  log: (message: string) => void,
  interrupt: () => void,
) {
  const input = process.stdin;
  if (!input.isTTY || !process.stdout.isTTY) return () => {};

  const wasRaw = input.isRaw;
  const wasFlowing = input.readableFlowing;
  emitKeypressEvents(input);
  const onKey = (
    _text: string,
    key: { name?: string; ctrl?: boolean; meta?: boolean },
  ) => {
    if (key.ctrl && key.name === "c") {
      interrupt();
    } else if (
      !key.ctrl &&
      !key.meta &&
      key.name === "p" &&
      !gate.stopped &&
      !gate.quitting
    ) {
      gate.togglePause();
      log(
        gate.paused
          ? "Pause requested. Claimed generations will finish and save; press p to resume or q to finish and exit."
          : "Resumed. New generations may start.",
      );
    } else if (!key.ctrl && !key.meta && key.name === "q" && !gate.stopped) {
      gate.toggleQuit();
      log(
        gate.quitting
          ? "Finishing active jobs. Press q to cancel quit."
          : gate.paused
            ? "Quit canceled. Claims remain paused."
            : "Quit canceled. Resuming claims.",
      );
    }
  };
  input.on("keypress", onKey);
  input.setRawMode(true);
  input.resume();
  log(
    "p pause/resume new claims | q finish active jobs and exit | Ctrl+C abort",
  );
  return () => {
    input.off("keypress", onKey);
    input.setRawMode(wasRaw);
    if (wasFlowing !== true) input.pause();
  };
}
