const CARTO_HOST = "basemaps.cartocdn.com"

const CARTO_TILE_TEMPLATE =
  /^https:\/\/\{s\}\.basemaps\.cartocdn\.com\/(.+?)\/\{z\}\/\{x\}\/\{y\}(\{r\})?\.png$/

export function getCartoApiKey() {
  return (
    process.env.CARTO_API_KEY?.trim() ??
    process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim() ??
    ""
  )
}

export function isCartoBasemapUrl(url: string) {
  return url.includes(CARTO_HOST)
}

export function withCartoApiKey(url: string) {
  if (!isCartoBasemapUrl(url)) return url

  const key = getCartoApiKey()
  if (!key) return url

  const separator = url.includes("?") ? "&" : "?"
  return `${url}${separator}key=${encodeURIComponent(key)}`
}

/** Route CARTO tiles through our API so the key stays server-side on Vercel. */
export function resolveCartoTileUrl(url: string) {
  if (!isCartoBasemapUrl(url)) return url

  const match = url.match(CARTO_TILE_TEMPLATE)
  if (match) {
    const stylePath = match[1]
    const retina = match[2] ?? ""
    return `/api/carto-tiles/${stylePath}/{z}/{x}/{y}${retina}.png`
  }

  return withCartoApiKey(url)
}
