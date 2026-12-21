/** Bounded display only. The original diagnostic is retained for explicit full copying. */
export function diagnosticPreview(value:unknown,limit=12000):string {
 let remaining=150,budget=limit;const seen=new WeakSet<object>();
 function visit(item:unknown,depth:number):unknown{
  if(--remaining<0||budget<=0)return '[Preview limit reached]';
  if(typeof item==='string'){const text=item.slice(0,Math.max(0,Math.min(1500,budget)));budget-=text.length;return text.length<item.length?text+`… [${item.length-text.length} more characters]`:text;}
  if(!item||typeof item!=='object')return typeof item==='symbol'||typeof item==='function'?String(item):item;
  if(depth>6)return '[Expand/copy full details for nested values]';if(seen.has(item))return '[Repeated object]';seen.add(item);
  if(Array.isArray(item)){const result:unknown[]=[];let index=0;while(index<item.length&&index<30&&remaining>0&&budget>0)result.push(visit(item[index++],depth+1));if(index<item.length)result.push(`[${item.length-index} more entries; copy full details]`);return result;}
  const result:Record<string,unknown>={};let count=0;for(const key of Object.keys(item)){if(count++>=30||remaining<=0||budget<=0){result['…']='More fields; copy full details';break;}budget-=key.length;try{result[key]=visit((item as Record<string,unknown>)[key],depth+1)}catch{result[key]='[Unreadable field]'}}return result;
 }
 try{return JSON.stringify(visit(value,0),null,2).slice(0,limit)}catch{return 'Details cannot be displayed.'}
}
