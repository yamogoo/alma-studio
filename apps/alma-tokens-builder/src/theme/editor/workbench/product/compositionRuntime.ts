import {createColorRuntime} from '@alma-tokens/colors';
import {createApp,h,reactive,toRaw} from 'vue';
import ScopedComposition from './ScopedComposition.vue';
import type {ScopeDelivery} from './contracts/scopeDelivery';
import {productCatalog} from './axes';
import {resolve} from './contracts/resolve';
import {walkScopes} from './contracts/scopeContext';
import {themeRegistry,type Domain,assignTheme,type Binding} from '../../themeScopes';
import type {Node} from './contracts/model';

const source:ScopeDelivery=JSON.parse(document.getElementById('composition')!.textContent!);

function mount(root:HTMLElement) {
 if(root.hasAttribute('data-v-app'))throw Error('Composition root is already mounted.');
 const delivery=reactive(structuredClone(source));
 const {data,itemId,product,definitionId}=delivery;
 const registry=themeRegistry(data.builtins,data.scopes,new Set(Object.keys(data.palette)));
 const targets=new Set<string>();
 function collect(node:Node){
  if(productCatalog[node.component]?.passesThemes)targets.add(node.path);
  for(const nodes of Object.values(node.slots))nodes.forEach(collect);
 }
 const {roots}=resolve(product,{catalog:productCatalog,dimensions:{},variants:{}},definitionId);
 roots.forEach(collect);
 const colors=createColorRuntime({manifest:toRaw(data.manifest),target:root});
 // The generator owns only temporary changes. Keep the original palette on
 // the application boundary so Reset and separate roots stay independent.
 const original=new Map<string,string>();
 for(const [name,value] of Object.entries(data.seeds)){
  original.set(name,root.style.getPropertyValue(name));
  root.style.setProperty(name,value);
 }
 data.seeds={};
 const app=createApp(()=>h(ScopedComposition,{delivery}));
 app.mount(root);
 return Object.assign(root,{
  colors,mount,
  get theme(){return registry.authoring(data.scopes.rootThemes.ui??'light')},
  themeAt(path:string){
   const current=themeRegistry(data.builtins,data.scopes,new Set(Object.keys(data.palette)));
   const context=walkScopes(roots,current,data.scopes.instances[itemId]??{}).get(path);
   if(!context)throw Error('Unknown node · '+path);
   return current.authoring(context.ui.id);
  },
  setRoot(domain:Domain,id:string){
   registry.lookup(domain,id);
   data.scopes.rootThemes[domain]=id;
  },
  setScope(path:string,domain:Domain,binding:Binding){
   if(!targets.has(path))throw Error('Unknown Container · '+path);
   registry.resolve(registry.root,path,{[domain]:binding});
   assignTheme(data.scopes,itemId,path,domain,binding);
  },
  destroy(){
   app.unmount();
   colors.destroy();
   for(const [name,value] of original)root.style.setProperty(name,value);
  },
 });
}
mount(document.getElementById('app')!);
