export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="9" fill="#142B22" />
      <rect
        x=".5"
        y=".5"
        width="31"
        height="31"
        rx="8.5"
        fill="none"
        stroke="#34D399"
        strokeOpacity=".4"
      />
      <path d="M16 25.5V15.5" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 15.5c0-4.2 2.9-6.9 7.3-7.1.1 4.4-2.7 7.2-7.3 7.1z" fill="#34D399" />
      <path
        d="M16 19c0-3.1-2.2-5.2-5.4-5.3-.1 3.2 2 5.4 5.4 5.3z"
        fill="#34D399"
        fillOpacity=".5"
      />
      <circle cx="23.6" cy="23.6" r="2.1" fill="#F59E0B" />
    </svg>
  );
}

export function Brand({ href = '/', size }: { href?: string; size?: number }) {
  return (
    <a className="brand" href={href}>
      <BrandMark size={size} />
      <span className="brand-word">
        perene<span>.</span>
      </span>
    </a>
  );
}
