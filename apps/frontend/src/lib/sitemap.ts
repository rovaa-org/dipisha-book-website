import type { MetadataRoute } from "next";
import type { Post } from "@/app/types/post";

export function parseDate(value: string | undefined | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function getPublishedPosts(apiUrl: string): Promise<Post[]> {
  try {
    // Static exports are built once, so make sure the fetch cannot be served
    // from a stale Next.js build cache entry.
    const res = await fetch(
      `${apiUrl}/api/published-posts?fields=meta&build=${Date.now()}`,
    );
    if (!res.ok) return [];
    return (await res.json()) as Post[];
  } catch {
    // Never fail the build because the API is unreachable.
    return [];
  }
}

export function buildSitemapEntries(
  posts: Post[],
  siteUrl: string,
): MetadataRoute.Sitemap {
  // A trailing slash on the base URL would produce double slashes in every
  // entry, so normalize it once here.
  const baseUrl = siteUrl.replace(/\/+$/, "");

  // The blog index only changes when a post changes, so it carries the newest
  // post date. Individual post URLs stay undated to keep the sitemap lean.
  const newestPostDate = posts.reduce<Date | undefined>((newest, post) => {
    const date = parseDate(post.updatedAt) ?? parseDate(post.createdAt);
    if (!date) return newest;
    return !newest || date.getTime() > newest.getTime() ? date : newest;
  }, undefined);

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.id}/`,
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
      ...(newestPostDate ? { lastModified: newestPostDate } : {}),
    },
    {
      url: `${baseUrl}/books/in-your-memories/`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    ...postEntries,
  ];
}
