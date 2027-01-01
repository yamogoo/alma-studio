import {makeAuthoredToken} from './authored'
import {setCalculationPattern} from './patterns'
import {withWebProfile} from './transformations'
import type {Calculation} from '../functions'

/** Opt-in documentation fixture. Does not select or modify project tokens. */
export function radiusExample(){
 const token=(id:string,value:unknown,semanticType:'dimension'|'number'|'borderRadius'='dimension')=>
  makeAuthoredToken({id,semanticType,layer:'primitive'},value)
 const px=(value:number)=>({unit:'px',value})
 const input=(token:string)=>({token})
 const call=(op:string,...args:Calculation[]):Calculation=>({op:'alma.'+op,version:1,args})
 const base=input('base'),scale=input('scale')
 return withWebProfile(setCalculationPattern({
  radius:{base:token('base',px(8)),scale:token('scale',1,'number'),nestingFactor:token('factor',.5,'number')},
  panel:{inset:token('inset',px(12)),radius:token('panel',{pattern:'nested',arguments:{base,inset:input('inset'),factor:input('factor'),scale}},'borderRadius')},
  control:{radius:token('control',call('multiply',base,scale),'borderRadius')},
  button:{radius:token('button','{control.radius}','borderRadius')},
  input:{radius:token('input','{control.radius}','borderRadius')},
  select:{radius:token('select','{control.radius}','borderRadius')},
  unrelated:token('extra',call('multiply',input('spacing'),2)),spacing:token('spacing',px(6))
 },'nested',{
  id:'nested',name:'Panel radius',result:'borderRadius',
  parameters:[{id:'base',name:'Base',kind:'dimension'},{id:'inset',name:'Inset',kind:'dimension'},
    {id:'factor',name:'Nesting factor',kind:'number'},{id:'scale',name:'Scale',kind:'number'}],
  body:call('multiply',call('add',{parameter:'base'},call('multiply',{parameter:'inset'},{parameter:'factor'})),{parameter:'scale'})
 }),{mode:'hybrid',runtimeTokens:['base','scale'],name:'kebab'})
}
