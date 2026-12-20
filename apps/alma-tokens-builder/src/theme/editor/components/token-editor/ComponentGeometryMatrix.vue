<template>
  <section class="component-geometry-matrix">
    <template v-if="layout==='table'">
      <div class="geometry-matrix-controls">
        <TokenAxisSlice v-model="slice" :paths="ownerTokens.map(token=>token.id)" :exclude="['size','density']" label="Geometry slice"/>
        <Field v-if="matrix.sizes.length>1" label="Size" class="geometry-size-field">
          <SegmentedControl v-model="focusedSize" :items="sizeOptions" label="Focus a geometry size" size="md"/>
        </Field>
        <details class="geometry-actions">
          <summary aria-label="Geometry calibration actions" title="Geometry calibration actions">⋯</summary>
          <div>
            <AxisReferenceAction :target-path="ownerPrefix"/>
            <Button size="sm" intent="action" treatment="transparent" @click="resetAxis()">Reset {{densityLabel}} calibration</Button>
          </div>
        </details>
      </div>
      <p v-if="owner==='view'" class="matrix-context">View calibration is shared across densities.</p>
      <div class="matrix-scroll">
        <table class="token-matrix geometry-table" :class="{'geometry-focused-size':focusedSize!=='all'}" :style="{'--geometry-size-count':visibleSizes.length}" :aria-label="`${humanize(owner)} geometry · ${densityLabel}`">
          <thead><tr>
            <th scope="col">Property</th>
            <th v-for="size in visibleSizes" :key="size" scope="col">
              <div class="geometry-column-heading">
                {{sizeLabel(size)}}
                <details class="geometry-size-actions"><summary :aria-label="`Actions for ${size}`">⋯</summary>
                  <AxisReferenceAction v-if="sizeBranch(size)" :target-path="sizeBranch(size)"/>
                  <Button size="sm" intent="action" treatment="transparent" @click="resetAxis(size)">Reset {{size}}</Button>
                </details>
              </div>
            </th>
          </tr></thead>
          <tbody><tr v-for="row in visibleRows" :key="row.id">
            <th scope="row"><span :title="propertyHints[row.property]">{{humanize(row.property)}}</span></th>
            <td v-if="row.conflicts.length" :colspan="visibleSizes.length">Choose an axis above to edit these properties.</td>
            <template v-else><td v-for="size in visibleSizes" :key="size" :data-geometry-cell="row.cells[size]?.id" :data-size="size" @focusin="activate(row.cells[size]?.id)" @click="activate(row.cells[size]?.id)">
              <template v-if="row.cells[size]">
                <ReferenceTokenCell v-bind="cellProps(row.cells[size],density)" :label="`${owner} ${size} ${row.property} reference`" @update:model-value="write(row.cells[size],density,$event)" @reset="reset(row.cells[size],density)"/>
                <Button size="sm" intent="action" treatment="transparent" class="matrix-inspect" :aria-label="`Inspect ${owner} ${size} ${row.property}`" title="Inspect token dependencies" @click="inspect(row.cells[size].id,density)">⋯</Button>
              </template>
              <span v-else>Not declared</span>
            </td></template>
          </tr></tbody>
        </table>
      </div>
      <p v-if="!visibleRows.length" class="matrix-empty">No geometry properties match this selection.</p>
    </template>
    <template v-else>
      <div v-if="treeGroup" class="variable-group-actions"><span :title="treeGroup">{{treeGroup.split('/').join(' / ')}}</span><div><AxisReferenceAction :target-path="treeGroup"/></div></div>
      <div class="geometry-tree-scroll" :style="{'--geometry-columns':visibleDensities.length}">
        <div class="geometry-tree-grid" :class="{'is-comparison':visibleDensities.length>1}">
          <div class="token-comparison-head geometry-tree-head" :class="{'is-focus':visibleDensities.length===1}"><span>Name</span><span v-for="mode in visibleDensities" :key="mode">{{humanize(mode)}}</span><span/></div>
          <TokenTreeTable :scroll-target="scrollTarget" :measurement-key="visibleDensities.length" :nodes="treeNodes" :selected="selected" grouped :searching="!!query||filter!=='all'" @activate="activate">
            <template #actions="{node}"><AxisReferenceAction :target-path="node.id"/></template>
            <template #leaf="{node}">
              <TokenRow v-if="node.token" :key="node.id" :path="node.id" :name="node.label" type="dimension" compact :value-columns="visibleDensities" :resolved="catalog.resolved(node.id,density)" @inspect="inspect(node.id,density)">
                <template #cell="{mode}">
                  <ReferenceTokenCell v-bind="cellProps(node.token,mode as GeometryDensity)" :label="`${mode} reference for ${node.id}`" @update:model-value="write(node.token,mode as GeometryDensity,$event)" @reset="reset(node.token,mode as GeometryDensity)"/>
                </template>
              </TokenRow>
            </template>
          </TokenTreeTable>
        </div>
      </div>
    </template>
    <DependencyInspector v-if="inspected" :path="inspected.path" :mode="inspected.mode" :parent-mapping="tokenByPath.get(inspected.path)?profileReference(tokenByPath.get(inspected.path)!,inspected.mode):undefined" @close="inspected=undefined"/>
  </section>
</template>
<script setup lang="ts">
import {Button,Field,SegmentedControl} from '@alma-tokens/ds-vue';
import {computed,ref,watch} from 'vue';
import ReferenceTokenCell from './ReferenceTokenCell.vue';
import DependencyInspector from './DependencyInspector.vue';
import TokenAxisSlice from './TokenAxisSlice.vue';
import TokenTreeTable from './TokenTreeTable.vue';
import TokenRow from './TokenRow.vue';
import AxisReferenceAction from '../AxisReferenceAction.vue';
import {useThemeBuilderStore} from '../../store';
import {useTokenAuthoring} from '../../use-token-authoring';
import {geometryMatrix} from '../../token-matrix';
import {buildAxisTree} from '../../axis-tree';
import {filterTokenItems,formatTokenValue,type TokenFilter,type EditorValueStatus} from '../../token-authoring';
import {writeGeometryReference,resetGeometryReference,geometryCalibration,viewGeometryField,type GeometryDensity} from '../../geometry-authoring';
import {defaultThemeDimensions} from '../../domain';
import {ELEVATION_DEPTH_REFERENCES} from '../../elevation';
import {createThemeAxes} from '../../theme-axes';
import {defaultCardGeometry} from '../../card-geometry';
import {defaultCompositionConfig} from '../../composition';
import {geometryModelPath,semanticAxes} from '../../../semantic-path';
import type {ComponentToken} from '../../token-architecture';

const props=withDefaults(defineProps<{owner:string;filter?:TokenFilter;query?:string;layout?:'table'|'tree';treeGroup?:string;compare?:boolean;selected?:string;scrollTarget?:HTMLElement|null}>(),{layout:'table',treeGroup:'',filter:'all'});
const emit=defineEmits<{selection:[path:string|undefined]}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const slice=ref<Record<string,string>>({}),focusedSize=ref('all'),inspected=ref<{path:string;mode:GeometryDensity}>();
const prefix='component/default/archetypes/';
const ownerPrefix=computed(()=>prefix+props.owner);
const density=computed(()=>store.config.axes!.selection.density);
const allTokens=computed(()=>store.generated.components.filter(token=>token.id.startsWith(prefix)));
const ownerTokens=computed(()=>allTokens.value.filter(token=>token.id.startsWith(ownerPrefix.value+'/')));
const tokenByPath=computed(()=>new Map(allTokens.value.map(token=>[token.id,token])));
const matrix=computed(()=>geometryMatrix(ownerTokens.value,props.owner,slice.value));
const visibleSizes=computed(()=>focusedSize.value==='all'||!matrix.value.sizes.includes(focusedSize.value)?matrix.value.sizes:[focusedSize.value]);
const visibleDensities=computed<GeometryDensity[]>(()=>props.compare?['default','compact','comfortable']:[density.value]);
const defaults=computed(()=>createThemeAxes(defaultThemeDimensions(store.config.foundations.profile)).density);
const cardDefaults=computed(()=>defaultCardGeometry(store.config));
const viewDefaults=computed(()=>defaultCompositionConfig(store.config).view);
const densityLabel=computed(()=>humanize(density.value));
const humanize=(text:string)=>text.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('/',' / ').replace(/^./,part=>part.toUpperCase());
const propertyHints:Record<string,string>={height:'Visible height',minHeight:'Minimum visible height',paddingInline:'Left / right',paddingBlock:'Top / bottom',gap:'Between children',radius:'Corner radius'};
const sizeLabel=(size:string)=>size==='value'?'Value':size==='none'?'None':size.toUpperCase();
const sizeOptions=computed(()=>[{value:'all',label:'All'},...matrix.value.sizes.map(size=>({value:size,label:`${sizeLabel(size)} · ${sizeSummary(size)}`}))]);
function sizeSummary(size:string){
  const parts=matrix.value.rows.filter(row=>!row.conflicts.length&&row.cells[size]);
  for(const property of ['height','size','paddingInline','minMainAxisSize','thickness','radius','inset','gap']){
    const row=parts.find(row=>row.property===property);
    if(row)return formatTokenValue(catalog.resolved(row.cells[size].id,density.value),'px');
  }
  return `${parts.length} properties`;
}
function profileReference(token:ComponentToken,mode:GeometryDensity):string|undefined{
  const view=viewGeometryField(token.id);
  if(view)return viewDefaults.value[view.kind][view.size];
  const keys=geometryModelPath(token.id.slice(prefix.length)).split('/');
  if(keys[0]==='elevation'&&keys[1] in ELEVATION_DEPTH_REFERENCES)return ELEVATION_DEPTH_REFERENCES[keys[1] as keyof typeof ELEVATION_DEPTH_REFERENCES];
  const card=keys[0]==='card';
  let value:unknown=card?cardDefaults.value.density[mode]:defaults.value[mode];
  for(const key of card?keys.slice(1):keys){if(!value||typeof value!=='object')return;value=(value as Record<string,unknown>)[key];}
  return typeof value==='string'?value:undefined;
}
const hasRecord=(token:ComponentToken)=>store.config.components.overrides.some(record=>record.id===token.id);
const reference=(token:ComponentToken,mode:GeometryDensity)=>token.density?.[mode]??token.reference??'';
const editable=(token:ComponentToken,mode:GeometryDensity)=>hasRecord(token)||!!geometryCalibration(store.config,token.id,mode);
function modified(token:ComponentToken,mode:GeometryDensity){
  const calibration=geometryCalibration(store.config,token.id,mode);
  return hasRecord(token)||!!calibration&&calibration.reference!==profileReference(token,mode);
}
function status(token:ComponentToken,mode:GeometryDensity):EditorValueStatus{
  return catalog.resolved(token.id,mode)===undefined?'invalid':hasRecord(token)?store.config.components.overrides.find(record=>record.id===token.id)?.origin==='inherited'?'inherited':'overridden':modified(token,mode)?'overridden':'reference';
}
function matches(token:ComponentToken,label:string,mode:GeometryDensity){
  return !!filterTokenItems([{path:token.id,label,statuses:[status(token,mode)],modified:modified(token,mode),referenced:!!reference(token,mode)}],props.query??'',props.filter).length;
}
const visibleRows=computed(()=>matrix.value.rows.filter(row=>Object.values(row.cells).some(token=>matches(token,humanize(row.property),density.value))));
const treeNodes=computed(()=>buildAxisTree(allTokens.value.filter(token=>(!props.treeGroup||token.id.startsWith(props.treeGroup+'/'))&&visibleDensities.value.some(mode=>matches(token,token.id.split('/').at(-1)!,mode))),token=>token.id));
function options(token:ComponentToken){
  const property=token.id.split('/').at(-1)!;
  const kind=property==='depth'?'elevation':['height','minHeight','size','innerSize','crossAxisSize','minMainAxisSize','thickness'].includes(property)?'sizing':property==='radius'?'radius':property==='borderWidth'?'strokeWidth':'spacing';
  return store.generated.foundations.filter(token=>token.kind===kind).map(token=>({value:token.name,label:token.name}));
}
function cellProps(token:ComponentToken,mode:GeometryDensity){
  const canEdit=editable(token,mode);
  return {modelValue:reference(token,mode)||'Direct value',candidates:()=>catalog.candidates(options(token),'dimension',mode,token.id),type:'dimension' as const,mode,unit:'px',resolved:catalog.resolved(token.id,mode),status:status(token,mode),readonly:!canEdit,resettable:canEdit&&modified(token,mode)&&!!profileReference(token,mode),resetLabel:'Reset'};
}
function write(token:ComponentToken,mode:GeometryDensity,value:string){
  if(!editable(token,mode)||!options(token).some(option=>option.value===value)||catalog.problem(token.id,value,mode))return;
  store.editTokens(()=>writeGeometryReference(store.config,token,mode,value));
}
function reset(token:ComponentToken,mode:GeometryDensity){const fallback=profileReference(token,mode);if(fallback)store.editTokens(()=>resetGeometryReference(store.config,token.id,mode,fallback));}
function resetAxis(size?:string){
  store.editTokens(()=>{for(const token of ownerTokens.value){
    if(hasRecord(token)||size&&semanticAxes(token.id).size!==size)continue;
    const fallback=profileReference(token,density.value);if(fallback)geometryCalibration(store.config,token.id,density.value)?.set(fallback);
  }});
}
function sizeBranch(size:string){const branch=`${ownerPrefix.value}/size/${size}`;return ownerTokens.value.some(token=>token.id.startsWith(branch+'/'))?branch:'';}
function activate(path?:string){emit('selection',path);}
function inspect(path:string,mode:GeometryDensity){activate(path);inspected.value={path,mode};}
watch(()=>props.owner,()=>{slice.value={};inspected.value=undefined;focusedSize.value='all';});
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.geometry-matrix-controls {
  display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-block: 8px 20px;
  .matrix-axis-slice { margin: 0; }
  .geometry-size-field { min-width: 0; width: auto; }
  :deep(.#{$prefix}-segmented-control) { height: auto; min-height: 32px; }
}
.geometry-actions {
  margin-inline-start: auto; font-size: 12px; color: var(--workspace-muted);
  > summary { cursor: pointer; padding: 4px 12px; }
  > div { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
}
.geometry-column-heading { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.geometry-table {
  width: 100%; min-width: calc(128px + var(--geometry-size-count) * 128px);
  th:first-child { width: 128px; }
  thead { background: var(--workspace-bg); color: var(--workspace-muted); }
  th, td { padding: 12px 8px; vertical-align: middle; border-bottom: 1px solid var(--workspace-border); }
  thead th { font-size: 12px; font-weight: 400; }
  tbody th { font-weight: 500; white-space: normal; overflow-wrap: anywhere; }
  tbody td { position: relative; padding-inline-end: 14px; vertical-align: top; }
  :deep(.token-value-trigger) { width: fit-content; max-width: 100%; min-height: 28px; height: auto; padding: 4px 6px; border: 1px solid var(--workspace-border); border-radius: 7px; box-shadow: none; }
  :deep(.token-value-trigger .#{$prefix}-button__label) { gap: 4px; flex-wrap: wrap; }
  :deep(.token-reference-label) { flex: 0 1 auto; font-size: 11px; }
  :deep(.token-value-meta > .compact-token-path) { display: none; }
  :deep(.token-value-meta:not(:has([data-status],button[aria-label='Reset local override']))) { display: none; }
  :deep(.token-reference-cell) { grid-template-columns: minmax(0,1fr); }
  :deep(.token-value-meta) { grid-column: 1; grid-row: auto; justify-self: start; }
}
.matrix-inspect.#{$prefix}-button { position: absolute; inset-inline-end: 0; inset-block-start: 50%; transform: translateY(-50%); width: auto; min-width: 0; padding-inline: 2px; opacity: 0; }
.geometry-table td:hover .matrix-inspect,.matrix-inspect.#{$prefix}-button:focus-visible { opacity: 1; }
@media (hover:none) { .matrix-inspect.#{$prefix}-button { opacity: 1; } }
.geometry-tree-scroll { max-width: 100%; min-width: 0; overflow-x: auto; }
.variable-group-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--workspace-muted); padding: 8px 0; overflow-wrap: anywhere; }
.geometry-tree-grid {
  min-width: 280px;
  &.is-comparison { min-width: 560px; }
  .geometry-tree-head.token-comparison-head, :deep(.token-row.token-row--compact) { grid-template-columns: minmax(110px,.85fr) repeat(var(--geometry-columns),minmax(0,1fr)) 32px; }
  .geometry-tree-head > span:first-child { grid-column: auto; }
  .geometry-tree-head { display: grid; background: var(--workspace-bg); padding: 0; gap: 0; border: 1px solid var(--workspace-border); border-bottom: 0; font-size: 13px; }
  .geometry-tree-head > span { display: block; padding: 10px; border-inline-end: 1px solid var(--workspace-border); }
  .geometry-tree-head > span:last-child { border: 0; }
  :deep(.token-value-trigger .#{$prefix}-button__label) { gap: 6px; flex-wrap: wrap; }
  :deep(.token-value-trigger) { height: auto; }
  :deep(.token-reference-label) { font-size: 11px; color: var(--workspace-muted); flex: 0 1 auto; }
}
</style>
