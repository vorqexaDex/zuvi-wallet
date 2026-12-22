import { useEffect, useRef, type PropsWithChildren } from "react";
import { X } from "lucide-react";

export function Sheet({ title, onClose, children }: PropsWithChildren<{ title: string; onClose(): void }>) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.show(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Non-modal dialog on purpose: Privy's confirmation window must be able to sit above it.
  return (
    <div className="backdrop">
      <dialog ref={ref} className="sheet" aria-label={title}>
        <div className="sheet-head"><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </dialog>
    </div>
  );
}
