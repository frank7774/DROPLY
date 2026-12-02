export function Logo({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M32 6c9 12 17 20 17 30a17 17 0 0 1-34 0c0-10 8-18 17-30z" /><path d="M24 38l6 6 10-12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
