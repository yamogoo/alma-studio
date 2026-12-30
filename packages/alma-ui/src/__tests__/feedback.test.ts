import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import {
  ActionMessage,
  ActionMessageProvider,
  Alert,
  Badge,
  EmptyStateBlock,
  Notice,
  NotificationSheet,
  NotificationSheetContent,
  NotificationSheetHeader,
  NotificationSheetProvider,
  ProgressBar,
  Skeleton,
  Spinner,
  SplashScreen,
  Tag,
} from '../index'
import { h, nextTick } from 'vue'

enableAutoUnmount(afterEach)
afterEach(() => vi.useRealTimers())

it('ActionMessage announces errors and emits a manual dismissal exactly once', async () => {
  const wrapper = mount(ActionMessage, {
    props: { title: 'Failed', description: 'Try again', intent: 'danger', closeLabel: 'Dismiss' },
  })
  expect(wrapper.get('[role=alert]').text()).toContain('Try again')
  await wrapper.get('button[aria-label=Dismiss]').trigger('click')
  expect(wrapper.emitted('close')).toEqual([['manual']])
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  expect(wrapper.find(`.${dsPrefix}-action-message`).exists()).toBe(false)
})

it('ActionMessage pauses its dismissal timer on hover and resumes the remaining interval', async () => {
  vi.useFakeTimers()
  const wrapper = mount(ActionMessage, { props: { label: 'Saved', duration: 1000 } })
  await vi.advanceTimersByTimeAsync(400)
  await wrapper.trigger('mouseenter')
  await vi.advanceTimersByTimeAsync(2000)
  expect(wrapper.emitted('close')).toBeUndefined()
  await wrapper.trigger('mouseleave')
  await vi.advanceTimersByTimeAsync(599)
  expect(wrapper.emitted('close')).toBeUndefined()
  await vi.advanceTimersByTimeAsync(1)
  expect(wrapper.emitted('close')).toEqual([['timeout']])
})

it('ActionMessageProvider forwards actions, filters dismissed IDs and allows a removed ID to return', async () => {
  const messages = [
    { id: 'saved', title: 'Saved', actions: [{ id: 'undo', label: 'Undo' }] },
    { id: 'second', title: 'Second' },
  ]
  const wrapper = mount(ActionMessageProvider, {
    props: { messages, placement: 'top', offset: -10 },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  expect(wrapper.get(`.${dsPrefix}-action-message-provider`).attributes('data-placement')).toBe('top')
  expect(
    wrapper
      .get<HTMLElement>(`.${dsPrefix}-action-message-provider`)
      .element.style.getPropertyValue('--message-offset'),
  ).toBe('0px')
  await nextTick()
  const first = wrapper.findAllComponents(ActionMessage)[0]!
  await first
    .findAll('button')
    .find((button) => button.text() === 'Undo')!
    .trigger('click')
  expect(wrapper.emitted('action')).toEqual([[{ id: 'saved', actionId: 'undo' }]])
  await first.get('[aria-label="Dismiss message"]').trigger('click')
  expect(wrapper.emitted('dismiss')).toEqual([[{ id: 'saved', reason: 'manual' }]])
  expect(wrapper.findAllComponents(ActionMessage)).toHaveLength(1)
  await wrapper.setProps({ messages: [messages[1]!] })
  await wrapper.setProps({ messages })
  expect(wrapper.findAllComponents(ActionMessage)).toHaveLength(2)
})

it('Notice forwards its timeout to the shared message without showing a dismiss button when forbidden', async () => {
  vi.useFakeTimers()
  const wrapper = mount(Notice, { props: { label: 'Synced', delay: 200, closable: false } })
  expect(wrapper.get('[role=status]').text()).toBe('Synced')
  expect(wrapper.find('button').exists()).toBe(false)
  await vi.advanceTimersByTimeAsync(200)
  expect(wrapper.emitted('close')).toEqual([['timeout']])
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
})

it('Alert is a persistent announcement with the configured tone and size', () => {
  const wrapper = mount(Alert, {
    props: { title: 'Invalid', description: 'Check the value', intent: 'danger', size: 'sm' },
  })
  expect(wrapper.get('[role=alert]').text()).toContain('Check the value')
  expect(wrapper.attributes('data-size')).toBe('sm')
  expect(wrapper.find('button').exists()).toBe(false)
})

it('EmptyStateBlock forwards both actions and prevents disabled actions', async () => {
  const wrapper = mount(EmptyStateBlock, {
    props: {
      title: 'No projects',
      description: 'Create one',
      actionLabel: 'Create',
      secondaryActionLabel: 'Import',
      actionDisabled: true,
    },
  })
  expect(wrapper.get('h2').text()).toBe('No projects')
  const [secondary, primary] = wrapper.findAll('button')
  expect(primary!.element.disabled).toBe(true)
  await primary!.trigger('click')
  expect(wrapper.emitted('action')).toBeUndefined()
  await secondary!.trigger('click')
  expect(wrapper.emitted('secondary-action')).toHaveLength(1)
  await wrapper.setProps({ actionDisabled: false })
  await primary!.trigger('click')
  expect(wrapper.emitted('action')).toHaveLength(1)
})

it('NotificationSheet composes its header and content and closes through the injected action', async () => {
  const wrapper = mount(NotificationSheetProvider, {
    slots: {
      default: 'Application',
      notifications: () =>
        h(
          NotificationSheet,
          { modelValue: true, label: 'Sync status' },
          {
            default: () => [
              h(NotificationSheetHeader, { title: 'Completed' }),
              h(NotificationSheetContent, { label: 'All items updated', icon: 'check' }),
            ],
          },
        ),
    },
    attachTo: document.body,
  })
  await vi.waitFor(() => expect(wrapper.get('[role=status]').text()).toContain('All items updated'))
  expect(wrapper.get(`.${dsPrefix}-notification-provider__layer`).text()).toContain('Completed')
  const sheet = wrapper.getComponent(NotificationSheet)
  await wrapper.get('[aria-label="Close notification"]').trigger('click')
  expect(sheet.emitted('close')).toEqual([['manual']])
  expect(sheet.emitted('update:modelValue')).toEqual([[false]])
})

it('ProgressBar distinguishes indeterminate, clamped and invalid values', async () => {
  const wrapper = mount(ProgressBar, { props: { max: 10, ariaLabel: 'Upload' } })
  expect(wrapper.attributes('value')).toBeUndefined()
  expect(wrapper.attributes('aria-label')).toBe('Upload')
  await wrapper.setProps({ value: 20 })
  expect(wrapper.element.value).toBe(10)
  await wrapper.setProps({ value: -3 })
  expect(wrapper.element.value).toBe(0)
  await wrapper.setProps({ max: 0, value: 2 })
  expect(wrapper.element.max).toBe(1)
  expect(wrapper.element.value).toBe(1)
  await wrapper.setProps({ value: NaN })
  expect(wrapper.attributes('value')).toBeUndefined()
})

it('Spinner and Skeleton expose appropriate decorative and announced loading states', async () => {
  const spinner = mount(Spinner)
  expect(spinner.attributes('aria-hidden')).toBe('true')
  await spinner.setProps({ label: 'Loading' })
  expect(spinner.attributes()).toMatchObject({ role: 'status', 'aria-label': 'Loading' })
  expect(spinner.attributes('aria-hidden')).toBeUndefined()
  const skeleton = mount(Skeleton, {
    props: { width: '40px', height: '10px', radius: 'pill', block: false },
  })
  expect(skeleton.attributes()).toMatchObject({
    'aria-hidden': 'true',
    'data-radius': 'pill',
    'data-block': 'false',
  })
  expect(skeleton.element.style.width).toBe('40px')
})

it('Badge and Tag render slot text and update their visual state', async () => {
  const badge = mount(Badge, { slots: { default: 'New' } })
  expect(badge.text()).toBe('New')
  await badge.setProps({ intent: 'success' })
  expect(badge.classes()).toContain(`${dsPrefix}-badge--success`)
  const tag = mount(Tag, { props: { disabled: true }, slots: { default: 'Archived' } })
  expect(tag.attributes('data-disabled')).toBe('true')
  expect(tag.text()).toBe('Archived')
})

it('SplashScreen combines progress, status and attribution', async () => {
  const wrapper = mount(SplashScreen, {
    props: {
      title: 'Alma',
      status: 'Loading',
      progress: 0.25,
      authorName: 'Studio',
      date: '2026',
      version: '1.0',
    },
  })
  expect(wrapper.get('h1').text()).toBe('Alma')
  expect(wrapper.get('[role=status]').text()).toBe('Loading')
  expect(wrapper.get('progress').element.value).toBe(0.25)
  expect(wrapper.text()).toContain('Studio · 2026')
  await wrapper.setProps({ status: 'Ready', progress: 1 })
  await nextTick()
  expect(wrapper.get('progress').element.value).toBe(1)
})
