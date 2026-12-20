import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { LoginForm, RegistrationForm } from '../index'

enableAutoUnmount(afterEach)

it('LoginForm labels native fields, preserves password autocomplete and emits form credentials', async () => {
  const wrapper = mount(LoginForm, {
    props: { forgotPasswordHref: '/recover', registerHref: '/register' },
    attachTo: document.body,
  })
  const email = wrapper.get('input[name=email]')
  const password = wrapper.get('input[name=password]')
  expect(email.attributes('autocomplete')).toBe('username')
  expect(password.attributes('autocomplete')).toBe('current-password')
  expect(wrapper.get(`label[for="${email.attributes('id')}"]`).text()).toBe('Email')
  expect(wrapper.get('a[href="/recover"]').text()).toBe('Forgot password?')
  await email.setValue('user@example.com')
  await password.setValue('secret-password')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('submit')).toEqual([
    [{ email: 'user@example.com', password: 'secret-password' }],
  ])
  await wrapper.setProps({ pending: true, pendingLabel: 'Signing in' })
  expect(wrapper.get('form').attributes('aria-busy')).toBe('true')
  expect(wrapper.get('fieldset').element.disabled).toBe(true)
  expect(wrapper.get('button[type=submit]').text()).toBe('Signing in')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('submit')).toHaveLength(1)
  await wrapper.setProps({ pending: false, error: 'Invalid credentials' })
  expect(wrapper.get('[role=alert]').text()).toBe('Invalid credentials')
})

it('RegistrationForm rejects a mismatched confirmation, clears the error on edit and emits trimmed credentials', async () => {
  const wrapper = mount(RegistrationForm, {
    props: { loginHref: '/login', showPasswordHint: false },
    attachTo: document.body,
  })
  const name = wrapper.get('input[name=name]')
  const email = wrapper.get('input[name=email]')
  const password = wrapper.get('input[name=password]')
  const confirmation = wrapper.get('input[name=confirm-password]')
  expect(password.attributes('minlength')).toBe('12')
  expect(password.attributes('autocomplete')).toBe('new-password')
  await name.setValue('  Alice  ')
  await email.setValue('alice@example.com')
  await password.setValue('secure-password')
  await confirmation.setValue('different-password')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('submit')).toBeUndefined()
  expect(confirmation.attributes('aria-invalid')).toBe('true')
  expect(wrapper.get(`[id="${confirmation.attributes('aria-describedby')}"]`).text()).toBe(
    'Passwords do not match.',
  )
  expect(document.activeElement).toBe(confirmation.element)
  await confirmation.setValue('secure-password')
  expect(confirmation.attributes('aria-invalid')).toBeUndefined()
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('submit')).toEqual([
    [{ name: 'Alice', email: 'alice@example.com', password: 'secure-password' }],
  ])
  await wrapper.setProps({ success: 'Account created' })
  expect(wrapper.get('[role=status]').text()).toBe('Account created')
  expect(wrapper.get('fieldset').element.disabled).toBe(true)
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('submit')).toHaveLength(1)
})
