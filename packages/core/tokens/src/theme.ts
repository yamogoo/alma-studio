/** Explicit column order. Disabled remains shared. */
export type ControlSteps = readonly [defaultStep:0, hover:number, pressed:number, focused:number, selected:number]
export type FieldSteps = readonly [defaultStep:0, hover:number, pressed:number, focused:number]
export type StateSteps = ControlSteps | FieldSteps
export type ClassicChannel = 'background'|'border'|'foreground'
export type ClassicState = 'default'|'hover'|'pressed'|'focused'|'selected'
export type ClassicPattern<T extends StateSteps=StateSteps> = Partial<Record<ClassicChannel,{tone?:T;alpha?:T}>>
export type ClassicPaint = `${string}.${number}` | `#${string}` | 'transparent'
export type Choice = ClassicPaint | {color:ClassicPaint; alpha?:number}
interface Row<T extends StateSteps> extends Partial<Record<ClassicChannel,
  Partial<Record<T extends FieldSteps?Exclude<ClassicState,'selected'>:ClassicState,Choice>>>> {
  statePattern?:ClassicPattern<T>
}
interface Intent<T extends StateSteps> extends Partial<Record<'solid'|'outline'|'transparent'|'subtle',Row<T>>> {
  statePattern?:ClassicPattern<T>
}
interface Owner<T extends StateSteps> extends Partial<Record<
  'action'|'neutral'|'accent'|'danger'|'warning'|'info'|'inverse'|'success'|'item'|'panel',Intent<T>>> {
  statePattern?:ClassicPattern<T>
  [intent:string]:Intent<T>|ClassicPattern<T>|undefined
}

type Feedback = 'error'|'warning'|'info'|'success'
type Cell = {light:string;dark:string;opacityRef?:string}
type Cells = Partial<Record<Exclude<ClassicState,'selected'>,Cell>>
type Part<C extends ClassicChannel> = {
  source?:'shared'|'local'|'off'|(C extends 'border'?'fill':never)
  channel?:C
  local?:Cells
  overrides?:Cells
  shifts?:Partial<Record<'hover'|'pressed'|'focused',number>>
}
type Parts = {fill?:Part<'background'>;value?:Part<'foreground'>;message?:Part<'foreground'>;boundary?:Part<'border'>}
export type ClassicInput = {
  intents?:Record<string,string>
  assignments?:Record<string,Record<string,Partial<Record<Feedback,Parts|'shared'|'off'>>>>
}
type InteractionPaint = Partial<Record<Exclude<ClassicState,'selected'>,ClassicPaint>>
type Validation = Partial<Record<Feedback,Partial<Record<ClassicChannel,InteractionPaint>>>>
export type PublicPaint = string | {path:string;alpha?:number}
export interface ThemeScope {
  tokens?:Record<string,PublicPaint>
  statePattern?:ClassicPattern
  archetype?:{control?:Owner<ControlSteps>;input?:Owner<FieldSteps>;item?:Owner<ControlSteps>;card?:Owner<ControlSteps>}
  meta?:{color?:{
    ref?:Record<string,`#${string}`>
    roles?:Record<string,{baseColor:`ref.${string}`}>
    patterns?:{validation?:Validation}
  }}
}
export interface ChannelLayer {
  id:string
  source:{kind:'base'}|{kind:'color';token:string}|{kind:'gradient';presetId:string}
  hidden?:boolean
  opacityRef?:string
}
export interface ChannelPaint {
  channel:'background'|'foreground'|'border'
  layers:ChannelLayer[]
}
export interface ButtonPaint extends ChannelPaint {
  appearance:string
  when:{intent:string;treatment:string;state:string;prominence?:string}
}
export interface ClassicTheme extends ThemeScope {
  calculations?:Record<string,{
    id:string
    kind:'dimension'|'number'|'duration'|'color'|'sizing'|'spacing'|'borderRadius'|'borderWidth'|'opacity'|'lineHeight'|'letterSpacing'|'fontSize'
    value:import('./functions.js').CalculationSource
  }>
  name?:string
  preset?:'alma-default'
  prefix?:string
  modes?:Partial<Record<'light'|'dark',ThemeScope>>
  recipes?:{input?:ClassicInput;button?:ButtonPaint[]}
}

/** Serializable data only. Validation and palette generation belong to the build. */
export function defineTheme<const T extends ClassicTheme>(source:T):T {return source}
