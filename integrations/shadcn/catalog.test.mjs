import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {baseline,inspect,restore} from './catalog.mjs'
import {review} from './review.mjs'

const {snapshot,expected} = baseline()
const button='src/components/ui/button.tsx'
const dialog='src/components/ui/dialog.tsx'

test('the official Base UI catalog keeps native controls and metadata-only entries distinct',()=>{
  assert.equal(Object.keys(expected.ui).length,65)
  assert.equal(expected.ui.form.status,'metadata-only')
  assert.equal(expected.ui.sonner.status,'captured')
  assert.deepEqual(expected.ui.dialog.primitives,['@base-ui/react/dialog'])
  assert.deepEqual(expected.ui.select.primitives,['@base-ui/react/select'])
  assert.deepEqual(expected.ui['native-select'].primitives,[])
  assert.match(snapshot.files['src/components/ui/native-select.tsx'],/<select\b/)
  assert.equal(expected.versions['@base-ui/react'],'1.10.0')
})

test('unexpected base, changed imports and missing dependency cannot replace an offline installation',()=>{
  const folder=mkdtempSync(join(tmpdir(),'alma-source-'))
  try {
    const staged=join(folder,'candidate')
    const invalid=structuredClone(snapshot)
    invalid.base='radix'
    assert.throws(()=>restore(invalid,expected,staged),/base/)
    invalid.base='base'
    invalid.files[dialog]=invalid.files[dialog].replace('@base-ui/react/dialog','@radix-ui/react-dialog')
    assert.throws(()=>restore(invalid,expected,staged),/primitive base/)
    assert.equal(existsSync(staged),false)
    const missing=structuredClone(snapshot)
    missing.items=missing.items.filter(item=>item.name!=='use-mobile')
    assert.throws(()=>inspect(missing),/Missing registry dependency/)
    restore(snapshot,expected,staged)
    for (const [path,content] of Object.entries(snapshot.files))
      assert.equal(readFileSync(join(staged,path),'utf8'),content)
    assert.throws(()=>restore(snapshot,expected,staged),/new directory/)
  } finally { rmSync(folder,{recursive:true,force:true}) }
})

test('same CLI, changed shared component, local conflict and removed slot require review',()=>{
  const candidate=structuredClone(snapshot)
  candidate.files[button]=candidate.files[button].replace('data-slot="button"','data-slot="trigger"')
  const result=review(snapshot,candidate,{[button]:snapshot.files[button]+'\n// local'})
  assert.deepEqual(result.changed,[button])
  assert.deepEqual(result.conflicts,[button])
  assert.equal(result.cliChanged,false)
  assert.deepEqual(result.removedSlots.button,['button'])
  assert.ok(result.affected.includes('dialog'))
  assert.ok(result.affected.includes('command'))
  assert.ok(!result.affected.includes('native-select'))
  assert.throws(()=>restore(candidate,expected,'unused'),/mismatch/)
})

test('CLI changes alone do not mark any component source changed',()=>{
  const candidate=structuredClone(snapshot)
  for(const path of ['pnpm-lock.yaml','package.json'])
    candidate.files[path]=candidate.files[path].replaceAll('4.24.1','4.24.2')
  const result=review(snapshot,candidate)
  assert.ok(result.cliChanged && result.lockChanged)
  assert.deepEqual(result.affected,[])
  assert.deepEqual(result.changed,['package.json','pnpm-lock.yaml'])
})
