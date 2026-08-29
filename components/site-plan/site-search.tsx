"use client"

import { useEffect, useState } from "react"
import { LoaderCircleIcon, SearchIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type GeocodeHit = {
  lat: number
  lng: number
  label: string
}

export function SiteSearch({
  onSelect,
}: {
  onSelect: (hit: GeocodeHit) => void
}) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<GeocodeHit[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 3) {
      setResults([])
      setError(null)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setIsLoading(true)
      setError(null)
      try {
        const response = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        )
        if (!response.ok) {
          throw new Error("Search failed")
        }
        const data = (await response.json()) as GeocodeHit[]
        setResults(data)
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return
        }
        setError("Address search is unavailable.")
        setResults([])
      } finally {
        setIsLoading(false)
      }
    }, 400)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query])

  return (
    <div className="grid gap-2">
      <Label htmlFor="site-search">Find a site</Label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="site-search"
          value={query}
          placeholder="Search an address or place"
          className="pl-8"
          onChange={(event) => setQuery(event.target.value)}
        />
        {isLoading ? (
          <LoaderCircleIcon className="absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : null}
      {results.length > 0 ? (
        <ul className="max-h-40 overflow-auto rounded-lg border bg-popover p-1">
          {results.map((hit) => (
            <li key={`${hit.lat}-${hit.lng}-${hit.label}`}>
              <button
                type="button"
                className="w-full rounded-md px-2 py-1.5 text-left text-xs leading-snug hover:bg-muted"
                onClick={() => {
                  onSelect(hit)
                  setQuery(hit.label)
                  setResults([])
                }}
              >
                {hit.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
