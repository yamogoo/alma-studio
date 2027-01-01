import {fail,type NamingOptions,type TokenMetadata,type SourceToken,type Diagnostic} from './types';
export {PUBLIC_NAMING_VERSION,publicColorChannel} from '@alma-tokens/core-tokens/public-naming';
import {publicName as sharedPublicName,segment as sharedSegment,publicCssName} from '@alma-tokens/core-tokens/public-naming';
export const segment=(value:string,id:string)=>sharedSegment(value,id,fail);
export const publicName=(m:TokenMetadata,options:NamingOptions)=>sharedPublicName(m,options,fail);
export function resolveNames(tokens:SourceToken[],options:NamingOptions){
 const byId=new Map<string,string>(),byName=new Map<string,string>(),byCssName=new Map<string,string>(),diagnostics:Diagnostic[]=[];
 for(const {metadata:m} of tokens){const name=publicName(m,options),existing=byName.get(name);if(existing&&existing!==m.id)fail('name-collision',m.id,`Public name also belongs to ${existing}.`,'Supply distinct ownership/role metadata or a product prefix.',name);if(byId.has(m.id))fail('duplicate-id',m.id,'Repeated stable token identity.','Resolve the source registry ambiguity.');const cssName=publicCssName(name),cssOwner=byCssName.get(cssName);if(cssOwner&&cssOwner!==m.id)fail('css-name-collision',m.id,`Flattened CSS name also belongs to ${cssOwner}.`,'Supply distinct public segments.',cssName);byCssName.set(cssName,m.id);byId.set(m.id,name);byName.set(name,m.id);}
 // DTCG root tokens allow a semantic leaf to coexist with a group, without renaming identities.
 const groups=new Set<string>()
 for(const key of byName.keys())for(let i=key.indexOf('.');i>=0;i=key.indexOf('.',i+1))groups.add(key.slice(0,i))
 for(const [id,name]of byId){if(groups.has(name)){byName.delete(name);byId.set(id,name+'.$root');byName.set(name+'.$root',id);diagnostics.push({severity:'info',code:'root-token',id,path:name+'.$root',message:'Token is also a group; represented with DTCG $root.',correction:'References use the explicit $root token path.'});}}
 return {byId,byName,diagnostics};
}

export function extensionMetadata(id:string):TokenMetadata{
 const p=id.split('/');
 return {id,sourcePath:id,owner:p[2]!,family:'extension',category:'color',property:p.at(-1)!,layer:'semantic',semanticRole:p.slice(2,-1),provenance:'generateTokenDocument'};
}
