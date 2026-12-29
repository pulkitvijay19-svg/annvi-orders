import { createElement as h, Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./factory/_components/FactoryWorkspace.css";
import { LanguageProvider } from "../context/LanguageContext";
import LanguageSelector from "../components/LanguageSelector";
import FactoryWorkspace from "./factory/_components/FactoryWorkspace";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata = {
  title: "Annvi Gold ERP",
  description: "Annvi Gold order and manufacturing workspace",
  manifest: "/manifest.json",
  themeColor: "#020617",
};

export default function RootLayout({ children }) {
  return h("html",{lang:"en"},
    h("body",{className:`${geistSans.variable} ${geistMono.variable} h-full antialiased`},
      h(LanguageProvider,null,
        h(Suspense,{fallback:h("div",{className:"afw-auth",role:"status"},"Loading ERP workspace…")},
          h(FactoryWorkspace,null,children)),
        h("div",{className:"fixed bottom-20 right-4 z-50"},h(LanguageSelector)))));
}
