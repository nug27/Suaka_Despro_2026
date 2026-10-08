import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";

const generalSans = localFont({
  src: "../src/app/font/GeneralSans-Variable.woff2",
  variable: "--font-general-sans",
});

const cabinetGrotesk = localFont({
  src: "../src/app/font/CabinetGrotesk-Variable.woff2",
  variable: "--font-cabinet-grotesk",
});

export const metadata: Metadata = {
  title: "SUAKA",
  description: "SUAKA monitoring dashboard",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${generalSans.variable} ${cabinetGrotesk.variable} h-full antialiased`}
    >
      <body className="font-sans min-h-full flex flex-col bg-suaka-background text-[#1D2939]">
        {children}
      </body>
    </html>
  );
}
