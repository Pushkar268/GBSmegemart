import { Metadata } from "next"

import { PlaceholderNotice, PolicyPage } from "@modules/policies/templates"

export const metadata: Metadata = {
  title: "Contact",
  description: "How to contact GBS Mega Mart.",
}

export default function Page() {
  return (
    <PolicyPage title="Contact">
      <PlaceholderNotice />
    </PolicyPage>
  )
}
