import "../globals.css";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isLang, t } from "@/lib/i18n";

export const metadata = { title: "Root Web" };

function RootIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="16" cy="8" r="5" />
      <path d="M16 13v6M16 19c0 4-5 5-9 9M16 19v9M16 19c0 4 5 5 9 9" />
    </svg>
  );
}

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const s = t[lang];
  return (
    <html lang={lang} dir={s.dir}>
      <body>
        <header>
          <a className="logo" href={`/${lang}`}><RootIcon />Root Web</a>
          <nav><a href="/en">English</a><a href="/ar">العربية</a></nav>
          <form action={`/${lang}/search`} role="search">
            <input name="q" placeholder={s.search} aria-label={s.search} />
          </form>
        </header>
        {children}
      </body>
    </html>
  );
}
