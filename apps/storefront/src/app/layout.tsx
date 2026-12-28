import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"
import "@fontsource/mukta/400.css"
import "@fontsource/mukta/500.css"
import "@fontsource/mukta/600.css"
import "@fontsource/mukta/700.css"
import "@fontsource/mukta/800.css"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: { default: "GBS Mega Mart", template: "%s | GBS Mega Mart" },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light">
      <body>
        <main className="relative">{props.children}</main>
      </body>
    </html>
  )
}
