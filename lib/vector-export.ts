import type {
  Feature,
  FeatureCollection,
  Geometry,
  Position,
} from "geojson"

import {
  SITE_ELEMENT_STYLES,
  type SiteElementType,
} from "@/lib/site-plan"

export type VectorExportFormat = "svg" | "dxf" | "geojson"

type Point = { x: number; y: number }

const EARTH_RADIUS_M = 6378137

function firstCoordinate(geometry: Geometry | null): Position | null {
  if (!geometry) return null
  if (geometry.type === "GeometryCollection") {
    for (const child of geometry.geometries) {
      const found = firstCoordinate(child)
      if (found) return found
    }
    return null
  }
  if (geometry.type === "Point") return geometry.coordinates
  if (geometry.type === "MultiPoint" || geometry.type === "LineString") {
    return geometry.coordinates[0] ?? null
  }
  if (geometry.type === "MultiLineString" || geometry.type === "Polygon") {
    return geometry.coordinates[0]?.[0] ?? null
  }
  return geometry.coordinates[0]?.[0]?.[0] ?? null
}

function originFromCollection(collection: FeatureCollection): Point {
  for (const feature of collection.features) {
    const coordinate = firstCoordinate(feature.geometry)
    if (coordinate) {
      return { x: coordinate[0], y: coordinate[1] }
    }
  }
  return { x: 0, y: 0 }
}

function toMeters(lng: number, lat: number, originLng: number, originLat: number): Point {
  const dLat = ((lat - originLat) * Math.PI) / 180
  const dLng = ((lng - originLng) * Math.PI) / 180
  return {
    x: dLng * Math.cos((originLat * Math.PI) / 180) * EARTH_RADIUS_M,
    y: dLat * EARTH_RADIUS_M,
  }
}

function projectPositions(
  positions: Position[],
  originLng: number,
  originLat: number
) {
  return positions.map(([lng, lat]) => toMeters(lng, lat, originLng, originLat))
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function elementType(feature: Feature): SiteElementType {
  const value = feature.properties?.type
  if (
    value === "parcel" ||
    value === "building" ||
    value === "parking" ||
    value === "pathway" ||
    value === "road" ||
    value === "landscape" ||
    value === "utility" ||
    value === "setback" ||
    value === "pin"
  ) {
    return value
  }
  return "building"
}

function centroid(points: Point[]) {
  if (points.length === 0) return { x: 0, y: 0 }
  const total = points.reduce(
    (sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }),
    { x: 0, y: 0 }
  )
  return { x: total.x / points.length, y: total.y / points.length }
}

function collectBounds(points: Point[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const point of points) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }
  if (!Number.isFinite(minX)) {
    return { minX: -10, minY: -10, maxX: 10, maxY: 10 }
  }
  return { minX, minY, maxX, maxY }
}

function walkGeometry(
  geometry: Geometry,
  originLng: number,
  originLat: number,
  onLine: (points: Point[], closed: boolean) => void,
  onCircle: (center: Point, radiusM: number) => void,
  onPoint: (point: Point) => void,
  radiusM?: number
) {
  if (geometry.type === "GeometryCollection") {
    for (const child of geometry.geometries) {
      walkGeometry(child, originLng, originLat, onLine, onCircle, onPoint, radiusM)
    }
    return
  }

  if (geometry.type === "Point") {
    const point = toMeters(
      geometry.coordinates[0],
      geometry.coordinates[1],
      originLng,
      originLat
    )
    if (radiusM && radiusM > 0) {
      onCircle(point, radiusM)
    } else {
      onPoint(point)
    }
    return
  }

  if (geometry.type === "MultiPoint") {
    for (const coordinates of geometry.coordinates) {
      const point = toMeters(coordinates[0], coordinates[1], originLng, originLat)
      onPoint(point)
    }
    return
  }

  if (geometry.type === "LineString") {
    onLine(projectPositions(geometry.coordinates, originLng, originLat), false)
    return
  }

  if (geometry.type === "MultiLineString") {
    for (const line of geometry.coordinates) {
      onLine(projectPositions(line, originLng, originLat), false)
    }
    return
  }

  if (geometry.type === "Polygon") {
    for (const ring of geometry.coordinates) {
      onLine(projectPositions(ring, originLng, originLat), true)
    }
    return
  }

  for (const polygon of geometry.coordinates) {
    for (const ring of polygon) {
      onLine(projectPositions(ring, originLng, originLat), true)
    }
  }
}

type DrawnShape = {
  type: SiteElementType
  fill: string
  fillOpacity: number
  stroke: string
  weight: number
  dashArray?: string
  kind: "path" | "circle" | "point"
  points?: Point[]
  closed?: boolean
  center?: Point
  radius?: number
}

export function sitePlanToSvg(
  collection: FeatureCollection,
  title: string
) {
  const origin = originFromCollection(collection)
  const shapes: DrawnShape[] = []
  const boundsPoints: Point[] = []

  for (const feature of collection.features) {
    if (!feature.geometry) continue
    const type = elementType(feature)
    const style = SITE_ELEMENT_STYLES[type]
    const radiusM = Number(feature.properties?.radiusM ?? 0)
    const fill = style.fillOpacity > 0 ? style.fillColor : "none"
    const fillOpacity = style.fillOpacity > 0 ? style.fillOpacity : 0

    walkGeometry(
      feature.geometry,
      origin.x,
      origin.y,
      (points, closed) => {
        boundsPoints.push(...points)
        shapes.push({
          type,
          fill,
          fillOpacity,
          stroke: style.color,
          weight: style.weight,
          dashArray: style.dashArray,
          kind: "path",
          points,
          closed,
        })
      },
      (center, radius) => {
        boundsPoints.push(
          { x: center.x - radius, y: center.y - radius },
          { x: center.x + radius, y: center.y + radius }
        )
        shapes.push({
          type,
          fill,
          fillOpacity,
          stroke: style.color,
          weight: style.weight,
          dashArray: style.dashArray,
          kind: "circle",
          center,
          radius,
        })
      },
      (point) => {
        boundsPoints.push(point)
        shapes.push({
          type,
          fill: style.color,
          fillOpacity: 1,
          stroke: style.color,
          weight: style.weight,
          kind: "point",
          center: point,
        })
      },
      radiusM
    )
  }

  const bounds = collectBounds(boundsPoints)
  const widthM = Math.max(bounds.maxX - bounds.minX, 1)
  const heightM = Math.max(bounds.maxY - bounds.minY, 1)
  const pad = 48
  const target = 1200
  const scale = target / Math.max(widthM, heightM)
  const svgW = Math.round(widthM * scale + pad * 2)
  const svgH = Math.round(heightM * scale + pad * 2)

  const toSvgPoint = (point: Point) => ({
    x: (point.x - bounds.minX) * scale + pad,
    y: (bounds.maxY - point.y) * scale + pad,
  })

  const strokeFor = (weight: number) =>
    Math.max(2, Math.min(14, weight * scale))

  const drawn = shapes.map((shape) => {
    const dash = shape.dashArray
      ? ` stroke-dasharray="${shape.dashArray
          .split(" ")
          .map((value) => (Number(value) * scale).toFixed(1))
          .join(" ")}"`
      : ""
    const strokeWidth = strokeFor(shape.weight).toFixed(1)

    if (shape.kind === "path" && shape.points) {
      const path = shape.points
        .map((point, index) => {
          const mapped = toSvgPoint(point)
          return `${index === 0 ? "M" : "L"}${mapped.x.toFixed(2)} ${mapped.y.toFixed(2)}`
        })
        .join(" ")
      return `<path d="${path}${shape.closed ? " Z" : ""}" fill="${shape.fill}" fill-opacity="${shape.fillOpacity}" stroke="${shape.stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"${dash} />`
    }

    if (shape.kind === "circle" && shape.center && shape.radius != null) {
      const mapped = toSvgPoint(shape.center)
      return `<circle cx="${mapped.x.toFixed(2)}" cy="${mapped.y.toFixed(2)}" r="${(shape.radius * scale).toFixed(2)}" fill="${shape.fill}" fill-opacity="${shape.fillOpacity}" stroke="${shape.stroke}" stroke-width="${strokeWidth}"${dash} />`
    }

    if (shape.center) {
      const mapped = toSvgPoint(shape.center)
      return `<circle cx="${mapped.x.toFixed(2)}" cy="${mapped.y.toFixed(2)}" r="6" fill="${shape.stroke}" stroke="${shape.stroke}" />`
    }

    return ""
  })

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <title>${escapeXml(title)}</title>
  <rect width="100%" height="100%" fill="#ffffff"/>
  <g>
    ${drawn.filter(Boolean).join("\n    ")}
  </g>
</svg>
`
}

function dxfPair(code: number, value: string | number) {
  return `${code}\n${value}\n`
}

function dxfLayer(name: string) {
  return (
    dxfPair(0, "LAYER") +
    dxfPair(2, name) +
    dxfPair(70, 0) +
    dxfPair(62, 7)
  )
}

function uniqueRing(points: Point[], closed: boolean) {
  if (!closed || points.length < 2) return points
  const first = points[0]
  const last = points[points.length - 1]
  if (first.x === last.x && first.y === last.y) {
    return points.slice(0, -1)
  }
  return points
}

function dxfPolyline(points: Point[], closed: boolean, layer: string) {
  const vertices = uniqueRing(points, closed)
  let body =
    dxfPair(0, "LWPOLYLINE") +
    dxfPair(8, layer) +
    dxfPair(90, vertices.length) +
    dxfPair(70, closed ? 1 : 0)
  for (const point of vertices) {
    body += dxfPair(10, point.x.toFixed(4))
    body += dxfPair(20, point.y.toFixed(4))
  }
  return body
}

export function sitePlanToDxf(collection: FeatureCollection) {
  const origin = originFromCollection(collection)
  const layers = new Set<string>(["SITEPLAN"])
  let entities = ""

  for (const feature of collection.features) {
    if (!feature.geometry) continue
    const type = elementType(feature)
    layers.add(type.toUpperCase())
    const layer = type.toUpperCase()
    const name = String(feature.properties?.name ?? type)
    const radiusM = Number(feature.properties?.radiusM ?? 0)
    const labelPoints: Point[] = []

    walkGeometry(
      feature.geometry,
      origin.x,
      origin.y,
      (points, closed) => {
        labelPoints.push(...points)
        entities += dxfPolyline(points, closed, layer)
      },
      (center, radius) => {
        labelPoints.push(center)
        entities +=
          dxfPair(0, "CIRCLE") +
          dxfPair(8, layer) +
          dxfPair(10, center.x.toFixed(4)) +
          dxfPair(20, center.y.toFixed(4)) +
          dxfPair(40, radius.toFixed(4))
      },
      (point) => {
        labelPoints.push(point)
        entities +=
          dxfPair(0, "POINT") +
          dxfPair(8, layer) +
          dxfPair(10, point.x.toFixed(4)) +
          dxfPair(20, point.y.toFixed(4))
      },
      radiusM
    )

    if (labelPoints.length > 0) {
      const label = centroid(labelPoints)
      entities +=
        dxfPair(0, "TEXT") +
        dxfPair(8, layer) +
        dxfPair(10, label.x.toFixed(4)) +
        dxfPair(20, label.y.toFixed(4)) +
        dxfPair(40, 1.5) +
        dxfPair(1, name)
    }
  }

  const tableLayers = [...layers].map((name) => dxfLayer(name)).join("")

  return (
    dxfPair(0, "SECTION") +
    dxfPair(2, "HEADER") +
    dxfPair(9, "$INSUNITS") +
    dxfPair(70, 6) +
    dxfPair(0, "ENDSEC") +
    dxfPair(0, "SECTION") +
    dxfPair(2, "TABLES") +
    dxfPair(0, "TABLE") +
    dxfPair(2, "LAYER") +
    dxfPair(70, layers.size) +
    tableLayers +
    dxfPair(0, "ENDTAB") +
    dxfPair(0, "ENDSEC") +
    dxfPair(0, "SECTION") +
    dxfPair(2, "ENTITIES") +
    entities +
    dxfPair(0, "ENDSEC") +
    dxfPair(0, "EOF")
  )
}

export function downloadTextFile(contents: string, filename: string) {
  const blob = new Blob([contents], {
    type: "application/octet-stream",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.rel = "noopener"
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  window.setTimeout(() => {
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }, 400)
}

export function fileSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
    "site-plan"
}

export function exportSitePlanVector(
  format: VectorExportFormat,
  collection: FeatureCollection,
  projectName: string
) {
  const slug = fileSlug(projectName)

  if (format === "svg") {
    downloadTextFile(sitePlanToSvg(collection, projectName), `${slug}.svg`)
    return
  }

  if (format === "dxf") {
    downloadTextFile(sitePlanToDxf(collection), `${slug}.dxf`)
    return
  }

  downloadTextFile(JSON.stringify(collection, null, 2), `${slug}.geojson`)
}
