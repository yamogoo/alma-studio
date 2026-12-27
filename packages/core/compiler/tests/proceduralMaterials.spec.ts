import {expect,it} from 'vitest'
import {initialize,normalizeEditorConfig,deliverMaterials,projectMaterials,materialDraft} from '../src'
import {resolveMaterial,validateMaterials} from '@alma-tokens/tokens/materials'
import {procedureSchema,procedure,systemProcedures,algorithmIds} from '@alma-tokens/tokens/procedural'
import {materialDocument} from '../src/editor/materials'
it('projects the system pack, serializes sparse overrides and retains reachable procedural assets',()=>{
 const {config}=initialize({})
 config.modules={proceduralMaterials:true}
 const id='module://proceduralMaterials/silk/satin'
 const project=projectMaterials(config)!
 expect(Object.keys(project.materials!)).toHaveLength(34)
 for(const name of algorithmIds)expect(Object.values(project.materials!).filter(p=>p.procedure?.algorithm===name)).toHaveLength(name==='reactiveGlass'?7:3)
 project.materials!.custom={extends:id,procedure:{values:{speed:0}},bindings:{'procedure.opacity':'opacity.alpha.24'}}
 validateMaterials(project)
 const {files,bindings}=materialDraft({...config,themes:{surfaceMaterials:project}})
 expect(Object.keys(files.materials!)).toEqual(['custom'])
 config.assetFiles=files;config.themes.surfaceMaterials=bindings
 const effective=projectMaterials(normalizeEditorConfig(config))!
 expect(resolveMaterial(effective,'Surface','light',{material:'custom'}).procedure?.values.speed).toBe(0)
 const graph:Record<string,string[]>={}
 const delivery=deliverMaterials(effective,graph,{btn:{material:'custom'}})
 expect(graph[id]).toEqual(['module:proceduralMaterials'])
 expect(delivery.provider).toBe(false)
 expect(Object.keys(delivery.config.materials!)).toHaveLength(2)
 expect(materialDocument(delivery.config).procedural?.definitions.silk).toEqual(procedureSchema('silk'))
 config.modules.proceduralMaterials=false
 expect(resolveMaterial(projectMaterials(config)!,'Surface','light',{material:'custom'}).unavailable).toBe(true)
})
it('validates algorithm-specific numeric fields, compatibility and palette size',()=>{
 for(const item of Object.values(systemProcedures)){
   const p=procedure(item.procedure!)
   expect(procedure(JSON.parse(JSON.stringify(p)))).toEqual(p)
   expect(()=>procedure({...p,values:{seed:-1}})).toThrow()
   expect(()=>procedure({...p,values:{unknown:1}})).toThrow()
   expect(()=>procedure({...p,colors:[]})).toThrow()
   expect(()=>validateMaterials({materials:{check:{...item,bindings:{'procedure.seed':'opacity.alpha.4'}}}})).toThrow()
 }
})
