import type { SVGProps } from "react";

const ARM_ANGLES = [0, 60, 120, 180, 240, 300];

export function SnowCrystal(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="-2 -2 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {ARM_ANGLES.map((angle) => (
        <path
          key={angle}
          d="M12 9.2V3.8M10.2 5.4 12 7 13.8 5.4"
          transform={`rotate(${angle} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}
