"use client"

import { useCallback, useState } from "react"
import type { FeatureGroup, Map as LeafletMap } from "leaflet"
import { LandPlotIcon, PanelLeftIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { ThemeToggle } from "@/components/theme-toggle"
import { SitePlanMap, type MapCommand } from "@/components/site-plan/site-plan-map"
import { SitePlanSidebar } from "@/components/site-plan/site-plan-sidebar"
import type { GeocodeHit } from "@/components/site-plan/site-search"
import {
  applyElementStyle,
  nextFeatureName,
  toSitePlanGeoJSON,
  type SiteElementType,
  type SiteFeature,
} from "@/lib/site-plan"
import { DEFAULT_SNAZZY_STYLE } from "@/lib/snazzy-styles"
import { mapViewToSvg } from "@/lib/map-svg-export"
import {
  downloadTextFile,
  exportSitePlanVector,
  fileSlug,
  type VectorExportFormat,
} from "@/lib/vector-export"

export function SitePlanWorkspace() {
  const [projectName, setProjectName] = useState("Dolly Site Plan")
  const [features, setFeatures] = useState<SiteFeature[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [featureGroup, setFeatureGroup] = useState<FeatureGroup | null>(null)
  const [command, setCommand] = useState<MapCommand | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mapStyle, setMapStyle] = useState(DEFAULT_SNAZZY_STYLE)
  const [map, setMap] = useState<LeafletMap | null>(null)
  const [exporting, setExporting] = useState(false)

  const handleSearch = useCallback((hit: GeocodeHit) => {
    setCommand({ type: "flyTo", lat: hit.lat, lng: hit.lng, zoom: 18 })
  }, [])

  const handleSelectFeature = useCallback((id: number) => {
    setSelectedId(id)
    setCommand({ type: "focus", id })
  }, [])

  const handleRenameFeature = useCallback((id: number, name: string) => {
    setFeatures((current) =>
      current.map((feature) =>
        feature.id === id ? { ...feature, name } : feature
      )
    )
  }, [])

  const handleChangeFeatureType = useCallback(
    (id: number, type: SiteElementType) => {
      setFeatures((current) => {
        const existing = current.find((feature) => feature.id === id)
        const name =
          existing && existing.type === type
            ? existing.name
            : nextFeatureName(type, current.filter((feature) => feature.id !== id))

        return current.map((feature) =>
          feature.id === id ? { ...feature, type, name } : feature
        )
      })

      if (!featureGroup) return
      const layer = featureGroup.getLayers().find((item) => {
        const stamped = item as { _leaflet_id?: number }
        return stamped._leaflet_id === id
      })
      if (layer) {
        applyElementStyle(layer, type)
      }
    },
    [featureGroup]
  )

  const handleExport = useCallback(
    async (format: VectorExportFormat) => {
      const slug = fileSlug(projectName)

      if (format === "svg") {
        if (!map || exporting) return
        setExporting(true)
        try {
          const svg = await mapViewToSvg(
            map,
            featureGroup,
            features,
            mapStyle,
            projectName
          )
          downloadTextFile(svg, `${slug}.svg`)
        } finally {
          setExporting(false)
        }
        return
      }

      const collection = featureGroup
        ? toSitePlanGeoJSON(featureGroup, features)
        : { type: "FeatureCollection" as const, features: [] }
      exportSitePlanVector(format, collection, projectName)
    },
    [exporting, featureGroup, features, map, mapStyle, projectName]
  )

  const sidebar = (
    <SitePlanSidebar
      projectName={projectName}
      onProjectNameChange={setProjectName}
      features={features}
      selectedId={selectedId}
      onSelectFeature={handleSelectFeature}
      onRenameFeature={handleRenameFeature}
      onChangeFeatureType={handleChangeFeatureType}
      onSearch={handleSearch}
      onExport={handleExport}
      exporting={exporting}
      mapStyle={mapStyle}
      onMapStyleChange={setMapStyle}
    />
  )

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <header className="flex items-center gap-3 border-b px-3 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          aria-label="Open site plan panel"
          onClick={() => setMobileOpen(true)}
        >
          <PanelLeftIcon />
        </Button>
        <div className="flex items-center gap-2">
          <LandPlotIcon className="size-4" />
          <div>
            <p className="text-sm font-medium leading-none">{projectName}</p>
            <p className="text-xs text-muted-foreground">
              Map site plan · Snazzy Maps
            </p>
          </div>
        </div>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-80 shrink-0 border-r md:block">
          {sidebar}
        </aside>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-80 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Site plan</SheetTitle>
            </SheetHeader>
            {sidebar}
          </SheetContent>
        </Sheet>
        <main className="relative min-w-0 flex-1">
          <SitePlanMap
            features={features}
            selectedId={selectedId}
            command={command}
            featureGroup={featureGroup}
            mapStyle={mapStyle}
            onMapStyleChange={setMapStyle}
            onFeaturesChange={setFeatures}
            onFeatureGroupChange={setFeatureGroup}
            onMapReady={setMap}
          />
        </main>
      </div>
    </div>
  )
}
