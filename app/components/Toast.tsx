import { useEffect } from "react";
import { AlertCircle, Check } from "lucide-react";
import { Spinner } from "./Spinner";

export interface ToastState { kind: "busy" | "done" | "error"; text: string }

/** Small pop-up at the top of the screen. It closes itself once the work is finished. */
export function Toast({ toast, onClose }: { toast: ToastState; onClose(): void }) {
  useEffect(() => {
    if (toast.kind === "busy") return;
    const timer = setTimeout(onClose, toast.kind === "done" ? 1800 : 3500);
    return () => clearTimeout(timer);
  }, [toast]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`toast ${toast.kind}`} role="status">
      {toast.kind === "busy" ? <Spinner label={toast.text} /> : toast.kind === "done" ? <Check size={16} /> : <AlertCircle size={16} />}
      {toast.text}
    </div>
  );
}
