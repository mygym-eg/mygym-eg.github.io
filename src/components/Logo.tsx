export function LogoMark({ size = 40, glow = true }: { size?: number; glow?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" aria-hidden="true"
      style={glow ? { filter: 'drop-shadow(0 0 12px rgba(37,230,160,0.32))' } : undefined}>
      <defs>
        <linearGradient id="mg-logo" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#DFFBEE" />
          <stop offset="0.5" stopColor="#25E6A0" />
          <stop offset="1" stopColor="#14C487" />
        </linearGradient>
      </defs>
      <path d="M24 2.6 43.2 13.3v21.4L24 45.4 4.8 34.7V13.3z" stroke="url(#mg-logo)" strokeWidth="1.4" opacity="0.5" />
      <path d="M13.5 32.5V17l10.5 8.2L34.5 17v15.5" stroke="url(#mg-logo)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 25.2V32.5" stroke="url(#mg-logo)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="11.4" r="1.9" fill="#D6B875" />
    </svg>
  )
}

export function Logo({ size = 36, showWord = true }: { size?: number; showWord?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={size} />
      {showWord && (
        <div className="leading-none">
          <div className="font-display text-[15px] font-700 tracking-[0.22em] text-chrome">
            MY<span className="neon-text">GYM</span>
          </div>
          <div className="mt-1 text-[9px] uppercase tracking-[0.3em] text-chrome-faint">private club</div>
        </div>
      )}
    </div>
  )
}
