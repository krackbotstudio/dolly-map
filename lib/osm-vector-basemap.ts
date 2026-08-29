import type { Map as LeafletMap } from "leaflet"
import L from "leaflet"

type OsmPoint = { lat: number; lon: number }

type OsmWay = {
  type: "way" | "relation"
  id: number
  tags?: Record<string, string>
  geometry?: OsmPoint[]
  members?: Array<{
    type: string
    role?: string
    geometry?: OsmPoint[]
  }>
}

type VectorTheme = {
  land: string
  park: string
  water: string
  buildingFill: string
  buildingStroke: string
  road: string
  roadCasing: string
  path: string
  rail: string
}

const THEMES: Record<string, VectorTheme> = {
  satellite: {
    land: "#f4efe4",
    park: "#d5e4c4",
    water: "#b9d4e6",
    buildingFill: "#e4d3b8",
    buildingStroke: "#c4ae8c",
    road: "#ffffff",
    roadCasing: "#c2b8a8",
    path: "#e8d7b8",
    rail: "#a39888",
  },
  hybrid: {
    land: "#f4efe4",
    park: "#d5e4c4",
    water: "#b9d4e6",
    buildingFill: "#e4d3b8",
    buildingStroke: "#c4ae8c",
    road: "#ffffff",
    roadCasing: "#c2b8a8",
    path: "#e8d7b8",
    rail: "#a39888",
  },
  "ultra-light": {
    land: "#f7f7f7",
    park: "#ececec",
    water: "#e4eef2",
    buildingFill: "#ffffff",
    buildingStroke: "#d9d9d9",
    road: "#ffffff",
    roadCasing: "#dedede",
    path: "#f0f0f0",
    rail: "#d0d0d0",
  },
  "subtle-grayscale": {
    land: "#f2f2f2",
    park: "#e6e6e6",
    water: "#d4d4d4",
    buildingFill: "#e0e0e0",
    buildingStroke: "#c8c8c8",
    road: "#fafafa",
    roadCasing: "#cfcfcf",
    path: "#eaeaea",
    rail: "#bdbdbd",
  },
  "blue-water": {
    land: "#f2f2f2",
    park: "#e7efe4",
    water: "#46bcec",
    buildingFill: "#ececec",
    buildingStroke: "#d0d0d0",
    road: "#ffffff",
    roadCasing: "#d5d5d5",
    path: "#ececec",
    rail: "#c8c8c8",
  },
  voyager: {
    land: "#fbf8f3",
    park: "#cce5c3",
    water: "#7eb8d0",
    buildingFill: "#efe6d8",
    buildingStroke: "#d9cbb6",
    road: "#ffffff",
    roadCasing: "#d6cbb8",
    path: "#f0e6d4",
    rail: "#c0b4a2",
  },
  "clean-paper": {
    land: "#f4f3ef",
    park: "#e6eadc",
    water: "#d5dde4",
    buildingFill: "#e8e6df",
    buildingStroke: "#cfcbc0",
    road: "#ffffff",
    roadCasing: "#d2cfc6",
    path: "#eceae3",
    rail: "#c5c1b6",
  },
  "midnight-commander": {
    land: "#08304b",
    park: "#0c4152",
    water: "#021019",
    buildingFill: "#0b3d51",
    buildingStroke: "#144b53",
    road: "#0b434f",
    roadCasing: "#000000",
    path: "#146474",
    rail: "#146474",
  },
}

function themeFor(styleId: string): VectorTheme {
  return THEMES[styleId] ?? THEMES["ultra-light"]
}

function subsample(geometry: OsmPoint[], maxPoints = 360) {
  if (geometry.length <= maxPoints) return geometry
  const step = Math.ceil(geometry.length / maxPoints)
  const sampled = geometry.filter((_, index) => index % step === 0)
  const last = geometry[geometry.length - 1]
  const sampledLast = sampled[sampled.length - 1]
  if (sampledLast.lat !== last.lat || sampledLast.lon !== last.lon) {
    sampled.push(last)
  }
  return sampled
}

function geometryIntersectsView(map: LeafletMap, geometry: OsmPoint[]) {
  const size = map.getSize()
  const pad = 120
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const point of geometry) {
    const projected = map.latLngToContainerPoint(
      L.latLng(point.lat, point.lon)
    )
    minX = Math.min(minX, projected.x)
    minY = Math.min(minY, projected.y)
    maxX = Math.max(maxX, projected.x)
    maxY = Math.max(maxY, projected.y)
  }

  return minX <= size.x + pad && maxX >= -pad && minY <= size.y + pad && maxY >= -pad
}

function isClosed(geometry: OsmPoint[], tags: Record<string, string>) {
  if (tags.building || tags.landuse || tags.leisure || tags.natural || tags.water) {
    return true
  }
  if (geometry.length < 4) return false
  const first = geometry[0]
  const last = geometry[geometry.length - 1]
  return first.lat === last.lat && first.lon === last.lon
}

function pathFromGeometry(
  map: LeafletMap,
  geometry: OsmPoint[],
  closed: boolean
) {
  const commands = geometry.map((point, index) => {
    const projected = map.latLngToContainerPoint(
      L.latLng(point.lat, point.lon)
    )
    return `${index === 0 ? "M" : "L"}${projected.x.toFixed(1)} ${projected.y.toFixed(1)}`
  })
  return `${commands.join(" ")}${closed ? " Z" : ""}`
}

function roadWidth(highway: string, zoom: number) {
  const scale = Math.max(0.55, Math.min(1.7, zoom / 16))
  let width = 3.5
  if (/motorway|trunk/.test(highway)) width = 8
  else if (/primary/.test(highway)) width = 6.5
  else if (/secondary/.test(highway)) width = 5.5
  else if (/tertiary|unclassified|residential/.test(highway)) width = 4.5
  else if (/service|living_street/.test(highway)) width = 3.5
  else if (/footway|path|cycleway|steps|track|pedestrian/.test(highway)) width = 1.8
  return width * scale
}

function classify(tags: Record<string, string>) {
  if (tags.natural === "water" || tags.water || tags.waterway === "riverbank") {
    return "water"
  }
  if (tags.waterway) return "waterway"
  if (
    tags.landuse === "grass" ||
    tags.landuse === "forest" ||
    tags.landuse === "meadow" ||
    tags.landuse === "recreation_ground" ||
    tags.leisure === "park" ||
    tags.leisure === "garden" ||
    tags.natural === "wood" ||
    tags.natural === "scrub" ||
    tags.natural === "grassland"
  ) {
    return "park"
  }
  if (tags.building) return "building"
  if (tags.railway) return "rail"
  if (tags.highway) return "road"
  if (tags.landuse) return "park"
  return "other"
}

export async function fetchOsmWays(map: LeafletMap) {
  const bounds = map.getBounds().pad(0.08)
  const south = bounds.getSouth().toFixed(6)
  const west = bounds.getWest().toFixed(6)
  const north = bounds.getNorth().toFixed(6)
  const east = bounds.getEast().toFixed(6)

  const response = await fetch(
    `/api/osm-vector?south=${south}&west=${west}&north=${north}&east=${east}&zoom=${map.getZoom()}`
  )
  if (!response.ok) {
    throw new Error("Could not load vector map data")
  }
  const payload = (await response.json()) as { elements?: OsmWay[] }
  return payload.elements ?? []
}

function flattenWays(elements: OsmWay[]) {
  const ways: Array<{
    tags: Record<string, string>
    rings: OsmPoint[][]
  }> = []

  for (const element of elements) {
    const tags = element.tags ?? {}
    const rings: OsmPoint[][] = []

    if (element.members && element.members.length > 0) {
      for (const member of element.members) {
        if (member.geometry && member.geometry.length >= 2) {
          rings.push(member.geometry)
        }
      }
    } else if (element.geometry && element.geometry.length >= 2) {
      rings.push(element.geometry)
    }

    if (rings.length > 0) {
      ways.push({ tags, rings })
    }
  }

  return ways
}

function pathFromRings(
  map: LeafletMap,
  rings: OsmPoint[][],
  closed: boolean
) {
  return rings
    .map((ring) => pathFromGeometry(map, subsample(ring), closed))
    .join(" ")
}

export function osmWaysToSvg(
  map: LeafletMap,
  ways: OsmWay[],
  styleId: string,
  width: number,
  height: number
) {
  const theme = themeFor(styleId)
  const zoom = map.getZoom()
  const parks: string[] = []
  const water: string[] = []
  const buildings: string[] = []
  const rails: string[] = []
  const roadCasings: string[] = []
  const roads: string[] = []
  const paths: string[] = []

  for (const way of flattenWays(ways)) {
    const tags = way.tags
    const rings = way.rings.filter((ring) => ring.length >= 2)
    if (
      rings.length === 0 ||
      !rings.some((ring) => geometryIntersectsView(map, ring))
    ) {
      continue
    }

    const kind = classify(tags)
    const closed = isClosed(rings[0], tags)
    const d = pathFromRings(map, rings, closed)
    const evenodd = rings.length > 1 ? ` fill-rule="evenodd"` : ""

    if (kind === "park") {
      parks.push(
        `<path d="${d}" fill="${theme.park}" stroke="none"${evenodd} />`
      )
      continue
    }
    if (kind === "water") {
      water.push(
        `<path d="${d}" fill="${theme.water}" stroke="${theme.water}" stroke-width="1"${evenodd} />`
      )
      continue
    }
    if (kind === "waterway") {
      water.push(
        `<path d="${d}" fill="none" stroke="${theme.water}" stroke-width="2.5" stroke-linecap="round" />`
      )
      continue
    }
    if (kind === "building") {
      buildings.push(
        `<path d="${d}" fill="${theme.buildingFill}" stroke="${theme.buildingStroke}" stroke-width="0.8"${evenodd} />`
      )
      continue
    }
    if (kind === "rail") {
      rails.push(
        `<path d="${d}" fill="none" stroke="${theme.rail}" stroke-width="1.4" stroke-dasharray="6 4" />`
      )
      continue
    }
    if (kind === "road") {
      const highway = tags.highway ?? "road"
      const widthPx = roadWidth(highway, zoom)
      const isPath = /footway|path|cycleway|steps|track|pedestrian/.test(highway)
      if (isPath) {
        paths.push(
          `<path d="${d}" fill="none" stroke="${theme.path}" stroke-width="${widthPx}" stroke-linecap="round" stroke-linejoin="round" />`
        )
        continue
      }
      roadCasings.push(
        `<path d="${d}" fill="none" stroke="${theme.roadCasing}" stroke-width="${widthPx + 1.8}" stroke-linecap="round" stroke-linejoin="round" />`
      )
      roads.push(
        `<path d="${d}" fill="none" stroke="${theme.road}" stroke-width="${widthPx}" stroke-linecap="round" stroke-linejoin="round" />`
      )
    }
  }

  return `<g id="vector-basemap">
    <rect width="${width}" height="${height}" fill="${theme.land}"/>
    ${parks.join("\n    ")}
    ${water.join("\n    ")}
    ${buildings.join("\n    ")}
    ${rails.join("\n    ")}
    ${roadCasings.join("\n    ")}
    ${roads.join("\n    ")}
    ${paths.join("\n    ")}
  </g>`
}
