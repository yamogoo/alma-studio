import { expect, it } from 'vitest';
import { searchTerms, tokenAxes, tokenLabel } from '../src/theme/editor/workbench/recipeTokenSearch';

it('offers only existing siblings and keeps all other axes when switching intent', () => {
  const current = 'theme/default/models/surface/intent/accent/treatment/solid/prominence/low/state/hover/background';
  const danger = current.replace('accent', 'danger');
  const solidText = current.replace('background', 'foreground');
  const dangerText = danger.replace('background', 'foreground');
  const paths = [current, danger, solidText, dangerText, danger.replace('solid', 'subtle')];
  const groups = tokenAxes(current, paths);
  expect(groups.map(group => group.axis)).toEqual(['intent', 'channel']);
  expect(groups[0].options.map(option => option.path)).toEqual([current, danger]);
  const next = tokenAxes(danger, paths);
  expect(next.find(group => group.axis === 'channel')?.options.at(-1)?.path).toBe(dangerText);
  expect(next.find(group => group.axis === 'treatment')?.options.at(-1)?.value).toBe('subtle');
  expect(tokenLabel(dangerText)).toBe('danger / solid / low / hover / foreground');
});

it('keeps the geometry property and primitive family fixed when changing size or step', () => {
  const gap = 'component/default/archetypes/control/size/lg/gap';
  const paths = [gap, gap.replace('lg', 'sm'), gap.replace('gap', 'height'), 'radius/1', 'radius/full', 'spacing/1'];
  expect(tokenAxes(gap, paths)[0].options.map(option => option.value)).toEqual(['lg', 'sm']);
  expect(tokenAxes('radius/full', paths)[0].options.map(option => option.value)).toEqual(['1', 'full']);
});

it('accepts pasted paths and preserves decimal dimensions and hex colors', () => {
  expect(searchTerms('  Danger / solid.hover  #ABCDEF 0.5px')).toEqual(['danger', 'solid', 'hover', '#abcdef', '0.5px']);
});
