import type { Metadata } from "next";
import { cookies } from "next/headers";
import I18nProvider from "@/components/I18nProvider";
import { LANG_COOKIE, META, parseLang } from "@/lib/i18n/config";
import "./globals.css";

async function currentLang() {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function generateMetadata(): Promise<Metadata> {
  return META[await currentLang()];
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang}>
      <body className="min-h-screen bg-slate-900 text-white antialiased">
        <I18nProvider initialLang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
