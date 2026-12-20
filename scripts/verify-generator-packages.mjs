import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'alma-generator-consumer-'));
const consumer=join(temp,'consumer');
mkdirSync(consumer,{recursive:true});
writeFileSync(join(consumer,'package.json'),JSON.stringify({name:'isolated-generator-consumer',private:true,type:'module'}));
for(const name of ['colors','foundations','typography','md3']){
  const folder=join(root,'generators',name),metadata=JSON.parse(readFileSync(join(folder,'package.json'),'utf8'));
  execFileSync('pnpm',['--dir',folder,'pack','--pack-destination',temp],{stdio:'pipe'});
  const archive=join(temp,`alma-tokens-${name}-${metadata.version}.tgz`),target=join(consumer,'node_modules','@alma-tokens',name);
  mkdirSync(target,{recursive:true});
  execFileSync('tar',['-xzf',archive,'-C',target,'--strip-components=1']);
}
// The only runtime dependency belongs to the MD3 adapter and carries its own upstream license.
const materialRoot=join(consumer,'node_modules','@material');mkdirSync(materialRoot,{recursive:true});
symlinkSync(resolve(root,'generators/md3/node_modules/@material/material-color-utilities'),join(materialRoot,'material-color-utilities'),'dir');
const program=`
import assert from 'node:assert/strict';
import {createColorConfig,generateColors} from '@alma-tokens/colors';
import {createFoundationSystemConfig,generateFoundations} from '@alma-tokens/foundations';
import {createTypographyConfig,generateTypography} from '@alma-tokens/typography';
import {generateMaterialTheme,materialThemeToDtcg} from '@alma-tokens/md3';
assert(generateColors(createColorConfig()).length>10);
assert.equal(generateFoundations(createFoundationSystemConfig()).find(t=>t.name==='sizing/9').value,56);
assert(generateTypography(createTypographyConfig()).length>10);
const theme=generateMaterialTheme();
assert.equal(theme.schemes.light.primary,'#65558f');
assert.equal(materialThemeToDtcg(theme).md.sys.color.primary.$type,'color');
console.log('Packed generators: runtime imports passed in an isolated consumer.');
`;
writeFileSync(join(consumer,'runtime.mjs'),program);
execFileSync(process.execPath,[join(consumer,'runtime.mjs')],{cwd:consumer,stdio:'inherit'});
writeFileSync(join(consumer,'types.mts'),`
import {createColorConfig,generateColors} from '@alma-tokens/colors';
import {createFoundationSystemConfig,generateFoundations} from '@alma-tokens/foundations';
import {createTypographyConfig,generateTypography} from '@alma-tokens/typography';
import {generateMaterialTheme,materialThemeToDtcg, type MaterialTheme} from '@alma-tokens/md3';
const colors=generateColors(createColorConfig());
const foundations=generateFoundations(createFoundationSystemConfig());
const typography=generateTypography(createTypographyConfig());
const theme:MaterialTheme=generateMaterialTheme({sourceColor:'#123456'});
const tokens=materialThemeToDtcg(theme,'dark');
`);
execFileSync(process.execPath,[join(root,'node_modules/typescript/bin/tsc'),'--noEmit','--strict','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext',join(consumer,'types.mts')],{cwd:consumer,stdio:'inherit'});
console.log(`Packed generators: TypeScript declarations passed. Artifacts: ${temp}`);
