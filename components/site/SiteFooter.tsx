import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer w-full py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-sm text-[var(--text-muted)]">
          &copy; {new Date().getFullYear()} Smartware Labs d/b/a SUPERCAR DASH. All rights reserved.
        </div>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-[var(--text-muted)]">
          <a href="https://developers.supercardash.com/" className="whitespace-nowrap hover:text-[var(--text-primary)] transition-colors">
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
        </div>
      </div>
    </footer>
  );
}
