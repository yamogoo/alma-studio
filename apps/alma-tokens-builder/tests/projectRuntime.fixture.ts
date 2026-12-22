import {createApp,h} from 'vue';
import {Button,Menu,TextInput} from '@alma-tokens/ds-vue';
const root=document.querySelector('#root')!;
createApp({
 render:()=>[
  h(Button,{id:'sample',intent:'action',treatment:'solid',prominence:'low','data-alma-paint':'surface'},()=>'Action'),
  h(TextInput,{'aria-label':'Test input'}),
  h(Menu,{label:'Test menu',items:[{value:'one',label:'One'}]},{trigger:()=>h(Button,{id:'menu'},()=>'Menu')}),
  h('section',{'data-alma-project':'','data-theme':'dark'},'Local'),
 ],
}).mount(root);
