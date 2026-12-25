import React from "react";
import Image from "next/image";

interface BrandLogoProps {
  variant?: "dark" | "light";
  height?: number;
  className?: string;
}

/**
 * Renders the approved official APNA wordmark without recolouring, tracing,
 * or altering its original 2080x640 aspect ratio.
 */
export function BrandLogo({
  variant = "dark",
  height = 30,
  className,
}: BrandLogoProps) {
  const src =
    variant === "light"
      ? "/brand/apna-logo-light.svg"
      : "/brand/apna-logo.svg";
  const width = Math.round((height * 2080) / 640);

  return (
    <Image
      src={src}
      alt="APNA"
      width={width}
      height={height}
      unoptimized
      priority
      style={{ height: `${height}px`, width: "auto", display: "block" }}
      className={className}
    />
  );
}
