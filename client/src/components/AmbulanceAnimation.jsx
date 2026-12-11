export default function AmbulanceAnimation({ className = '' }) {
  return (
    <div
      className={`relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm ${className}`}
      aria-label="Animated blood donation ambulance"
    >
      <svg
        viewBox="0 0 420 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full"
        role="img"
        aria-label="Bloodweb Mobile Blood Donation Ambulance"
      >
        <defs>
          <linearGradient id="swoopGrad" x1="0" y1="120" x2="420" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D62828" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id="vanBodyGrad" x1="80" y1="40" x2="340" y2="135" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
          <linearGradient id="windshieldGrad" x1="115" y1="62" x2="160" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>

        {/* Red curved swoop */}
        <path
          d="M 10 165 Q 190 95 415 118 L 415 172 Q 210 142 35 175 Z"
          fill="url(#swoopGrad)"
        />

        {/* Animated speed lines */}
        <g className="ambulance-speed-lines" stroke="#FCA5A5" strokeWidth="2.5" strokeLinecap="round" opacity="0.7">
          <line x1="25" y1="95" x2="62" y2="95" />
          <line x1="15" y1="110" x2="50" y2="110" />
          <line x1="35" y1="125" x2="65" y2="125" />
        </g>

        {/* Ground shadow */}
        <ellipse cx="215" cy="146" rx="115" ry="9" fill="#090D16" opacity="0.35" />

        {/* Ambulance Group with gentle bounce */}
        <g className="ambulance-bounce">
          {/* Roof Siren Lightbar */}
          <rect x="172" y="39" width="38" height="8" rx="3" fill="#1E293B" />
          <rect x="174" y="38" width="16" height="7" rx="2.5" fill="#EF4444" className="siren-red" />
          <rect x="192" y="38" width="16" height="7" rx="2.5" fill="#3B82F6" className="siren-blue" />

          {/* Main Van Body */}
          <path
            d="M 118 118 L 118 96 Q 120 78 138 66 L 170 47 Q 178 44 190 44 L 312 44 Q 326 44 328 58 L 332 118 Q 332 128 322 128 L 126 128 Q 118 128 118 118 Z"
            fill="url(#vanBodyGrad)"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Red lower body stripe */}
          <path
            d="M 118 104 L 331 96 L 332 120 Q 332 128 322 128 L 126 128 Q 118 128 118 118 Z"
            fill="#D62828"
          />

          {/* Front Windshield */}
          <path
            d="M 136 69 Q 146 60 168 52 L 178 52 L 174 86 L 128 88 Z"
            fill="url(#windshieldGrad)"
          />
          {/* Windshield reflection */}
          <path d="M 144 68 L 160 57 L 166 57 L 152 72 Z" fill="#FFFFFF" opacity="0.22" />

          {/* Side Cab Window */}
          <path d="M 183 52 L 208 52 L 208 85 L 180 86 Z" fill="url(#windshieldGrad)" />

          {/* Front Grille & Headlight */}
          <rect x="115" y="102" width="16" height="14" rx="3" fill="#1E293B" />
          <path d="M 122 93 L 136 91 L 132 100 L 119 100 Z" fill="#FEF08A" className="headlight-glow" />

          {/* Red Cross Emblem on Side */}
          <g transform="translate(242, 60)">
            <rect x="7" y="0" width="8" height="22" rx="1.5" fill="#D62828" />
            <rect x="0" y="7" width="22" height="8" rx="1.5" fill="#D62828" />
          </g>

          {/* Text on Red Stripe */}
          <text
            x="252"
            y="116"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="800"
            fontFamily="Inter, system-ui, sans-serif"
            letterSpacing="0.5"
          >
            DONATE BLOOD
          </text>

          {/* Rear Wheel */}
          <g transform="translate(292, 128)">
            <g className="ambulance-wheel">
              <circle cx="0" cy="0" r="16" fill="#1E293B" />
              <circle cx="0" cy="0" r="9" fill="#CBD5E1" />
              <circle cx="0" cy="0" r="3.5" fill="#475569" />
              <line x1="-8" y1="0" x2="8" y2="0" stroke="#64748B" strokeWidth="2" />
              <line x1="0" y1="-8" x2="0" y2="8" stroke="#64748B" strokeWidth="2" />
            </g>
          </g>

          {/* Front Wheel */}
          <g transform="translate(158, 128)">
            <g className="ambulance-wheel">
              <circle cx="0" cy="0" r="17" fill="#1E293B" />
              <circle cx="0" cy="0" r="9.5" fill="#CBD5E1" />
              <circle cx="0" cy="0" r="3.5" fill="#475569" />
              <line x1="-8.5" y1="0" x2="8.5" y2="0" stroke="#64748B" strokeWidth="2" />
              <line x1="0" y1="-8.5" x2="0" y2="8.5" stroke="#64748B" strokeWidth="2" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
