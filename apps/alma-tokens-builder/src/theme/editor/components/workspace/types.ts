export interface ContextItem {id:string;label:string}
export interface PreviewSelection {path?:string;paths?:string[];entity?:string;label?:string;text?:string}
export interface WorkspaceEditor {preview?:PreviewSelection;navigation?:ContextItem[];selection?:string;navigate?:(id:string)=>void|Promise<void>;reveal?:(id:string,mode?:'light'|'dark')=>void|Promise<void>}
