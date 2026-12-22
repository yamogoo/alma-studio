import type { TransitionProfile } from './projectInteraction';
export interface RuntimeModel {
 transition:TransitionProfile; palettes:Record<string,Record<string,string>>;
 initialTheme?:string; hover:string[]; minimum?:number; followSystem?:boolean;
}
export function mountProject(root:HTMLElement,model:RuntimeModel,onFrame?:(fraction:number)=>void):{
 seek(from:string,to:string,fraction:number):void; play():void; pause():void;
 switchTheme(name:string,instant?:boolean):void; readonly progress:number; dispose():void;
};
