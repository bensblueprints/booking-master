import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Booking SaaS Admin",
  description: "Master admin dashboard for managing booking system tenants",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
