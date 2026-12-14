"use client";

import { useState } from "react";
import Snowfall from "react-snowfall";

export function WinterMap() {
  const [snowflakes] = useState(() => {
    const image = document.createElement("img");
    image.src = "/snowflake.svg";
    return [image];
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-1 overflow-hidden drop-shadow-[0_0_0.8px_rgb(71_85_105/0.95)] motion-reduce:hidden dark:drop-shadow-[0_0_2px_rgb(255_255_255/0.35)]">
      {/* react-snowfall draws at 1x, so draw at 2x and scale down to keep flakes sharp on phones */}
      <div className="size-[200%] origin-top-left scale-50">
        <Snowfall
          images={snowflakes}
          snowflakeCount={13}
          radius={[18, 26]}
          speed={[1.2, 2.4]}
          wind={[-0.6, 0.6]}
          rotationSpeed={[-0.5, 0.5]}
        />
      </div>
    </div>
  );
}
