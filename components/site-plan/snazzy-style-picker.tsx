"use client"

import { PaletteIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MapControlContainer } from "@/components/ui/map"
import { Label } from "@/components/ui/label"
import {
  SNAZZY_MAP_STYLES,
  getSnazzyStyle,
} from "@/lib/snazzy-styles"
import { cn } from "@/lib/utils"

function StyleSwatch({ colors }: { colors: [string, string, string] }) {
  return (
    <span className="flex h-4 w-10 shrink-0 overflow-hidden rounded-sm ring-1 ring-foreground/10">
      {colors.map((color) => (
        <span
          key={color}
          className="h-full flex-1"
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  )
}

export function SnazzyStylePicker({
  value,
  onChange,
  layout = "menu",
}: {
  value: string
  onChange: (id: string) => void
  layout?: "menu" | "grid"
}) {
  const selected = getSnazzyStyle(value)

  if (layout === "grid") {
    return (
      <div className="grid gap-2">
        <Label>Snazzy Maps</Label>
        <div className="grid grid-cols-2 gap-2">
          {SNAZZY_MAP_STYLES.map((style) => {
            const active = style.id === value
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onChange(style.id)}
                className={cn(
                  "rounded-xl border p-2 text-left transition-colors",
                  active
                    ? "border-foreground/20 bg-muted"
                    : "hover:bg-muted/60"
                )}
              >
                <span className="mb-2 flex h-8 overflow-hidden rounded-md ring-1 ring-foreground/10">
                  {style.preview.map((color) => (
                    <span
                      key={color}
                      className="h-full flex-1"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                <span className="block text-xs font-medium">{style.name}</span>
                <span className="block text-[10px] leading-tight text-muted-foreground">
                  {style.credit}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="border shadow-sm"
            aria-label="Choose Snazzy Map style"
          />
        }
      >
        <PaletteIcon />
        {selected.name}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="z-1000 min-w-64">
        <DropdownMenuLabel>Snazzy Maps</DropdownMenuLabel>
        {SNAZZY_MAP_STYLES.map((style) => (
          <DropdownMenuItem
            key={style.id}
            onClick={() => onChange(style.id)}
          >
            <StyleSwatch colors={style.preview} />
            <span className="flex min-w-0 flex-col">
              <span>{style.name}</span>
              <span className="text-[10px] text-muted-foreground">
                {style.credit}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function SnazzyStyleControl({
  value,
  onChange,
}: {
  value: string
  onChange: (id: string) => void
}) {
  return (
    <MapControlContainer className="top-4 left-16">
      <SnazzyStylePicker value={value} onChange={onChange} />
    </MapControlContainer>
  )
}
