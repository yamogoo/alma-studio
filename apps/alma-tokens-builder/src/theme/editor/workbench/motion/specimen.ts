import {copy,emptyProduct,mergeLayer,type Product,type Context} from '../product/contracts/model';
import {promote} from '../product/contracts/canvas';
import {slotList, type BrandItem} from '../product/brand';
import type {SpecimenContent} from '../specifications';

// Use the ordinary promotion adapter for the preview and downloadable instance only.
// A specimen's axes, built-in icons and copy are never written into the source API.
export function motionSample(product:Product,id:string,ctx:Context,item:BrandItem,variant:Record<string,string>,content:SpecimenContent){
 const def=mergeLayer(product).definitions[id];
 if(!def.kitOwner)return product;
 const source=copy(item);
 source.name=content.showLabel?content.label:'';
 for(const [axis,value] of Object.entries(variant)){
  const key=axis[0].toLowerCase()+axis.slice(1);
  if(key!=='state'&&ctx.catalog[item.component].axes[key]?.choices.includes(value))source.axes[key]=[value];
 }
 for(const side of ['leading','trailing'] as const)if(content[side]){
  const icon=content[side==='leading'?'leadingGlyph':'trailingGlyph']||content.glyph;
  const slots=source.slots??={};
  slots[side]=[{component:'icon',name:icon,props:{}},...slotList(slots[side])];
 }
 const tmp=emptyProduct();
 const sample=promote(tmp,source);
 const root={...def.parts[0],label:source.name||' '};
 const definition={...def,parts:[root,...sample.parts.slice(1)],slots:sample.slots};
 const overrides={...product.overrides[id],...tmp.overrides[sample.id]};
 for(const key of Object.keys(def.bindings))delete overrides[key];
 return {...product,definitions:{...product.definitions,[id]:definition},overrides:{...product.overrides,[id]:overrides}};
}
