/**
 * AmbientBackground — a quiet gallery wall behind every page.
 * Warm near-black, one soft champagne wash, fine architectural rules, and grain.
 */

const NOISE_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

export function AmbientBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b0a09_0%,#0a0908_45%,#070706_100%)]" />
      <div
        className="absolute -top-[42%] left-1/2 h-[95vw] w-[95vw] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(213, 193, 154, 0.075) 0%, rgba(213,193,154,0.02) 38%, transparent 66%)",
        }}
      />
      <div
        className="absolute -bottom-[50%] right-[-20%] h-[80vw] w-[80vw] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(151, 120, 77, 0.05) 0%, transparent 62%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(239,233,221,0.07) 1px, transparent 1px)",
          backgroundSize: "calc(min(100vw, 1440px) / 6) 100%",
          maskImage: "linear-gradient(to bottom, black, transparent 80%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 80%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{ backgroundImage: `url("${NOISE_URI}")` }}
      />
    </div>
  );
}
