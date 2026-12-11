import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/feed";

// The site is a static export (output: "export"), so the manifest must be
// generated at build time.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dipisha Kalura",
    short_name: "Dipisha",
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "browser",
    background_color: "#FDF7F7",
    theme_color: "#9d174d",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
