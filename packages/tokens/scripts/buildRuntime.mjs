import { themeProfile } from './themeProfile.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { buildProfile } from './runtimeProfile.mjs';
import { buildPlatformProfiles } from './platformProfiles.mjs';

const scss = fileURLToPath(new URL('../scss/', import.meta.url));
let prefix;
sass.compileString('@use "prefix" as *; $configured: capture-prefix($prefix);', {
  loadPaths: [scss],
  functions: {
    'capture-prefix($value)': ([value]) => {
      prefix = value.assertString().text;
      return sass.sassNull;
    },
  },
});
if (typeof prefix !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(prefix)) {
  throw new Error('The CSS prefix must be a lowercase CSS identifier.');
}

const runtime = buildProfile(prefix);
function writeIfChanged(url, content) {
  try {
    if (readFileSync(url, 'utf8') === content) return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  writeFileSync(url, content);
}

writeIfChanged(new URL('../css/alma.css', import.meta.url), runtime);
const almaRuntime = prefix === 'alma' ? runtime : buildProfile('alma');
writeIfChanged(new URL('../themeProfile.ts', import.meta.url), themeProfile(almaRuntime));
const scssRuntime = almaRuntime.replaceAll('--alma-', '--#{$prefix}-');
writeIfChanged(new URL('../scss/runtime/vueProfile.scss', import.meta.url), '@use "../prefix" as *;\n\n' + scssRuntime);
writeIfChanged(new URL('../prefix.ts', import.meta.url), `// Generated from scss/_prefix.scss.\nexport const dsPrefix = ${JSON.stringify(prefix)};\n`);

const platformProfiles = buildPlatformProfiles(almaRuntime).replaceAll('--alma-', '--#{$prefix}-');
writeIfChanged(new URL('../scss/runtime/platformProfiles.scss', import.meta.url), '@use "../prefix" as *;\n\n' + platformProfiles);
