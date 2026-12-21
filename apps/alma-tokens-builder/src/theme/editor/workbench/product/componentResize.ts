import { shallowRef, watch, type Ref } from 'vue';
import type { CanvasAction, ProductScene } from '../catalog/canvasContract';
import type { AxisValue, CardPath } from './brand';

export interface SizePreview {
  variant: number;
  path: CardPath;
  key: string;
  value: AxisValue;
}

// Keep the draft in the iframe. Pointer capture on the canvas survives
// reflow of the sample, including a control that moves to a different row.
export function useComponentResize(view: Ref<HTMLElement | undefined>, scene: () => ProductScene,
  commit: (action: CanvasAction) => void) {
  const preview = shallowRef<SizePreview>();
  let drag: { id: number; x: number; y: number; corner: string; step: number } | undefined;

  function begin(event: PointerEvent, corner: string, scale: number) {
    if (event.button !== 0 || !view.value || drag || !scene().editor?.resize) return;
    view.value.focus({ preventScroll: true });
    view.value.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, corner, step: Math.max(12, 16 * scale) };
  }
  function move(event: PointerEvent) {
    const { editor, selection } = scene();
    if (event.pointerId !== drag?.id || !editor?.resize) return;
    const { steps, index, key } = editor.resize;
    const dx = (event.clientX - drag.x) * (drag.corner.includes('w') ? -1 : 1);
    const dy = (event.clientY - drag.y) * (drag.corner.includes('n') ? -1 : 1);
    const delta = Math.round((Math.abs(dx) > Math.abs(dy) ? dx : dy) / drag.step);
    const next = Math.max(0, Math.min(steps.length - 1, index + delta));
    const value = steps[next];
    if (next === index) preview.value = undefined;
    else if (value !== preview.value?.value) {
      preview.value = { path: selection?.path ?? [], variant: selection?.variant ?? 0, key, value };
    }
  }
  function cancel() {
    const pointer = drag?.id;
    drag = undefined;
    preview.value = undefined;
    if (pointer !== undefined && view.value?.hasPointerCapture(pointer)) view.value.releasePointerCapture(pointer);
  }
  function finish(event: PointerEvent) {
    if (event.pointerId !== drag?.id) return;
    if (event.type === 'pointerup') {
      move(event);
      const editor = scene().editor;
      if (editor && preview.value) {
        const { key, value } = preview.value;
        commit({ kind: 'changeComponent', target: editor.target, change: { kind: 'axis', key, value } });
      }
    }
    cancel();
  }
  watch(scene, cancel);
  return { preview, begin, move, finish, cancel, active: () => !!drag };
}
