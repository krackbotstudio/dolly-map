import type { Feature, FeatureCollection } from "geojson"
import type { Circle, FeatureGroup, LatLng, Layer, Marker } from "leaflet"

export const SITE_ELEMENT_TYPES = [
  {
    id: "parcel",
    label: "Lot / Parcel",
    hint: "Property boundary",
  },
  {
    id: "building",
    label: "Building",
    hint: "House, garage, shed",
  },
  {
    id: "parking",
    label: "Parking",
    hint: "Drive court or stalls",
  },
  {
    id: "pathway",
    label: "Pathway",
    hint: "Walks, trails, footpaths",
  },
  {
    id: "road",
    label: "Road",
    hint: "Driveways and streets",
  },
  {
    id: "landscape",
    label: "Landscape",
    hint: "Lawn, trees, planting",
  },
  {
    id: "utility",
    label: "Utility",
    hint: "Water, power, septic",
  },
  {
    id: "setback",
    label: "Setback",
    hint: "Required offsets",
  },
  {
    id: "pin",
    label: "Pin / Note",
    hint: "Entrance, well, tree",
  },
] as const

export type SiteElementType = (typeof SITE_ELEMENT_TYPES)[number]["id"]

export type GeometryKind =
  | "marker"
  | "polyline"
  | "circle"
  | "rectangle"
  | "polygon"

export type SiteFeature = {
  id: number
  name: string
  type: SiteElementType
  kind: GeometryKind
  areaSqM?: number
  lengthM?: number
  radiusM?: number
}

export const SITE_ELEMENT_STYLES: Record<
  SiteElementType,
  {
    color: string
    fillColor: string
    fillOpacity: number
    weight: number
    dashArray?: string
  }
> = {
  parcel: {
    color: "#4ade80",
    fillColor: "#4ade80",
    fillOpacity: 0.12,
    weight: 3,
  },
  building: {
    color: "#c2410c",
    fillColor: "#c2410c",
    fillOpacity: 0.55,
    weight: 2,
  },
  parking: {
    color: "#d6d3d1",
    fillColor: "#a8a29e",
    fillOpacity: 0.4,
    weight: 2,
    dashArray: "6 4",
  },
  pathway: {
    color: "#e8a54b",
    fillColor: "#e8a54b",
    fillOpacity: 0,
    weight: 3,
  },
  road: {
    color: "#4b5563",
    fillColor: "#4b5563",
    fillOpacity: 0,
    weight: 6,
  },
  landscape: {
    color: "#22c55e",
    fillColor: "#86efac",
    fillOpacity: 0.35,
    weight: 2,
  },
  utility: {
    color: "#c084fc",
    fillColor: "#c084fc",
    fillOpacity: 0,
    weight: 3,
    dashArray: "10 6",
  },
  setback: {
    color: "#f87171",
    fillColor: "#f87171",
    fillOpacity: 0.08,
    weight: 2,
    dashArray: "8 6",
  },
  pin: {
    color: "#38bdf8",
    fillColor: "#38bdf8",
    fillOpacity: 1,
    weight: 2,
  },
}

export type LeafletApi = typeof import("leaflet")

export function getLayerId(L: LeafletApi, layer: Layer) {
  return L.Util.stamp(layer)
}

export function getGeometryKind(L: LeafletApi, layer: Layer): GeometryKind {
  if (layer instanceof L.Marker) return "marker"
  if (layer instanceof L.Circle) return "circle"
  if (layer instanceof L.Rectangle) return "rectangle"
  if (layer instanceof L.Polygon) return "polygon"
  if (layer instanceof L.Polyline) return "polyline"
  return "polygon"
}

export function inferElementType(
  kind: GeometryKind,
  existing: SiteFeature[]
): SiteElementType {
  if (kind === "marker") return "pin"
  if (kind === "polyline") return "pathway"
  if (kind === "circle") return "landscape"
  if (kind === "rectangle") return "building"
  const hasParcel = existing.some((feature) => feature.type === "parcel")
  return hasParcel ? "building" : "parcel"
}

export function nextFeatureName(
  type: SiteElementType,
  existing: SiteFeature[]
) {
  const label =
    SITE_ELEMENT_TYPES.find((item) => item.id === type)?.label ?? "Element"
  const count = existing.filter((feature) => feature.type === type).length + 1
  return `${label} ${count}`
}

function flattenRing(latlngs: unknown): LatLng[] {
  if (!Array.isArray(latlngs) || latlngs.length === 0) {
    return []
  }

  const first = latlngs[0]
  if (first && typeof first === "object" && "lat" in first) {
    return latlngs as LatLng[]
  }

  return flattenRing(first)
}

function pathLength(latlngs: LatLng[]) {
  let total = 0
  for (let index = 1; index < latlngs.length; index += 1) {
    total += latlngs[index - 1].distanceTo(latlngs[index])
  }
  return total
}

function polygonArea(L: LeafletApi, latlngs: LatLng[]) {
  const geometryUtil = (
    L as typeof L & {
      GeometryUtil?: { geodesicArea: (latlngs: LatLng[]) => number }
    }
  ).GeometryUtil

  if (geometryUtil?.geodesicArea) {
    return Math.abs(geometryUtil.geodesicArea(latlngs))
  }

  return 0
}

export function measureLayer(L: LeafletApi, layer: Layer) {
  const kind = getGeometryKind(L, layer)

  if (kind === "marker") {
    return {}
  }

  if (kind === "circle") {
    const circle = layer as Circle
    const radiusM = circle.getRadius()
    return {
      radiusM,
      areaSqM: Math.PI * radiusM * radiusM,
      lengthM: 2 * Math.PI * radiusM,
    }
  }

  if (kind === "polyline") {
    const latlngs = flattenRing(
      (layer as unknown as { getLatLngs: () => unknown }).getLatLngs()
    )
    return { lengthM: pathLength(latlngs) }
  }

  const latlngs = flattenRing(
    (layer as unknown as { getLatLngs: () => unknown }).getLatLngs()
  )
  return {
    areaSqM: polygonArea(L, latlngs),
    lengthM: pathLength([...latlngs, latlngs[0]].filter(Boolean)),
  }
}

export type CustomColors = {
  pathway: string
  road: string
  building: string
}

export const DEFAULT_CUSTOM_COLORS: CustomColors = {
  pathway: "#e8a54b",
  road: "#4b5563",
  building: "#c2410c",
}

export const COLOR_PRESETS: Record<keyof CustomColors, string[]> = {
  pathway: ["#e8a54b", "#d97706", "#f5e6c8", "#ffffff", "#111827"],
  road: ["#4b5563", "#1f2937", "#78716c", "#0f172a", "#94a3b8"],
  building: ["#c2410c", "#b45309", "#7c2d12", "#1e3a5f", "#9f1239"],
}

export function getElementStyle(
  type: SiteElementType,
  colors: CustomColors = DEFAULT_CUSTOM_COLORS
) {
  const base = SITE_ELEMENT_STYLES[type]
  if (type !== "pathway" && type !== "road" && type !== "building") {
    return base
  }

  return {
    ...base,
    color: colors[type],
    fillColor: colors[type],
  }
}

export function applyElementStyle(
  layer: Layer,
  type: SiteElementType,
  colors: CustomColors = DEFAULT_CUSTOM_COLORS
) {
  if ("setStyle" in layer && typeof layer.setStyle === "function") {
    layer.setStyle(getElementStyle(type, colors))
  }
}

export function describeLayer(
  L: LeafletApi,
  layer: Layer,
  existing: SiteFeature[],
  colors: CustomColors = DEFAULT_CUSTOM_COLORS
): SiteFeature {
  const kind = getGeometryKind(L, layer)
  const type = inferElementType(kind, existing)
  applyElementStyle(layer, type, colors)

  return {
    id: getLayerId(L, layer),
    name: nextFeatureName(type, existing),
    type,
    kind,
    ...measureLayer(L, layer),
  }
}

export function formatArea(areaSqM?: number) {
  if (areaSqM == null) return null
  const sqFt = areaSqM * 10.76391041671
  if (areaSqM >= 10_000) {
    return `${(areaSqM / 10_000).toFixed(2)} ha · ${sqFt.toFixed(0)} ft²`
  }
  return `${areaSqM.toFixed(1)} m² · ${sqFt.toFixed(0)} ft²`
}

export function formatLength(lengthM?: number) {
  if (lengthM == null) return null
  const feet = lengthM * 3.280839895
  return `${lengthM.toFixed(1)} m · ${feet.toFixed(1)} ft`
}

export function formatRadius(radiusM?: number) {
  if (radiusM == null) return null
  return `r ${formatLength(radiusM)}`
}

export function totalsFor(features: SiteFeature[]) {
  return features.reduce(
    (totals, feature) => {
      totals.areaSqM += feature.areaSqM ?? 0
      totals.lengthM +=
        feature.type === "pathway" ||
        feature.type === "road" ||
        feature.type === "utility"
          ? (feature.lengthM ?? 0)
          : 0
      return totals
    },
    { areaSqM: 0, lengthM: 0 }
  )
}

export function toSitePlanGeoJSON(
  group: FeatureGroup,
  features: SiteFeature[]
): FeatureCollection {
  const metaById = new Map(features.map((feature) => [feature.id, feature]))

  return {
    type: "FeatureCollection",
    features: group.getLayers().map((layer) => {
      const id = (layer as Layer & { _leaflet_id?: number })._leaflet_id
      const meta = id != null ? metaById.get(id) : undefined
      const geojson = (
        layer as Layer & { toGeoJSON: () => Feature }
      ).toGeoJSON()
      const radiusM =
        meta?.radiusM ??
        ("getRadius" in layer
          ? (layer as Circle).getRadius()
          : undefined)

      geojson.properties = {
        ...(geojson.properties ?? {}),
        id,
        name: meta?.name,
        type: meta?.type,
        kind: meta?.kind,
        areaSqM: meta?.areaSqM,
        lengthM: meta?.lengthM,
        radiusM,
      }

      return geojson
    }),
  }
}

export function getLayerLatLng(layer: Layer) {
  if ("getLatLng" in layer) {
    return (layer as Marker).getLatLng()
  }
  return null
}

export function getLayerBounds(layer: Layer) {
  if ("getBounds" in layer && typeof layer.getBounds === "function") {
    return layer.getBounds()
  }
  return null
}
