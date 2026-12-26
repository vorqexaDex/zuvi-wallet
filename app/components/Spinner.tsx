/** `label` is read out by screen readers; on screen there is only the spinning ring. */
export function Spinner({ label = "Loading" }: { label?: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}
