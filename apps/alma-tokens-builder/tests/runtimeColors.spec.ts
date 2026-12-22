import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createColorRuntime,foundationAlpha} from '@alma-tokens/colors';
import {defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/normalizeConfig';
import {applyColorChanges,colorManifest} from '../src/theme/editor/runtimeColors';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {webFiles,fullSystem} from '../src/theme/editor/dtcg/recipeCss';

it('reproduces all shipped SCSS alpha stops',()=>{
  const palette=readFileSync('../../packages/tokens/scss/foundation/color/palette.scss','utf8');
  const rows=[...palette.matchAll(/\$color-alpha-.*?-(\d+): #[\da-f]{6}([\da-f]{2});/gi)];
  expect(rows.length).toBeGreaterThan(0);
  for(const [,step,alpha] of rows)expect(foundationAlpha(Number(step))).toBe(parseInt(alpha,16));
});

it('persists seed changes in one draft and preserves shared seed siblings on reimport',()=>{
  const config=normalizeEditorConfig(defaultConfig());
  const original=JSON.stringify(config.colors);
  const manifest=colorManifest(config.colors,'app');
  const runtime=createColorRuntime({manifest});
  runtime.setRoleSeed('accent',manifest.roles.neutral.seedId);
  const shared=applyColorChanges(config,manifest,runtime.getChanges());
  expect(JSON.stringify(config.colors)).toBe(original);
  const baseline=colorManifest(shared,'app');
  expect(baseline.roles.accent.seedId).toBe(baseline.roles.neutral.seedId);
  const next=createColorRuntime({manifest:baseline});
  next.set('accent','#EE4455',{algorithm:'oklch'});
  const colors=applyColorChanges({...config,colors:shared},baseline,next.getChanges());
  const restored=normalizeEditorConfig(JSON.parse(JSON.stringify({...config,colors})));
  const result=createColorRuntime({manifest:colorManifest(restored.colors,'app')});
  for(const id of Object.keys(baseline.roles))expect(result.getScale(id),id).toEqual(next.getScale(id));
});

it('exports standalone, linked and materialized CSS with a custom prefix',()=>{
  const config=normalizeEditorConfig(defaultConfig());
  for(const colorMode of ['static','referenced','runtime'] as const){
    const registry=readRegistry(config,colorMode==='static'?'srgb':'oklch',{appearanceIds:['light','dark'],includeRecipes:false});
    const files=webFiles(registry,{prefix:'brand'},{...fullSystem,components:false,recipes:false,overrides:false,colorMode},config.colors);
    const css=files['tokens.css'];
    expect(css).toContain('--brand-color-alpha-accent-500');
    expect(css.includes('var(--brand-color-role-accent-')).toBe(colorMode!=='static');
    expect(!!files['colors.manifest.json']).toBe(colorMode==='runtime');
    if(colorMode==='runtime'){
      const manifest=JSON.parse(files['colors.manifest.json']);
      const runtime=createColorRuntime({manifest});
      expect(runtime.getScale('accent')).toEqual(createColorRuntime({manifest:colorManifest(config.colors,'brand')}).getScale('accent'));
      expect(files['themes.css']).toContain('[data-brand-colors]');
    }
  }
},60000);
