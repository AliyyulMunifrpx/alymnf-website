import { Poppins, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Navbar from "../../components/navbar.jsx";
import SmoothScroll from "../../components/smooth-scroll.jsx";
import MotionBlur from "../../components/motion-blur.jsx";
import DesktopOnly from "../../components/desktop-only";
import KursorAir from "../../components/kursor-air.jsx";
import { site } from "./site.js";
import Sembunyikan from "../../components/sembunyikan.jsx";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["200", "400", "600"],
});

const cmuSerif = localFont({
  src: [
    {
      path: "../../public/fonts/cmu-serif/regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/cmu-serif/italic.ttf",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-cmu-serif",
});

export const metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: site.name,
    title: site.title,
    description: site.description,
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  verification: { google: site.googleVerification || undefined },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  url: site.url,
  jobTitle: "Frontend Developer",
  description: site.description,
  knowsAbout: ["Frontend Development", "Web Animation", "Next.js", "React"],
  sameAs: site.socials,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en" // ganti "id" kalau isi web lo bahasa Indonesia
      className={`${spaceGrotesk.variable} ${poppins.variable} ${cmuSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-primary text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <KursorAir />
        <MotionBlur />
        <Sembunyikan>
          <Navbar />
        </Sembunyikan>{" "}
        <main className="flex-1 z-0">
          <SmoothScroll>{children}</SmoothScroll>
        </main>
      </body>
    </html>
  );
}
