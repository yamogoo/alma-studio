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
  for(const platform of ['desktop','mobile','web','hmi','desktop-modern-ide']){
    const values=generateAlmaFoundations({platform,spacingBase:1,sizingBase:1,radiusBase:8,strokeBase:2,elevation:'medium'});
    assert.equal(values.find(token=>token.name==='sizing/3').value,12);
    assert.equal(values.find(token=>token.name==='sizing/4').value,16);
  }
  assert.match(output,/\[data-alma-foundation-profile="web"\] \{[^}]*--alma-sizing-archetype-control-md-height: var\(--alma-sizing-size-7\)/);
  assert.match(output,/\[data-alma-foundation-profile="hmi"\] \{[^}]*--alma-sizing-archetype-control-md-height: var\(--alma-sizing-size-8\)/);
  for(const field of ['height','minheight','gap','radius','paddinginline','paddingblock']){
    assert.ok(output.includes('--alma-sizing-archetype-control-xl-'+field+': var('),field);
  }
  assert.doesNotMatch(output, /--alma-color-/);
  assert.match(output, /@scope \(\[data-density="compact"\]\)/);
  const css = sass.compile(new URL('../scss/runtime/platformProfiles.scss', import.meta.url).pathname).css;
  assert.match(css, /--alma-sizing-size-6:/);
});

test('explicit desktop profiles project logical Card padding and the full View scale', () => {
  const output = buildPlatformProfiles(buildProfile('alma'));
  for (const [size, inline, block] of [['sm',8,7],['lg',9,8]]) {
    for (const [axis,step] of [['inline',inline],['block',block]]) {
      assert.ok(output.includes(`--alma-sizing-archetype-card-${size}-padding${axis}: var(--alma-sizing-spacing-${step})`));
    }
  }
  for (const [size,step] of Object.entries({none:0,xs:4,sm:6,md:7,lg:8,xl:9})) {
    for (const kind of ['inset','gap']) {
      assert.ok(output.includes(`--alma-sizing-archetype-view-${size}-${kind}: var(--alma-sizing-spacing-${step})`));
    }
  }
});
