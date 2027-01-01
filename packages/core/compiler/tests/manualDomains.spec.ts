import {it,expect} from 'vitest'
import type {TokenTypeId} from '@alma-tokens/core-tokens'
import {initialize,acceptTokens,reviewTokens,resolveAuthored,exportAuthored,readAuthoredDocument,authoringIndex,type TokenCommand} from '../src'

const px=(value:number)=>({unit:'px',value})
it('composes manual scales, P3 color, a single type style and motion without a preset',()=>{
 const p=initialize({starter:'blank'}).config
 const commands:TokenCommand[]=[]
 const group=(id:string,label:string,parent?:string)=>commands.push(parent?{action:'group',id,label,parent}:{action:'layer',id,label})
 const token=(parent:string,path:string,semanticType:TokenTypeId,value:unknown)=>commands.push({
  action:'token',parent,path,value,info:{id:'token/'+path,layer:'primitive',semanticType}
 })
 group('foundation','Сырьё')
 group('steps','Шаги','foundation')
 const scale=[['none',0],['touch',3],['rhythm',7],['body',12],['far',20]] as const
 for(const [key,n] of scale)token('steps','length.'+key,'spacing',px(n))
 group('ink','Интерфейс')
 group('evening','Ocean','ink')
 group('morning','Ocean','foundation')
 const color={colorSpace:'display-p3',components:[.7215,.091777,.3],alpha:.72}
 token('evening','blue.native','color',color)
 token('morning','blue.fade','opacity',.5)
 token('evening','blue.link','color','{blue.native}')
 token('evening','blue.end','color',{colorSpace:'srgb',components:[0,0,0]})
 token('evening','blue.gradient','gradient',[{color:'{blue.link}',position:0},{color:'{blue.end}',position:1}])
 token('evening','blue.sample','color',{$ref:'#/blue/gradient/$value/0/color'})
 group('type','Reading','ink')
 token('type','copy.stack','fontFamily',['Custom One','sans-serif'])
 token('type','copy.base','dimension',px(16))
 token('type','copy.ratio','number',1.5)
 token('type','copy.height','dimension',{op:'alma.multiply',version:1,args:[{token:'token/copy.base'},{token:'token/copy.ratio'}]})
 token('type','copy.tracking','letterSpacing',px(-.5))
 token('type','copy.body','typography',{fontFamily:'{copy.stack}',fontSize:'{copy.base}',fontWeight:400,letterSpacing:'{copy.tracking}',lineHeight:'{copy.ratio}'})
 group('movement','Движение')
 group('feedback','Feedback','movement')
 token('feedback','motion.short','duration',{unit:'ms',value:120})
 token('feedback','motion.fade','transition',{duration:'{motion.short}',delay:{unit:'s',value:0},timingFunction:[.25,0,.5,1]})
 const result=acceptTokens(p,reviewTokens(p,commands))
 const doc=result.authoredTokens
 const rows=resolveAuthored(doc).resolved
 expect(authoringIndex(result).layers).toEqual(['foundation','ink','movement'])
 expect(rows.size).toBe(19)
 expect(rows.get('copy.body')?.$value).toMatchObject({lineHeight:1.5,letterSpacing:px(-.5)})
 expect(rows.get('copy.height')?.$value).toEqual(px(24))
 expect(rows.get('blue.sample')?.$value).toEqual(color)
 expect(rows.get('motion.fade')?.$value).toMatchObject({duration:{value:120,unit:'ms'}})
 expect(scale.map(([id])=>rows.get('length.'+id)?.$value)).toEqual(scale.map(([,n])=>px(n)))
 const extended=JSON.parse(exportAuthored(doc,'alma').text)
 expect(readAuthoredDocument(extended)).toEqual(doc)
 const strict=JSON.parse(exportAuthored(doc,'strict').text)
 expect(strict.blue.native.$value).toEqual(color)
 const css=exportAuthored(doc,'css').text
 expect(css).toContain('--motion-short: 120ms')
 expect(css).toContain('--copy-height: 24px')
 expect(css).toContain('--copy-body-letter-spacing: -0.5px')
})
