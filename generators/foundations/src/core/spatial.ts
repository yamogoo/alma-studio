/** Optional versioned group. Existing profile tables and primitive IDs stay pinned. */
export const spatialFoundation={
 'spatial/perspective/near':400,'spatial/perspective/default':800,'spatial/perspective/far':1600,
 'spatial/depth/far':-160,'spatial/depth/recessed':-80,'spatial/depth/base':0,'spatial/depth/raised':40,'spatial/depth/foreground':80,
 'spatial/scale/recessed':.94,'spatial/scale/base':1,'spatial/scale/expanded':1.04,
 'spatial/rotation/subtle':5,'spatial/rotation/moderate':15,'spatial/rotation/strong':30,'spatial/rotation/flip':180,
} as const
export type SpatialToken=keyof typeof spatialFoundation
export type SpatialValues=Partial<Record<SpatialToken,number|{token:SpatialToken}>>
export function spatialValue(key:SpatialToken,...layers:(SpatialValues|undefined)[]){
 const visited=new Set<string>()
 const group=key.split('/')[1]
 for(;;){
   if(!Object.hasOwn(spatialFoundation,key)||key.split('/')[1]!==group||visited.has(key))throw Error('Incompatible or cyclic spatial token '+key)
   visited.add(key)
   let value:number|{token:SpatialToken}=spatialFoundation[key]
   for(const patch of layers)if(patch&&Object.hasOwn(patch,key))value=patch[key]!
   if(typeof value==='object'&&value){key=value.token;continue}
   if(!Number.isFinite(value)||typeof value!=='number'||(group==='scale'||group==='perspective')&&value<=0)throw Error('Invalid spatial value '+key)
   return value
 }
}
export function spatialTokens(profile?:SpatialValues,product?:SpatialValues,used=Object.keys(spatialFoundation) as SpatialToken[]){
 return used.map(name=>({name,value:spatialValue(name,profile,product),meta:{module:'spatial',version:1,unit:name.includes('/rotation/')?'deg':name.includes('/scale/')?'':'px'}}))
}
