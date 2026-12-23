import { useEffect, useRef, useState, type PointerEvent, type PropsWithChildren } from "react";
import { X } from "lucide-react";

/** Distance in pixels before a drag counts, and the speed (px per ms) that counts as a flick. */
const EXPAND = 50, DISMISS = 110, FLICK = 0.6;

/**
 * Card over the wallet that can be dragged by its top: up to expand, down to shrink or close.
 * `covered` means a pop-up is open on top of it, so Escape belongs to that pop-up.
 */
export function AssetCard({ label, covered, onClose, children }:
  PropsWithChildren<{ label: string; covered: boolean; onClose(): void }>) {
  const card = useRef<HTMLDivElement>(null);
  const start = useRef<{ y: number; height: number; time: number }>();
  const [drag, setDrag] = useState<number>();
  const [full, setFull] = useState(false);
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    card.current?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = overflow; before?.focus({ preventScroll: true }); };
  }, []);

  // Let the slide-out finish before leaving.
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, 200);
    return () => clearTimeout(timer);
  }, [closing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !covered) close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [covered]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as Element).closest(".card-close")) return;
    start.current = { y: e.clientY, height: card.current!.offsetHeight, time: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (start.current) setDrag(e.clientY - start.current.y);
  }
  function up(e: PointerEvent) {
    const from = start.current;
    if (!from) return;
    start.current = undefined;
    setDrag(undefined);
    const distance = e.clientY - from.y;
    const speed = distance / Math.max(1, e.timeStamp - from.time);
    if (distance < -EXPAND || speed < -FLICK) setFull(true);
    else if (distance > DISMISS || speed > FLICK) {
      // From full size, a short pull only shrinks the card.
      if (full && distance < from.height / 2) setFull(false); else close();
    }
  }
  function cancel() { start.current = undefined; setDrag(undefined); }

  const style = drag === undefined ? undefined
    : drag > 0 ? { transform: `translateY(${drag}px)`, transition: "none" }
    : { height: start.current!.height - drag, transition: "none" };

  return (
    <div className={`card-layer${closing ? " closing" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      {/* Not modal on purpose, so Privy's window can sit above it. */}
      <div ref={card} className={`asset-card${full ? " full" : ""}`} style={style} role="dialog" aria-label={label} tabIndex={-1}>
        <div className="card-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
          <button type="button" className="card-handle" aria-label={full ? "Shrink card" : "Expand card"} aria-expanded={full}
            onClick={(e) => { if (e.detail === 0) setFull(!full); }}><span /></button>
          <button type="button" className="card-close" onClick={close} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="card-body">{children}</div>
      </div>
    </div>
  );
}
