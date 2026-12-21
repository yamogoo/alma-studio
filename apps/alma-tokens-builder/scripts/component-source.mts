import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { parse } from 'vue/compiler-sfc';
import ts from 'typescript';
import { catalogEntries } from '../src/theme/editor/workbench/catalog/entries';

export interface ComponentSourceFile {
  path: string;
  file: string;
  label: string;
  kind: 'component' | 'styles' | 'related';
  language: string;
  range?: [number, number];
}

export function readComponentPaths(indexPath: string) {
  const index=readFileSync(indexPath,'utf8');
  const paths=new Map([...index.matchAll(/export\s*\{\s*default\s+as\s+(\w+)\s*\}\s*from\s*['"]([^'"]+\.vue)['"]/g)].map(match=>[match[1]!,match[2]!]));
  const menuItem=index.match(/import\s+MenuItemComponent\s+from\s*['"]([^'"]+\.vue)['"]/);
  if(menuItem)paths.set('MenuItem',menuItem[1]!);
  return paths;
}

/** Follow the actual local SFC imports, style imports and catalog styles. */
export function collectComponentSources(libraryRoot: string): Record<string,ComponentSourceFile[]> {
  const sourceRoot=resolve(libraryRoot,'src'),indexPath=resolve(sourceRoot,'index.ts'),paths=readComponentPaths(indexPath);
  const allowed=new Set(['.vue','.ts','.scss','.css','.json']);
  const inside=(file:string)=>file.startsWith(sourceRoot+sep);
  const label=(file:string)=>relative(sourceRoot,file).split(sep).join('/');
  const read=(file:string)=>readFileSync(file,'utf8');
  const resolveImport=(from:string,reference:string,stylesheet=false)=>{
    if(!reference.startsWith('.')||isAbsolute(reference))return;
    const target=resolve(dirname(from),reference),extensions=stylesheet?['.scss','.css']:['.ts','.vue','.json'];
    const candidates=[target,...extensions.map(extension=>target+extension),...stylesheet?[resolve(dirname(target),'_'+basename(target)+'.scss'),resolve(target,'_index.scss'),resolve(target,'index.scss')]:[resolve(target,'index.ts')]];
    return candidates.find(file=>inside(file)&&allowed.has(extname(file))&&existsSync(file)&&statSync(file).isFile());
  };
  const scriptImports=(source:string)=>ts.preProcessFile(source,true,true).importedFiles.map(item=>item.fileName);
  const styleImports=(source:string)=>[...source.matchAll(/@(?:use|forward|import)\s+['"]([^'"]+)['"]/g)].map(match=>match[1]!);
  const sharedPaths=new Set<string>();
  function visitShared(file:string){
    if(sharedPaths.has(file))return;
    sharedPaths.add(file);
    for(const specifier of styleImports(read(file))){const dependency=resolveImport(file,specifier,true);if(dependency)visitShared(dependency);}
  }
  const sharedEntry=resolve(sourceRoot,'styles/index.scss');
  visitShared(sharedEntry);
  const shared=[...sharedPaths].map(file=>({file,source:read(file)}));
  const results:Record<string,ComponentSourceFile[]>={};
  for(const entry of catalogEntries){
    const relativeEntry=paths.get(entry.name);
    if(!relativeEntry)throw Error(`No Vue source for ${entry.name}`);
    const files:ComponentSourceFile[]=[],visited=new Set<string>(),classes=new Set<string>();
    function visit(file:string){
      if(visited.has(file))return;
      visited.add(file);
      const source=read(file),extension=extname(file),path=label(file);
      for(const match of source.matchAll(/\$\{dsPrefix\}-([\w-]+)/g))classes.add(match[1]!);
      if(extension==='.vue'){
        files.push({path,file,label:basename(file),kind:'component',language:'markup'});
        const {descriptor}=parse(source,{filename:file});
        descriptor.styles.forEach((style,index)=>{
          if(style.src){const dependency=resolveImport(file,style.src,true);if(dependency)visit(dependency);}
          else{
            files.push({path:`${path}#style-${index+1}`,file,label:`${basename(file)} · ${style.lang??'css'}`,kind:'styles',language:style.lang??'css',range:[style.loc.start.offset,style.loc.end.offset]});
            for(const specifier of styleImports(style.content)){const dependency=resolveImport(file,specifier,true);if(dependency)visit(dependency);}
          }
        });
        for(const script of [descriptor.script,descriptor.scriptSetup])if(script){
          if(script.src){const dependency=resolveImport(file,script.src);if(dependency)visit(dependency);}
          for(const specifier of scriptImports(script.content)){const dependency=resolveImport(file,specifier);if(dependency)visit(dependency);}
        }
      }else if(extension==='.scss'||extension==='.css'){
        files.push({path,file,label:basename(file),kind:'styles',language:extension.slice(1)});
        for(const specifier of styleImports(source)){const dependency=resolveImport(file,specifier,true);if(dependency)visit(dependency);}
      }else{
        files.push({path,file,label:basename(file),kind:'related',language:extension==='.json'?'json':'typescript'});
        if(extension==='.ts')for(const specifier of scriptImports(source)){const dependency=resolveImport(file,specifier);if(dependency)visit(dependency);}
      }
    }
    visit(resolve(sourceRoot,relativeEntry));
    // Several components are styled by the shared catalog instead of an SFC style block.
    for(const {file,source} of shared){
      const selectors=new Set([...source.matchAll(/\.\#\{\$prefix\}-([\w-]+)/g)].map(match=>match[1]!));
      if([...classes].some(name=>selectors.has(name)))visit(file);
    }
    if(!files.some(file=>file.kind==='styles'))visit(sharedEntry);
    results[entry.name]=files;
  }
  return results;
}
