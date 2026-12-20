import {describe,expect,it} from 'vitest';
import {createTypographyConfig,generateTypography,getTypographyPresets} from '../src/index.js';
describe('standalone typography',()=>{
 it('generates complete styles from an independent configuration',()=>{const config=createTypographyConfig(),before=structuredClone(config),rows=generateTypography(config);expect(rows.length).toBeGreaterThan(10);expect(rows.every(row=>row.fontSize>0&&row.lineHeight>0&&Number.isFinite(row.letterSpacing))).toBe(true);expect(config).toEqual(before);});
 it('preserves explicit calibration',()=>{const config=createTypographyConfig(),id=generateTypography(config)[0].id;config.calibration={[id]:{fontSize:61,fontFamily:'Example Font'}};expect(generateTypography(config).find(row=>row.id===id)).toMatchObject({fontSize:61,fontFamily:'Example Font'});});
 it('returns editable copies of presets',()=>{const first=getTypographyPresets();first[0].name='Edited';expect(getTypographyPresets()[0].name).not.toBe('Edited');});
});
