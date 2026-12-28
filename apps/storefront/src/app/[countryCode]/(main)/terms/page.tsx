import { Metadata } from "next"

import { PlaceholderNotice, PolicyPage } from "@modules/policies/templates"

export const metadata: Metadata = {
  title: "Terms of service",
  description: "Terms for shopping with GBS Mega Mart.",
}

export default function Page() {
  return (
    <PolicyPage title="Terms of service">
      <PlaceholderNotice />
    </PolicyPage>
  )
}
