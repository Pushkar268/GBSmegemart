import { Metadata } from "next"

import { PolicyPage } from "@modules/policies/templates"

export const metadata: Metadata = {
  title: "Return policy",
  description: "What you can return to GBS Mega Mart, and for how long.",
}

export default function ReturnsPage() {
  return (
    <PolicyPage title="Return policy">
      <p>You can return unused items within 7 days of delivery.</p>
      <p>
        Food, beauty and baby products can be returned only if they are damaged
        or wrong.
      </p>
      <p>
        For loose items sold by weight, tell us within 24 hours of delivery if
        anything is damaged, spoiled or wrong.
      </p>
    </PolicyPage>
  )
}
