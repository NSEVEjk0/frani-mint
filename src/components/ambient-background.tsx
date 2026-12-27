/**
 * AmbientBackground — sunlit gallery walls behind every page.
 * Warm cream paper, slow watercolour washes of champagne, ember, plum, and petrol,
 * fine architectural rules, a woven twill texture, and archival grain.
 */

const NOISE_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E";

export function AmbientBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#f8f3e9_0%,#f4eee2_44%,#f0e9db_100%)]" />

      {/* Watercolour aurora */}
      <div
        className="aurora-drift-a absolute -top-[46%] left-1/2 h-[105vw] w-[105vw] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(213, 170, 105, 0.24) 0%, rgba(213,170,105,0.08) 38%, transparent 66%)",
        }}
      />
      <div
        className="aurora-drift-b absolute -left-[26%] top-[12%] h-[74vw] w-[74vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(46, 127, 122, 0.16) 0%, rgba(46,127,122,0.05) 42%, transparent 68%)",
        }}
      />
      <div
        className="aurora-drift-c absolute -right-[24%] top-[28%] h-[78vw] w-[78vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(124, 75, 107, 0.14) 0%, rgba(184,115,106,0.06) 44%, transparent 68%)",
        }}
      />
      <div
        className="aurora-drift-b absolute -bottom-[54%] right-[-14%] h-[86vw] w-[86vw] rounded-full [animation-delay:-12s]"
        style={{
          background:
            "radial-gradient(circle, rgba(184, 115, 106, 0.15) 0%, rgba(151,120,77,0.06) 44%, transparent 66%)",
        }}
      />

      {/* Soft studio glow */}
      <div
        className="absolute inset-x-0 top-0 h-[60vh]"
        style={{
          background:
            "radial-gradient(60% 80% at 50% 0%, rgba(255, 255, 255, 0.7) 0%, transparent 70%)",
        }}
      />

      {/* Architectural bay lines */}
      <div
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(74,55,30,0.07) 1px, transparent 1px)",
          backgroundSize: "calc(min(100vw, 1440px) / 6) 100%",
          maskImage: "linear-gradient(to bottom, black, transparent 82%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 82%)",
        }}
      />

      {/* Woven twill micro-texture */}
      <div className="twill absolute inset-0 opacity-90" />

      {/* Top gallery light line */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#8f6a38]/40 to-transparent" />

      {/* Archival grain */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-multiply"
        style={{ backgroundImage: `url("${NOISE_URI}")` }}
      />

      {/* Soft warm vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 22%, transparent 44%, rgba(122, 92, 52, 0.13) 100%)",
        }}
      />
    </div>
  );
}
