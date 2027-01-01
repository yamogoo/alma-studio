import {sourceContext,type AuthoringContext} from './authored'
import type {Document} from './types'
import * as web from './authoredWeb'
export * from './authoredWeb'

export function compileAuthoredWeb(doc:Document,p?:web.WebTransformations,context:AuthoringContext={},selected?:readonly string[]){
 return web.compileAuthoredWeb(doc,p,sourceContext(context),selected)
}
export function calculationDelivery(doc:Document,path:string,context:AuthoringContext={}){
 return web.calculationDelivery(doc,path,sourceContext(context))
}
