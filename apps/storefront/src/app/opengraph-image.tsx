import { ImageResponse } from "next/og"

export const alt = "GBS Mega Mart"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/** The picture shown when someone shares a link to the shop. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#14532d",
          color: "#ffffff",
          fontSize: 120,
          fontWeight: 700,
        }}
      >
        GBS Mega Mart
      </div>
    ),
    size
  )
}
