import posthog from "posthog-js";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

function isExternalVisit() {
  if (location.hostname !== "nudge.wiki" || navigator.webdriver) return false;
  try {
    const preference = new URLSearchParams(location.search).get("analytics");
    if (preference === "off") localStorage.setItem("nudge:analytics:off", "1");
    if (preference === "on") localStorage.removeItem("nudge:analytics:off");
    return !localStorage.getItem("nudge:analytics:off");
  } catch {
    return false;
  }
}

if (token && host && isExternalVisit()) {
  posthog.init(token, {
    api_host: host,
    defaults: "2026-08-30",
    capture_pageview: "history_change",
    capture_pageleave: true,
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    mask_all_text: true,
    mask_all_element_attributes: true,
    session_recording: {
      maskAllInputs: true,
      recordHeaders: false,
      recordBody: false,
    },
    enable_recording_console_log: false,
  });
}
