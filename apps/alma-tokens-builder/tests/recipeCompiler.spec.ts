import { expect, it } from 'vitest';
import { compileString } from 'sass';
import { compileRecipe, compileRecipes } from '@alma-tokens/tokens/recipe-css';
import { componentStyles } from '../src/theme/editor/componentStyles';
import { recipeDependencyIds, publicComponentRecipes } from '../src/theme/editor/dtcg/recipes';
import { registryCss } from '../src/theme/editor/dtcg/css';
import { componentSheets,fullSystem,webFiles } from '../src/theme/editor/dtcg/recipeCss';
import { readRegistry } from '../src/theme/editor/dtcg/registry';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';

const options = {prefix:'alma'};
it('compiles independent facets, parts and local parameters in recipe order',()=>{
 const recipe={id:'Custom',styles:componentStyles('Slider')};
 const adapter={...options,resolve:()=> 'var(--alma-test)'};
 const css=compileRecipe(recipe,adapter);
 expect(css).toBe(compileRecipes([recipe],adapter));
 expect(css).toContain('.alma-custom__active-track');
 expect(css).toContain('inset-inline-start:var(--_alma-custom-progress, 0%)');
 expect(css).toContain('max(0px, calc(');
 expect(css).not.toMatch(/inlinePosition|state-priority|choices-|!important|\{\s*\}/);
 expect(()=>compileRecipe(recipe,{...adapter,resolve:()=>undefined})).toThrow(/Missing recipe dependency/);
 recipe.styles.compoundVariants.push({when:{size:'xxl'},set:{root:{display:'grid'}}});
 expect(compileRecipe(recipe,adapter)).toBe(css);
 recipe.styles.base.root.invalidProp='hidden';
 expect(()=>compileRecipe(recipe,adapter)).toThrow(/Unsupported recipe property/);
 delete recipe.styles.base.root.invalidProp;
 recipe.styles.base.root.color='red;position:fixed';
 expect(()=>compileRecipe(recipe,adapter)).toThrow(/Unsafe CSS/);
});

it('rejects an incompatible direct CSS recipe binding before resolving pixels',()=>{
 const recipe={id:'Custom',styles:componentStyles('Button')};
 recipe.styles.size.md.root.borderRadius={token:'sizing/3'};
 expect(()=>compileRecipe(recipe,{...options,resolve:()=> '12px'})).toThrow(/Custom.root.borderRadius.*sizing/);
});

it('keeps the global graph independent, exports selected files and isolates sparse theme patches',()=>{
 const config=normalizeEditorConfig(defaultConfig());
 config.components.recipeOverrides={version:1,appearances:{dark:{Button:[
   {when:{size:'md'},set:{root:{borderRadius:{token:'radius/1'},gap:'7.5px'}}},
 ]}}};
 const registry=readRegistry(normalizeEditorConfig(JSON.parse(JSON.stringify(config))));
 const selected={...registry,componentRecipes:registry.componentRecipes!.filter(recipe=>recipe.id==='Button')};
 const refs=recipeDependencyIds(selected,{...options,layers:['component']},registry.tokens);
 expect(refs).toContain('radius/1');
 const names=new Map(registry.tokens.map(token=>[token.metadata.id,'public/'+token.metadata.id]));
 expect(publicComponentRecipes(selected,options,registry.tokens,names)?.publicNames?.['radius/1']).toBe('public/radius/1');
 const base=registryCss(registry,options);
 expect(registryCss({...registry,componentRecipes:[]},options)).toBe(base);
 expect(registryCss({...registry,componentRecipes:[...registry.componentRecipes!,{...registry.componentRecipes![0],id:'Other'}]},options)).toBe(base);
 const files=webFiles(registry,options,{...fullSystem,selected:['Button']});
 expect(files['components/button.css']).toContain('var(--alma-color-surface-accent-solid-high-hover-bg)');
 expect(files['components/button.css']).not.toContain('--alma-color-button');
 expect(files['components/input.css']).toBeUndefined();
 expect(files['recipes/input.json']).toBeUndefined();
 expect(files['overrides/button.css']).toContain('border-radius:var(--alma-sizing-radius-1)');
 expect(files['overrides/button.css']).toContain('gap:7.5px');
 const root = selected.recipeOverrides!.appearances.dark.Button[0].set.root;
 for (const value of ['-1px', '7px;display:none', '9rem']) {
  root.gap = value;
  expect(()=>componentSheets(selected,options)).toThrow(/valid geometry length/);
 }
 root.gap = '7.5px';
 root.borderRadius = {token:'sizing/3'};
 expect(()=>componentSheets(selected,options)).toThrow(/Button.root.borderRadius.*sizing/);
 expect(()=>recipeDependencyIds(selected,{...options,layers:['component']},registry.tokens)).toThrow(/Button.root.borderRadius.*sizing/);
 root.borderRadius = {token:'radius/1'};
 expect(files['overrides/button.css']).toContain('[data-theme="dark"]');
 expect(files['components.css']).not.toContain('.alma-input');
 for(const file of ['tokens.css','themes.css','tokens.scss','alma.css','components.css'])
  expect(files[file]).not.toMatch(/--alma-recipe-|state-priority|choices-|^\/\//m);
 expect(compileString(files['tokens.scss']).css).toContain('--alma-color-surface-');
 expect(files['themes.css']).not.toMatch(/--alma-(color|sizing)-(button|input)-/);
 const json=webFiles(registry,options,{foundations:false,semantic:false,themes:false,recipes:true,components:false,overrides:false});
 expect(Object.keys(json).every(path=>path.endsWith('.json'))).toBe(true);
 const cache=new Map();
 const first=componentSheets(registry,options,cache);
 const old=cache.get('Input');
 registry.componentRecipes![0].styles.base.root.display='grid';
 const next=componentSheets(registry,options,cache);
 expect(next[0].css).not.toBe(first[0].css);
 expect(cache.get('Input')).toBe(old);
 expect(registryCss(registry,options)).toBe(base);
},60000);
