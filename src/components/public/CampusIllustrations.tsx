export function HeroLinkIllustration() {
  return (
    <svg
      viewBox="0 0 420 300"
      width="420"
      height="300"
      role="img"
      aria-label="Diagram alur pemendekan tautan resmi kampus dari alamat panjang ke domain s.poltekimipas.ac.id beserta kode QR"
      className="w-full h-auto max-w-[420px]"
    >
      {/* Orbital rings inspired by Referensi 3 line-art */}
      <ellipse
        cx="210"
        cy="165"
        rx="178"
        ry="52"
        transform="rotate(-14 210 165)"
        fill="none"
        stroke="#141A26"
        strokeWidth="1.75"
      />
      <ellipse
        cx="210"
        cy="182"
        rx="168"
        ry="46"
        transform="rotate(-14 210 182)"
        fill="none"
        stroke="#475569"
        strokeWidth="1.25"
        strokeDasharray="5 5"
      />

      {/* Top card: Long URL input */}
      <rect
        x="30"
        y="36"
        width="248"
        height="58"
        rx="12"
        fill="#FFFFFF"
        stroke="#141A26"
        strokeWidth="2"
      />
      <circle cx="54" cy="65" r="9" fill="#0E2A5C" />
      <path d="M50 65h8M54 61v8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <rect x="72" y="53" width="130" height="8" rx="4" fill="#141A26" />
      <rect x="72" y="69" width="182" height="7" rx="3.5" fill="#64748B" />

      {/* Connector arrow */}
      <path
        d="M154 96 C 154 126, 200 116, 200 140"
        fill="none"
        stroke="#0E2A5C"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <polygon points="194,136 206,136 200,146" fill="#0E2A5C" />

      {/* Center verified short URL badge */}
      <rect
        x="52"
        y="152"
        width="250"
        height="72"
        rx="16"
        fill="#0E2A5C"
        stroke="#141A26"
        strokeWidth="2.5"
      />
      <rect x="70" y="167" width="98" height="18" rx="4" fill="#D4A72C" />
      <text x="78" y="180" fill="#141A26" fontSize="10" fontWeight="700" fontFamily="sans-serif">
        TAUTAN RESMI
      </text>
      <text x="70" y="206" fill="#FFFFFF" fontSize="12.5" fontWeight="700" fontFamily="monospace">
        s.poltekimipas.ac.id/k7hm2x
      </text>

      {/* QR code satellite card */}
      <rect
        x="312"
        y="94"
        width="84"
        height="84"
        rx="14"
        fill="#FFFFFF"
        stroke="#141A26"
        strokeWidth="2"
      />
      <rect x="324" y="106" width="20" height="20" rx="3" fill="none" stroke="#0E2A5C" strokeWidth="3" />
      <rect x="330" y="112" width="8" height="8" fill="#0E2A5C" />
      <rect x="364" y="106" width="20" height="20" rx="3" fill="none" stroke="#0E2A5C" strokeWidth="3" />
      <rect x="370" y="112" width="8" height="8" fill="#0E2A5C" />
      <rect x="324" y="146" width="20" height="20" rx="3" fill="none" stroke="#0E2A5C" strokeWidth="3" />
      <rect x="330" y="152" width="8" height="8" fill="#0E2A5C" />
      <rect x="352" y="134" width="12" height="12" rx="2" fill="#D4A72C" stroke="#141A26" strokeWidth="1.5" />
      <rect x="368" y="150" width="16" height="6" rx="2" fill="#141A26" />
      <rect x="354" y="160" width="30" height="6" rx="2" fill="#0E2A5C" />

      {/* Geometric star markers matching Referensi 3 */}
      <path
        d="M52 242 L57 254 L69 259 L57 264 L52 276 L47 264 L35 259 L47 254 Z"
        fill="#D4A72C"
        stroke="#141A26"
        strokeWidth="1.5"
      />
      <path
        d="M352 224 L355 232 L363 235 L355 238 L352 246 L349 238 L341 235 L349 232 Z"
        fill="#141A26"
      />
    </svg>
  );
}

export function CardDomainIllustration({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? '#FFFFFF' : '#141A26';
  const accent = '#D4A72C';
  return (
    <svg viewBox="0 0 140 96" width="140" height="96" aria-hidden="true" className="w-28 sm:w-32 h-auto shrink-0">
      <rect x="10" y="16" width="120" height="64" rx="12" fill="none" stroke={stroke} strokeWidth="2" />
      <line x1="10" y1="34" x2="130" y2="34" stroke={stroke} strokeWidth="2" />
      <circle cx="24" cy="25" r="3" fill={accent} />
      <circle cx="34" cy="25" r="3" fill={stroke} />
      <rect x="24" y="46" width="68" height="10" rx="4" fill={accent} />
      <rect x="24" y="62" width="92" height="7" rx="3.5" fill={stroke} opacity="0.65" />
    </svg>
  );
}

export function CardSecurityIllustration({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? '#FFFFFF' : '#141A26';
  return (
    <svg viewBox="0 0 140 96" width="140" height="96" aria-hidden="true" className="w-28 sm:w-32 h-auto shrink-0">
      <path
        d="M70 12 L110 26 V50 C110 70 92 82 70 88 C48 82 30 70 30 50 V26 Z"
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
      />
      <circle cx="70" cy="49" r="16" fill="#D4A72C" />
      <path
        d="M63 49 L68 54 L78 44"
        fill="none"
        stroke="#141A26"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CardQrIllustration({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? '#FFFFFF' : '#141A26';
  return (
    <svg viewBox="0 0 140 96" width="140" height="96" aria-hidden="true" className="w-28 sm:w-32 h-auto shrink-0">
      <rect x="34" y="12" width="72" height="72" rx="10" fill="none" stroke={stroke} strokeWidth="2" />
      <rect x="44" y="22" width="16" height="16" rx="2" fill="none" stroke={stroke} strokeWidth="2" />
      <rect x="80" y="22" width="16" height="16" rx="2" fill="none" stroke={stroke} strokeWidth="2" />
      <rect x="44" y="58" width="16" height="16" rx="2" fill="none" stroke={stroke} strokeWidth="2" />
      <rect x="63" y="41" width="14" height="14" rx="3" fill="#D4A72C" />
      <path d="M80 62h16M80 70h10" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CardAnalyticsIllustration({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? '#FFFFFF' : '#141A26';
  return (
    <svg viewBox="0 0 140 96" width="140" height="96" aria-hidden="true" className="w-28 sm:w-32 h-auto shrink-0">
      <rect x="14" y="14" width="112" height="68" rx="10" fill="none" stroke={stroke} strokeWidth="2" />
      <path
        d="M28 64 C 44 58, 52 38, 68 44 C 84 50, 94 28, 112 32"
        fill="none"
        stroke="#D4A72C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="68" cy="44" r="4.5" fill={stroke} />
      <circle cx="112" cy="32" r="4.5" fill="#D4A72C" />
    </svg>
  );
}
