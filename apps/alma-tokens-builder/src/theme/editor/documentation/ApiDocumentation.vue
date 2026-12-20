<template>
  <section class="reference-documentation" :aria-label="`${documentation.title} documentation`">
    <h2>{{ documentation.title }}</h2>
    <div class="reference-description">
      <p>{{ documentation.description }}</p>
      <ul v-if="documentation.details?.length">
        <li v-for="detail in documentation.details" :key="detail">{{ detail }}</li>
      </ul>
    </div>
    <section class="reference-api" :aria-label="`${documentation.title} API reference`">
      <h3>API Reference</h3>
      <div v-if="documentation.syntax?.length" class="reference-syntax">
        <Code v-for="syntax in documentation.syntax" :key="syntax" inline :code="syntax" :language="syntax.startsWith('import ')?'typescript':'token-path'" />
      </div>
      <template v-for="section in documentation.sections" :key="section.label ?? section.column">
        <div v-if="section.rows.length" class="reference-api-group">
          <h4 v-if="section.label">{{ section.label }}</h4>
          <div class="reference-api-table">
            <div class="reference-api-heading"><span>{{ section.column }}</span><span>Type</span></div>
            <details v-for="row in section.rows" :key="row.name" class="reference-api-row">
              <summary>
                <code>{{ row.name }}<span v-if="row.deprecated" class="reference-deprecated"> · deprecated</span></code>
                <Code inline class="reference-api-type" :code="row.type" language="typescript"/>
                <img :src="chevron" alt="" width="16" height="16"/>
              </summary>
              <div class="reference-api-detail">
                <p v-if="row.description">{{ row.description }}</p>
                <dl>
                  <dt>Type</dt><dd><Code inline :code="row.type" language="typescript"/></dd>
                  <template v-if="row.required!==undefined"><dt>Required</dt><dd>{{ row.required ? 'Yes' : 'No' }}</dd></template>
                  <template v-if="row.default!==undefined"><dt>Default</dt><dd><Code inline :code="row.default" language="typescript"/></dd></template>
                  <template v-if="row.example"><dt>Example</dt><dd><Code inline :code="row.example" language="typescript"/></dd></template>
                </dl>
              </div>
            </details>
          </div>
        </div>
      </template>
      <p v-if="!documentation.sections.some(section=>section.rows.length)" class="reference-no-api">{{ documentation.syntax?.length ? 'The declared token is available using the reference above.' : 'This component exposes its content through its template.' }}</p>
    </section>
  </section>
</template>
<script setup lang="ts">
import {Code} from '@alma-tokens/ds-vue';
import type {ReferenceDocumentation} from './types';
import chevron from '../../../assets/navigation/apiChevron.svg';
defineProps<{documentation:ReferenceDocumentation}>();
</script>
<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/typography";
.reference-documentation { min-width:0; color:var(--workspace-text); padding-top:24px; }
.reference-documentation h2 { margin:0; font-size:22px; line-height:29px; letter-spacing:-.44px; font-weight:600; }
.reference-description { padding:12px 0 32px; border-bottom:1px solid var(--workspace-border); font-size:16px; line-height:28px; }
.reference-description p { margin:0; }
.reference-description ul { margin:24px 0 0; padding-left:20px; }
.reference-api { padding-top:32px; }
.reference-documentation h3 { margin:0; font-size:16px; font-weight:500; line-height:24px; }
.reference-syntax { display:flex; align-items:flex-start; flex-direction:column; gap:6px; margin-top:24px; }
.reference-syntax :deep(code) { @include typography.code; border-radius:8px; padding:0 4px; background:var(--workspace-hover); overflow-wrap:anywhere; max-width:100%; box-sizing:border-box; }
.reference-api-group { margin-top:20px; min-width:0; }
.reference-api-group h4 { margin:0 0 8px; color:var(--workspace-muted); font-size:13px; font-weight:500; }
.reference-api-table { background:var(--workspace-hover); border-radius:16px; overflow:hidden; }
.reference-api-heading,.reference-api-row summary { display:grid; grid-template-columns:minmax(0,30%) minmax(0,1fr) 16px; gap:16px; align-items:center; padding:8px 12px; }
.reference-api-heading { min-height:40px; box-sizing:border-box; color:var(--workspace-muted); font-size:13px; border-bottom:1px solid var(--workspace-border); }
.reference-api-row { border-bottom:1px solid var(--workspace-border); }
.reference-api-row:last-child { border:0; }
.reference-api-row summary { box-sizing:border-box; min-height:44px; cursor:pointer; list-style:none; }
.reference-api-row summary::-webkit-details-marker { display:none; }
.reference-api-row summary:hover { background:var(--workspace-control); }
.reference-api-row summary :deep(code) { min-width:0; overflow-wrap:anywhere; @include typography.code; }
.reference-api-type,.reference-deprecated { color:var(--workspace-muted); }
.reference-api-row summary img { display:block; }
.reference-api-row[open] summary img { transform:rotate(180deg); }
.reference-api-detail { display:grid; gap:12px; padding:2px 12px 16px; font-size:14px; line-height:21px; overflow-wrap:anywhere; }
.reference-api-detail p,.reference-api-detail dl { margin:0; }
.reference-api-detail dl { display:grid; grid-template-columns:96px minmax(0,1fr); gap:8px 12px; }
.reference-api-detail dt { color:var(--workspace-muted); font-size:13px; }
.reference-api-detail dd { margin:0; min-width:0; }
.reference-api-detail dd :deep(code) { background:var(--workspace-bg); border-radius:6px; padding:2px 5px; @include typography.code(sm); overflow-wrap:anywhere; }
.reference-no-api { font-size:14px; color:var(--workspace-muted); }
</style>
