import { NextResponse } from "next/server"

import { getCartoApiKey } from "@/lib/carto-basemap"

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const key = getCartoApiKey()
  if (!key) {
    return NextResponse.json(
      { error: "CARTO_API_KEY is not configured." },
      { status: 500 }
    )
  }

  const { path } = await context.params
  if (path.length < 4) {
    return NextResponse.json({ error: "Invalid tile path." }, { status: 400 })
  }

  const tilePath = path.join("/")
  const cartoUrl = `https://a.basemaps.cartocdn.com/${tilePath}?key=${encodeURIComponent(key)}`

  const response = await fetch(cartoUrl, {
    next: { revalidate: 86400 },
  })

  if (!response.ok) {
    return NextResponse.json(
      { error: "Could not load map tile." },
      { status: response.status }
    )
  }

  const body = await response.arrayBuffer()

  return new NextResponse(body, {
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  })
}
