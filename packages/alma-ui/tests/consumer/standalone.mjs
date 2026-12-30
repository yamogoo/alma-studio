import {createApp,h} from 'vue'
import {OwnButton} from './own.mjs'
import './portable.css'
createApp({render:()=>h('section',{'data-theme':'light','data-density':'default'},[h(OwnButton)])}).mount('#app')
