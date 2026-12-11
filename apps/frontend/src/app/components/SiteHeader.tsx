import Link from "next/link";

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Books", href: "/#books" },
  { name: "Journal", href: "/blog" },
];

export default function SiteHeader() {
  return (
    <header className="bg-white/90 border-b border-pink-100 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link
            href="/"
            className="font-serif text-base sm:text-lg font-semibold text-pink-700 hover:text-pink-900 transition-colors"
          >
            Dipisha Kalura
          </Link>

          <nav aria-label="Main">
            <ul className="flex items-center gap-1 sm:gap-2">
              {navLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center min-h-10 px-3 text-sm font-medium text-gray-700 hover:text-pink-700 transition-colors rounded-full hover:bg-pink-50"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
