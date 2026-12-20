<script setup lang="ts">import RangeBar from './RangeBar.vue';withDefaults(defineProps<{min?:number;max?:number;value?:number;ariaLabel?:string}>(),{min:0,max:100,value:0,ariaLabel:'Scale'})</script>
<template><RangeBar :min="min" :max="max" :start="min" :end="value" :aria-label="ariaLabel"/></template>
