import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get("q")?.trim()

  if (!query) {
    return NextResponse.json([])
  }

  const url = new URL("https://nominatim.openstreetmap.org/search")
  url.searchParams.set("format", "jsonv2")
  url.searchParams.set("q", query)
  url.searchParams.set("limit", "6")
  url.searchParams.set("addressdetails", "0")

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "maps-for-dolly-site-plan/1.0",
    },
    next: { revalidate: 0 },
  })

  if (!response.ok) {
    return NextResponse.json(
      { error: "Could not search addresses right now." },
      { status: 502 }
    )
  }

  const results = (await response.json()) as Array<{
    lat: string
    lon: string
    display_name: string
  }>

  return NextResponse.json(
    results.map((result) => ({
      lat: Number(result.lat),
      lng: Number(result.lon),
      label: result.display_name,
    }))
  )
}
