import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "FM Playlist",
  description:
    "Share your favorite tracks, discover what's moving the FM crew.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const content = <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;

  return (
    <html
      lang={locale}
      className="font-sans"
    >
      <head>
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/montserrat-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/nunito-sans-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="AI agent guide" />
      </head>
      <body>
        <ClerkProvider>{content}</ClerkProvider>
      </body>
    </html>
  );
}
