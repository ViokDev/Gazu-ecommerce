import type { Metadata } from "next";
import { Inter, Montserrat } from "next/font/google";
import { AppProvider } from "@/context/AppContext";
import { TopBar } from "@/components/layout/TopBar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SearchOverlay } from "@/components/search/SearchOverlay";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "GAZU — Fashion That Moves With You",
  description:
    "Minimalist editorial fashion e-commerce platform offering elevated everyday essentials across Men, Women, Kids, and Beauty.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${montserrat.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-[#111111]">
        <AppProvider>
          <TopBar />
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <SearchOverlay />
          <CartDrawer />
          <Toaster
            theme="light"
            position="bottom-right"
            toastOptions={{
              className:
                "rounded-none border border-[#E5E4E0] bg-white text-[#111111] shadow-none font-sans text-xs",
            }}
          />
        </AppProvider>
      </body>
    </html>
  );
}
