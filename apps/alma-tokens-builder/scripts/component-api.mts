import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createChecker } from 'vue-component-meta';
import ts from 'typescript';
import type { Plugin } from 'vite';
import type { ApiRow, ComponentApiMetadata } from '../src/theme/editor/documentation/types';
import { catalogEntries } from '../src/theme/editor/workbench/catalog/entries';

const virtualId='virtual:alma-component-api';
const resolvedId='\0'+virtualId;

/** The published Vue exports are the source of the catalog API, including inherited props. */
export function componentApiDocumentation(libraryRoot:string):Plugin {
  const sourceRoot=resolve(libraryRoot,'src');
  const indexPath=resolve(sourceRoot,'index.ts');
  const componentPaths=()=>{
    const index=readFileSync(indexPath,'utf8');
    const paths=new Map([...index.matchAll(/export\s*\{\s*default\s+as\s+(\w+)\s*\}\s*from\s*['"]([^'"]+\.vue)['"]/g)].map(match=>[match[1]!,match[2]!]));
    const menuItem=index.match(/import\s+MenuItemComponent\s+from\s*['"]([^'"]+\.vue)['"]/);
    if(menuItem)paths.set('MenuItem',menuItem[1]!);
    return paths;
  };
  return {
    name:'alma-component-api',
    resolveId(id){if(id===virtualId)return resolvedId;},
    load(id){
      if(id!==resolvedId)return;
      const paths=componentPaths();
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
          const literals=types.filter(type=>type.isStringLiteral()).map(type=>JSON.stringify(type.value));
          const type=literals.length&&types.every(type=>type.isStringLiteral()||(type.flags&ts.TypeFlags.Undefined)!==0)?literals.join(' | '):prop.type.replace(/ \| undefined$/,'');
          return {name:prop.name,type,description:prop.description||undefined,default:prop.default==='undefined'?undefined:prop.default,required:prop.required,deprecated:prop.tags.some(tag=>tag.name==='deprecated')||undefined};
        });
        output[entry.name]={props,events:rows(meta.events),slots:rows(meta.slots),exposed:rows(meta.exposed)};
      }
      return `export default ${JSON.stringify(output)};`;
    },
    handleHotUpdate(context){
      if(!context.file.startsWith(sourceRoot+'/'))return;
      const module=context.server.moduleGraph.getModuleById(resolvedId);
      if(module)context.server.moduleGraph.invalidateModule(module);
      return module?[...context.modules,module]:context.modules;
    },
  };
}
