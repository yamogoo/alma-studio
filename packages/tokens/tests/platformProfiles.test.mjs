import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as sass from 'sass';
import { generateAlmaFoundations } from '@alma-tokens/foundations';
import { buildProfile } from '../scripts/runtimeProfile.mjs';
import { buildPlatformProfiles } from '../scripts/platformProfiles.mjs';

test('optional platform geometry is generated from the current Foundation Profiles', () => {
  const output = buildPlatformProfiles(buildProfile('alma'));
  const source = readFileSync(new URL('../scss/runtime/platformProfiles.scss', import.meta.url), 'utf8');
  assert.equal(source, '@use "../prefix" as *;\n\n' + output.replaceAll('--alma-', '--#{$prefix}-'));
  for (const platform of ['web', 'desktop', 'mobile', 'hmi']) {
    const size = generateAlmaFoundations({ platform, spacingBase: 1, sizingBase: 1, radiusBase: 8, strokeBase: 2, elevation: 'medium' }).find(token => token.name === 'sizing/6').value;
    const block = output.match(new RegExp(`\\[data-alma-foundation-profile="${platform}"\\] \\{([^}]+)\\}`))[1];
    assert.match(block, new RegExp(`--alma-sizing-size-6: ${size}px;`));
  }
  assert.doesNotMatch(output, /--alma-color-/);
  assert.match(output, /@scope \(\[data-density="compact"\]\)/);
  const css = sass.compile(new URL('../scss/runtime/platformProfiles.scss', import.meta.url).pathname).css;
  assert.match(css, /--alma-sizing-size-6:/);
});
