import {it,expect} from 'vitest'
import {zipSync,strToU8} from 'fflate'
import {inspectAnimation,importAnimation,playbackRange} from '../src/editor/animationAssets'
import {collectAssets} from '../src/editor/moduleAssets'
import {defaultConfig} from '../src/editor/domain'
const json={v:'5.7.4',fr:24,w:32,h:32,ip:0,op:48,layers:[],markers:[{cm:'pulse',tm:8,dr:12}]}
const bytes=(value:unknown)=>strToU8(JSON.stringify(value))
it('inspects multi-clip dotLottie and resolves normalized frames without clock direction',()=>{
 const archive=zipSync({'manifest.json':bytes({version:'2',animations:[{id:'a'},{id:'b'}],themes:[{id:'night'}]}),
  'a/a.json':bytes(json),'a/b.json':bytes({...json,w:64}),'t/night.json':bytes({rules:[]})})
 const asset=importAnimation('Pulse.lottie',archive)
 const range=playbackRange(asset,{animation:'b',theme:'night',segment:{marker:'pulse'}})
 expect([range.clip.width,range.frame(0),range.frame(.5),range.frame(1)]).toEqual([64,8,13.5,19])
 expect(()=>playbackRange(asset,{animation:'c'})).toThrow()
 expect(()=>playbackRange(asset,{theme:'invalid'})).toThrow()
 expect(()=>playbackRange(asset,{segment:{marker:'missing'}})).toThrow()
 expect(()=>playbackRange(asset,{segment:{start:3,end:48}})).toThrow()
 expect(inspectAnimation(asset)).toBe(inspectAnimation(asset))
})
it('rejects unsafe inputs before player creation',()=>{
 for(const data of [{},null,{...json,fr:0},{...json,assets:[{p:'file:x'}]},{...json,layers:[{ty:4,x:'expression'}]},{...json,assets:[{id:'a',layers:[{ty:0,refId:'a'}]}]}])
  expect(()=>importAnimation('a.json',bytes(data))).toThrow()
 for(const data of [bytes(json),new Uint8Array(4200000),zipSync({'../a.json':bytes(json)}),zipSync({'manifest.json':new Uint8Array(4300000)})])
   expect(()=>importAnimation('a.lottie',data)).toThrow()
})
it('tracks only required resources',()=>{
 const config=defaultConfig(),graph:Record<string,string[]>={}
 const one=importAnimation('Pulse.json',bytes(json))
 config.assetFiles={images:{},datasets:{},folders:['animations'],animations:{'animation-a':one,'animation-b':one}}
 expect(collectAssets(config,graph,[{consumer:'owner',ref:'assets://animation-a'}]).resources.map(a=>a.id)).toEqual(['assets://animation-a'])
 expect(graph['assets://animation-a']).toEqual(['runtime:dotlottie'])
})
