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
      <rect width="32" height="32" rx="9" fill="#101A3D" />
      <rect
        x=".5"
        y=".5"
        width="31"
        height="31"
        rx="8.5"
        fill="none"
        stroke="#7AA2FF"
        strokeOpacity=".4"
      />
      <path d="M16 25.5V15.5" stroke="#7AA2FF" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 15.5c0-4.2 2.9-6.9 7.3-7.1.1 4.4-2.7 7.2-7.3 7.1z" fill="#7AA2FF" />
      <path
        d="M16 19c0-3.1-2.2-5.2-5.4-5.3-.1 3.2 2 5.4 5.4 5.3z"
        fill="#7AA2FF"
        fillOpacity=".5"
      />
      <circle cx="23.6" cy="23.6" r="2.1" fill="#FB923C" />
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
