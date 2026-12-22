import { expect, it } from 'vitest';
import { applySystemPreset, defaultConfig, generateColors, generateColorRoles, type ExtensionGroup } from '../src/theme/editor/domain';
import { draftProblem, prepareToken, tokenInventory, tokenKinds, unlinkToken } from '../src/theme/editor/themeTokens';
import { generateTokenDocument, importTokenDocument } from '../src/theme/editor/tokenIo';
import { deleteTheme, emptyScopes } from '../src/theme/editor/themeScopes';
import { normalizeConfig } from '../src/theme/editor/normalizeConfig';

it('round trips mixed groups without changing token paths and keeps empty sections',()=>{
  const config=defaultConfig();
  applySystemPreset(config,'alma-default');
  const colors=generateColors(config.colors), roles=generateColorRoles(config.colors,colors);
  const group:ExtensionGroup={id:'group-tools',label:'Tools',tokens:[]};
  config.themes.extended.organization={version:1,sections:[
    {id:'section-charts',label:'Графики',groups:[group]},
    {id:'section-empty',label:'Empty',groups:[]},
  ]};
  for(const kind of tokenKinds){
    prepareToken(config,{kind,name:'Chart accent',effect:'glow'},roles,colors).commit(group);
  }
  expect(group.tokens).toHaveLength(4);
  expect(tokenInventory(config).filter(token=>group.tokens.includes(token.key))).toHaveLength(4);
  expect(draftProblem(config,{kind:'effect',effect:'glow',name:'chart accent'})).toMatch(/in use/);
  const role=config.themes.extended.roles[0];
  role.path='chart/custom';
  group.label='Legends';
  const restored=importTokenDocument(JSON.stringify(generateTokenDocument(config,false)));
  expect(restored.themes.extended.organization).toEqual(config.themes.extended.organization);
  expect(restored.themes.extended.roles[0].path).toBe('chart/custom');
  unlinkToken(restored,'semantic',role.id);
  expect(restored.themes.extended.organization!.sections[0].groups[0].tokens).toHaveLength(3);
  expect(group.tokens).toHaveLength(4);
  expect(restored.schemaVersion).toBe(49);
},30000);

it('rejects malformed organization without dropping authored tokens',()=>{
  const config=defaultConfig();
  config.themes.extended.organization={version:1,sections:[{id:'bad',label:'Bad',groups:null as never}]};
  expect(()=>normalizeConfig(config)).toThrow(/organization/);
});

it('never removes built-in UI modes or rewrites their uses',()=>{
  const scopes=emptyScopes();
  scopes.rootThemes.ui='light';
  for(const mode of ['light','dark'])expect(()=>deleteTheme(scopes,mode,'replacement')).toThrow(/custom themes/);
  expect(scopes.rootThemes.ui).toBe('light');
});
