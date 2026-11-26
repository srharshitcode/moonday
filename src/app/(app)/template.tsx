"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function SanctuaryTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/pomodoro")) {
    return <>{children}</>;
  }

  return <div className="moonday-page-enter">{children}</div>;
}
