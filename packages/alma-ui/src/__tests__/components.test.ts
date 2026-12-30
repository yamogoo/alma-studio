import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { afterEach, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Button from '../components/actions/button/Button.vue'
import Dialog from '../components/overlays/dialog/Dialog.vue'
import Tabs from '../components/navigation/tabs/Tabs.vue'
afterEach(() => {
  document.body.innerHTML = ''
})
it('exposes native button semantics, documented size and disabled behavior', async () => {
  const button = mount(Button, {
    props: { disabled: true, size: 'sm' },
    slots: { default: 'Run' },
  })
  expect(button.attributes('type')).toBe('button')
  expect(button.classes()).toContain(`${dsPrefix}-button--sm`)
  await button.trigger('click')
  expect(button.emitted('click')).toBeUndefined()
  button.unmount()
})
it('provides accessible tab relationships', async () => {
  const tabs = mount(Tabs, {
    props: {
      modelValue: 'main',
      items: [
        { value: 'main', label: 'Main' },
        { value: 'easy', label: 'Easy' },
      ],
      label: 'Tracks',
    },
    attachTo: document.body,
  })
  expect(tabs.get('[role=tablist]').attributes('aria-label')).toBe('Tracks')
  expect(tabs.get('[role=tab][data-selected]').text()).toBe('Main')
  await tabs.findAll('[role=tab]')[1]!.trigger('click')
  await nextTick()
  expect(tabs.emitted('update:modelValue')?.[0]).toEqual(['easy'])
  tabs.unmount()
})
it('labels modal content and requests dismissal through the public model', async () => {
  const dialog = mount(Dialog, {
    props: { open: true, title: 'About Alma', description: 'Learn quantum computing' },
    attachTo: document.body,
  })
  await new Promise((resolve) => setTimeout(resolve, 50))
  const content = document.querySelector('[role=dialog]')
  expect(content?.getAttribute('aria-modal')).toBe('true')
  const title = document.getElementById(content!.getAttribute('aria-labelledby')!)
  expect(title?.textContent).toBe('About Alma')
  const close = document.querySelector('[data-part=close-trigger]') as HTMLButtonElement
  close.click()
  await nextTick()
  expect(dialog.emitted('update:open')?.[0]).toEqual([false])
  dialog.unmount()
})
