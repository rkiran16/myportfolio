import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentLab — AI PR Review Agent",
  description:
    "An agentic code-review tool: paste a GitHub PR URL and get structured, severity-ranked findings with a full model trace — tokens, latency, and cost per step.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
