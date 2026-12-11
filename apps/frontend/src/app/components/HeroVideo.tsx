"use client";

import { useEffect, useState } from "react";

type HeroVideoVariant = "desktop" | "mobile";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

const videoSources: Record<HeroVideoVariant, { src: string; poster: string }> = {
  desktop: { src: "/sister.mp4", poster: "/sister-poster.jpg" },
  mobile: { src: "/sister-mobile.mp4", poster: "/sister-mobile-poster.jpg" },
};

/**
 * Renders a single hero video for the active breakpoint. Keeping exactly one
 * <video> in the DOM avoids downloading both the desktop and mobile files.
 */
export default function HeroVideo() {
  const [variant, setVariant] = useState<HeroVideoVariant | null>(null);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const updateVariant = () =>
      setVariant(query.matches ? "desktop" : "mobile");

    updateVariant();
    query.addEventListener("change", updateVariant);
    return () => query.removeEventListener("change", updateVariant);
  }, []);

  // Before the breakpoint is resolved on the client, show the poster only.
  if (!variant) {
    return (
      <div
        className="absolute top-0 left-0 min-w-full h-full bg-cover bg-center bg-[url('/sister-mobile-poster.jpg')] md:bg-[url('/sister-poster.jpg')]"
        aria-hidden="true"
      />
    );
  }

  const { src, poster } = videoSources[variant];

  return (
    <video
      key={variant}
      className="absolute top-0 left-0 min-w-full h-full object-cover"
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      poster={poster}
    >
      <source src={src} type="video/mp4" />
      Your browser does not support the video tag.
    </video>
  );
}
