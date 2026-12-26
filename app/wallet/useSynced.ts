import { useEffect, useRef } from "react";
import { SYNCED } from "../utils/pending";

/** Runs `reload` when choices arrive from another device. */
export function useSynced(reload: () => void) {
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    const run = () => latest.current();
    window.addEventListener(SYNCED, run);
    return () => window.removeEventListener(SYNCED, run);
  }, []);
}
