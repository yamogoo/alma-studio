import {expect, it} from 'vitest';
import {APPEARANCE_GROUPS, APPEARANCE_OWNERS} from '../src/theme/editor/tokenArchitecture';

it('classifies each appearance owner once and keeps the original order and paths', () => {
  const owners = APPEARANCE_GROUPS.flatMap(group => [...group.owners]);
  expect(owners).toEqual(APPEARANCE_OWNERS);
  expect(new Set(owners).size).toBe(25);
  expect(APPEARANCE_GROUPS[0]).toMatchObject({
    id:'base', owners:['models/surface','archetypes/gradientSurface'],
  });
});
