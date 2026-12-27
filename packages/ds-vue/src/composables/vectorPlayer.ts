import {DotLottie} from '@lottiefiles/dotlottie-web'
import wasm from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url'
import {inspectAnimation,type AnimationAsset} from '@alma-tokens/compiler/editor/animationAssets'
DotLottie.setWasmUrl(wasm)
export function createPlayer(canvas:HTMLCanvasElement,asset:AnimationAsset,animationId?:string){
 const {data}=inspectAnimation(asset)
 return new DotLottie({canvas,data:typeof data==='string'?data:data.slice().buffer as ArrayBuffer,animationId,
   autoplay:false,renderConfig:{autoResize:true,freezeOnOffscreen:false}})
}
