import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-layout">
        <div className="site-footer-copyright">
          &copy; {new Date().getFullYear()} Smartware Labs d/b/a SUPERCAR DASH. All rights reserved.
        </div>
        <nav className="site-footer-links" aria-label="Footer">
          <a href="https://developers.supercardash.com/" className="hover:text-[var(--text-primary)] transition-colors">
            Developer Portal
          </a>
          <Link href="/legal/terms" className="hover:text-[var(--text-primary)] transition-colors">
            Terms of Use
          </Link>
          <Link href="/legal/privacy" className="hover:text-[var(--text-primary)] transition-colors">
            Privacy Policy
          </Link>
          <Link href="/legal/financial-privacy" className="hover:text-[var(--text-primary)] transition-colors">
            Financial Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
