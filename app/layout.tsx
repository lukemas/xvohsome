// app/layout.tsx
import "./globals.css";
import TopBar from "./components/TopBar";


export const metadata = {
  title: "xvohsome",
  description: "lofi house / deep electronic",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#0A0A0A", color: "#fff" }}>
        <TopBar />
        {children}
      </body>
    </html>
  );
}