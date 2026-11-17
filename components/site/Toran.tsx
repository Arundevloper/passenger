/** Decorative marigold-and-mango-leaf garland across the top of the hero. */
export function Toran() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-11 w-full">
      <defs>
        <pattern id="toran" width="64" height="44" patternUnits="userSpaceOnUse">
          <path d="M0 3 Q16 13 32 3 Q48 13 64 3" fill="none" stroke="#ddb357" strokeWidth="1.4" opacity="0.85" />
          <path d="M16 8 C10.5 15 11.5 24 16 31 C20.5 24 21.5 15 16 8Z" fill="#3f7a3a" />
          <path d="M16 10 V29" stroke="#2b5a27" strokeWidth="0.8" />
          <line x1="48" y1="8" x2="48" y2="15" stroke="#ddb357" strokeWidth="1" />
          <circle cx="48" cy="22" r="7.5" fill="#e8851a" />
          <circle cx="48" cy="22" r="5.5" fill="#f29a1f" />
          <circle cx="48" cy="22" r="3.4" fill="#f7b538" />
          <circle cx="48" cy="22" r="1.5" fill="#c9661a" />
        </pattern>
      </defs>
      <rect width="100%" height="44" fill="url(#toran)" />
    </svg>
  );
}
