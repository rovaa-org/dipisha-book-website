import type { MetadataRoute } from "next";
import type { Post } from "./types/post";

// The site is a static export (output: "export"), so the sitemap must be
// generated at build time.
export const dynamic = "force-static";

const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://dipishakalura.com"
).replace(/\/+$/, "");

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

function parseDate(value: string | undefined | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function getPublishedPosts(): Promise<Post[]> {
  try {
    // Static exports are built once, so make sure the fetch cannot be served
    // from a stale Next.js build cache entry.
    const res = await fetch(`${apiUrl}/api/published-posts?fields=meta&build=${Date.now()}`);
    if (!res.ok) return [];
    return (await res.json()) as Post[];
  } catch {
    // Never fail the build because the API is unreachable.
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPublishedPosts();

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.id}/`,
    lastModified: parseDate(post.updatedAt) ?? parseDate(post.createdAt),
  }));

  return [
    {
      url: `${baseUrl}/`,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog/`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/books/in-your-memories/`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    ...postEntries,
  ];
}
