import { defineStore } from 'pinia';
import { computed, nextTick, onScopeDispose, ref, watch } from 'vue';
import { useTheme } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from './store';
import type { ThemeMode } from './domain';

function preference(key: string) {
  const enabled = ref(true);
  try { enabled.value = localStorage.getItem(key) !== 'false'; } catch { /* Session only. */ }
  watch(enabled, value => {
    try { localStorage.setItem(key, String(value)); } catch { /* Session only. */ }
  });
  return enabled;
}

// DS controls opt out at the source through --*-state-paint-properties.
// Custom recipes can combine paint and geometry in one transition list, even
// via "all". The browser reports the expanded longhand for each transition.
const paint = /(?:^|-)color$|^(?:background(?:-image)?|fill|stroke|box-shadow|text-shadow|filter|backdrop-filter|fill-opacity|stroke-opacity)$/;
function cancelLocalPaint(event: TransitionEvent) {
  const target = event.target as Element;
  if (!paint.test(event.propertyName) || !target.getAnimations) return;
  const scope = target.closest('[data-theme], [data-alma-project]');
  if (scope && scope !== target.ownerDocument.documentElement &&
      !scope.matches('.workbench-stage, .workbench-stage__zoom, .motion-stage')) return;
  for (const animation of target.getAnimations()) {
    if ('transitionProperty' in animation && animation.transitionProperty === event.propertyName) animation.cancel();
  }
}

// One transaction covers the document, its portals and the same-origin preview.
// Only paint changes ownership. Selection indicators, press transforms and
// presence animations keep their original timelines on the live new view.
export const useWorkspaceTheme = defineStore('workspace-theme', () => {
  const store = useThemeBuilderStore();
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const follow = preference('alma.workspace.followPreview');
  const smooth = preference('alma.workspace.smoothTheme');
  const mode = computed(() => follow.value ? 'preview' : themeMode.value);
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const root = document.documentElement;
  const idle = window.requestIdleCallback?.(store.warmOppositeMode);
  let active: ViewTransition | undefined;
  let frame = 0;
  const previews = new Set<HTMLElement>();
  function includePreview(element: HTMLElement) {
    if (!root.hasAttribute('data-workspace-theme-change')) return;
    element.setAttribute('data-workspace-theme-change', '');
    element.addEventListener('transitionrun', cancelLocalPaint, true);
    previews.add(element);
  }

  function release() {
    cancelAnimationFrame(frame);
    for (const element of [root, ...previews]) {
      element.removeAttribute('data-workspace-theme-change');
      element.removeEventListener('transitionrun', cancelLocalPaint, true);
    }
    previews.clear();
  }

  function guard() {
    cancelAnimationFrame(frame);
    if (!root.hasAttribute('data-workspace-theme-change')) {
      root.setAttribute('data-workspace-theme-change', '');
      root.addEventListener('transitionrun', cancelLocalPaint, true);
    }
    // Instant changes still need one style change event with state paint off.
    // Two frame boundaries avoid a synchronous style/layout read.
    if (!active) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(release); });
  }

  function skip() {
    active?.skipTransition();
  }
  motion.addEventListener('change', skip);
  onScopeDispose(() => {
    if (idle !== undefined) window.cancelIdleCallback(idle);
    motion.removeEventListener('change', skip);
    skip();
    active = undefined;
    release();
  });

  watch([follow, () => store.previewMode], ([enabled, value]) => {
    if (enabled) setThemeMode(value);
  }, { immediate: true });
  // Covers direct changes too (OS preference, undo, project restore).
  watch([resolvedTheme, () => store.previewAppearance], guard, { flush: 'sync' });

  async function change(update: () => void) {
    skip();
    active = undefined;
    if (!smooth.value || !motion.matches || !document.startViewTransition || document.hidden) {
      guard();
      update();
      return nextTick();
    }
    // Re-enable capture of the current view on rapid reversals.
    release();
    const transition = document.startViewTransition(async () => {
      // skipTransition still invokes pending update callbacks.
      if (active !== transition) return;
      guard();
      update();
      await nextTick();
    });
    active = transition;
    // A skipped capture rejects ready, but still settles finished.
    void transition.ready.catch(() => {});
    const done = () => {
      if (active !== transition) return;
      active = undefined;
      release();
    };
    void transition.finished.then(done, done);
    await transition.updateCallbackDone;
  }

  async function selectAppearance(value: string) {
    const publish = await store.prepareAppearance(value);
    if (publish) await change(publish);
  }
  function selectMode(value: ThemeMode) {
    return selectAppearance(store.appearanceForMode(value));
  }
  function configure(value: string, animate: boolean) {
    smooth.value = animate;
    if (mode.value === value) {
      if (!animate) skip();
      return;
    }
    return change(() => {
      follow.value = value === 'preview';
      if (value === 'light' || value === 'dark' || value === 'system') setThemeMode(value);
    });
  }

  return { mode, smooth, configure, selectAppearance, selectMode, includePreview };
});
