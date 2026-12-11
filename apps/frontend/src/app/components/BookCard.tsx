import Image from "next/image";
import Link from "next/link";
import { Book } from "../types/book";
import { ArrowRight } from "lucide-react";

interface BookCardProps {
  book: Book;
}

const BookCard: React.FC<BookCardProps> = ({ book }) => {
  return (
    <div className="group relative bg-white rounded-xl shadow-md hover:shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-4">
      {/* Top Image Section with Gradient Background */}
      <div className="relative p-6 bg-gradient-to-br from-pink-50 via-rose-50 to-purple-50 rounded-t-xl">
        {/* Improved Date Banner - Glossy ribbon style */}
        <div className="absolute top-4 right-0 z-10">
          <div className="relative">
            <div
              className="bg-gradient-to-r from-pink-700 to-rose-700 text-white py-1 px-6 rounded-l-full shadow-lg
                          before:content-[''] before:absolute before:right-0 before:border-t-[12px] before:border-rose-600
                          before:border-r-[12px] before:border-r-transparent before:bottom-[-12px]"
            >
              <p className="text-sm font-medium">{book.releaseDate}</p>
            </div>
          </div>
        </div>

        {/* Book Cover Container with 3D effect */}
        <div
          className="relative mx-auto w-48 h-64 bg-gradient-to-r from-pink-200 to-rose-200 rounded-lg shadow-lg
                     transform-gpu perspective-1000 transition-transform duration-300 ease-out hover:scale-105"
        >
          <Image
            src={book.coverImage}
            alt={book.title}
            fill
            className="object-cover rounded-lg"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
          {/* Book spine effect */}
          <div className="absolute left-0 top-0 w-4 h-full bg-gradient-to-r from-pink-300/50 to-transparent rounded-l-lg" />
        </div>
      </div>

      {/* Content Section with White Background */}
      <div className="p-6 bg-white rounded-b-xl">
        {/* Genre Tags */}
        <div className="flex flex-wrap gap-2 mb-4 justify-center animate-in fade-in">
          {book.genre.map((g, index) => (
            <span
              key={index}
              className="px-3 py-1 text-xs font-medium rounded-full bg-pink-100 text-pink-700"
            >
              {g}
            </span>
          ))}
        </div>

        {/* Title */}
        <h3 className="text-xl text-center font-bold mb-2 text-gray-800 group-hover:text-pink-600 transition-colors">
          {book.title}
        </h3>

        {/* Description */}
        <p className="text-sm text-center text-gray-600 mb-6 line-clamp-3">
          {book.description}
        </p>

        {/* Footer */}
        <div className="flex items-center justify-center transition-transform duration-300 hover:scale-105">
          <Link
            href="/books/in-your-memories"
            className="flex items-center gap-1.5 text-pink-700 font-medium text-sm hover:text-pink-800
                       bg-pink-50 px-4 py-3 rounded-full transition-colors"
          >
            Read More <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BookCard;
