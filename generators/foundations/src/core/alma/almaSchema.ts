import type { FoundationToken } from "../shared/types.js";

export const ALMA_FOUNDATION_SCHEMA_VERSION = 8 as const;
const wideSize = 136;
const blurValues = Object.freeze([12, 16, 24]);

export type AlmaPlatformProfile = "web" | "desktop" | "mobile" | "hmi" | "android-material3" | "desktop-modern-ide";
export type AlmaElevationIntensity = "soft" | "medium" | "strong";

export interface AlmaFoundationConfig {
  platform: AlmaPlatformProfile;
  spacingBase: number;
  sizingBase: number;
  radiusBase: number;
  strokeBase: number;
  elevation: AlmaElevationIntensity;
}

const slots = <T extends string>(domain: T, names: readonly string[]) =>
  names.map(name => `${domain}/${name}`);

const almaFoundationModuleSchema = {
  spacing: slots("spacing", ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]),
  sizing: slots("sizing", ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "wide"]),
  radius: slots("radius", ["0", "1", "2", "3", "4", "5", "full"]),
  strokeWidth: slots("strokeWidth", ["1", "2", "3", "4"]),
  blur: slots("blur", ["1", "2", "3"]),
  elevation: ["elevation/0", "elevation/1", "elevation/2", "elevation/3", "elevation/4"],
  zIndex: slots("zIndex", ["0", "1", "2", "3", "4", "5", "6", "7"]),
  breakpoint: slots("breakpoint", ["sm", "md", "lg", "xl"]),
  container: [
    "container/sm/maxWidth", "container/sm/paddingInline",
    "container/md/maxWidth", "container/md/paddingInline",
    "container/lg/maxWidth", "container/lg/paddingInline",
  ],
  alpha: slots("alpha", ["0", "4", "8", "12", "16", "24", "32", "40", "48", "64", "72", "80", "88", "92", "96", "100"]),
} as const satisfies Record<string, readonly string[]>;

Object.values(almaFoundationModuleSchema).forEach(Object.freeze);
export const ALMA_FOUNDATION_MODULE_SCHEMA = Object.freeze(almaFoundationModuleSchema);
export type AlmaFoundationModuleId = keyof typeof ALMA_FOUNDATION_MODULE_SCHEMA;
export const ALMA_FOUNDATION_TOKEN_IDS = Object.freeze(Object.values(ALMA_FOUNDATION_MODULE_SCHEMA).flat());
export const ALMA_FOUNDATION_MODULE_COUNTS = Object.freeze(Object.fromEntries(
  Object.entries(ALMA_FOUNDATION_MODULE_SCHEMA).map(([module, ids]) => [module, ids.length]),
) as Record<AlmaFoundationModuleId, number>);
export const ALMA_FOUNDATION_TOKEN_COUNT = ALMA_FOUNDATION_TOKEN_IDS.length;

export interface AlmaFoundationProfileDefinition {
  id: AlmaPlatformProfile;
  version: number;
  target: "web"|"desktop"|"mobile"|"hmi"|"android";
  modules: Readonly<Record<string,readonly string[]>>;
  values: Readonly<Record<string,readonly number[]>>;
  motionCurves?: Readonly<Record<string,readonly [number,number,number,number]>>;
}

const {alpha:_legacyAlpha,...modernIdeBaseModules}=ALMA_FOUNDATION_MODULE_SCHEMA;

const materialModules={
 spacing:slots("spacing",["0","1","2","3","4","5","6","7","8"]),
 sizing:slots("sizing",[...Array.from({length:21},(_,index)=>String(index)), "wide"]),
 radius:slots("radius",["0","1","2","3","4","5","6","full"]),
 strokeWidth:slots("strokeWidth",["1","2","3","4"]),
 blur:almaFoundationModuleSchema.blur,
 elevation:slots("elevation",["0","1","2","3","4","5"]),
 zIndex:almaFoundationModuleSchema.zIndex,breakpoint:almaFoundationModuleSchema.breakpoint,container:almaFoundationModuleSchema.container,alpha:almaFoundationModuleSchema.alpha,
 motionDuration:slots("motion/duration",["50","100","150","200","250","300","350","400","450","500","550","600","700","800","900","1000"]),
}as const;
Object.values(materialModules).forEach(Object.freeze);
const sharedProfile=(id:Exclude<AlmaPlatformProfile,"android-material3"|"desktop-modern-ide">,target:AlmaFoundationProfileDefinition["target"]):AlmaFoundationProfileDefinition=>({id,version:ALMA_FOUNDATION_SCHEMA_VERSION,target,modules:ALMA_FOUNDATION_MODULE_SCHEMA,values:{blur:blurValues}});
export const ALMA_FOUNDATION_PROFILES=Object.freeze({
 web:sharedProfile("web","web"),desktop:sharedProfile("desktop","desktop"),mobile:sharedProfile("mobile","mobile"),hmi:{...sharedProfile("hmi","hmi"),modules:Object.freeze({...ALMA_FOUNDATION_MODULE_SCHEMA,sizing:Object.freeze([...ALMA_FOUNDATION_MODULE_SCHEMA.sizing.slice(0,-1),"sizing/10","sizing/wide"])})},
 "desktop-modern-ide":{id:"desktop-modern-ide",version:4,target:"desktop",modules:Object.freeze({...modernIdeBaseModules,opacity:Object.freeze(slots("opacity",["0","4","8","12","16","24","32","38","40","48","64","72","80","88","92","96","100"])),radius:Object.freeze(slots("radius",["0","1","2","3","4","5","6","7","8","full"])),motionDuration:Object.freeze(slots("motion/duration",["0","100","150","200","300"]))}),values:Object.freeze({blur:blurValues,opacity:[0,.04,.08,.12,.16,.24,.32,.38,.4,.48,.64,.72,.8,.88,.92,.96,1],spacing:[0,1,2,3,4,6,8,12,16,24],sizing:[0,4,8,12,16,24,28,36,44,56,wideSize],radius:[0,4,8,12,16,20,24,32,36,7992],strokeWidth:[.5,1,1.5,2],motionDuration:[0,100,150,200,300]})},
 "android-material3":{id:"android-material3",version:3,target:"android",modules:Object.freeze(materialModules),values:Object.freeze({blur:blurValues,spacing:[0,4,8,12,16,20,24,32,40],sizing:[0,1,2,3,4,8,12,16,18,20,24,32,40,48,52,56,64,72,80,88,96,wideSize],radius:[0,4,8,12,16,20,28,999],strokeWidth:[1,2,3,4],elevation:[0,1,3,6,8,12],motionDuration:[50,100,150,200,250,300,350,400,450,500,550,600,700,800,900,1000]}),motionCurves:Object.freeze({emphasizedAccelerate:[.3,0,.8,.15],emphasizedDecelerate:[.05,.7,.1,1],linear:[0,0,1,1],standard:[.2,0,0,1],standardAccelerate:[.3,0,1,1],standardDecelerate:[0,0,0,1]})},
}satisfies Record<AlmaPlatformProfile,AlmaFoundationProfileDefinition>);
export const getAlmaFoundationProfile=(id:AlmaPlatformProfile):AlmaFoundationProfileDefinition=>ALMA_FOUNDATION_PROFILES[id];

/** Translate pre-v6 sizing identities into the matching physical slot of the current profile. */
export function migrateAlmaSizingReference(reference:string,profile:AlmaPlatformProfile):string {
 const match=reference.match(/^sizing\/(\d+)$/);
 if(!match||profile==="web"||profile==="android-material3")return reference;
 const slot=Number(match[1]);
 if(slot>8)return reference;
 const shifted=profile==="hmi"?(slot===0?0:slot===1?2:slot+2):(slot<3?slot:slot+1);
 return `sizing/${shifted}`;
}


const profileValues: Record<Exclude<AlmaPlatformProfile,"android-material3"|"desktop-modern-ide">, {
  spacing: readonly number[]; sizing: readonly number[];
  breakpoint: readonly number[]; container: readonly number[];
}> = {
  web: { spacing: [0,1,2,3,4,6,8,12,16,24], sizing: [0,4,8,12,16,24,32,36,40,56], breakpoint: [640,768,1024,1280], container: [640,16,768,24,1024,32] },
  desktop: { spacing: [0,1,2,3,4,6,8,12,16,24], sizing: [0,4,8,12,16,24,28,36,44,56], breakpoint: [600,840,1200,1440], container: [600,16,840,24,1200,32] },
  mobile: { spacing: [0,1,2,3,4,6,8,12,16,24], sizing: [0,4,8,12,16,24,32,44,48,64], breakpoint: [360,600,840,1200], container: [360,16,600,20,840,24] },
  hmi: { spacing: [0,1,2,4,6,8,12,16,24,32], sizing: [0,4,8,12,16,24,32,48,56,72,96], breakpoint: [800,1280,1920,2560], container: [800,24,1280,40,1920,64] },
};

/** Generates values over the versioned Alma vocabulary. Configuration never changes structure. */
export function generateAlmaFoundations(config: AlmaFoundationConfig): FoundationToken[] {
  if(config.platform==="desktop-modern-ide"){
    const profile=ALMA_FOUNDATION_PROFILES[config.platform],base=generateAlmaFoundations({...config,platform:"desktop"}).filter(token=>!token.name.startsWith("radius/")&&!token.name.startsWith("alpha/")).map(token=>({...token,meta:{...token.meta,profileId:profile.id,profileVersion:profile.version}}));
    const radius=profile.modules.radius.map((name,index)=>({name,value:profile.values.radius[index]!*(config.radiusBase/8),meta:{module:"radius",valueType:"number",profileId:profile.id,profileVersion:profile.version}} as FoundationToken));
    const motion=profile.modules.motionDuration.map((name,index)=>({name,value:profile.values.motionDuration[index]!,meta:{module:"motion",valueType:"number",profileId:profile.id,profileVersion:profile.version}} as FoundationToken));
    const opacity=profile.modules.opacity.map((name,index)=>({name,value:profile.values.opacity[index]!,meta:{module:"opacity",valueType:"number",profileId:profile.id,profileVersion:profile.version}} as FoundationToken));
    return [...base,...radius,...motion,...opacity];
  }
  if(config.platform==="android-material3"){
    const definition=ALMA_FOUNDATION_PROFILES[config.platform],numberToken=(name:string,value:number,module:string):FoundationToken=>({name,value,meta:{module,valueType:"number",schemaVersion:definition.version,profileId:definition.id,profileVersion:definition.version}});
    const generated:FoundationToken[]=[],profileNumbers=definition.values as Readonly<Record<string,readonly number[]>>;for(const [module,ids]of Object.entries(definition.modules)){const values=profileNumbers[module];if(values)for(let index=0;index<ids.length;index++)generated.push(numberToken(ids[index]!,values[index]!,module==="motionDuration"?"motion":module))}
    const passthrough=(module:"zIndex"|"breakpoint"|"container"|"alpha",values:readonly number[])=>definition.modules[module].map((name,index)=>numberToken(name,values[index]!,module));
    return[...generated,...passthrough("zIndex",[0,10,20,30,40,50,60,70]),...passthrough("breakpoint",[360,600,840,1200]),...passthrough("container",[360,16,600,20,840,24]),...passthrough("alpha",definition.modules.alpha.map(name=>{const parts=name.split("/");return Number(parts[parts.length-1])/100}))];
  }
  const profile = profileValues[config.platform];
  const numberToken = (name: string, value: number, module: AlmaFoundationModuleId): FoundationToken => ({
    name, value, meta: { module, valueType: "number", schemaVersion: ALMA_FOUNDATION_SCHEMA_VERSION },
  });
  const scale = (module: "spacing" | "sizing", base: number, values: readonly number[]) =>
    (getAlmaFoundationProfile(config.platform).values[module]??values).map((value, index) => numberToken(getAlmaFoundationProfile(config.platform).modules[module][index], value * base, module));
  const elevationFactor = { soft: .75, medium: 1, strong: 1.35 }[config.elevation];
  return [
    ...scale("spacing", config.spacingBase, profile.spacing),
    ...scale("sizing", config.sizingBase, profile.sizing),
    numberToken("sizing/wide", wideSize, "sizing"),
    ...[0,.5,1,1.5,2,3,999].map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.radius[index], value * config.radiusBase, "radius")),
    ...[.5,1,1.5,2].map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.strokeWidth[index], value * config.strokeBase, "strokeWidth")),
    ...blurValues.map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.blur[index],value,"blur")),
    ...[0,1,3,6,12].map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.elevation[index], value * elevationFactor, "elevation")),
    ...ALMA_FOUNDATION_MODULE_SCHEMA.zIndex.map((name,index)=>numberToken(name,index * 10,"zIndex")),
    ...profile.breakpoint.map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.breakpoint[index],value,"breakpoint")),
    ...profile.container.map((value,index)=>numberToken(ALMA_FOUNDATION_MODULE_SCHEMA.container[index],value,"container")),
    ...ALMA_FOUNDATION_MODULE_SCHEMA.alpha.map(name=>numberToken(name,Number(name.split("/")[1])/100,"alpha")),
  ];
}
