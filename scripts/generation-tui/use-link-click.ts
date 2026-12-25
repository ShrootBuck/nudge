import { MouseButton, type MouseEvent } from "@opentui/core";
import { useRenderer } from "@opentui/react";
import { useRef } from "react";

// Mouse reporting can prevent the terminal from opening OSC 8 links itself.
export function useLinkClick() {
  const renderer = useRenderer();
  const pressed = useRef<string | null>(null);
  return {
    onMouseDown(event: MouseEvent) {
      pressed.current =
        event.button === MouseButton.LEFT
          ? renderer.getLinkAt(event.x, event.y)
          : null;
    },
    onMouseDrag() {
      pressed.current = null;
    },
    onMouseUp(event: MouseEvent) {
      const href = pressed.current;
      pressed.current = null;
      if (
        !href ||
        event.button !== MouseButton.LEFT ||
        renderer.getLinkAt(event.x, event.y) !== href
      )
        return;

      const url = URL.parse(href);
      if (!url || !["https:", "http:"].includes(url.protocol)) return;
      const opener = process.platform === "darwin" ? "open" : "xdg-open";
      try {
        Bun.spawn([opener, url.href], {
          stdin: "ignore",
          stdout: "ignore",
          stderr: "ignore",
        }).unref();
      } catch {
        // A missing desktop opener should never interrupt a generation.
      }
    },
  };
}
