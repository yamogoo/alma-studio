import { createApp, h, ref } from 'vue';
import { Button, Input, Field, Select, Icon } from '@alma-tokens/ds-vue';
import '@alma-tokens/ds-vue/runtime.css';
import { resolveProduct, type ProductRules, type Environment } from '@alma-tokens/core-tokens/product';
import { webProduct } from '@alma-tokens/tokens/product';

const { rules } = (window as any).delivery as {rules: ProductRules};
const env = ref<Environment>({ viewport: 1024, container: 320, pointer: true, keyboard: true, touch: true });
const selected = ref('a');
const events: string[] = [];
const items = [{ label:'Alpha', value:'a' }, { label:'Beta', value:'b' }, { label:'Gone', value:'c', disabled:true }];
Object.assign(window, {
  events, update: (patch: Partial<Environment>) => Object.assign(env.value, patch),
  negative() {
    const invalid = structuredClone(rules);
    delete invalid.recipes.Input.bindings['root.height'];
    try { resolveProduct(invalid, env.value); } catch (e) { return String(e); }
  },
});
createApp({
  setup() {
    return () => {
      const { scope, button, input, select, result } = webProduct(rules, env.value, true);
      (window as any).resolved = result;
      return h('main', scope, [
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, ['First','Second','Disabled'].map(label =>
          h(Button, { ...button, disabled:label==='Disabled', 'aria-label':label, onClick:()=>events.push(label) },
            () => h(Icon,{name:'check'})))),
        h('div', { style: 'width:180px;padding:8px' }, [
          h(Field,{label:'A long accessible description of the account name'},()=>[
            h(Input,{...input,invalid:true,modelValue:'Example','aria-label':'Name','aria-describedby':'error'}),
            h('div',{id:'error','data-field-message':'',role:'alert'},'Enter a valid account name. Try again.'),
          ]),
        ]),
        h('div', { style: { width: env.value.container+'px' } }, [
          h(Select, { ...select, modelValue:selected.value, label:'Choose', items,
            'onUpdate:modelValue':(v:string)=>{selected.value=v;events.push(v)},
            onOpen:()=>events.push('open'),onClose:()=>events.push('close') }),
        ]),
      ]);
    };
  },
}).mount('#app');
