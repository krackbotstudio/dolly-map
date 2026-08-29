import { NextResponse } from "next/server"

export const maxDuration = 30

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
]

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const south = searchParams.get("south")
  const west = searchParams.get("west")
  const north = searchParams.get("north")
  const east = searchParams.get("east")
  const zoom = Number(searchParams.get("zoom") ?? "16")

  if (!south || !west || !north || !east) {
    return NextResponse.json({ error: "Missing bounds" }, { status: 400 })
  }

  const bbox = `${south},${west},${north},${east}`
  const includeLandcover = zoom >= 14
  const query = `[out:json][timeout:25];
(
  way["highway"](${bbox});
  way["building"](${bbox});
  way["railway"](${bbox});
  way["waterway"](${bbox});
  way["natural"="water"](${bbox});
  way["water"](${bbox});
  rel["building"](${bbox});
  rel["natural"="water"](${bbox});
  ${
    includeLandcover
      ? `way["leisure"~"park|garden|pitch"](${bbox});
  way["landuse"~"grass|forest|meadow|recreation_ground"](${bbox});
  way["natural"~"wood|scrub|grassland"](${bbox});
  rel["leisure"~"park|garden"](${bbox});`
      : ""
  }
);
out geom;`

  let lastError = "Vector map data is unavailable right now."

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type":
            "application/x-www-form-urlencoded; charset=UTF-8",
          "User-Agent": "maps-for-dolly-site-plan/1.0",
        },
        body: `data=${encodeURIComponent(query)}`,
        cache: "no-store",
      })

      if (!response.ok) {
        lastError = `Overpass returned ${response.status}`
        continue
      }

      const payload = await response.json()
      return NextResponse.json(payload)
    } catch {
      lastError = "Could not reach the vector map service."
    }
  }

  return NextResponse.json({ error: lastError }, { status: 502 })
}
