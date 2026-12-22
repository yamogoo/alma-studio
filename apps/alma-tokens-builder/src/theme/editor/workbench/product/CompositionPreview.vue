<script lang="ts">
import { inject, type ComputedRef, computed, defineComponent, h, useId, nextTick, onBeforeUpdate, reactive, ref, watch, type Component, type PropType, type VNode } from 'vue';
import {WORKBENCH_GLYPHS} from '../icons';
import MotionHost from '../motion/MotionHost.vue';
import {effective, type Playback, type Durations} from '../motion/rules';
import MaterialStage from '../MaterialStage.vue';
import * as kit from '@alma-tokens/ds-vue';
import { kitProps, sizingAttrs } from './contentSizing';
import { buttonNeedsContainer, entries } from './brand';
import type { CatalogId } from '../catalog/entries';
import type { Definition, Instance, Node } from './contracts/model';
import {scopeAttrs} from './contracts/scopeContext';
import type {ThemeContext} from '../../themeScopes';
import { sendAction } from '../catalog/canvasContract';

// Only the component registry selects Vue constructors. Slot functions are omitted
// completely for empty outlets, otherwise Input creates a spacer even for [].
const components = kit as unknown as Record<string, Component>;
export default defineComponent({
  props: {
    itemId: { type: String, required: true },
    interactive: Boolean,
    sample: Boolean,
    playback: Object as PropType<Playback>,
    durations: Object as PropType<Durations>,
    onMotionStatus: Function as PropType<(v:import('../motion/rules').Status)=>void>,
    onPickTarget: Function as PropType<(v:import('../motion/rules').Target)=>void>,
    onInteraction: Function as PropType<(key: string, value?: string) => void>,
    specimen: Object as PropType<Node>,
    tree: { type: Object as PropType<Instance>, required: true },
    definitions: { type: Object as PropType<Record<string, Definition>>, required: true },
  },
  setup(props, { slots: content }) {
    const durations=inject<ComputedRef<Durations>>('alma:motion-durations');
    const rules = computed(() => {
      const styles = props.tree.scopeStyles?.light;
      return styles ? '@scope {' + kit.surfaceButtonRules(styles) + '}' : '';
    });
    const root = ref<HTMLElement>();
    const prefix = useId() + '-';
    const text = reactive<Record<string, string>>({});
    const interactions = new Map<string, ReturnType<typeof listeners>>();
    watch(() => props.interactive, () => interactions.clear());
    function listeners(scope: string, key: string, states: (string | number | boolean)[]) {
      let hover = false, pressed = false, focus = false;
      let previous: string | undefined;
      function update() {
        const value = pressed && states.includes('pressed') ? 'pressed' : focus && states.includes('focused') ? 'focused'
          : hover && states.includes('hover') ? 'hover' : undefined;
        if (value === previous) return;
        previous = value;
        if (props.onInteraction) return props.onInteraction(key, value);
        sendAction({ kind: 'selfState', id: props.itemId, scope, key, value });
      }
      function leave() { hover = pressed = false; update(); }
      function keyboard(e: KeyboardEvent) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        pressed = e.type === 'keydown';
        update();
      }
      return {
        onPointerenter(e: PointerEvent) {
          if ((e.currentTarget as Element).matches(':disabled, [aria-disabled=true]')) return;
          hover = true; update();
        },
        onPointerdown() { pressed = true; focus = false; update(); },
        onPointerup() { pressed = false; update(); },
        onPointerleave: leave, onPointercancel: leave,
        onFocusin(e: FocusEvent) { focus = (e.target as Element).matches(':focus-visible'); update(); },
        onFocusout() { focus = pressed = false; update(); },
        onKeydown: keyboard, onKeyup: keyboard,
      };
    }
    function instance(scope: string) {
      let tree: Instance | undefined = props.tree;
      for (const id of scope.split('/').slice(1)) tree = tree?.children[id];
      return tree;
    }
    // An effective UI kit default on Icon or Text is not a local override.
    function hasChoice(node: Node, key: string) {
      const trace = instance(node.scope)?.traces[node.id + '.' + key];
      return node.props[key] !== undefined && !(trace?.source === 'Inherited' && trace.chain[0]?.startsWith('UIKit/'));
    }
    function controlFor(scope: string) {
      const tree = instance(scope);
      const host = tree && props.definitions[tree.id]?.host;
      return host && scope + '/' + host.input;
    }
    function focus(scope: string) {
      const field = Array.from(root.value?.querySelectorAll<HTMLInputElement>('input[data-scope]') ?? [])
        .find(el => el.dataset.inputPath === controlFor(scope));
      field?.focus();
    }
    onBeforeUpdate(() => {
      const el = document.activeElement as HTMLElement | null;
      const scope = el?.dataset.actionScope;
      if (scope && root.value?.contains(el)) nextTick(() => {
        if (!el.isConnected && document.activeElement === document.body) focus(scope);
      });
    });
    function update(scope: string, path: string, value: string) {
      const changed = !!text[path] !== !!value;
      text[path] = value;
      if (controlFor(scope) === path && (changed || !value)) sendAction({ kind: 'inputPresence', id: props.itemId, scope, filled: !!value });
    }
    function dispatch(node: Node) {
      sendAction({ kind: 'output', id: props.itemId, scope: node.scope, name: node.event! });
      // The demonstration host handles clear. There is no executable action in the document.
      if (node.event === 'clear') {
        const field = Array.from(root.value?.querySelectorAll<HTMLInputElement>('input[data-scope]') ?? [])
          .find(el => el.dataset.inputPath === controlFor(node.scope));
        if (field?.dataset.inputPath) update(node.scope, field.dataset.inputPath, '');
        nextTick(() => focus(node.scope));
      }
    }
    function render(node: Node, fieldLabel?: string,parent?:ThemeContext): VNode {
      const themes=node.envVars?.themes;
      const boundary=scopeAttrs(props.tree,themes,parent);
      const size=sizingAttrs(node.props);
      const children = (key: string) => node.slots[key].map(child => render(child, node.component === 'field' ? node.label : undefined,themes));
      if (Object.hasOwn(props.definitions, node.component))
        return h('div', { ...boundary, class: 'nested-product', key: node.path, 'data-instance': node.path, 'data-composition-part': node.path.split('/')[1] }, children('default'));
      const entry = entries.get(node.component as CatalogId);
      if (!entry || !components[entry.name]) return h('span', { role: 'alert' }, 'Missing adapter · ' + node.component);
      const attrs: Record<string, unknown> = { ...kitProps(node.props), ...size,...boundary,style:[size.style,boundary.style], 'data-theme-path':themes?node.path:undefined, key: node.path, 'data-composition-part': node.scope === props.tree.path ? node.id : undefined };
      if (props.interactive) {
        const definition = props.definitions[instance(node.scope)?.id ?? ''];
        const self = definition && Object.entries(definition.facets).find(([, f]) => f.interactionPart === node.id);
        if (self) {
          if (!interactions.has(node.path)) interactions.set(node.path, listeners(node.scope, self[0], self[1].choices));
          Object.assign(attrs, interactions.get(node.path));
        }
      }
      if (node.component === 'icon' && hasChoice(node, 'size')) attrs['data-own-icon-size'] = true;
      if (node.component === 'text' && hasChoice(node, 'variant')) attrs['data-own-typography'] = true;
      if (node.presets) attrs.presets = node.presets;
      if (node.material) {
        for (const key of Object.keys(node.material.local.overrides)) delete attrs[key];
        attrs.materialOverrides = node.material.local.overrides;
      }
      const slots: Record<string, () => unknown> = {};
      for (const [key, list] of Object.entries(node.slots)) if (list.length) {
        const name = node.component === 'button' && key !== 'default' ? key + '-slot' : key;
        slots[name] = () => children(key);
      }
      if (node.component === 'image' && node.image) Object.assign(attrs, { src: node.image.src, alt: node.image.alt });
      if (node.component === 'button' && buttonNeedsContainer(node.slots)) attrs.as = 'div';
      if (node.component === 'popover') {
        attrs.title ??= node.label || entry.label;
        slots.trigger ??= () => h(kit.Button, { material: 'none' }, () => node.label || entry.label);
      }
      if (node.component === 'card') {
        const hosts = { header: kit.CardHeader, content: kit.CardContent, footer: kit.CardFooter };
        const content = slots.default;
        slots.default = () => [content?.(), ...Object.entries(hosts).flatMap(([key, host]) =>
          slots[key] ? [h(host, { key }, { default: slots[key] })] : [])];
      }
      const fieldId = (name: string) => prefix + node.scope + '-' + name;
      if (node.component === 'label' && typeof attrs.for === 'string') attrs.for = fieldId(attrs.for);
      if (node.component === 'form' && attrs.native) attrs.label = node.label ?? props.definitions[props.tree.id]?.name;
      if (node.component === 'link') attrs.onClick = (e: Event) => e.preventDefault();
      if (['input','passwordInput'].includes(node.component) && typeof attrs.name === 'string') attrs.id = fieldId(attrs.name);
      if (node.component === 'input' && (!attrs.name || props.definitions[node.scope]?.kitOwner === 'input')) Object.assign(attrs, {
        'aria-label': fieldLabel || node.label, placeholder: node.props.placeholder ?? node.label, type: node.props.type ?? (node.search ? 'search' : 'text'),
        'data-scope': node.scope, 'data-input-path': node.path,
        modelValue: node.props.modelValue ?? text[node.path] ?? node.props.defaultValue ?? '', 'onUpdate:modelValue': (value: string) => update(node.scope, node.path, value),
      });
      if (['textarea', 'textInput'].includes(node.component)) attrs['aria-label'] = fieldLabel || node.label;
      if (['field', 'spinner', 'iconButton', 'switch'].includes(node.component)) attrs.label ??= node.label;
      if (node.component === 'iconButton' || node.component === 'icon') {
        if (node.glyph === 'search') attrs.icon = kit.SearchIcon;
        else {
          const glyph=WORKBENCH_GLYPHS.find(icon=>icon.id===node.glyph);
          if(glyph && node.component==='icon' && !['check','eye'].includes(glyph.id)) attrs.icon=glyph.component;
          else attrs.name ??= node.glyph;
        }
      }
      if (['button','badge','text','link','toggle','label'].includes(node.component) && !slots.default) slots.default = () => node.label ?? entry.label;
      if (node.component === 'text' && node.label && node.slots.default?.length)
        slots.default = () => [node.label, ...children('default')];
      if (node.event) {
        attrs['data-action-scope'] = node.scope;
        const event = props.definitions[instance(node.scope)?.id ?? '']?.events[node.event];
        attrs[event?.on === 'submit' ? 'onSubmit' : 'onClick'] = () => dispatch(node);
      }
      if (node.component==='button'||node.component==='iconButton') {
        const definition=props.definitions[instance(node.scope)?.id ?? ''];
        const motion=definition && effective(props.definitions,definition,node.id);
        if (motion?.length || (props.playback && node.id==='root')) {
          if (attrs.state==='default')delete attrs.state;
          if (attrs.pressed===false && !hasChoice(node,'pressed')) delete attrs.pressed;
          return h(MotionHost,{key:node.path,path:node.path,values:node.props,rules:motion??[],
            durations:props.durations??durations?.value,play:props.playback,onStatus:props.onMotionStatus,onPick:props.onPickTarget},
            {default:()=>h(components[entry.name],attrs,slots)});
        }
      }
      return h(components[entry.name], attrs, slots);
    }
    return () => props.specimen ? render(props.specimen) : h('div', { ref: root, class: 'composition-preview', 'data-composition': props.sample ? undefined : props.tree.id }, [
      ...(rules.value ? [h('style', rules.value)] : []),
      ...content.default?.() ?? [],
      ...props.tree.roots.map(node => node.material && node.material.light.kind !== 'none'
        ? h(MaterialStage, { enabled: true, key: node.path }, () => render(node)) : render(node)),
      ...props.tree.issues.slice(0, 2).map(issue => h('small', { role: 'status' }, issue.address + ' · ' + issue.reason)),
    ]);
  },
});
</script>
<style scoped>
.composition-preview { display: grid; align-items: center; gap: 10px; padding: 20px; overflow: auto; }
.composition-preview :deep(input[type=search]::-webkit-search-cancel-button) { appearance: none; }
.nested-product { min-width: 135px; flex: 1; }

</style>
