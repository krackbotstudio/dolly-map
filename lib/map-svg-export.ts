import L from "leaflet"
import type { FeatureGroup, LatLng, Layer, Map as LeafletMap } from "leaflet"

import {
  getElementStyle,
  SITE_ELEMENT_STYLES,
  type SiteFeature,
} from "@/lib/site-plan"
import { fetchOsmWays, osmWaysToSvg } from "@/lib/osm-vector-basemap"
import { getSnazzyStyle } from "@/lib/snazzy-styles"

const TILE_FILTERS: Record<string, string> = {
  "snazzy-filter-ultra-light":
    "brightness(1.08) contrast(0.9) saturate(0.28)",
  "snazzy-filter-grayscale": "grayscale(1) contrast(1.06) brightness(1.05)",
  "snazzy-filter-blue-water":
    "saturate(0.45) contrast(1.04) brightness(1.04) hue-rotate(8deg)",
  "snazzy-filter-midnight":
    "hue-rotate(12deg) saturate(1.45) contrast(1.12) brightness(0.92)",
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function ringsFromLatLngs(latlngs: unknown): LatLng[][] {
  const rings: LatLng[][] = []

  function walk(value: unknown) {
    if (!Array.isArray(value) || value.length === 0) return
    const first = value[0]
    if (first && typeof first === "object" && "lat" in first) {
      rings.push(value as LatLng[])
      return
    }
    for (const child of value) walk(child)
  }

  walk(latlngs)
  return rings
}

function visibleTiles(map: LeafletMap) {
  const root = map.getContainer()
  const origin = root.getBoundingClientRect()
  const size = map.getSize()

  return [...root.querySelectorAll<HTMLImageElement>(".leaflet-tile-pane img")]
    .filter((img) => img.complete && img.naturalWidth > 0)
    .map((img) => {
      const box = img.getBoundingClientRect()
      return {
        img,
        src: img.currentSrc || img.src,
        x: box.left - origin.left,
        y: box.top - origin.top,
        width: box.width,
        height: box.height,
      }
    })
    .filter(
      (tile) =>
        tile.width > 0 &&
        tile.height > 0 &&
        tile.x < size.x &&
        tile.y < size.y &&
        tile.x + tile.width > 0 &&
        tile.y + tile.height > 0
    )
}

function loadCorsImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("tile"))
    image.src = src
  })
}

async function captureBasemap(map: LeafletMap, styleId: string) {
  const size = map.getSize()
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(size.x))
  canvas.height = Math.max(1, Math.round(size.y))
  const context = canvas.getContext("2d")
  if (!context) return null

  context.fillStyle = "#d7d7d7"
  context.fillRect(0, 0, canvas.width, canvas.height)

  const filterClass = getSnazzyStyle(styleId).filterClass
  context.filter = filterClass ? (TILE_FILTERS[filterClass] ?? "none") : "none"

  let drew = 0
  for (const tile of visibleTiles(map)) {
    let painted = false
    try {
      const corsImage = await loadCorsImage(tile.src)
      context.drawImage(corsImage, tile.x, tile.y, tile.width, tile.height)
      painted = true
      drew += 1
    } catch {
      try {
        context.drawImage(tile.img, tile.x, tile.y, tile.width, tile.height)
        painted = true
        drew += 1
      } catch {
        // Tainted on-screen tile; skip it.
      }
    }
    if (!painted) {
      context.save()
      context.filter = "none"
      context.fillStyle = "#cfcfcf"
      context.fillRect(tile.x, tile.y, tile.width, tile.height)
      context.restore()
    }
  }

  context.filter = "none"
  if (drew === 0) return null

  try {
    return canvas.toDataURL("image/png")
  } catch {
    return null
  }
}

function drawnLayers(map: LeafletMap, group: FeatureGroup | null) {
  if (group && group.getLayers().length > 0) {
    return group.getLayers()
  }

  const layers: Layer[] = []
  map.eachLayer((layer) => {
    if (
      layer instanceof L.Polyline ||
      layer instanceof L.Circle ||
      layer instanceof L.Marker
    ) {
      layers.push(layer)
    }
  })
  return layers
}

function styleForLayer(layer: Layer, features: SiteFeature[]) {
  const id = (layer as Layer & { _leaflet_id?: number })._leaflet_id
  const feature = features.find((item) => item.id === id)
  if (feature) return getElementStyle(feature.type)
  if (layer instanceof L.Circle) return SITE_ELEMENT_STYLES.landscape
  if (layer instanceof L.Rectangle) return SITE_ELEMENT_STYLES.building
  if (layer instanceof L.Polygon) return SITE_ELEMENT_STYLES.parcel
  if (layer instanceof L.Polyline) return SITE_ELEMENT_STYLES.pathway
  return SITE_ELEMENT_STYLES.pin
}

function pathFromRing(map: LeafletMap, ring: LatLng[], closed: boolean) {
  const commands = ring.map((latlng, index) => {
    const point = map.latLngToContainerPoint(latlng)
    return `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`
  })
  return `${commands.join(" ")}${closed ? " Z" : ""}`
}

function circleRadiusPx(map: LeafletMap, layer: L.Circle) {
  const center = layer.getLatLng()
  const north = L.latLng(
    center.lat + (layer.getRadius() / 6378137) * (180 / Math.PI),
    center.lng
  )
  return map
    .latLngToContainerPoint(center)
    .distanceTo(map.latLngToContainerPoint(north))
}

function layerToSvg(map: LeafletMap, layer: Layer, features: SiteFeature[]) {
  const style = styleForLayer(layer, features)
  const dash = style.dashArray ? ` stroke-dasharray="${style.dashArray}"` : ""
  const fill = style.fillOpacity > 0 ? style.fillColor : "none"
  const common = `fill="${fill}" fill-opacity="${style.fillOpacity}" stroke="${style.color}" stroke-width="${style.weight}" stroke-linejoin="round" stroke-linecap="round"${dash}`

  if (layer instanceof L.Circle) {
    const point = map.latLngToContainerPoint(layer.getLatLng())
    const radius = circleRadiusPx(map, layer)
    return `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${radius.toFixed(1)}" ${common} />`
  }

  if (layer instanceof L.Marker) {
    const point = map.latLngToContainerPoint(layer.getLatLng())
    return `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="6" fill="${style.color}" stroke="#ffffff" stroke-width="2" />`
  }

  if (layer instanceof L.Polyline) {
    const closed = layer instanceof L.Polygon
    return ringsFromLatLngs(layer.getLatLngs())
      .map(
        (ring) =>
          `<path d="${pathFromRing(map, ring, closed)}" ${common} />`
      )
      .join("")
  }

  return ""
}

async function vectorBasemap(
  map: LeafletMap,
  styleId: string,
  width: number,
  height: number
) {
  const ways = await fetchOsmWays(map)
  if (ways.length === 0) return null
  return osmWaysToSvg(map, ways, styleId, width, height)
}

export async function mapViewToSvg(
  map: LeafletMap,
  group: FeatureGroup | null,
  features: SiteFeature[],
  styleId: string,
  title: string
) {
  const size = map.getSize()
  const width = Math.max(1, Math.round(size.x))
  const height = Math.max(1, Math.round(size.y))
  const overlays = drawnLayers(map, group)
    .map((layer) => layerToSvg(map, layer, features))
    .filter(Boolean)
    .join("\n    ")

  let background = `<rect width="100%" height="100%" fill="#f4f4f4"/>`
  try {
    const vectorMap = await vectorBasemap(map, styleId, width, height)
    if (vectorMap) {
      background = vectorMap
    } else {
      const raster = await captureBasemap(map, styleId)
      if (raster) {
        background = `<image href="${raster}" xlink:href="${raster}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" />`
      }
    }
  } catch {
    const raster = await captureBasemap(map, styleId)
    if (raster) {
      background = `<image href="${raster}" xlink:href="${raster}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" />`
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${escapeXml(title)}</title>
  <defs>
    <clipPath id="map-frame">
      <rect width="${width}" height="${height}" />
    </clipPath>
  </defs>
  <g clip-path="url(#map-frame)">
    ${background}
    ${overlays}
  </g>
</svg>
`
}
