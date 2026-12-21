import {describe,expect,it} from 'vitest';
import {createTypographyConfig,generateTypography,getTypographyPresets} from '../src/index.js';
describe('standalone typography',()=>{
 it('generates complete styles from an independent configuration',()=>{const config=createTypographyConfig(),before=structuredClone(config),rows=generateTypography(config);expect(rows.length).toBeGreaterThan(10);expect(rows.every(row=>row.fontSize>0&&row.lineHeight>0&&Number.isFinite(row.letterSpacing))).toBe(true);expect(config).toEqual(before);});
 it('generates the Subhead reference metrics and keeps its sizes customizable',()=>{
  for(const preset of ['alma','modern-ide'] as const){
   const config=createTypographyConfig(preset);
   const subheads=generateTypography(config).filter(row=>row.role==='subhead');
   expect(subheads.map(row=>row.size)).toEqual(['sm']);
   expect(subheads[0]).toMatchObject({fontFamily:config.sansFont,fontSize:11,lineHeight:16,fontWeight:400,weightAlias:'weight/regular',letterSpacing:2.36});
   expect(config.calibration?.['subhead-lg']).toBeUndefined();
   expect(config.calibration?.['subhead-md']).toBeUndefined();
   config.calibration={...config.calibration,'subhead-sm':{letterSpacing:2},'subhead-md':{fontSize:14},'subhead-lg':{fontSize:20}};
   expect(generateTypography(config).some(row=>['subhead-lg','subhead-md'].includes(row.id))).toBe(false);
   expect(generateTypography(config).find(row=>row.id==='subhead-sm')?.letterSpacing).toBe(2);
   config.enabledRoles=config.enabledRoles.filter(role=>role!=='subhead');
   expect(generateTypography(config).some(row=>row.role==='subhead')).toBe(false);
  }
 });
 it('preserves explicit calibration',()=>{const config=createTypographyConfig(),id=generateTypography(config)[0].id;config.calibration={[id]:{fontSize:61,fontFamily:'Example Font'}};expect(generateTypography(config).find(row=>row.id===id)).toMatchObject({fontSize:61,fontFamily:'Example Font'});});
 it('returns editable copies of presets',()=>{const first=getTypographyPresets();first[0].name='Edited';expect(getTypographyPresets()[0].name).not.toBe('Edited');});
});
