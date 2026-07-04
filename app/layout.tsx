import type { Metadata } from "next";
import "./globals.css";
import { AIJudgeNotice } from "@/components/AIJudgeNotice";
import { ToastProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: "Lineage Sentinel - ML supply-chain guardian for DataHub",
  description:
    "An autonomous agent that walks your ML lineage in DataHub to catch target leakage, stale features, and breaking schema changes before they ship.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">
        <AIJudgeNotice />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
