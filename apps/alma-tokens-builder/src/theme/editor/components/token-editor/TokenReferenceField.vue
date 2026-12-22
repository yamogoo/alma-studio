<template><ReferenceTokenCell :model-value="modelValue" :candidates="candidateList" :resolved="displayValue" :palette-reference="paletteReference" :type="type??'color'" :mode="mode" :status="invalid?'invalid':status" :invalid="invalid" :label="label" :compact="compact" :readonly="readonly" :resettable="resettable" :clearable="clearable" :unit="unit" :validate="validate" @update:model-value="$emit('update:modelValue',$event)" @reset="$emit('reset')" @clear="$emit('clear')"><slot :palette-reference="paletteReference"/></ReferenceTokenCell></template>
<script setup lang="ts">
import {computed} from 'vue';
import {useTokenAuthoring} from '../../useTokenAuthoring';
import type {EditorTokenType,EditorValueStatus} from '../../tokenAuthoring';
import ReferenceTokenCell from './ReferenceTokenCell.vue';
const props=defineProps<{modelValue?:string;options:readonly {value:string|number;label:string}[];target?:string;mode?:string;resolved?:unknown;type?:EditorTokenType;status?:EditorValueStatus;label?:string;unit?:string;compact?:boolean;readonly?:boolean;resettable?:boolean;clearable?:boolean}>();
defineEmits<{'update:modelValue':[value:string];reset:[];clear:[]}>();const catalog=useTokenAuthoring();
const displayValue=computed(()=>props.resolved??(props.target?catalog.resolved(props.target,props.mode):undefined)??catalog.resolved(props.modelValue??'',props.mode));
const invalid=computed(()=>Boolean(props.modelValue)&&(!catalog.index.value.has(props.modelValue!)&&!((props.type??'color')==='color'&&/^#[0-9a-f]{6}$/i.test(props.modelValue!))||displayValue.value===undefined));
const paletteReference=computed(()=>catalog.inspect(props.target&&catalog.index.value.has(props.target)?props.target:props.modelValue??'',props.mode??'light').chain.find(token=>token.palette)?.path);
const candidateList=()=>catalog.candidates(props.options,props.type??'color',props.mode,props.target);
const validate=(path:string)=>!props.options.some(option=>String(option.value)===path)?'This target is not allowed for the field.':props.target?catalog.problem(props.target,path,props.mode??'light'):undefined;
</script>
