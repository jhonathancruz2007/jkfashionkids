import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Painel Administrativo | JKfashion Kids",
    template: "%s | Admin JKfashion Kids",
  },
  description: "Painel administrativo da JKfashion Kids.",
  // O painel não deve aparecer no Google nem em outros buscadores
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: {
    icon: [{ url: "/admin-icon.svg", type: "image/svg+xml" }],
    shortcut: ["/admin-icon.svg"],
    apple: [{ url: "/admin-icon.svg", type: "image/svg+xml" }],
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#faf7fc] text-tinta font-sans">
      {children}
    </div>
  );
}
