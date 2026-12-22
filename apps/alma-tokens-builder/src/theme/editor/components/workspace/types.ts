import type { ResolvedSpecimen, SpecimenContext } from '../../workbench/resolveSpecimen';

export interface ContextItem {id:string;label:string}
export interface PreviewSelection {
  extensionId?: string;
  path?:string;paths?:string[];entity?:string;label?:string;text?:string;
  specimen?: Pick<ResolvedSpecimen, 'dependencies' | 'state' | 'recipeColor' | 'recipeGeometry'>;
  density?: SpecimenContext['density'];
  platform?: SpecimenContext['platform'];
}
export interface BreadcrumbMenu {
  label: string;
  value: string;
  items: { value: string; label: string }[];
  select: (value: string) => void;
}
export interface WorkspaceEditor {itemCount?:number;preview?:PreviewSelection;navigation?:ContextItem[];selection?:string;navigate?:(id:string)=>void|Promise<void>;reveal?:(id:string,mode?:'light'|'dark')=>void|Promise<void>}
