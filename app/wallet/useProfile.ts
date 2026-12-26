import { useEffect, useState } from "react";
import { PROFILE_CHANGED, readProfile } from "../utils/profile";

/** The saved name and picture, redrawn when they change or arrive from another device. */
export function useProfile(address?: string) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const changed = () => setVersion((v) => v + 1);
    window.addEventListener(PROFILE_CHANGED, changed);
    return () => window.removeEventListener(PROFILE_CHANGED, changed);
  }, []);
  return readProfile(address);
}
