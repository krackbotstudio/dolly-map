"use client"

import { useEffect } from "react"
import { useMap } from "react-leaflet"

import { MapTileLayer } from "@/components/ui/map"
import { getSnazzyStyle } from "@/lib/snazzy-styles"

function SnazzyTileFilter({ filterClass }: { filterClass?: string }) {
  const map = useMap()

  useEffect(() => {
    const pane = map.getPane("tilePane")
    if (!pane) return

    for (const className of [...pane.classList]) {
      if (className.startsWith("snazzy-filter-")) {
        pane.classList.remove(className)
      }
    }

    if (filterClass) {
      pane.classList.add(filterClass)
    }

    return () => {
      if (filterClass) {
        pane.classList.remove(filterClass)
      }
    }
  }, [filterClass, map])

  return null
}

export function SnazzyBasemap({ styleId }: { styleId: string }) {
  const style = getSnazzyStyle(styleId)

  return (
    <>
      <MapTileLayer
        key={style.id}
        url={style.url}
        attribution={style.attribution}
        darkUrl={style.url}
        darkAttribution={style.attribution}
        maxNativeZoom={style.maxNativeZoom}
        maxZoom={20}
        crossOrigin="anonymous"
      />
      {style.labelsUrl ? (
        <MapTileLayer
          key={`${style.id}-labels`}
          url={style.labelsUrl}
          attribution={style.attribution}
          darkUrl={style.labelsUrl}
          darkAttribution={style.attribution}
          maxNativeZoom={style.maxNativeZoom}
          maxZoom={20}
          crossOrigin="anonymous"
        />
      ) : null}
      <SnazzyTileFilter filterClass={style.filterClass} />
    </>
  )
}
