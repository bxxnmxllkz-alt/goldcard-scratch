export function ArtDecoDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-[1px] w-14 sm:w-24 bg-gradient-to-r from-transparent via-[#d4af37]/60 to-[#f7e3a1]" />
      <svg width="22" height="14" viewBox="0 0 22 14" fill="none" className="shrink-0">
        <path
          d="M11 1L16.5 7L11 13L5.5 7L11 1Z"
          stroke="#E8C975"
          strokeWidth="1.2"
          fill="rgba(212,175,55,0.22)"
        />
        <circle cx="11" cy="7" r="2" fill="#FFF3C4" />
        <path d="M1 7H4.5M17.5 7H21" stroke="#D4AF37" strokeWidth="1" strokeLinecap="round" />
      </svg>
      <span className="h-[1px] w-14 sm:w-24 bg-gradient-to-l from-transparent via-[#d4af37]/60 to-[#f7e3a1]" />
    </div>
  );
}

export function CornerFiligree({
  position,
}: {
  position: "tl" | "tr" | "bl" | "br";
}) {
  const transforms: Record<typeof position, string> = {
    tl: "top-2.5 left-2.5",
    tr: "top-2.5 right-2.5 scale-x-[-1]",
    bl: "bottom-2.5 left-2.5 scale-y-[-1]",
    br: "bottom-2.5 right-2.5 scale-[-1]",
  };
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 ${transforms[position]}`}
    >
      <path
        d="M2 22V6C2 3.79086 3.79086 2 6 2H22"
        stroke="url(#goldCorner)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M6 12V6H12" stroke="#E8C975" strokeWidth="0.9" strokeOpacity="0.65" />
      <circle cx="6" cy="6" r="1.5" fill="#FFF3C4" />
      <defs>
        <linearGradient id="goldCorner" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF4C2" />
          <stop offset="0.55" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#8F6919" stopOpacity="0.3" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function CrownEmblem({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 25L7.5 11.5L13.5 17.5L18 8L22.5 17.5L28.5 11.5L31 25H5Z"
        fill="url(#crownGrad)"
        stroke="#FFF4C2"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="6" y="27.5" width="24" height="3" rx="1.5" fill="url(#crownGrad)" />
      <circle cx="18" cy="6" r="1.8" fill="#FFF7D6" />
      <circle cx="7" cy="9.5" r="1.4" fill="#F2D06B" />
      <circle cx="29" cy="9.5" r="1.4" fill="#F2D06B" />
      <defs>
        <linearGradient id="crownGrad" x1="5" y1="8" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF5C8" />
          <stop offset="0.45" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#9A6F18" />
        </linearGradient>
      </defs>
    </svg>
  );
}
