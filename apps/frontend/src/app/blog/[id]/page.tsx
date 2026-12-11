// apps/frontend/src/app/blog/[id]/page.tsx
import { Post } from "@/app/types/post";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { safeJsonLd } from "@/lib/safe-json-ld";
import PostContent from "./components/PostContent";

type Props = {
  params: Promise<{ id: string }>;
};

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dipishakalura.com";

function buildDescription(title: string) {
  return `"${title}" - a post by author and poet Dipisha Kalura. Read poems, stories and reflections from her journal.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).id);

  if (!post) {
    return {
      title: "Post Not Found",
    };
  }

  const title = post.title.trim();
  const postUrl = `${baseUrl}/blog/${post.id}/`;
  const description = buildDescription(title);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: postUrl,
      authors: ["Dipisha Kalura"],
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt,
      images: post.coverImageUrl
        ? [{ url: post.coverImageUrl, alt: title }]
        : [{ url: "/logo.png", width: 800, height: 800, alt: "Dipisha Kalura" }],
    },
    twitter: {
      card: post.coverImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      images: post.coverImageUrl ? [post.coverImageUrl] : ["/logo.png"],
    },
    alternates: {
      canonical: postUrl,
    },
  };
}

export async function generateStaticParams() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";
  try {
    // Static exports are built once, so make sure the fetch cannot be served
    // from a stale Next.js build cache entry.
    const res = await fetch(`${apiUrl}/api/published-posts?fields=meta&build=${Date.now()}`);
    if (!res.ok) {
      throw new Error("Failed to fetch posts for static generation");
    }
    const posts: Post[] = await res.json();

    // Return an array of objects with the `id` param for each post
    return posts.map((post) => ({
      id: post.id,
    }));
  } catch (error) {
    console.error("Could not generate static params:", error);
    // Return an empty array on error to prevent build failure
    return [];
  }
}

async function getPost(id: string): Promise<Post | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";
  try {
    // Static exports are built once, so make sure the fetch cannot be served
    // from a stale Next.js build cache entry.
    // Removed revalidate option to allow for static generation
    const res = await fetch(`${apiUrl}/api/posts/${id}?build=${Date.now()}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Failed to fetch post");
    return res.json();
  } catch (error) {
    console.error(`Error fetching post ${id}:`, error);
    return null;
  }
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const post = await getPost((await params).id);

  // Important: Ensure only published posts are publicly visible
  if (!post || post.status !== "published") {
    notFound();
  }

  const formattedDate = new Date(post.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const title = post.title.trim();
  const postUrl = `${baseUrl}/blog/${post.id}/`;

  // Posts normally start with their own H1 heading; only add a page-level
  // heading when the content does not provide one.
  const hasH1 =
    post.content.content?.some(
      (node) => node.type === "heading" && node.attrs?.level === 1,
    ) ?? false;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description: buildDescription(title),
    url: postUrl,
    author: {
      "@type": "Person",
      name: "Dipisha Kalura",
    },
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    inLanguage: "en",
    publisher: {
      "@type": "Organization",
      name: "Dipisha Books",
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/logo.png`,
      },
    },
    image: post.coverImageUrl || `${baseUrl}/logo.png`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }}
      />
      <main className="py-24 px-4">
        <div className="max-w-4xl mx-auto mb-6">
          <Link
            href="/blog"
            className="inline-flex items-center min-h-10 text-sm font-medium text-pink-700 hover:text-pink-900 transition-colors"
          >
            ← Back to Journal
          </Link>
        </div>
        <article className="max-w-4xl mx-auto bg-white p-8 md:p-12 rounded-lg shadow-md">
          <div className="prose prose-lg dark:prose-invert max-w-full">
            {!hasH1 && <h1>{title}</h1>}
            <PostContent content={post.content} />
            <div className="mb-2 text-center">
              <div className="border-b pb-8"></div>
              <p className="text-gray-500">Published on {formattedDate}</p>
            </div>
          </div>
        </article>
      </main>
    </>
  );
}
