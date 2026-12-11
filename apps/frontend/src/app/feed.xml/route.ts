import type { Post } from "@/app/types/post";
import { buildRssFeed } from "@/lib/feed";

// The site is a static export (output: "export"), so the feed must be
// generated at build time.
export const dynamic = "force-static";

export async function GET() {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://dipishakalura.com";
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

  let posts: Post[] = [];

  try {
    // Static exports are built once, so make sure the fetch cannot be served
    // from a stale Next.js build cache entry.
    const res = await fetch(
      `${apiUrl}/api/published-posts?fields=list&build=${Date.now()}`,
    );
    if (res.ok) {
      posts = (await res.json()) as Post[];
    }
  } catch {
    // Never fail the build because the API is unreachable.
  }

  return new Response(buildRssFeed(posts, siteUrl), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
