import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { baseline, inspect } from './catalog.mjs'

const sorted = set => [...set].sort()
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)
const minus = (a,b) => sorted(a.filter(id=>!b.includes(id)))

// Compare the captured inputs, never a project installation. Propagate shared-file
// changes through actual generated imports, including dependencies omitted by registry metadata.
export function review(previous, candidate, adapted = {}) {
  const before = inspect(previous)
  const after = inspect(candidate)
  const files = sorted(new Set([...Object.keys(previous.files), ...Object.keys(candidate.files)]))
  const report = {added:[],removed:[],changed:[],unchanged:[],conflicts:[],affected:[],
    removedSlots:{},primitiveChanges:[],metadataChanges:[],
    cliChanged:before.versions.shadcn !== after.versions.shadcn,lockChanged:before.lock !== after.lock}
  const touched = new Set()
  for (const path of files) {
    const old = previous.files[path], next = candidate.files[path]
    if (old === next) { report.unchanged.push(path); continue }
    if (old === undefined) report.added.push(path)
    else if (next === undefined) report.removed.push(path)
    else report.changed.push(path)
    touched.add(path)
    if (Object.hasOwn(adapted,path) && adapted[path] !== old && adapted[path] !== next)
      report.conflicts.push(path)
  }
  const impacted = new Set()
  for (const id of new Set([...Object.keys(before.ui),...Object.keys(after.ui)])) {
    const old = before.ui[id], next = after.ui[id]
    if (old?.upstream !== next?.upstream || old?.status !== next?.status) report.metadataChanges.push(id)
    if (!equal(old?.primitives,next?.primitives)) report.primitiveChanges.push(id)
    const removed = minus(old?.slots ?? [],next?.slots ?? [])
    if (removed.length) report.removedSlots[id] = removed
    if (!equal(old,next)) impacted.add(id)
  }
  for (const inventory of [before,after]) {
    const queue = [...impacted]
    const consumers = new Map()
    for (const [id, info] of Object.entries(inventory.ui)) {
      if (!info.imports) continue
      const deps = new Set(info.dependencies)
      for (const source of info.imports) {
        if (source.startsWith('@/components/ui/')) deps.add(source.slice('@/components/ui/'.length))
        if (source.startsWith('@/') && ['.ts','.tsx'].some(ext=>touched.has('src/'+source.slice(2)+ext)))
          queue.push(id)
      }
      for (const source of deps) {
        if (!consumers.has(source)) consumers.set(source,[])
        consumers.get(source).push(id)
      }
    }
    const seen = new Set()
    while (queue.length) {
      const id = queue.pop()
      if (seen.has(id)) continue
      seen.add(id)
      impacted.add(id)
      queue.push(...(consumers.get(id) ?? []))
    }
  }
  report.affected = sorted(impacted)
  return report
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {snapshot} = baseline()
  const candidate = JSON.parse(readFileSync(process.argv[2],'utf8'))
  console.log(JSON.stringify(review(snapshot,candidate),null,2))
}
