import legacy from './compatibility/discovery.json'

export type PartTree=string|readonly [string,...PartTree[]]
export type Target = readonly [name:string,category:string,foundation:string,anatomy:PartTree,existing?:string]

/** Frozen projection for callers using the original two-argument registry. */
export const coverage=legacy.coverage as unknown as readonly Target[]
