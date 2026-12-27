/** Editorial nodes only. Neither node is a UIKit or ProductDS component. */
export const metaUtilities = {
 app:{id:'meta.utils.app',kind:'meta',category:'utils',editorOnly:true,exportStrategy:'unwrap',
   capabilities:['viewport-provider'],slot:'Root',accept:'composition'},
 deviceMockup:{id:'meta.utils.deviceMockup',kind:'meta',category:'utils',editorOnly:true,exportStrategy:'unwrap',
   capabilities:['screen-provider'],slot:'Screen',accept:'meta.utils.app'}
} as const

export type PreviewNode<T> =
 | {type:'source';source:T}
 | {type:'app';Root:{type:'source';source:T}}
 | {type:'deviceMockup';Screen:{type:'app';Root:{type:'source';source:T}}}

export function previewGraph<T>(source:T,device:boolean):PreviewNode<T>{
 const app={type:'app',Root:{type:'source',source}} as const
 return device?{type:'deviceMockup',Screen:app}:app
}
export function productionRoot<T>(node:PreviewNode<T>,strategy:'unwrap'|'omit'='unwrap'):T|undefined{
 if(node.type==='source')return node.source
 if(strategy==='omit')return
 if(node.type==='deviceMockup'){
   if(node.Screen?.type!=='app')throw Error('DeviceMockup requires App in Screen')
   return productionRoot(node.Screen,metaUtilities.deviceMockup.exportStrategy)
 }
 if(node.type!=='app'||node.Root?.type!=='source')throw Error('App requires production content in Root')
 return productionRoot(node.Root,metaUtilities.app.exportStrategy)
}
