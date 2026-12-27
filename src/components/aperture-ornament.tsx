import { cn } from "@/lib/utils";

/**
 * Aperture ornament — the optical seal used across the gallery.
 * Concentric lens rings, radial calibration ticks, and six interlocking blades.
 */
export function ApertureOrnament({
  size = 420,
  className,
  spin = true,
  blades = true,
}: {
  size?: number;
  className?: string;
  spin?: boolean;
  blades?: boolean;
}) {
  const ticks = Array.from({ length: 48 }, (_, i) => i * 7.5);
  const bladesPaths = Array.from({ length: 6 }, (_, i) => (
    <path
      key={i}
      d="M 200 62 A 138 138 0 0 1 319.5 131"
      transform={`rotate(${i * 60} 200 200)`}
    />
  ));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 400 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(spin && "aperture-slow", className)}
    >
      <g stroke="currentColor" strokeLinecap="round">
        <circle cx="200" cy="200" r="192" strokeWidth="0.8" opacity="0.55" />
        <circle cx="200" cy="200" r="168" strokeWidth="0.6" opacity="0.3" />
        <circle cx="200" cy="200" r="132" strokeWidth="1" opacity="0.5" />
        <circle cx="200" cy="200" r="96" strokeWidth="0.7" opacity="0.35" strokeDasharray="2 6" />
        <circle cx="200" cy="200" r="64" strokeWidth="0.9" opacity="0.45" />

        {ticks.map((angle, i) => {
          const major = i % 4 === 0;
          const inner = major ? 173 : 180;
          const outer = 190;
          const rad = (angle * Math.PI) / 180;
          return (
            <line
              key={angle}
              x1={200 + inner * Math.cos(rad)}
              y1={200 + inner * Math.sin(rad)}
              x2={200 + outer * Math.cos(rad)}
              y2={200 + outer * Math.sin(rad)}
              strokeWidth={major ? 0.9 : 0.5}
              opacity={major ? 0.6 : 0.32}
            />
          );
        })}

        {blades ? (
          <g strokeWidth="1" opacity="0.42">
            {bladesPaths}
          </g>
        ) : null}

        <circle cx="200" cy="200" r="3" fill="currentColor" stroke="none" opacity="0.8" />
      </g>
    </svg>
  );
}
