import React from "react";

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

  return (
    <img
      src={src}
      alt="APNA"
      height={height}
      style={{ height: `${height}px`, width: "auto", display: "block" }}
      className={className}
    />
  );
}
