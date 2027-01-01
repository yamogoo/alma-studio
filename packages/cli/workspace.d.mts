export const manifestName:string
export interface Plan {manifest:string;files:Map<string,string>;stamp:string}
type Failpoint=(phase:'staged'|'renamed')=>void
export function planWorkspace(document:unknown):Plan
export function readWorkspace(root:string,options?:{external?:boolean;pending?:boolean;backup?:string}):{document:unknown;stamp:string;change:string;edited:boolean}
export function workspaceStamp(root:string):string
export function initializeWorkspace(root:string,document:unknown,failpoint?:Failpoint):string
export function recoverWorkspace(root:string):string
export function commitWorkspace(root:string,plan:Plan,expected:{stamp:string;change?:string},failpoint?:Failpoint):string

export function withWorkspaceWriter<T>(root:string,commit:()=>T):T
