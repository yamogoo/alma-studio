/** Clipboard fallback for the Figma iframe when Async Clipboard is unavailable. */
export async function copyTokenText(value:string):Promise<boolean>{
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return true}}catch{/* Use the iframe-compatible fallback. */}
 const previous=document.activeElement as HTMLElement|null,field=document.createElement('textarea');field.value=value;field.setAttribute('aria-label','Text to copy');Object.assign(field.style,{position:'fixed',left:'-10000px',top:'0'});document.body.append(field);
 try{field.select();return typeof document.execCommand==='function'&&document.execCommand('copy')}catch{return false}finally{field.remove();previous?.focus()}
}
