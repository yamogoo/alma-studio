import {extensionMetadata,publicName} from './dtcg/naming'
import {isObject,type SourceToken} from './dtcg/types'
import type {CoreDependency} from './themeOverrides'

export function channelPublicKey(id:string){
 return publicName(extensionMetadata(id),{prefix:'alma'}).slice(5)
}

/** A working product is tied to one immutable Core snapshot. Unknown documents
 * retain conservative matching, including keys. Never rewrite a consumer. */
export function checkConsumers(paths:string[],consumers:unknown,tokens:SourceToken[]=[]){
 if(!consumers||!paths.length)return
 const selected=new Set(paths)
 const keys=new Set(paths.flatMap(path=>[path,path.replaceAll('/','.')]))
 function publish(key:string){keys.add(key);keys.add('alma.'+key)}
 for(const path of paths)if(path.startsWith('themes/extends/'))publish(channelPublicKey(path))
 for(const {metadata} of tokens)if(selected.has(metadata.id))publish(publicName(metadata,{prefix:'alma'}).slice(5))
 function match(key:string){
   if(keys.has(key))throw Error('Migrate dependent ProductDS bindings before changing these channels · '+key)
 }
 function scan(node:unknown,pin?:CoreDependency,typed=false){
   if(typeof node==='string'){match(node);return}
   if(Array.isArray(node)){for(const value of node)scan(value,pin,typed);return}
   if(!isObject(node))return
   if(node.kind==='core-consumers'&&isObject(node.pin)&&Array.isArray(node.products)){
     const {revisionId,version}=node.pin
     if(typeof revisionId==='string'&&revisionId&&typeof version==='string'&&version){
       scan(node.products,{revisionId,version})
       scan(node.brand)
       return
     }
   }
   const dependency=node.coreDependency
   if(isObject(dependency)&&typeof dependency.revisionId==='string'&&dependency.revisionId&&typeof dependency.version==='string'&&dependency.version){
     if(pin&&dependency.revisionId!==pin.revisionId)return
     if(pin&&dependency.version!==pin.version)throw Error('Incompatible ProductDS Core pin')
     for(const [key,value] of Object.entries(node)){
       if(['coreDependency','name','label','description','notes','metadata'].includes(key))continue
       scan(value,undefined,key==='overrides'||key==='brand')
     }
     return
   }
   for(const [key,value] of Object.entries(node)){
     if(typed&&['name','label','description','notes','title','rationale','metadata'].includes(key)&&
        (typeof value==='string'||key==='metadata'))continue
     match(key)
     scan(value,pin,typed)
   }
 }
 scan(consumers)
}
