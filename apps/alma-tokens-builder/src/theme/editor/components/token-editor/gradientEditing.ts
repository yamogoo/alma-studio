import { clamp } from '@alma-tokens/ds-vue/color';
import { gradientCss, type GradientLayer, type GradientStop } from '@alma-tokens/tokens/backgrounds';

export function layerCss(layer: GradientLayer) {
  return gradientCss({ name: '', layers: [{ ...layer, hidden: false }] });
}

export function gapMidpoint(stops: GradientStop[]) {
  let at = 1;
  for (let i = 2; i < stops.length; i++)
    if (stops[i].position - stops[i - 1].position > stops[at].position - stops[at - 1].position) at = i;
  return (stops[at].position + stops[at - 1].position) / 2;
}

// Keep a role reference from the more visible adjacent stop and interpolate alpha.
export function sampleStop(stops: GradientStop[], position: number): GradientStop {
  const right = stops.findIndex(stop => stop.position > position);
  if (right <= 0) return { ...stops[right === 0 ? 0 : stops.length - 1], position };
  const a = stops[right - 1], b = stops[right];
  const t = (position - a.position) / (b.position - a.position);
  const opacity = a.opacity * (1 - t) + b.opacity * t;
  const weight = opacity ? t * b.opacity / opacity : t;
  return { position, opacity: Math.round(opacity * 100) / 100, color: weight < .5 ? a.color : b.color };
}

export function pointerPosition(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  if (event.type === 'pointerdown') el.setPointerCapture(event.pointerId);
  return {
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
  };
}

export function dragging(event: PointerEvent) {
  return (event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId);
}
