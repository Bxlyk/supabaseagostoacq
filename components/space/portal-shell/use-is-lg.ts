"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches;
}

/** Desktop breakpoint. Server render assumes desktop so the floating chat stays in the first HTML. */
export function useIsLg() {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
