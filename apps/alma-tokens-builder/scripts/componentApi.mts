import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createChecker } from 'vue-component-meta';
import ts from 'typescript';
import type { Plugin } from 'vite';
import type { ApiRow, ComponentApiMetadata } from '../src/theme/editor/documentation/types';
import { catalogEntries } from '../src/theme/editor/workbench/catalog/entries';
import { collectComponentSources, readComponentPaths } from './componentSource.mts';

const virtualId='virtual:alma-component-api';
const resolvedId='\0'+virtualId;
const sourceId='virtual:alma-component-source',resolvedSourceId='\0'+sourceId;

/** The published Vue exports are the source of the catalog API, including inherited props. */
export function componentApiDocumentation(libraryRoot:string):Plugin {
  const sourceRoot=resolve(libraryRoot,'src');
  const contractFile=resolve(libraryRoot,'contracts/components.json');
  const indexPath=resolve(sourceRoot,'index.ts');
  return {
    name:'alma-component-api',
    resolveId(id){if(id===virtualId)return resolvedId;if(id===sourceId)return resolvedSourceId;},
    load(id){
      if(id===resolvedSourceId){
        this.addWatchFile(indexPath);
        const sources=collectComponentSources(libraryRoot);
        const unique=[...new Map(Object.values(sources).flat().map(file=>[file.path,file])).values()];
        const indexes=new Map(unique.map((file,index)=>[file.path,index]));
        const files=unique.map(({file,range,...metadata})=>{
          this.addWatchFile(file);
          const load=`()=>import(${JSON.stringify(file+'?raw')}).then(module=>module.default${range?`.slice(${range.join(',')})`:''})`;
          return `{...${JSON.stringify(metadata)},load:${load}}`;
        });
        const entries=Object.entries(sources).map(([component,sourceFiles])=>`${JSON.stringify(component)}:[${sourceFiles.map(file=>`files[${indexes.get(file.path)}]`).join(',')}]`);
        return `const files=[${files.join(',')}];export default {${entries.join(',')}};`;
      }
      if(id!==resolvedId)return;
      const paths=readComponentPaths(indexPath);
      this.addWatchFile(contractFile);
      const {components}=JSON.parse(readFileSync(contractFile,'utf8'));
      const checker=createChecker(resolve(libraryRoot,'tsconfig.json'),{schema:false});
      const output:Record<string,ComponentApiMetadata>={};
      this.addWatchFile(indexPath);
      for(const entry of catalogEntries){
        const path=paths.get(entry.name);
        if(!path)throw new Error(`No Vue API source for ${entry.name}`);
        const file=resolve(sourceRoot,path);
        this.addWatchFile(file);
        const meta=checker.getComponentMeta(file);
        const eventListeners=new Set(meta.events.map(event=>'on'+event.name[0]!.toUpperCase()+event.name.slice(1)));
        const rows=(items: readonly {name:string;type:string;description?:string}[]):ApiRow[]=>items.map(item=>({name:item.name,type:item.type,description:item.description||undefined}));
        const props:ApiRow[]=meta.props.filter(prop=>!prop.global&&!eventListeners.has(prop.name)).map(prop=>{
          const object=prop.getTypeObject();
          const types=object.isUnion()?object.types:[object];
          const literals = types.filter(type => type.isStringLiteral()).map(type => type.value);
          const choices = literals.length && types.every(type =>
            type.isStringLiteral() || (type.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.BooleanLiteral)) !== 0,
          ) ? literals : undefined;
          const type = choices && types.every(type => type.isStringLiteral() || (type.flags & ts.TypeFlags.Undefined) !== 0)
            ? choices.map(value => JSON.stringify(value)).join(' | ')
            : prop.type.replace(/ \| undefined$/, '');
          return {name:prop.name,type,choices,description:prop.description||undefined,default:prop.default==='undefined'?undefined:prop.default,required:prop.required,deprecated:prop.tags.some(tag=>tag.name==='deprecated')||undefined};
        });
        // Live specimens already report the tokens for their current variant.
        const styleTokens=entry.tokenSpecimen?undefined:components[entry.name]?.tokens;
        output[entry.name]={props,events:rows(meta.events),slots:rows(meta.slots),exposed:rows(meta.exposed),styleTokens};
      }
      return `export default ${JSON.stringify(output)};`;
    },
    handleHotUpdate(context){
      if(context.file!==contractFile&&!context.file.startsWith(sourceRoot+'/'))return;
      const modules=[resolvedId,resolvedSourceId].flatMap(id=>{const module=context.server.moduleGraph.getModuleById(id);return module?[module]:[];});
      for(const module of modules)context.server.moduleGraph.invalidateModule(module);
      return [...context.modules,...modules];
    },
  };
}
