/** Opt-in presentation only. The selected radius token remains semantic. */
export const cornerPresets={notch:'notch',scoop:-1,bevel:0,round:1,squircle:2,square:'square'} as const
export type Curvature=number|'notch'|'square'
export const cornerOwners=['button','input','card','surface','shape','container','dialog','menu','tooltip','overlay'] as const
export type CornerOwner=typeof cornerOwners[number]
export type CornerValue={curvature?:Curvature;normalizeRadius?:boolean}
export type CornerGeometry=CornerValue&{enabled?:boolean;locked?:boolean;components?:Partial<Record<CornerOwner,CornerValue>>}
export const cornerContract={status:'experimental',enabledByDefault:false,stability:'unstable',range:[-4,4],presets:cornerPresets,
  owners:cornerOwners,order:['foundation','theme','product','component'],strategies:['native','shape','radius'],fallback:'unmodified radius'} as const
function validate(value:CornerValue,root=false){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid corner geometry')
  for(const [k,v] of Object.entries(value)){
    if(k==='curvature'&&(v==='square'||v==='notch'||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=4))continue
    if((k==='normalizeRadius'||root&&(k==='enabled'||k==='locked'))&&typeof v==='boolean')continue
    if(root&&k==='components'&&v&&typeof v==='object'&&!Array.isArray(v)){
      for(const [name,local] of Object.entries(v)){
        if(!cornerOwners.some(o=>o===name))throw Error('Unsupported corner owner '+name)
        validate(local as CornerValue)
      }
      continue
    }
    throw Error('Invalid corner parameter '+k)
  }
}
export function mergeCorners(...layers:(CornerGeometry|undefined)[]){
  let value:CornerGeometry|undefined
  for(const patch of layers){
    if(patch===undefined)continue
    validate(patch,true)
    if(value?.locked)throw Error('Locked corner geometry')
    const components={...value?.components}
    for(const owner of cornerOwners)if(patch.components?.[owner])
      components[owner]={...components[owner],...patch.components[owner]}
    value={...value,...patch,...(Object.keys(components).length?{components}:{})}
  }
  return value
}
export function cornerGeometry(config:{foundations:{cornerGeometry?:CornerGeometry};themes:{default?:{geometry?:{cornerGeometry?:CornerGeometry}}}}){
  return mergeCorners(config.foundations.cornerGeometry,config.themes.default?.geometry?.cornerGeometry)
}
export function resolveCorner(value:CornerGeometry|undefined,owner:CornerOwner,radius:number,
  supports:(v:string)=>boolean,width?:number,height?:number){
  if(![radius,width??0,height??0].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid corner dimensions')
  const local=value?.components?.[owner]
  const curvature=local?.curvature??value?.curvature??1
  validate({curvature})
  const css='superellipse('+(curvature==='notch'?'-infinity':curvature==='square'?'infinity':curvature)+')'
  const bound=Math.min(width??Infinity,height??Infinity)/2
  const native=!!value?.enabled&&radius<bound&&supports(css)
  const factor=native&&(local?.normalizeRadius??value?.normalizeRadius)&&typeof curvature==='number'&&curvature>0&&curvature<=3?
    (1-Math.SQRT1_2)/(-Math.expm1(-Math.LN2/2**curvature)):1
  return {curvature,css,strategy:native?'native':'radius',factor,radius:Math.min(bound,radius*factor)}
}
export function cornerCss(value:CornerGeometry|undefined,prefix:string){
  if(!value?.enabled)return ''
  if(!/^[a-zA-Z][\w-]*$/.test(prefix))throw Error('Invalid CSS prefix')
  const definitions:Partial<Record<CornerOwner,[string,string]>>={
    card:['card:not(.'+prefix+'-surface)','sizing-panel-radius'],surface:['surface:not(.paint)','sizing-panel-radius'],
    button:['button:not([data-button-radius=full])','control-radius'],input:['input','control-radius'],
    dialog:['dialog__content','sizing-panel-radius'],menu:['popover-surface','popover-min-radius'],
    tooltip:['tooltip','sizing-button-radius'],container:['container','sizing-radius-container'],
    overlay:['floating-panel','popover-min-radius']
  }
  return cornerOwners.map(owner=>{
    const spec=definitions[owner]
    if(!spec)return ''
    const {css,factor}=resolveCorner(value,owner,1,()=>true)
    const selector='.'+prefix+'-'+spec[0]+':not([data-contour],[data-radius-strategy="harmonic"],[data-radius="full"],[data-geometry-locked])'
    return '@supports (corner-shape:'+css+'){'+selector+'{corner-shape:'+css+';'+
      (factor===1?'':'border-radius:calc(var(--'+prefix+'-'+spec[1]+') * '+factor+');')+
      '}'+selector+'>[data-material-layer]{corner-shape:inherit}}'
  }).join('')
}
