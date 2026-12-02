import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aura Fine Jewelry | 360° Interactive Product Viewer",
  description: "Experience fine jewelry with seamless 360-degree rotation, macro zoom, and full view inspection.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans bg-stone-50 text-stone-900 selection:bg-amber-100 selection:text-amber-900">
        {children}
      </body>
    </html>
  );
}
