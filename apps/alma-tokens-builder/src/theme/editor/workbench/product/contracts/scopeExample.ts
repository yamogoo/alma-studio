import {definition,emptyProduct} from './model';
import {nest} from './layoutTree';
import {part} from './examples';

export const exampleCode='// Total\nconst label: string = "Units";\nfunction total(n: number) { return n + 2 }';
export const exampleItem='scope-example';
export function scopeExample(){
 const product=emptyProduct();
 const doc=definition('article','Article');
 product.definitions[doc.id]=doc;
 function add(id:string,component:string,parent?:string) {
  const row=part(id,component,id);
  doc.parts.push(row);
  if(parent)nest(doc,row,parent);
  return row;
 }
 add('article','container');
 for(const [id,parent] of [['playground','article'],['example','playground'],['nested','example'],['sibling','article']]){
  add(id,'container',parent);
  const code=add(id+'Code','codeBlock',id);
  code.settings={language:'typescript',title:id,code:exampleCode};
  const button=add(id+'Action','button',id);
  button.label='Action';
  button.settings={intent:'accent',treatment:'solid',prominence:'high'};
 }
 // Keep the built-in pattern identical across sessions and independent imports.
 for(const slot of doc.slots)slot.id='children-'+slot.owner;
 return product;
}
