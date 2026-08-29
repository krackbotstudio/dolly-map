"use client"

import { useCallback, useEffect } from "react"
import L from "leaflet"
import type { FeatureGroup, Layer } from "leaflet"
import { useMap } from "react-leaflet"

import {
  Map,
  MapDrawCircle,
  MapDrawControl,
  MapDrawDelete,
  MapDrawEdit,
  MapDrawMarker,
  MapDrawPolygon,
  MapDrawPolyline,
  MapDrawRectangle,
  MapDrawUndo,
  MapFullscreenControl,
  MapLocateControl,
  MapZoomControl,
} from "@/components/ui/map"
import { SnazzyBasemap } from "@/components/site-plan/snazzy-basemap"
import { SnazzyStyleControl } from "@/components/site-plan/snazzy-style-picker"
import {
  applyElementStyle,
  describeLayer,
  getGeometryKind,
  getLayerBounds,
  getLayerId,
  getLayerLatLng,
  measureLayer,
  SITE_ELEMENT_STYLES,
  type SiteFeature,
} from "@/lib/site-plan"

export type MapCommand =
  | { type: "flyTo"; lat: number; lng: number; zoom?: number }
  | { type: "focus"; id: number }

const DEFAULT_CENTER: [number, number] = [17.385044, 78.486671]

function MapInstanceBridge({
  onMap,
}: {
  onMap: (map: L.Map) => void
}) {
  const map = useMap()

  useEffect(() => {
    onMap(map)
  }, [map, onMap])

  return null
}

function MapCommander({
  command,
  featureGroup,
}: {
  command: MapCommand | null
  featureGroup: FeatureGroup | null
}) {
  const map = useMap()

  useEffect(() => {
    if (!command) return

    if (command.type === "flyTo") {
      map.flyTo([command.lat, command.lng], command.zoom ?? 18, {
        duration: 1.1,
      })
      return
    }

    if (!featureGroup) return
    const layer = featureGroup
      .getLayers()
      .find((item) => getLayerId(L, item) === command.id)
    if (!layer) return

    const bounds = getLayerBounds(layer)
    if (bounds?.isValid()) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 19 })
      return
    }

    const latlng = getLayerLatLng(layer)
    if (latlng) {
      map.flyTo(latlng, Math.max(map.getZoom(), 18), { duration: 0.8 })
    }
  }, [command, featureGroup, map])

  return null
}

function StyleSync({
  features,
  selectedId,
  featureGroup,
}: {
  features: SiteFeature[]
  selectedId: number | null
  featureGroup: FeatureGroup | null
}) {
  useEffect(() => {
    if (!featureGroup) return

    for (const feature of features) {
      const layer = featureGroup
        .getLayers()
        .find((item: Layer) => getLayerId(L, item) === feature.id)
      if (!layer) continue
      applyElementStyle(layer, feature.type)
      if (
        feature.id === selectedId &&
        "setStyle" in layer &&
        typeof layer.setStyle === "function"
      ) {
        layer.setStyle({
          weight: SITE_ELEMENT_STYLES[feature.type].weight + 2,
        })
      }
    }
  }, [featureGroup, features, selectedId])

  return null
}

function DrawTools({
  features,
  onFeaturesChange,
  onFeatureGroupChange,
}: {
  features: SiteFeature[]
  onFeaturesChange: (features: SiteFeature[]) => void
  onFeatureGroupChange: (group: FeatureGroup) => void
}) {
  const handleLayersChange = useCallback(
    (group: FeatureGroup) => {
      onFeatureGroupChange(group)

      const layers = group.getLayers()
      const remainingIds = new Set(layers.map((layer) => getLayerId(L, layer)))
      const kept = features.filter((feature) => remainingIds.has(feature.id))
      const keptIds = new Set(kept.map((feature) => feature.id))
      const next = [...kept]

      for (const layer of layers) {
        const id = getLayerId(L, layer)
        if (!keptIds.has(id)) {
          next.push(describeLayer(L, layer, next))
          continue
        }
        const current = next.find((feature) => feature.id === id)
        if (current) {
          applyElementStyle(layer, current.type)
          Object.assign(current, measureLayer(L, layer), {
            kind: getGeometryKind(L, layer),
          })
        }
      }

      onFeaturesChange(next)
    },
    [features, onFeatureGroupChange, onFeaturesChange]
  )

  return (
    <MapDrawControl
      position="bottom-4 left-4"
      onLayersChange={handleLayersChange}
    >
      <MapDrawMarker />
      <MapDrawPolyline />
      <MapDrawCircle />
      <MapDrawRectangle />
      <MapDrawPolygon />
      <MapDrawEdit />
      <MapDrawDelete />
      <MapDrawUndo />
    </MapDrawControl>
  )
}

export function SitePlanMap({
  features,
  selectedId,
  command,
  featureGroup,
  mapStyle,
  onMapStyleChange,
  onFeaturesChange,
  onFeatureGroupChange,
  onMapReady,
}: {
  features: SiteFeature[]
  selectedId: number | null
  command: MapCommand | null
  featureGroup: FeatureGroup | null
  mapStyle: string
  onMapStyleChange: (id: string) => void
  onFeaturesChange: (features: SiteFeature[]) => void
  onFeatureGroupChange: (group: FeatureGroup) => void
  onMapReady: (map: L.Map) => void
}) {
  return (
    <Map
      center={DEFAULT_CENTER}
      zoom={16}
      maxZoom={20}
      className="z-0 min-h-0 flex-1 rounded-none"
    >
      <MapInstanceBridge onMap={onMapReady} />
      <SnazzyBasemap styleId={mapStyle} />
      <MapZoomControl position="top-4 left-4" />
      <SnazzyStyleControl value={mapStyle} onChange={onMapStyleChange} />
      <MapFullscreenControl position="top-4 right-4" />
      <MapLocateControl position="bottom-4 right-4" />
      <DrawTools
        features={features}
        onFeaturesChange={onFeaturesChange}
        onFeatureGroupChange={onFeatureGroupChange}
      />
      <StyleSync
        features={features}
        selectedId={selectedId}
        featureGroup={featureGroup}
      />
      <MapCommander command={command} featureGroup={featureGroup} />
    </Map>
  )
}
