"use client";

import { usePathname } from "next/navigation";
import TopBar from "./TopBar";

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/agent")) {
    return <>{children}</>;
  }
  return (
    <>
      <TopBar />
      {children}
    </>
  );
}
