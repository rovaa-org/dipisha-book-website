// Page.tsx - Server Component
import React from "react";
import { Book } from "@/app/types/book";
import cover from "@/assets/In Your Memories.jpg";
import { PDFViewer } from "./components/PDFViewer";
import { BookDetailsSheet } from "./components/BookDetailsSheet";
import { HelpSheet } from "./components/HelpSheet";
import Link from "next/link";
import { Metadata } from "next";
import { safeJsonLd } from "@/lib/safe-json-ld";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dipishakalura.com";

export const metadata: Metadata = {
  title: "In Your Memories | Poetry Collection",
  description:
    '"In Your Memories" is a collection of poems expressing the journey of always being the lover but never loved. A beautiful poetry collection exploring love, emotions, and the human experience by Dipisha Kalura.',
  keywords: [
    "In Your Memories",
    "poetry",
    "poems",
    "Dipisha Kalura",
    "love poems",
    "poetry collection",
    "romance poetry",
    "fantasy fiction",
  ],
  openGraph: {
    title: "In Your Memories | Poetry Collection",
    description:
      '"In Your Memories" - A collection of poems expressing the journey of love and emotions by Dipisha Kalura.',
    type: "book",
    url: `${baseUrl}/books/in-your-memories/`,
    authors: ["Dipisha Kalura"],
    tags: ["Love", "Poetry", "Romance", "Fantasy Fiction"],
    images: [
      {
        url: "/images/in-your-memories-cover.jpg",
        width: 1410,
        height: 2250,
        alt: "In Your Memories - Poetry Collection by Dipisha Kalura",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "In Your Memories | Poetry Collection",
    description:
      '"In Your Memories" - A collection of poems expressing the journey of love and emotions.',
    images: ["/images/in-your-memories-cover.jpg"],
  },
  alternates: {
    canonical: `${baseUrl}/books/in-your-memories/`,
  },
};

const bookJsonLd = {
  "@context": "https://schema.org",
  "@type": "Book",
  "@id": `${baseUrl}/books/in-your-memories/#book`,
  name: "In Your Memories",
  author: {
    "@type": "Person",
    name: "Dipisha Kalura",
  },
  description:
    '"In Your Memories" is a collection of poems expressing the journey of always being the lover but never loved.',
  url: `${baseUrl}/books/in-your-memories/`,
  bookEdition: "First Edition",
  bookFormat: "https://schema.org/EBook",
  genre: ["Love", "Poetry", "Romance", "Fantasy Fiction"],
  numberOfPages: 31,
  inLanguage: "en",
  publisher: {
    "@type": "Organization",
    name: "Dipisha Books",
  },
  image: `${baseUrl}/images/in-your-memories-cover.jpg`,
};

export default function BookDetailsPage() {
  const bookDetails: Book = {
    id: "1",
    title: "In Your Memories",
    description: `"In Your Memories" is a collection of poems expressing the journey of always being the lover but never loved.
     Every single sentiment, from love to realization to letting go, is encapsulated and conveyed through words, honoring the unspoken feelings of many.`,
    genre: ["Love", "Poetry", "Romance", "Fantasy Fiction"],
    releaseDate: "2025",
    status: "complete",
    coverImage: cover,
    author: "Dipisha Kalura",
    pages: 31,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(bookJsonLd) }}
      />
      <main className="min-h-screen pb-24">
        <div
          role="toolbar"
          aria-label="Book reader controls"
          className="sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-pink-100 px-4 py-2"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-x-4 gap-y-2">
            <Link
              href="/"
              className="inline-flex items-center min-h-10 text-sm text-pink-700 hover:text-pink-900 font-medium"
            >
              <span className="flex items-center gap-2">← Back to Library</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <BookDetailsSheet bookDetails={bookDetails} />
              <HelpSheet />
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 pt-10 pb-6 text-center">
          <h1 className="font-serif text-3xl md:text-4xl font-bold text-pink-700">
            In Your Memories
          </h1>
          <p className="mt-2 font-serif text-pink-700">by Dipisha Kalura</p>
        </div>
        <PDFViewer pdfUrl="/in-your-memories.pdf" />
      </main>
    </>
  );
}
