interface BrandLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function BrandLogo({ size = 40, animated = false, className = '' }: BrandLogoProps) {
  const idPrefix = `ct-logo-${size}`;
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${animated ? 'ct-animate-logo' : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {animated && (
        <div
          className="absolute -inset-3 rounded-full border border-violet-400/20 border-t-violet-400/70 ct-animate-orbit pointer-events-none"
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${idPrefix}-bg`} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E1833" />
            <stop offset="100%" stopColor="#110E1C" />
          </linearGradient>
          <linearGradient id={`${idPrefix}-accent`} x1="14" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DDD6FE" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${idPrefix}-bg)`} stroke="#362E54" strokeWidth="1.5" />
        {/* Layered timeline & frame prism */}
        <path d="M16 22.5L32 14L48 22.5L32 31L16 22.5Z" fill={`url(#${idPrefix}-accent)`} />
        <path d="M16 32L32 40.5L48 32" stroke="#C4B5FD" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 41.5L32 50L48 41.5" stroke="#8B5CF6" strokeOpacity="0.72" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
