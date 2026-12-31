import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import TabTitleSync from "@/components/TabTitleSync";


export const viewport: Viewport = {
  themeColor: "#a55f78",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};


export const metadata: Metadata = {
  title: "MoonDay Your Cycle, Your Space",
  description: "Complete Menstrual Cycle, Period, and Daily Wellness Tracking",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MoonDay",
  },
  formatDetection: {
    telephone: false,
  },
};


export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var savedTheme = localStorage.getItem('theme');
                  if (savedTheme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  var savedFirstName = localStorage.getItem('moonday_active_first_name');
                  if (savedFirstName && document.title && document.title.indexOf('(' + savedFirstName + ')') === -1) {
                    document.title = document.title + ' (' + savedFirstName + ')';
                  }
                } catch (e) {}
              })();
            `,
          }}

        />

      </head>
      <body className="min-h-screen antialiased bg-background text-ink">
        <TabTitleSync />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
