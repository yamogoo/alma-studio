import { onBeforeUnmount, shallowRef, watch, watchPostEffect, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import type { CanvasSelection, ProductScene } from '../catalog/canvasContract';
import { slotStep, type CardPart, type CardPath, type Composition } from './brand';
import type { SlotScope } from './slotSize';

export const activeComponent: InjectionKey<ComputedRef<Composition | undefined>> = Symbol('selected canvas component');
export const activeVariant: InjectionKey<ComputedRef<SlotScope | undefined>> = Symbol('selected canvas variant');

export function componentPath(target: Element) {
  const path: CardPath = [];
  for (let el: Element | null = target; el && !el.hasAttribute('data-set-id'); el = el.parentElement) {
    const child = el.getAttribute('data-card-child');
    const slot = el.getAttribute('data-product-slot');
    if (child) path.unshift({ child });
    if (slot) path.unshift(slotStep(slot, el.getAttribute('data-slot-item') ?? undefined));
  }
  return path;
}

export function clickedSelection(target: Element): CanvasSelection {
  const compositionPart = target.closest('[data-composition-part]')?.getAttribute('data-composition-part');
  if (compositionPart) return { compositionPart };
  const sample = target.closest<HTMLElement>('[data-variant-index]');
  if (!sample) return {};
  const path = componentPath(target);
  const section = target.closest<HTMLElement>('[data-card-part], [data-product-card], [data-card-child], [data-product-slot]');
  return { variant: Number(sample.dataset.variantIndex), path, part: section?.dataset.cardPart as CardPart | undefined };
}

function selectedElements(article: Element, { variant, path = [], compositionPart }: CanvasSelection) {
  if (compositionPart) return article.querySelectorAll('[data-composition-part="' + CSS.escape(compositionPart) + '"]');
  if (article.querySelector('[data-composition]')) return article.querySelectorAll('[data-composition] > *');
  const selector = variant === undefined ? '[data-variant-index]' : '[data-variant-index="' + variant + '"]';
  return [...article.querySelectorAll(selector)].flatMap(sample => {
    let target: Element | null = sample;
    for (const step of path) {
      if (!target) return [];
      const attr = 'slot' in step ? 'data-product-slot' : 'data-card-child';
      const value = 'slot' in step ? step.slot : step.child;
      // The same slot name may also occur deeper in another branch.
      const matches: NodeListOf<Element> = target.querySelectorAll('[' + attr + '="' + CSS.escape(value) + '"]');
      target = [...matches].find(child =>
        (!('slot' in step) || (child.getAttribute('data-slot-item') ?? undefined) === step.id) &&
        child.parentElement?.closest('[data-product-slot], [data-card-child], [data-variant-index]') === target) ?? null;
    }
    if (target === sample) target = sample.querySelector(':scope > .example-content');
    if (!target) return [];
    return target.matches('.example-content') && target.children.length === 1 ? [target.firstElementChild!] : [target];
  });
}

// The frame sits outside the scaled world so its stroke and handles stay the
// same width at every zoom. Only observe the selected section or article.
export function useSelectionBox(view: Ref<HTMLElement | undefined>, scene: () => ProductScene,
  camera: { x: number; y: number; scale: number }) {
  const box = shallowRef<Record<string, string>>();
  const selectedElement = shallowRef<Element>();
  let pending = 0;
  let lastReveal = 0;
  let measure = () => {};
  function schedule() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; measure(); });
  }
  watch(camera, schedule, { flush: 'post' });
  watchPostEffect(cleanup => {
    const canvas = view.value;
    const current = scene();
    const reveal = current.reveal !== lastReveal;
    lastReveal = current.reveal;
    const section = canvas?.querySelector('[data-section-selected=true]');
    const owner = section ?? canvas?.querySelector('article[data-selected=true]');
    if (!canvas || !owner || current.interactive) {
      selectedElement.value = undefined;
      box.value = undefined;
      measure = () => {};
      return;
    }
    const resize = new ResizeObserver(schedule);
    const changes = new MutationObserver(schedule);
    let observed: Element[] = [];
    let revealChild = reveal && !section;
    measure = () => {
      const nodes = section ? [section] : [...selectedElements(owner, current.selection ?? {})];
      selectedElement.value = nodes.length === 1 ? nodes[0] : undefined;
      if (nodes.length !== observed.length || nodes.some((node, i) => node !== observed[i])) {
        observed.forEach(node => resize.unobserve(node));
        nodes.forEach(node => resize.observe(node));
        observed = nodes;
      }
      const rects = nodes.map(node => node.getBoundingClientRect()).filter(r => r.width && r.height);
      if (!rects.length) { box.value = undefined; return; }
      const origin = canvas.getBoundingClientRect();
      const frame = !section ? owner.closest<HTMLElement>('[data-fixed-height]') : undefined;
      const clip = frame?.getBoundingClientRect();
      // A Layers selection may be outside the section's own scrollport.
      // Scroll once on reveal, then let the user scroll freely.
      if (revealChild && frame && clip) {
        revealChild = false;
        const target = rects[0];
        if (target.top < clip.top || target.bottom > clip.bottom) {
          frame.scrollTop += (target.top - clip.top) / camera.scale - 12;
          schedule();
          return;
        }
      }
      const left = Math.max(clip?.left ?? -Infinity, Math.min(...rects.map(r => r.left)));
      const top = Math.max(clip?.top ?? -Infinity, Math.min(...rects.map(r => r.top)));
      const right = Math.min(clip?.right ?? Infinity, Math.max(...rects.map(r => r.right)));
      const bottom = Math.min(clip?.bottom ?? Infinity, Math.max(...rects.map(r => r.bottom)));
      if (left >= right || top >= bottom) { box.value = undefined; return; }
      box.value = { left: left - origin.left + 'px', top: top - origin.top + 'px',
        width: right - left + 'px', height: bottom - top + 'px' };
    };
    resize.observe(canvas);
    resize.observe(owner);
    changes.observe(owner, { childList: true, subtree: true, attributes: true, characterData: true });
    canvas.addEventListener('scroll', schedule, true);
    schedule();
    cleanup(() => {
      resize.disconnect();
      changes.disconnect();
      canvas.removeEventListener('scroll', schedule, true);
    });
  });
  onBeforeUnmount(() => cancelAnimationFrame(pending));
  return { box, selectedElement, schedule };
}

// Keep the actual hit target (including SVG paths) available for selection.
// An inert subtree or a transparent shield would collapse every hit to its owner.
export function useEditMode(view: Ref<HTMLElement | undefined>, interactive: () => boolean,
  select: (id: string, selection: CanvasSelection, editText: boolean) => void) {
  useSpecimenEditing(view, interactive, 'article[data-set-id]', (target, article, editText) =>
    select(article.dataset.setId!, clickedSelection(target), editText));
}

export function useSpecimenEditing(view: Ref<HTMLElement | undefined>, interactive: () => boolean,
  host: string, select: (target: Element, owner: HTMLElement, editText: boolean) => void,
  focus?: () => void) {
  watch([view, interactive], ([canvas, live], _, cleanup) => {
    if (!canvas || live) return;
    const realm = canvas.ownerDocument.defaultView!;
    const controller = new realm.AbortController();
    const guard = (event: Event) => {
      const target = event.target;
      if (!(target instanceof realm.Element) || target.closest('.brand-page')) return;
      const article = target.closest<HTMLElement>(host);
      if (!article) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (event.type === 'pointerdown' || event.type === 'focus' || event.type === 'click') {
        if (focus) focus();
        else canvas.focus({ preventScroll: true });
      }
      if (event.type === 'click' || event.type === 'dblclick') {
        select(target, article, event.type === 'dblclick');
      }
    };
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick',
      'dragstart', 'focus', 'beforeinput', 'submit']) {
      canvas.addEventListener(type, guard, { capture: true, signal: controller.signal, passive: false });
    }

    // Tab skips specimen controls during editing, including dynamically inserted
    // slots. Restore authored tab order when the same nodes become live again.
    const order = new Map<Element, string | null>();
    const skip = (root: Element) => {
      const selector = 'a[href], button, input, select, textarea, [contenteditable], summary, [tabindex]';
      for (const el of [root, ...root.querySelectorAll(selector)]) {
        if (!el.matches(selector) || el.closest('.brand-page') || !el.closest(host)) continue;
        if (el.getAttribute('tabindex') === '-1') continue;
        order.set(el, el.getAttribute('tabindex'));
        el.setAttribute('tabindex', '-1');
      }
    };
    const changes = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) if (node instanceof realm.Element) skip(node);
      }
      for (const el of order.keys()) if (!el.isConnected) order.delete(el);
    });
    skip(canvas);
    changes.observe(canvas, { childList: true, subtree: true });
    cleanup(() => {
      changes.disconnect();
      controller.abort();
      for (const [el, value] of order) {
        if (value === null) el.removeAttribute('tabindex');
        else el.setAttribute('tabindex', value);
      }
    });
  }, { flush: 'post' });
}
