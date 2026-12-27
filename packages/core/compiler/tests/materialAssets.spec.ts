import {it,expect} from 'vitest'
import {deliverMaterials,materialDraft,projectMaterials,validateAssetFiles,readRegistry,initialize} from '../src'
import {paperMesh,resolveMaterial,validateMaterials,type MaterialConfig} from '@alma-tokens/tokens/materials'
import {materialDocument} from '../src/editor/materials'

const snapshot:MaterialConfig={
  materials:{glass:{label:'Modal glass',extends:'floatingChrome',refraction:.21},floatingChrome:{frost:.22}},
  modes:{dark:{materials:{glass:{dispersion:0}}}},
  materialRecipes:{Button:{material:'glass'}},
}
it('projects legacy definitions into assets once, keeping identity, sparse appearances and locks',()=>{
 const scope={themes:{surfaceMaterials:snapshot}}
 const before=JSON.stringify(scope)
 const {files,bindings}=materialDraft(scope)
 expect(files.materials?.glass.appearances).toEqual({dark:{dispersion:0}})
 expect(bindings.materials).toEqual({floatingChrome:{frost:.22}})
 const migrated={assetFiles:files,themes:{surfaceMaterials:bindings}}
 expect(materialDraft(migrated)).toEqual({files,bindings})
 expect(JSON.stringify(scope)).toBe(before)
 files.folders.push('materials/test')
 Object.assign(files.materials!.glass,{folder:'materials/test',name:'Renamed'})
 validateAssetFiles(migrated)
 for(const mode of ['light','dark'] as const)
  expect(resolveMaterial(projectMaterials(migrated)!,'Button',mode)).toEqual(resolveMaterial(snapshot,'Button',mode))
 files.materials!.glass.version=2 as 1
 expect(()=>validateAssetFiles(migrated)).toThrow(/material asset/)
})
it('guards typed paper inputs, preserves dormant references and emits only reached dependencies',()=>{
 const {files,bindings}=materialDraft({themes:{surfaceMaterials:snapshot}})
 files.materials!.coast={version:1,name:'Coast',folder:'materials',preset:{extends:paperMesh.id,mesh:{speed:0},bindings:{'colors.0':'color.role.action.500'}}}
 const scope={assetFiles:files,themes:{surfaceMaterials:bindings},modules:{paperShaders:false}}
 let config=projectMaterials(scope)!
 const resolve=()=>resolveMaterial(config,'Surface','light',{material:'coast'})
 expect(resolve().unavailable).toBe(true)
 expect(deliverMaterials(config,{}, {card:{material:'coast'}}).missing).not.toEqual([])
 scope.modules.paperShaders=true
 config=projectMaterials(scope)!
 expect(resolve()).toMatchObject({kind:'procedural',unavailable:false,mesh:{speed:0}})
 const graph:Record<string,string[]>={}
 const used=deliverMaterials(config,graph,{card:{material:'coast'}})
 expect(used.missing).toEqual([])
 expect(graph['material:coast']).toEqual(expect.arrayContaining([paperMesh.id,'color.role.action.500']))
 expect(materialDocument(used.config).providers?.[0].notices.NOTICE).toContain('Paper Shaders')
 expect(materialDocument(deliverMaterials(config,{},{}).config).providers).toBeUndefined()
 expect(()=>validateMaterials({materials:{test:{kind:'procedural',provider:paperMesh.id,mesh:{grainMixer:-1}}}})).toThrow(/grainMixer/)
 expect(()=>validateMaterials({materials:{test:{kind:'liquidGlass',bindings:{blur:'opacity.alpha.4'}}}})).toThrow(/incompatible/)
})
it('uses the public registry to validate references at compilation',()=>{
 const {config}=initialize({})
 const {files,bindings}=materialDraft({themes:{surfaceMaterials:snapshot}})
 config.assetFiles=files
 config.themes.surfaceMaterials=bindings
 files.materials!.glass.preset.bindings={blur:'effect.blur.1',tintOpacity:'opacity.alpha.24'}
 const issues=()=>readRegistry(config).diagnostics.filter(d=>d.code==='material-token')
 expect(issues()).toEqual([])
 files.materials!.glass.preset.bindings.blur='effect.blur.unknown'
 expect(issues()).toMatchObject([{severity:'error',id:'effect.blur.unknown'}])
})
