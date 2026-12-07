import "../globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Root Web admin", robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <a className="logo" href="/admin">Root Web admin</a>
          <nav><a href="/admin">Review</a><a href="/admin/runs">Nightly runs</a><a href="/admin/sources">Sources</a></nav>
        </header>
        {children}
      </body>
    </html>
  );
}
