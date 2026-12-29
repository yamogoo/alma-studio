import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {initialize,readRegistry,webFiles,prepareRegistry} from '@alma-tokens/compiler'

const {config}=initialize({revision:51})
const input=config.themes.revision.input
const preset=process.argv.includes('--preset')
if(!preset){
  input.intents={debug:'info',warning:'warning',error:'danger',success:'success'}
  const statuses=['error','warning','success','info']
  const shared={source:'shared'}
  const paint={light:'neutral/800',dark:'neutral/200'}
  input.assignments={}
  for(const intent of ['neutral','inverse',...Object.keys(input.intents)]){
   const sets=input.assignments[intent]={outline:{},solid:{},transparent:{}}
   for(const status of statuses){
     const role=status==='error'?'danger':status
     const local=(light,dark)=>({source:'local',local:{default:{light:role+'/'+light,dark:role+'/'+dark}}})
     const fill=local(200,800)
     fill.shifts={hover:1,pressed:0}
     fill.local.default.opacityRef='opacity/80'
     sets.solid[status]={fill,boundary:status==='error'?{source:'fill'}:local(600,300),value:local(800,100),message:local(700,200)}
     sets.outline[status]={fill:shared,boundary:shared,value:shared,message:shared}
     sets.transparent[status]={fill:shared,boundary:{source:'shared',overrides:{hover:paint}},
       value:{source:'local',local:{default:paint}},message:{source:'off'}}
   }
  }
}
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/validationMatrix.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Matrix',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 const style=await page.addStyleTag({content:'*{}'})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 const opts={prefix:'alma'}
 const render=async first=>{
   const registry=readRegistry(config)
   assert.equal(registry.tokens.filter(t=>t.metadata.owner==='feedback').length,28)
   const {controlSurface,inputSurface}=registry.surfaceContracts
   if(first)await page.evaluate(args=>window.Matrix.mount(...args),[controlSurface.intents,inputSurface.intents,preset?'below':'inline'])
   const web=webFiles(registry,opts)
   const names=Object.fromEntries([...prepareRegistry(registry,opts).names.byId].filter(([id])=>id.includes('/input/feedback/'))
     .map(([id,name])=>[id,'--'+name.replace(/\.\$root$/,'').replaceAll('.','-')]))
   await style.evaluate((el,text)=>el.textContent=text,[web['tokens.css'],web['themes.css'],web['components/input.css'],
     '*{transition:none!important;animation:none!important}'].join('\n'))
   const host=page.locator('#app [data-theme]').first()
   const summary={}
   for(const mode of registry.axes.appearance.contexts){
     const result=await host.evaluate((el,{mode,names,preset})=>{
       el.dataset.theme=mode
       const probe=document.createElement('span')
       el.append(probe)
       const cache=new Map()
       function color(field,key){
         if(!cache.has(key)){
           if(!key||!getComputedStyle(field).getPropertyValue(key))throw Error('Unresolved '+key)
           field.append(probe)
           probe.style.color='var('+key+')'
           cache.set(key,getComputedStyle(probe).color)
         }
         return cache.get(key)
       }
       const failures=[],counts={},samples={}
       for(const field of el.querySelectorAll('.alma-input')){
         const text=field.querySelector('input')
         const label=text.getAttribute('aria-label')
         const root=getComputedStyle(field)
         if(label==='Search'){samples.search=root.borderTopColor;continue}
         const [intent,treatment,presentation,filled,state,status]=label.split(' ')
         const group=status==='invalid'?'error':status
         const content=state==='disabled'?state:'default'
         const base='--alma-color-inputsurface-'+intent+'-'+treatment+'-'
         const expected={fill:base+state+'-bg',boundary:base+state+'-border',value:base+content+'-fg',
           message:base+content+'-fg-subtle',placeholder:base+content+'-fg-placeholder'}
         if(status!=='none'&&state!=='disabled'){
           const shared='--alma-color-feedback-'+group+'-'
           const local=(part,step,channel)=>names['theme/default/control/input/feedback/'+group+'/intent/'+intent+'/treatment/'+treatment+'/'+part+'/state/'+step+'/'+channel]
           if(preset){
             expected.boundary=shared+'border-'+(['hover','focused'].includes(state)?state:'default')
             expected.message=shared+'foreground-default'
           }else if(treatment==='solid'){
             expected.fill=local('fill',['hover','pressed'].includes(state)?state:'default','background')
             expected.boundary=group==='error'?expected.fill:local('boundary','default','border')
             expected.value=local('value','default','foreground')
             expected.message=local('message','default','foreground')
           }else{
             expected.fill=shared+'background-'+(['hover','pressed'].includes(state)?state:'default')
             expected.boundary=shared+'border-'+(['hover','focused'].includes(state)?state:'default')
             if(treatment==='outline')expected.value=expected.message=shared+'foreground-default'
             else{
               expected.value=local('value','default','foreground')
               if(state==='hover')expected.boundary=local('boundary','hover','border')
             }
           }
         }
         const placeholder=getComputedStyle(text,'::placeholder')
         const note=field.querySelector('.alma-input__message')
         const bounds=field.getBoundingClientRect()
         const rect=note.getBoundingClientRect()
         if(text.getAttribute('aria-describedby')!==note.id||
            (preset?rect.top<bounds.bottom:rect.top<bounds.top||rect.bottom>bounds.bottom))
           failures.push([label,'message placement',bounds.top,bounds.bottom,rect.top,rect.bottom])
         const actual={fill:root.backgroundColor,boundary:root.borderTopColor,value:getComputedStyle(text).color,
           message:getComputedStyle(note).color,placeholder:placeholder.color}
         for(const [part,key] of Object.entries(expected)){
           const want=color(field,key)
           if(want!==actual[part])failures.push([label,part,key,want,actual[part]])
           counts[part]=(counts[part]??0)+1
         }
         if((text.getAttribute('aria-invalid')==='true')!==(status==='invalid')||text.disabled!==(state==='disabled')||
           !!text.value!==(filled==='true')||field.dataset.presentation!==presentation||
           field.dataset.validation!==status||placeholder.opacity!=='1')failures.push([label,'semantics',field.outerHTML.slice(0,300)])
         if(status==='invalid'&&state==='default'&&presentation==='primary'&&filled==='false')samples[intent+treatment]=actual.boundary
       }
       probe.remove()
       return {counts,samples,failures:failures.slice(0,6),total:failures.length}
     },{mode,names,preset})
     console.log(mode,JSON.stringify(result))
     assert.equal(result.counts.value,preset?600:1800)
     assert.equal(result.total,0)
     assert.equal(result.samples.search,result.samples.neutraloutline)
     summary[mode]=result.samples
   }
   return summary
 }
 const original=await render(true)
 assert.equal(Object.keys(original).length,4)
 const border=config.themes.default.meta.color.patterns.validation.error.border
 const before=border.default
 border.default={light:'info/600',dark:'info/300'}
 const edited=await render(false)
 for(const mode in original){
   assert.notEqual(edited[mode].search,original[mode].search)
   assert.notEqual(edited[mode].inverseoutline,original[mode].inverseoutline)
   if(!preset)assert.equal(edited[mode].errorsolid,original[mode].errorsolid)
 }
 border.default=before
 assert.deepEqual(await render(false),original)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
