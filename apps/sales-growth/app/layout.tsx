import type {Metadata} from "next";
import "./styles.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://tikvaron-sales-growth-tikvaron.vercel.app"),
  title: {
    default: "TIKVARON Global | Business Software Research",
    template: "%s | TIKVARON Global",
  },
  description:
    "Independent, practical research to help entrepreneurs and growing businesses choose software for sales, marketing and operations.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
