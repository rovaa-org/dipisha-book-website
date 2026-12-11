import type { Post } from "@/app/types/post";
import { parseDate } from "./sitemap";

export const SITE_DESCRIPTION =
  "Dipisha Kalura is an author and poet. Read her debut poetry collection 'In Your Memories' - heartfelt poems about love, loss, and the courage to let go.";

export function escapeXml(value: string): string {
  // & must be replaced first, otherwise the entities produced below would be
  // double-escaped.
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function postDate(post: Post): Date | undefined {
  return parseDate(post.updatedAt) ?? parseDate(post.createdAt);
}

function newestDate(posts: Post[]): Date | undefined {
  return posts.reduce<Date | undefined>((newest, post) => {
    const date = postDate(post);
    if (!date) return newest;
    return !newest || date.getTime() > newest.getTime() ? date : newest;
  }, undefined);
}

export function buildRssFeed(posts: Post[], siteUrl: string): string {
  // A trailing slash on the base URL would produce double slashes in every
  // link, so normalize it once here.
  const baseUrl = siteUrl.replace(/\/+$/, "");

  const items = posts
    .map((post) => {
      const link = escapeXml(`${baseUrl}/blog/${post.id}/`);
      const pubDate = postDate(post);

      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        `      <description>${escapeXml(post.excerpt ?? "")}</description>`,
        ...(pubDate ? [`      <pubDate>${pubDate.toUTCString()}</pubDate>`] : []),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const lastBuildDate = newestDate(posts);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>Dipisha Kalura</title>",
    `    <link>${escapeXml(`${baseUrl}/`)}</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    "    <language>en</language>",
    `    <atom:link href="${escapeXml(`${baseUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    ...(lastBuildDate
      ? [`    <lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>`]
      : []),
    ...(items ? [items] : []),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
