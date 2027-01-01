/** Reserve both shorthand and derived properties before emitting any CSS. */
export function cssOutputNames(paths:Iterable<string>,nameFor:(path:string)=>string,isTypography:(path:string)=>boolean){
 const owners=new Map<string,string>()
 const names=new Map<string,string>()
 function reserve(name:string,path:string){
  const other=owners.get(name)
  if(other!==undefined)throw Error('CSS name collision '+name+' · '+other+' and '+path+'. Rename a public path and retry CSS export.')
  owners.set(name,path)
 }
 for(const path of paths){
  const name=nameFor(path)
  reserve(name,path)
  names.set(path,name)
  if(isTypography(path))reserve(letterSpacingName(name),path+'.$value.letterSpacing')
 }
 return names
}
export const letterSpacingName=(name:string)=>name+'-letter-spacing'
