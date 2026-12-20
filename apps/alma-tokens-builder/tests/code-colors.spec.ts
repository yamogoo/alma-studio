import { expect, it } from 'vitest';
import { ALMA_EXTENDED_ROOT, almaCodeRoleSchema, applySystemPreset, defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { generateTokenDocument } from '../src/theme/editor/token-io';
import { contractCssName } from '../src/theme/editor/dtcg/css';
import { readFileSync } from 'node:fs';

it('shares canonical Code Colors across runtime themes and retains independent authored overrides',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 config.themes.extended.code.enabled=true;
 config.themes.extended.code.overrides={'code/syntax/keyword':{light:'danger/700',dark:'success/300'}};
 const document=generateTokenDocument(config);
 const runtime=readFileSync(new URL('../../../packages/tokens/scss/runtime/vueProfile.source.scss',import.meta.url),'utf8');
 for(const role of almaCodeRoleSchema){
  const path=`${ALMA_EXTENDED_ROOT}/${role.id}`;
  expect(document.theme.find(token=>token.id===path),path).toBeDefined();
  const name=contractCssName(path,'color',config).replace('--alma-','--#{$prefix}-');
  expect(runtime.split(`${name}:`).length-1,name).toBe(2);
 }
 const keyword=document.theme.find(token=>token.id===`${ALMA_EXTENDED_ROOT}/code/syntax/keyword`)!;
 expect(keyword.light.colorRef).toBe('danger/700');
 expect(keyword.dark.colorRef).toBe('success/300');
 config.themes.extended.code.enabled=false;
 expect(generateTokenDocument(config).theme.some(token=>token.id.startsWith(`${ALMA_EXTENDED_ROOT}/code/`))).toBe(false);
 expect(config.themes.extended.code.overrides['code/syntax/keyword']?.dark).toBe('success/300');
},15000);
