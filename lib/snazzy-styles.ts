import { resolveCartoTileUrl } from "@/lib/carto-basemap"

export type SnazzyMapStyle = {
  id: string
  name: string
  credit: string
  preview: [string, string, string]
  url: string
  attribution: string
  labelsUrl?: string
  filterClass?: string
  maxNativeZoom?: number
}

const OSM_CARTO =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
const ESRI = "Tiles &copy; Esri"

export const SNAZZY_MAP_STYLES: SnazzyMapStyle[] = [
  {
    id: "satellite",
    name: "Satellite",
    credit: "Esri World Imagery",
    preview: ["#1b3a2c", "#6b8f4e", "#d2c3a1"],
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: ESRI,
    maxNativeZoom: 19,
  },
  {
    id: "hybrid",
    name: "Hybrid",
    credit: "Esri Imagery + labels",
    preview: ["#1b3a2c", "#d2c3a1", "#ffffff"],
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    labelsUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Reference_Overlay/MapServer/tile/{z}/{y}/{x}",
    attribution: ESRI,
    maxNativeZoom: 19,
  },
  {
    id: "ultra-light",
    name: "Ultra Light",
    credit: "Snazzy Maps · Ultra Light with Labels",
    preview: ["#f7f7f7", "#ffffff", "#d9d9d9"],
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: OSM_CARTO,
    filterClass: "snazzy-filter-ultra-light",
  },
  {
    id: "subtle-grayscale",
    name: "Subtle Grayscale",
    credit: "Snazzy Maps · Paulo Avila",
    preview: ["#f2f2f2", "#cfcfcf", "#8a8a8a"],
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: OSM_CARTO,
    filterClass: "snazzy-filter-grayscale",
  },
  {
    id: "blue-water",
    name: "Blue Water",
    credit: "Snazzy Maps · Xavier",
    preview: ["#f2f2f2", "#d0d0d0", "#46bcec"],
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: OSM_CARTO,
    filterClass: "snazzy-filter-blue-water",
  },
  {
    id: "voyager",
    name: "Voyager",
    credit: "CARTO Voyager",
    preview: ["#fbf8f3", "#91c9a2", "#6eb3d0"],
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: OSM_CARTO,
  },
  {
    id: "clean-paper",
    name: "Clean Paper",
    credit: "Esri Light Gray Canvas",
    preview: ["#f4f3ef", "#e2e0d6", "#b7b5ab"],
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: ESRI,
    maxNativeZoom: 16,
  },
  {
    id: "midnight-commander",
    name: "Midnight Commander",
    credit: "Snazzy Maps · Adam Krogh",
    preview: ["#08304b", "#021019", "#146474"],
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: OSM_CARTO,
    filterClass: "snazzy-filter-midnight",
  },
]

export const DEFAULT_SNAZZY_STYLE = "ultra-light"

export function getSnazzyStyle(id: string) {
  const style =
    SNAZZY_MAP_STYLES.find((item) => item.id === id) ?? SNAZZY_MAP_STYLES[2]

  return {
    ...style,
    url: resolveCartoTileUrl(style.url),
    labelsUrl: style.labelsUrl
      ? resolveCartoTileUrl(style.labelsUrl)
      : undefined,
  }
}
