"use client"

import { ChevronDownIcon, DownloadIcon, MapPinIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { SiteSearch, type GeocodeHit } from "@/components/site-plan/site-search"
import { SnazzyStylePicker } from "@/components/site-plan/snazzy-style-picker"
import {
  SITE_ELEMENT_STYLES,
  SITE_ELEMENT_TYPES,
  formatArea,
  formatLength,
  formatRadius,
  totalsFor,
  type SiteElementType,
  type SiteFeature,
} from "@/lib/site-plan"
import type { VectorExportFormat } from "@/lib/vector-export"

export function SitePlanSidebar({
  projectName,
  onProjectNameChange,
  features,
  selectedId,
  onSelectFeature,
  onRenameFeature,
  onChangeFeatureType,
  onSearch,
  onExport,
  exporting = false,
  mapStyle,
  onMapStyleChange,
}: {
  projectName: string
  onProjectNameChange: (value: string) => void
  features: SiteFeature[]
  selectedId: number | null
  onSelectFeature: (id: number) => void
  onRenameFeature: (id: number, name: string) => void
  onChangeFeatureType: (id: number, type: SiteElementType) => void
  onSearch: (hit: GeocodeHit) => void
  onExport: (format: VectorExportFormat) => void
  exporting?: boolean
  mapStyle: string
  onMapStyleChange: (id: string) => void
}) {
  const totals = totalsFor(features)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid gap-3 p-4">
        <div className="grid gap-2">
          <Label htmlFor="project-name">Project</Label>
          <Input
            id="project-name"
            value={projectName}
            onChange={(event) => onProjectNameChange(event.target.value)}
          />
        </div>
        <SiteSearch onSelect={onSearch} />
        <SnazzyStylePicker
          value={mapStyle}
          onChange={onMapStyleChange}
          layout="grid"
        />
        <div className="grid gap-2">
          <Label>Download</Label>
          <Button
            type="button"
            disabled={exporting}
            onClick={() => onExport("svg")}
          >
            <DownloadIcon data-icon="inline-start" />
            {exporting ? "Vectorizing map…" : "Vector map (SVG)"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" />}
            >
              More formats
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem onClick={() => onExport("dxf")}>
                CAD vector (DXF)
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={exporting}
                onClick={() => onExport("svg")}
              >
                Vector map (SVG)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport("geojson")}>
                GeoJSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <Separator />
      <div className="grid gap-2 px-4 py-3">
        <p className="text-xs font-medium text-muted-foreground">How to draw</p>
        <ol className="grid list-decimal gap-1 pl-4 text-xs leading-relaxed text-muted-foreground">
          <li>Search the site, then pick a Snazzy Map style.</li>
          <li>Use Satellite or Hybrid to trace from aerial photos.</li>
          <li>Use polygon to trace the lot boundary.</li>
          <li>Add buildings, parking, driveways, and notes.</li>
          <li>Edit or delete a shape with the toolbar on the map.</li>
        </ol>
      </div>
      <Separator />
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-medium">Site elements</p>
        <Badge variant="secondary">{features.length}</Badge>
      </div>
      <ScrollArea className="min-h-0 flex-1 px-2">
        {features.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
            <MapPinIcon className="size-5" />
            <p className="text-sm">
              No shapes yet. Use the draw tools on the map to start the site
              plan.
            </p>
          </div>
        ) : (
          <ul className="grid gap-2 px-2 pb-4">
            {features.map((feature) => {
              const style = SITE_ELEMENT_STYLES[feature.type]
              const selected = feature.id === selectedId
              const area = formatArea(feature.areaSqM)
              const length = formatLength(feature.lengthM)
              const radius = formatRadius(feature.radiusM)

              return (
                <li key={feature.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFeature(feature.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-foreground/20 bg-muted"
                        : "bg-card hover:bg-muted/60"
                    }`}
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: style.color }}
                      />
                      <Input
                        value={feature.name}
                        aria-label="Element name"
                        className="h-7 border-transparent bg-transparent px-1 shadow-none"
                        onClick={(event) => event.stopPropagation()}
                        onChange={(event) =>
                          onRenameFeature(feature.id, event.target.value)
                        }
                      />
                    </div>
                    <Select
                      value={feature.type}
                      onValueChange={(value) => {
                        if (value) {
                          onChangeFeatureType(
                            feature.id,
                            value as SiteElementType
                          )
                        }
                      }}
                    >
                      <SelectTrigger
                        size="sm"
                        className="mb-2 w-full"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        {SITE_ELEMENT_TYPES.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="grid gap-0.5 text-[11px] text-muted-foreground">
                      {area ? <p>Area {area}</p> : null}
                      {length && feature.kind !== "polygon" && feature.kind !== "rectangle" ? (
                        <p>Length {length}</p>
                      ) : null}
                      {feature.kind === "polygon" || feature.kind === "rectangle" ? (
                        length ? <p>Perimeter {length}</p> : null
                      ) : null}
                      {radius ? <p>{radius}</p> : null}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>
      <Separator />
      <div className="grid gap-1 p-4 text-xs text-muted-foreground">
        <p>
          Drawn area{" "}
          <span className="font-medium text-foreground">
            {formatArea(totals.areaSqM) ?? "0 m²"}
          </span>
        </p>
        <p>
          Paths{" "}
          <span className="font-medium text-foreground">
            {formatLength(totals.lengthM) ?? "0 m"}
          </span>
        </p>
      </div>
    </div>
  )
}
