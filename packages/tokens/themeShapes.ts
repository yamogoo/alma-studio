import {getSvgPath} from 'figma-squircle'

// Contours use local layout units. No view, surface or animation state lives here.
export type Point=[number,number]
export type Box={x:number;y:number;width:number;height:number}
export type Scale='fixed'|'proportional'|'contain'|'stretch'|'cover'
export type Parameter=number|string
export type ParametersMap=Record<string,Parameter>
export const corners=['topLeft','topRight','bottomRight','bottomLeft'] as const
export const cornerTypes=['sharp','convex','concave','chamfer'] as const
export type Corner=typeof cornerTypes[number]
export type ShapeAsset={
  version:1; name:string; folder:string; description?:string; source?:string
  generator:Generator; parameters:ParametersMap; scale:Scale; content?:Box
  vector?:{points:Point[];viewBox:Box;fillRule:'evenodd'|'nonzero';morph?:string}
}
export type ShapeLibrary=Record<string,ShapeAsset>
export type ShapeReference={ref:string;parameters?:ParametersMap}
type Rule={value:Parameter;dimension?:boolean;max?:number;choices?:readonly string[];integer?:boolean}
const length=(value=12):Rule=>({value,dimension:true})
const ratio=(value:number):Rule=>({value,max:1})
const count=(value:number):Rule=>({value,integer:true,max:64})
const cornerRules:Record<string,Rule>={}
for(const key of corners){
  cornerRules[key]={value:'convex',choices:cornerTypes}
  cornerRules[key+'Radius']=length()
}
const radial={lobes:count(8),depth:ratio(.16),smoothness:ratio(.6),rotation:{value:0,max:360}}
export const shapeRules={
  squircle:{topLeftRadius:length(),topRightRadius:length(),bottomRightRadius:length(),bottomLeftRadius:length(),
    cornerSmoothing:ratio(.6),preserveSmoothing:{value:'off',choices:['off','on']}},
  corners:cornerRules,hexagon:{left:length(),right:length()},trapezoid:{top:length(),bottom:length(0)},
  parallelogram:{skew:length()},chevron:{tip:length(),notch:length(8)},shield:{bottom:length()},
  wing:{indent:length()},polygon:{sides:count(5),rotation:{value:0,max:360},rounding:ratio(0)},
  wave:radial, star:radial, ellipse:{}, pixel:{steps:count(12),sides:{value:'circle',choices:['circle','triangle']}},
  vector:{},
}
export type Generator=keyof typeof shapeRules
export function schema(generator:Generator):Record<string,Rule>{
  if(!Object.hasOwn(shapeRules,generator))throw Error('Unknown shape generator '+generator)
  return shapeRules[generator]
}
export function scales(generator:Generator):Scale[]{
  if(generator==='squircle')return ['fixed']
  return ['corners','hexagon','trapezoid','parallelogram','chevron','shield','wing'].includes(generator)?
    ['fixed','proportional']:['contain','stretch','cover']
}
export function makeShape(generator:Generator,name:string,values:ParametersMap={},scale=scales(generator)[0]):ShapeAsset{
  const parameters=Object.fromEntries(Object.entries(schema(generator)).map(([k,r])=>[k,r.value]))
  return {version:1,folder:'shapes',name,generator,parameters:{...parameters,...values},scale}
}
export function cornerParameters(types:Corner[],radii:Parameter[]):ParametersMap{
  return Object.fromEntries(corners.flatMap((key,i)=>[[key,types[i%types.length]],[key+'Radius',radii[i%radii.length]]]))
}

export const shapePacks=['basic','technical','expressive','pixel'] as const
export type Pack=typeof shapePacks[number]
export const packModules={basic:'basicShapes',technical:'technicalShapes',expressive:'expressiveShapes',pixel:'pixelShapes'} as const
export const shapePresets:ShapeLibrary={}
function preset(pack:Pack,id:string,g:Generator,values:ParametersMap={},scale?:Scale){
  const ref='shape.'+pack+'.'+id
  const name=id.replace(/(^|-)(\w)/g,(_,dash,c)=>(dash?' ':'')+c.toUpperCase())
  const asset=makeShape(g,name,values,scale)
  asset.source='module://'+packModules[pack]+'/'+id
  asset.folder='shapes/'+pack
  shapePresets[ref]=asset
  return asset
}
function outline(pack:Pack,id:string,points:Point[]){
  preset(pack,id,'vector').vector={points,viewBox:{x:0,y:0,width:1,height:1},fillRule:'nonzero'}
}
preset('basic','square','corners',cornerParameters(['sharp'],[0]))
preset('basic','rounded-rectangle','corners')
preset('basic','pill','corners',cornerParameters(['convex'],[50]),'proportional')
preset('basic','circle','ellipse')
preset('basic','oval','ellipse',{},'stretch')
preset('basic','arch','corners',cornerParameters(['convex','convex','sharp','sharp'],[50]),'proportional')
preset('basic','slanted','parallelogram',{skew:20},'proportional')
for(const [id,sides] of [['triangle',3],['diamond',4],['pentagon',5]] as const)preset('basic',id,'polygon',{sides})
outline('basic','gem',[[0,.34],[.22,0],[.78,0],[1,.34],[.5,1]])
outline('basic','arrow',[[0,.3],[.55,.3],[.55,0],[1,.5],[.55,1],[.55,.7],[0,.7]])
function series(n:number,f:(t:number)=>Point){return Array.from({length:n},(_,i)=>f(i/n))}
const tau=2*Math.PI
outline('basic','semicircle',series(65,t=>[.5-.5*Math.cos(t*Math.PI*65/64),1-Math.sin(t*Math.PI*65/64)]))
outline('basic','fan',[[0,1],...series(33,t=>[Math.sin(t*Math.PI*33/64),1-Math.cos(t*Math.PI*33/64)])])
outline('basic','clamshell',series(80,t=>[.5+.5*Math.cos(t*tau),.5+.5*Math.sin(t*tau)*(.87+.13*Math.cos(10*t*tau))]))
for(const [id,g,params] of [
  ['chamfered','corners',cornerParameters(['chamfer'],[8])],
  ['diagonal-cut','corners',cornerParameters(['sharp','chamfer'],[0,14])],
  ['octagonal','corners',cornerParameters(['chamfer'],[29.29])],
  ['asymmetric','corners',cornerParameters(['convex','chamfer','sharp','concave'],[6,14,0,8])],
  ['hexagonal','hexagon',{}],['angular-pill','hexagon',{left:24,right:24}],
  ['trapezoid','trapezoid',{}],['parallelogram','parallelogram',{}],
  ['arrowhead','chevron',{notch:0}],['chevron','chevron',{}],['shield','shield',{}],['wing','wing',{}]
] as const)preset('technical',id,g,params,id==='octagonal'?'proportional':'fixed')
for(const [id,lobes,depth,smoothness] of [
  ['sunny',12,.14,.45],['very-sunny',20,.17,.28],['4-leaf-clover',4,.52,1],['8-leaf-clover',8,.39,1],
  ['burst',12,.41,0],['soft-burst',12,.33,.7],['boom',7,.56,0],['soft-boom',7,.52,.7],
  ['flower',6,.42,1],['puffy',5,.22,1],['puffy-diamond',4,.18,.8],['bun',3,.12,1]
] as const)preset('expressive',id,smoothness?'wave':'star',{lobes,depth,smoothness})
for(const lobes of [4,6,7,9,12])preset('expressive',lobes+'-sided-cookie','wave',{lobes,depth:.12,smoothness:.9,rotation:180/lobes})
outline('expressive','heart',series(100,t=>{
  const a=t*tau
  return [.5+.5*Math.sin(a)**3,(13-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a))/30]
}))
outline('expressive','ghost-ish',[...series(41,t=>[.5-.5*Math.cos(t*Math.PI*41/40),.5-.5*Math.sin(t*Math.PI*41/40)]),
  [1,1],[.83,.83],[.67,1],[.5,.83],[.33,1],[.17,.83],[0,1]])
for(const id of ['triangle','circle'])preset('pixel','pixel-'+id,'pixel',{sides:id})

function boxValid(box:Box){
  return [box.x,box.y,box.width,box.height].every(Number.isFinite)&&box.width>0&&box.height>0
}
export function validateContour(points:Point[]){
  if(!Array.isArray(points)||points.length<3||points.length>1024||
    points.some(p=>!Array.isArray(p)||p.length!==2||p.some(x=>!Number.isFinite(x)||x< -1e-8||x>1+1e-8)))
    throw Error('Invalid normalized vector path')
  const orient=([x,y]:Point,b:Point,c:Point)=>(b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x)
  let area=0
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    if(a[0]===b[0]&&a[1]===b[1])throw Error('Zero-length segment')
    area+=a[0]*b[1]-a[1]*b[0]
    for(let j=i+2;j<points.length;j++){
      if(!i&&j===points.length-1)continue
      const c=points[j],d=points[(j+1)%points.length]
      if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k])))continue
      if(orient(a,b,c)*orient(a,b,d)<=0&&orient(c,d,a)*orient(c,d,b)<=0)throw Error('Self-intersecting vector contour')
    }
  }
  if(Math.abs(area)<1e-10)throw Error('Empty contour')
}
export function validateShape(shape:ShapeAsset){
  const {generator:g,content:c,vector:v,scale,parameters:p}=shape
  if(shape.version!==1||!scales(g).includes(scale)||!shape.name?.trim())throw Error('Invalid shape, version or scaling strategy')
  if(c&&(!boxValid(c)||c.x<0||c.y<0||c.x+c.width>1||c.y+c.height>1))throw Error('Invalid content bounds')
  if(g==='vector'){
    if(!v||!boxValid(v.viewBox)||!['nonzero','evenodd'].includes(v.fillRule))throw Error('Invalid vector')
    validateContour(v.points)
  }else if(v)throw Error('Unexpected vector')
  const rules=schema(g)
  for(const key of Object.keys(p))if(!Object.hasOwn(rules,key))throw Error('Unknown shape parameter '+key)
  for(const [key,r] of Object.entries(rules)){
    const value=p[key]
    if(r.choices?.includes(String(value))&&typeof value==='string')continue
    if(key==='cornerSmoothing'&&typeof value==='string'&&/^opacity\.alpha\.[\w-]+$/.test(value))continue
    if(r.dimension&&typeof value==='string'&&/^sizing\.radius\.[\w-]+$/.test(value))continue
    if(r.choices||typeof value!=='number'||!Number.isFinite(value)||value<0||value>(r.max??1e6)||
      r.integer&&(!Number.isInteger(value)||value<3))throw Error('Invalid shape parameter '+key)
  }
}

function polygonPoints(g:Generator,w:number,h:number,n:(key:string)=>number,p:ParametersMap):Point[]{
  const x=w/2,y=h/2
  switch(g){
    case 'hexagon':{const a=Math.min(n('left'),x),b=Math.min(n('right'),x)
      return [[a,0],[w-b,0],[w,y],[w-b,h],[a,h],[0,y]]}
    case 'trapezoid':{const a=Math.min(n('top'),x*.99),b=Math.min(n('bottom'),x*.99)
      return [[a,0],[w-a,0],[w-b,h],[b,h]]}
    case 'parallelogram':{const a=Math.min(n('skew'),w*.95);return [[a,0],[w,0],[w-a,h],[0,h]]}
    case 'chevron':{const a=Math.min(n('tip'),x),b=Math.min(n('notch'),x)
      return [[0,0],[w-a,0],[w,y],[w-a,h],[0,h],[b,y]]}
    case 'shield':return [[0,0],[w,0],[w,h-Math.min(h,n('bottom'))],[x,h],[0,h-Math.min(h,n('bottom'))]]
    case 'wing':{const a=Math.min(n('indent'),x*.95);return [[0,0],[w,0],[w-a,y],[w,h],[0,h],[a,y]]}
    case 'pixel':{
      const steps=n('steps')
      const side=series(steps,t=>{
        const dy=2*t+1/steps-1
        const inset=p.sides==='triangle'?1-t-1/steps:1-Math.sqrt(1-dy*dy)
        return [w*Math.floor(steps*inset/2)/steps,h*t]
      })
      const left=side.flatMap(([a,b]):Point[]=>[[a,b],[a,b+h/steps]])
      return [...left,...left.reverse().map(([a,b]):Point=>[w-a,b])]
    }
    default:{
      const sides=g==='polygon'?n('sides'):g==='ellipse'?1:n('lobes')
      const samples=g==='polygon'?sides:g==='ellipse'?96:g==='star'?sides*2:16*sides
      const rotation=g==='ellipse'?0:n('rotation')/360
      const points=series(samples,t=>{
        const angle=(t+rotation)*tau
        const u=(t*sides)%1
        const d=g==='wave'||g==='star'?Math.min(.98,n('depth')):0
        const k=d?n('smoothness'):0
        const radius=1-d*((1-k)*(1-Math.abs(2*u-1))+k*(1-Math.cos(u*tau))/2)
        return [x+x*Math.sin(angle)*radius,y-y*Math.cos(angle)*radius]
      })
      if(g!=='polygon'||!n('rounding'))return points
      const r=n('rounding')/2
      return points.flatMap(([a,b],i)=>{
        const prev=points[(i+sides-1)%sides],next=points[(i+1)%sides]
        return series(12,t=>[a+r*((prev[0]-a)*(1-t)**2+(next[0]-a)*t*t),b+r*((prev[1]-b)*(1-t)**2+(next[1]-b)*t*t)])
      })
    }
  }
}

const paths=new Map<string,string>()
function squirclePath(width:number,height:number,radii:number[],cornerSmoothing:number,preserveSmoothing:boolean){
  if(cornerSmoothing>1)throw Error('Invalid corner smoothing')
  const key=[width,height,...radii,cornerSmoothing,+preserveSmoothing].join('/')
  const cached=paths.get(key)
  if(cached)return cached
  const [topLeftCornerRadius,topRightCornerRadius,bottomRightCornerRadius,bottomLeftCornerRadius]=radii
  const path=getSvgPath({width,height,topLeftCornerRadius,topRightCornerRadius,bottomRightCornerRadius,
    bottomLeftCornerRadius,cornerSmoothing,preserveSmoothing})
  if(!/^M[^<>]*[zZ]$/.test(path)||/NaN|Infinity|undefined/.test(path))throw Error('Invalid squircle contour')
  if(paths.size>=512)paths.delete(paths.keys().next().value!)
  paths.set(key,path)
  return path
}

export function resolveShape(shape:ShapeAsset,width:number,height:number,
  token:(path:string)=>number=path=>{throw Error('Unresolved shape token '+path)}){
  validateShape(shape)
  if(![width,height].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid shape bounds')
  const {generator:g,scale,parameters:p,vector}=shape
  const n=(key:string)=>{
    const raw=p[key],v=typeof raw==='string'?token(raw):raw
    if(!Number.isFinite(v)||v<0)throw Error('Invalid shape dimension '+key)
    return scale==='proportional'?Math.min(width,height)*v/100:v
  }
  const aspect=vector?vector.viewBox.width/vector.viewBox.height:1
  const fit=scale==='contain'?Math.min:Math.max
  const fixed=scale==='contain'||scale==='cover'
  const h=fixed?fit(width/aspect,height):height,w=fixed?h*aspect:width
  const x=(width-w)/2,y=(height-h)/2
  let radii:number[]|undefined
  let points:Point[]=[]
  let path:string|undefined
  if(g==='squircle'){
    path=squirclePath(w,h,corners.map(k=>n(k+'Radius')),n('cornerSmoothing'),p.preserveSmoothing==='on')
  }else if(g==='corners'){
    const r=corners.map(k=>p[k]==='sharp'?0:Math.min(n(k+'Radius'),w,h))
    const factor=Math.min(1,...r.map((a,i)=>(i%2?h:w)/(a+r[(i+1)%4])))
    const sizes=r.map(a=>a*factor)
    if(corners.every(k=>p[k]==='sharp'||p[k]==='convex'))radii=sizes
    for(let i=0;i<4;i++){
      const key=corners[i],a=sizes[i],cx=i===1||i===2?w:0,cy=i>1?h:0
      const dx=cx?-1:1,dy=cy?-1:1
      const count=a?(p[key]==='chamfer'?1:16):0
      for(let j=0;j<=count;j++){
        const angle=(i%2?1-j/(count||1):j/(count||1))*Math.PI/2
        const concave=p[key]==='concave'
        points.push([cx+dx*a*(concave?Math.sin(angle):1-Math.cos(angle)),cy+dy*a*(concave?Math.cos(angle):1-Math.sin(angle))])
      }
    }
  }else points=vector?vector.points.map(([a,b])=>[a*w,b*h]):polygonPoints(g,w,h,n,p)
  const layout={x:0,y:0,width,height},visual={x,y,width:w,height:h},safe=shape.content
  return {path,points:points.map(([a,b]):Point=>[a+x,b+y]),radii,layout,visual,interaction:layout,clip:layout,
    content:safe?{x:x+w*safe.x,y:y+h*safe.y,width:w*safe.width,height:h*safe.height}:undefined,
    morph:path?undefined:vector?.morph??(vector?undefined:g+':'+points.length)}
}
export type Contour=ReturnType<typeof resolveShape>
export function shapeStyle({radii,points,path}:Contour){
  if(path)return {clipPath:'path("'+path+'")'}
  return radii?{borderRadius:radii.map(v=>v+'px').join(' ')}:
    {clipPath:'polygon('+points.map(([x,y])=>x+'px '+y+'px').join(',')+')'}
}
