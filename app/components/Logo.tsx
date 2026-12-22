// Same geometry as public/brand/zuvi-logo.svg, without the white plate. The wordmark turns white on dark.
export function Logo() {
  return (
    <svg className="logo" viewBox="85 10 310 120" role="img" aria-label="Zuvi" fill="none" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round">
      <path d="M140 56L104 83L140 110" stroke="var(--zuvi-maroon)" />
      <path d="M184 56H224L184 110H224M246 56V89a21 21 0 0 0 42 0V56M310 56L333 110L356 56M378 58V110" stroke="var(--wordmark)" />
      <circle cx="378" cy="27" r="12" fill="var(--wordmark)" />
    </svg>
  );
}
