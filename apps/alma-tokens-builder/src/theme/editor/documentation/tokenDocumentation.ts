import {BACKGROUND_EFFECT_OWNERS,backgroundEffectCssName} from '../backgroundEffects';
import {SEMANTIC_AXES,semanticAxes} from '../../semanticPath';
import {contractMetadata,foundationMetadata} from '../dtcg/registry';
import {publicName,publicColorChannel,segment} from '../dtcg/naming';
import {cssName} from '../dtcg/css';
import {dsPrefix} from '@alma-tokens/tokens/prefix';
import type {ApiRow,ReferenceDocumentation} from './types';
import {describeColorRole} from '../colorRole';

const appearanceDescriptions:Record<string,string>={
  surface:'Surface is the core semantic model for styling interactive surfaces in Alma. Three independent facets define the visual appearance.',
  canvas:'Canvas defines the outer background of the application or work area. It provides the visual context for the page and its content.',
  page:'Page defines the primary content background within the canvas. Content surfaces are calibrated in relation to this background.',
  view:'View defines the appearance of a region used to organize and present application content.',
  sidebar:'Sidebar defines the appearance of a side region used for navigation or supporting information.',
  panel:'Panel defines the background and boundary of a contained application region.',
  card:'Card defines the visual treatment of grouped content, including the background, foreground and border roles declared for its available variants.',
  modal:'Modal defines the appearance of a focused overlay surface and its content.',
  popover:'Popover defines the appearance of contextual floating surfaces, including the declared polarity variants.',
  tooltip:'Tooltip defines the colors of a small contextual information surface.',
  message:'Message defines colors that communicate semantic feedback and contextual information.',
  text:'Text defines foreground roles for typographic content, establishing emphasis, semantic intent and readability.',
  icon:'Icon defines foreground colors for graphical symbols and their semantic roles.',
  thumbnail:'Thumbnail defines the visual presentation of small image or resource previews.',
  separator:'Separator defines the color of dividing lines between content regions.',
  track:'Track defines the appearance of a rail or background against which a value or position is displayed.',
  thumb:'Thumb defines the appearance of the movable indicator within a track-based control.',
  indicator:'Indicator defines appearance roles for compact status and position indicators.',
  highlight:'Highlight defines colors used to call attention to a region or range of content.',
  caret:'Caret defines the foreground color of the text insertion indicator.',
  overlay:'Overlay defines the translucent backdrop used behind focused or layered content.',
  elevation:'Elevation defines shadow colors for Low, Medium and High depth. The corresponding depth tokens reference the active Foundation elevation scale.',
  accessibility:'Accessibility defines appearance roles for visible accessibility indicators, including the focus ring.',
  scrollbar:'Scrollbar defines the appearance of scrolling tracks and thumbs.',
};
const geometryDescriptions:Record<string,string>={
  view:'View geometry defines the inset and gap relationships used to arrange content within an application region.',
  card:'Card geometry defines the padding and corner radius of grouped content at the declared sizes and densities.',
  control:'Control geometry defines shared dimensions, minimum height and width, padding, gap and radius for interactive controls.',
  item:'Item geometry defines the dimensions and spacing of selectable or repeated content rows.',
  icon:'Icon geometry defines glyph sizes and the geometry roles used for graphical indicators.',
  thumbnail:'Thumbnail geometry defines dimensions and corner treatment for compact content previews.',
  indicator:'Indicator geometry defines dimensions and shape for small status or position markers.',
  track:'Track geometry defines dimensions and shape for the rail of a value control or progress display.',
  thumb:'Thumb geometry defines the dimensions and shape of a movable control indicator.',
  scrollbar:'Scrollbar geometry defines the dimensions of scrolling affordances.',
  separator:'Separator geometry defines the thickness of dividing lines.',
  accessibility:'Accessibility geometry defines dimensions used to make interaction and focus indicators visible.',
  elevation:'Elevation depth is inherited from the Foundation elevation scale for Low, Medium and High.',
};
const neutralInverseDescription = 'Uses the Neutral palette with reversed polarity for contrasting surfaces and their content.';
const facetDescriptions:Record<string,string>={
  intent:'The semantic purpose communicated by the appearance.',
  treatment:'The visual treatment of the surface. Solid, subtle and transparent use their own color and opacity relationships.',
  prominence:'The degree of visual emphasis. Low is the base level, and Medium and High are derived with configurable tone offsets.',
  state:'The interaction state used to resolve the appearance. Default, hover, pressed, focused, selected and disabled are declared where applicable.',
  polarity:'The polarity of the appearance relative to its surrounding surface.',
  mode:'A named appearance mode declared for the owner.',
  size:'The supported size tier of the geometry relationship.',
  density:'The density context for the declared geometry.',
  role:'A named role or relationship within the owner.',
  channel:'The final public color channel. Background uses bg, foreground uses fg, and border and icon retain their names.',
  property:'The dimension or geometry property supplied by a declared token.',
};
const humanize=(value:string)=>value.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,char=>char.toUpperCase());
const union=(values:Iterable<string>)=>[...values].map(value=>JSON.stringify(value)).join(' | ');

/** Describe only the facets and relationships that actually exist in the current token inventory. */
export function ownerDocumentation(root:string,paths:readonly string[],kind:'appearance'|'geometry'):ReferenceDocumentation {
  const owner=root.split('/').at(-1)!;
  const description=(kind==='appearance'?appearanceDescriptions:geometryDescriptions)[owner]??`${humanize(owner)} defines the declared ${kind} relationships for this semantic owner.`;
  const title=humanize(owner);
  const isSurface=owner==='surface'&&kind==='appearance';
  const values=new Map<string,Set<string>>();
  const record=(facet:string,value:string)=>{const group=values.get(facet)??new Set<string>();group.add(value);values.set(facet,group);};
  const patterns=new Set<string>();
  for(const path of paths){
    if(!path.startsWith(root+'/'))continue;
    const suffix=path.slice(root.length+1).split('/');
    const axes=semanticAxes(path);
    for(const axis of SEMANTIC_AXES)if(axes[axis])record(axis,kind==='appearance'?segment(axes[axis]!,path):axes[axis]!);
    const metadata=contractMetadata(path.replace(/^theme\/[^/]+\//,'theme/default/'),kind==='appearance'?'color':'sizing',{products:[]});
    const channel=kind==='appearance'?publicColorChannel(metadata.property):undefined;
    const namedParts:string[]=[];

    for(let index=0;index<suffix.length;index++){
      const part=suffix[index]!;
      if(SEMANTIC_AXES.includes(part as typeof SEMANTIC_AXES[number])&&index<suffix.length-1){index++;}
      else if(index===suffix.length-1){if(kind==='geometry')record('property',part);}
      else{namedParts.push(part);}
    }
    const roles=kind==='appearance'?metadata.semanticRole??[]:namedParts;
    if(roles.length)record('role',(kind==='appearance'?roles.map(role=>segment(role,path)):roles).join('/'));
    if(channel)record('channel',channel);
    for(const facet of ['intent','treatment','prominence','state','polarity','mode','size'] as const)if(metadata[facet])metadata[facet]=`apifacet${facet}`;
    if(kind==='geometry')metadata.property='apifacetproperty';
    const publicPattern=cssName(publicName(metadata,{prefix:dsPrefix})).replace(/apifacet([a-z]+)/g,'<$1>');
    patterns.add(channel&&publicPattern.endsWith(`-${channel}`)?`${publicPattern.slice(0,-channel.length)}<channel>`:publicPattern);
  }
  const facetOrder=kind==='appearance'?['role','intent','treatment','prominence','state','polarity','mode','size','density','channel']:['intent','treatment','prominence','state','polarity','mode','size','density','role','property'];
  const rows:ApiRow[]=facetOrder.filter(facet=>values.has(facet)).map(facet=>({name:humanize(facet),type:union(values.get(facet)!),description:isSurface&&facet==='intent'?facetDescriptions[facet]+' Neutral inverse: '+neutralInverseDescription:facetDescriptions[facet],...(isSurface&&facet==='prominence'?{default:'"low"'}:{})}));
  const syntax=[...patterns];
  if(kind==='appearance'){
    const effects=BACKGROUND_EFFECT_OWNERS.filter(key=>key===owner||key.startsWith(owner+'/'));
    if(effects.length){
      syntax.push(...effects.map(key=>backgroundEffectCssName(key)));
      rows.push({name:'Effect',type:'"blur"',description:'Background backdrop blur radius, set independently for each appearance using a Foundation blur reference. Select None to disable the filter.'});
    }
  }
  return {title,description,details:isSurface?['Intent — the semantic purpose.','Treatment — the visual treatment (Solid, Subtle, Transparent).','Prominence — the level of visual emphasis (Low, Medium, High).']:undefined,
    syntax:syntax.length?syntax:undefined,sections:[{column:'Facet',rows}]};
}

const foundationDescriptions:Record<string,string>={
  spacing:'Spacing defines the primitive distances used for gaps, padding and insets.',
  blur:'Blur sets the three backdrop filter radii independently of component sizing.',
  sizing:'Sizing defines reusable primitive dimensions for interface elements.',
  radius:'Radius defines the primitive corner rounding scale for geometric relationships.',
  roundness:'Roundness defines the corner shape calibration used by interface elements.',
  strokeWidth:'Stroke width defines the thickness scale for outlines, borders and separators.',
  stroke:'Stroke defines the primitive dimensions for line and border treatments.',
  elevation:'Elevation defines the primitive depth calibration for visual layering.',
  zIndex:'Z-index defines the order of overlapping interface layers.',
  breakpoint:'Breakpoints define the viewport thresholds used by responsive layouts.',
  container:'Containers define the available width thresholds for responsive content regions.',
  opacity:'Opacity defines the primitive transparency ratios used by color compositions and state relationships.',
  motionDuration:'Motion duration defines the time scale used for interface transitions.',
  motion:'Motion defines primitive timing and movement calibration.',
  'window-width':'Width classes define the available responsive width thresholds.',
  'window-height':'Height classes define the available responsive height thresholds.',
};
export function foundationDocumentation(id:string,title:string,items:readonly {name:string;value:number;kind?:string}[],unit:string):ReferenceDocumentation {
  const families=new Map<string,Set<string>>();
  for(const item of items){const segments=item.name.split('/'),step=segments.pop()!,family=segments.join('/');const values=families.get(family)??new Set<string>();values.add(step);families.set(family,values);}
  return {title,description:foundationDescriptions[id]??`${title} defines a Foundation calibration scale used by semantic relationships.`,syntax:[...families.keys()].map(family=>{
    const sample=items.find(item=>item.name.startsWith(family+'/'))!;
    const kind=sample.kind??family.split('/')[0]!;
    const {metadata}=foundationMetadata(sample.name,kind);
    const roles=metadata.semanticRole??[];
    metadata.semanticRole=[...roles.slice(0,-1),'apifacetstep'];
    return cssName(publicName(metadata,{prefix:dsPrefix})).replace('apifacetstep','<step>');
  }),sections:[{column:'Facet',rows:[...families].map(([family,steps])=>({name:family,type:union(steps),description:`Declared steps of this Foundation scale. Values use ${unit||'unitless numbers'}.`,example:items.find(item=>item.name.startsWith(family+'/'))?.name}))}]};
}

const typographyDescriptions:Record<string,string>={display:'Display typography gives large, prominent text a distinct hierarchy.',heading:'Heading typography establishes the hierarchy of page and section headings.',title:'Title typography identifies grouped content and interface regions.',subhead:'Subhead typography introduces sections and groups with widely spaced, typically uppercase text.',label:'Label typography identifies controls, fields and concise interface actions.',body:'Body typography supports comfortable reading of continuous and supporting content.',caption:'Caption typography presents secondary information and annotations.',code:'Code typography presents source code and technical values with its own font calibration.'};
export function typographyDocumentation(role:string,title:string,ids:readonly string[]):ReferenceDocumentation {
  return {title,description:typographyDescriptions[role]??`${title} typography defines calibrated text styles for the declared semantic role.`,syntax:ids.length?['fontfamily','fontsize','fontweight','lineheight','letterspacing'].map(property=>`--${dsPrefix}-typography-${role.toLowerCase()}-<size>-${property}`):[],sections:[{column:'Facet',rows:[{name:'Style',type:union(ids),description:'The generated typography style identities within this role.'},{name:'Font family',type:'string',description:'The resolved font family used by a style.'},{name:'Font size',type:'dimension',description:'The calibrated size of the text.'},{name:'Font weight',type:'number',description:'The font weight used by the style.'},{name:'Line height',type:'dimension',description:'The height allocated to each line of text.'},{name:'Letter spacing',type:'dimension',description:'The spacing adjustment between characters.'}]}]};
}


export function colorDocumentation(primitiveFamilies:readonly string[],roleFamilies:readonly string[]):ReferenceDocumentation {
  return {
    title: 'Colors',
    description: 'Colors define primitive tonal palettes and semantic color roles. Theme appearance references these palettes, allowing the same semantic identities to resolve across different appearances.',
    details: [
      ...roleFamilies.map(role => `${humanize(role)} — ${describeColorRole(role)}`),
      `Neutral inverse (Surface intent) — ${neutralInverseDescription}`,
    ],
    syntax: [`--${dsPrefix}-color-palette-<palette>-<step>`, `--${dsPrefix}-color-role-<role>-<step>`],
    sections: [{column:'Facet',rows:[
      {name:'Palette',type:union(primitiveFamilies),description:'Generated primitive palette families.'},
      {name:'Role',type:union(roleFamilies),description:'Semantic color roles bound to the generated palettes.'},
      {name:'Step',type:'number',description:'A declared tone step within the selected palette.'},
    ]}],
  };
}
