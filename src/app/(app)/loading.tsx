export default function SanctuaryLoading() {
  return (
    <div
      className="min-h-[72vh] w-full flex flex-col items-center justify-center px-6 py-16 select-none animate-in fade-in duration-300"
      role="status"
      aria-live="polite"
      aria-label="Preparing your MoonDay sanctuary"
    >
      <div className="relative flex flex-col items-center max-w-[340px] w-full">
        
        {/* Soft Ambient Rose-Gold Aura */}

        <div
          aria-hidden="true"
          className="absolute -top-6 w-40 h-40 rounded-full bg-[#d990a8]/20 blur-3xl moonday-halo-pulse pointer-events-none"
        />

        {/* Sculptural Orbital Crescent Emblem */}
        
        <div className="relative w-24 h-24 flex items-center justify-center mb-7">

          {/* Outer Fine Horological Orbit */}

          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full moonday-orbit-slow"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.85"
              strokeDasharray="2 6"
              className="text-[#a55f78]/35"
            />
            <circle
              cx="60"
              cy="6"
              r="2.4"
              fill="currentColor"
              className="text-[#d990a8]"
            />
          </svg>


          {/* Inner Counter-Rotating Hairline Arc */}

          <svg
            viewBox="0 0 120 120"
            className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] moonday-orbit-reverse"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="64 260"
              strokeLinecap="round"
              className="text-[#a55f78]/55"
            />
          </svg>

          {/* Center Velvet Medallion */}

          <div className="relative w-14 h-14 rounded-2xl bg-white border border-[#f4c2c2]/80 shadow-[0_12px_32px_-8px_rgba(165,95,120,0.28)] flex items-center justify-center">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-8 h-8"
              aria-hidden="true"
            >
              <path
                d="M21.8 10.2C17.2 10.8 13.8 14.7 13.8 19.5C13.8 24.7 18.0 28.9 23.2 28.9C24.9 28.9 26.5 28.4 27.8 27.6C25.9 29.7 23.1 31 20.0 31C14.2 31 9.5 26.3 9.5 20.5C9.5 14.9 13.9 10.3 19.5 10.0C20.3 10.0 21.1 10.0 21.8 10.2Z"
                fill="#D990A8"
                stroke="#A55F78"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="24.5" cy="13.5" r="1.8" fill="#A55F78" />
            </svg>
          </div>
        </div>

        {/* Editorial Serif Wordmark */}

        <div className="text-center space-y-1.5">
          <div
            style={{
              fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
            }}
            className="text-[24px] font-normal italic tracking-tight text-ink leading-none"
          >
            MoonDay
          </div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#a55f78]/85">
            Preparing Your Sanctuary
          </p>
        </div>

        {/* Ultra-Thin Liquid-Silk Progress Hairline */}

        <div className="mt-6 w-44 h-[2px] rounded-full bg-line/70 overflow-hidden relative">
          <div className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#d990a8] to-transparent moonday-silk-sweep" />
        </div>
      </div>
    </div>
  );
}
