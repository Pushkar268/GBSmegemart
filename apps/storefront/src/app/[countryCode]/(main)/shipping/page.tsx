import { Metadata } from "next"

import { PlaceholderNotice, PolicyPage } from "@modules/policies/templates"

export const metadata: Metadata = {
  title: "Delivery information",
  description: "Where and when GBS Mega Mart delivers.",
}

export default function Page() {
  return (
    <PolicyPage title="Delivery information">
      <PlaceholderNotice />
    </PolicyPage>
  )
}
