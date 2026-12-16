import "./globals.css";
import SiteChrome from "./components/SiteChrome";

export const metadata = {
  title: "xvohsome",
  description: "lofi house / deep electronic",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#0A0A0A", color: "#fff" }}>
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
