import { Link, useLocation } from "react-router-dom"

const LINKS = [
  { label: "מסמכים", url: "/" },
  { label: "מקראות", url: "/readings" },
  { label: "מדריך כתיבה", url: "/guide" },
  { label: "הגדרות", url: "/settings" },
]

const Header = () => {
  const { pathname } = useLocation()
  const isDocument = pathname.startsWith("/documents/")
  const isCurrent = (url: string) =>
    url === "/"
      ? pathname === "/" || pathname.startsWith("/documents")
      : pathname.startsWith(url)

  return (
    <header className="header" data-document={isDocument || undefined}>
      <Link to="/" className="header-brand" aria-label="דמות הקצין">
        <img src="/logo.png" alt="" width={36} height={36} />
        <span>דמות הקצין</span>
      </Link>
      <nav className="header-nav">
        {LINKS.map(({ label, url }) => (
          <Link
            key={url}
            to={url}
            aria-current={isCurrent(url) ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  )
}

export default Header
