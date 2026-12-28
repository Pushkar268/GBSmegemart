import { Metadata } from "next"

import { PlaceholderNotice, PolicyPage } from "@modules/policies/templates"

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How GBS Mega Mart uses personal data.",
}

export default function Page() {
  return (
    <PolicyPage title="Privacy policy">
      <PlaceholderNotice />
    </PolicyPage>
  )
}
