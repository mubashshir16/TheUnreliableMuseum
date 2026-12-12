import Link from "next/link";

interface MuseumLogoProps {
  compact?: boolean;
}

export function MuseumLogo({ compact = false }: MuseumLogoProps) {
  return (
    <Link
      href="/"
      className="group inline-flex shrink-0 items-center gap-3 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#22D3EE]"
      aria-label="The Unreliable Museum — Home"
    >
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center border border-[#F1F5F9]/15 bg-[#101827]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="6.5" cy="12" r="2.3" stroke="#34D399" strokeWidth="1.5" />
          <circle cx="17.5" cy="7.5" r="2.3" stroke="#FB7185" strokeWidth="1.5" />
          <circle cx="17.5" cy="16.5" r="2.3" stroke="#22D3EE" strokeWidth="1.5" />
          <line x1="8.7" y1="11.1" x2="15.3" y2="8.4" stroke="#FB7185" strokeWidth="1.2" />
          <line x1="8.7" y1="12.9" x2="15.3" y2="15.6" stroke="#22D3EE" strokeWidth="1.2" />
        </svg>
      </span>

      {!compact && (
        <span className="whitespace-nowrap font-mono text-xs font-medium tracking-[0.12em] uppercase text-[#F1F5F9]">
          The Unreliable Museum
        </span>
      )}
    </Link>
  );
}
