import type {ValidationIssue,ThemeMode} from './domain';
import type {ContrastResult} from './contrast';
export type DiagnosticCategory='contrast'|'references'|'document'|'resolution'|'import'|'export'|'other';
export interface WorkspaceDiagnostic{id:string;severity:'error'|'warning'|'info';category:DiagnosticCategory;path:string;message:string;mode?:ThemeMode;details?:unknown;contrast?:ContrastResult;}
export function diagnosticInventory(issues:readonly ValidationIssue[],contrast:readonly ContrastResult[],_legacy:readonly unknown[]=[],external:readonly WorkspaceDiagnostic[]=[]):WorkspaceDiagnostic[]{
 const result:WorkspaceDiagnostic[]=issues.filter(issue=>!issue.id.startsWith('wcag-')).map(issue=>({...issue,category:/reference|alias|cycle|missing/i.test(issue.message)?'references':'resolution'}));
 for(const pair of contrast)if(pair.status==='fail'||pair.status==='unchecked')result.push({id:`wcag-${pair.id}-${pair.mode}`,severity:'warning',category:'contrast',path:pair.foreground,mode:pair.mode,message:pair.status==='fail'?`${pair.ratio?.toFixed(2)}:1 / ${pair.minimum}:1 against ${pair.background}`:`Not checked against ${pair.background}: ${pair.reason??'Missing proof'}`,contrast:pair,details:pair});
 const rank={error:0,warning:1,info:2};return[...result,...external].sort((a,b)=>rank[a.severity]-rank[b.severity]);
}
