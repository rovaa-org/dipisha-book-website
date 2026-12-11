import type { MetadataRoute } from "next";
import { buildSitemapEntries, getPublishedPosts } from "@/lib/sitemap";

// The site is a static export (output: "export"), so the sitemap must be
// generated at build time.
export const dynamic = "force-static";

const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://dipishakalura.com"
).replace(/\/+$/, "");

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemapEntries(await getPublishedPosts(apiUrl), baseUrl);
}
