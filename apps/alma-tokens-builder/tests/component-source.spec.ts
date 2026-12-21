import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collectComponentSources } from '../scripts/component-source.mts';
import { catalogEntries } from '../src/theme/editor/workbench/catalog/entries';

it('exposes real component sources, local token mappings and inherited styles for the catalog',()=>{
 const root=fileURLToPath(new URL('../../../packages/ds-vue/',import.meta.url));
 const sources=collectComponentSources(root);
 for(const entry of catalogEntries){
  expect(sources[entry.name]?.[0]?.kind,entry.name).toBe('component');
  expect(sources[entry.name]?.some(file=>file.kind==='styles'),entry.name).toBe(true);
  expect(sources[entry.name]?.every(file=>file.file.startsWith(root+'src/')),entry.name).toBe(true);
 }
 const button=sources.Button!;
 const styles=button.find(file=>file.label==='button.scss')!;
 const bindings=button.find(file=>file.label==='buttonTokens.scss')!;
 expect(readFileSync(styles.file,'utf8')).toContain('var(--#{$prefix}-sizing-archetype-control-lg-height)');
 expect(readFileSync(bindings.file,'utf8')).toMatch(/--#\{\$prefix\}-button-surface-default-background:\s*var\(--#\{\$prefix\}-color-/);
 expect(button.some(file=>file.path==='contracts/button.ts')).toBe(true);
 expect(sources.TextInput!.some(file=>file.label==='input.scss')).toBe(true);
 expect(sources.AccordionTrigger!.some(file=>file.path==='styles/core.scss')).toBe(true);
 const inline=sources.Text!.find(file=>file.path.endsWith('Text.vue#style-1'))!;
 const extracted=readFileSync(inline.file,'utf8').slice(...inline.range!);
 expect(extracted).toContain('$prefix');
 expect(extracted).not.toContain('<style');
});
