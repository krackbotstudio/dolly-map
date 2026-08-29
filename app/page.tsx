"use client"

import dynamic from "next/dynamic"

const SitePlanWorkspace = dynamic(
  () =>
    import("@/components/site-plan/site-plan-workspace").then(
      (mod) => mod.SitePlanWorkspace
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-svh items-center justify-center bg-background text-sm text-muted-foreground">
        Loading site plan map…
      </div>
    ),
  }
)

export default function Page() {
  return <SitePlanWorkspace />
}
