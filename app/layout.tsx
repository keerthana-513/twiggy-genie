import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./food.css";
import { Nav } from "./ui";

export const metadata: Metadata = { title: "Twiggy Genie", description: "Order food safely by asking." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Nav />{children}</body>
    </html>
  );
}
