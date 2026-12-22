import { mapInputs, test, type Condition } from '@alma-tokens/core-tokens/binding'

type Value = string | boolean | number
type Values = Record<string, Value>
type Part = { id: string; component: string; name: string; label?: string; settings?: Values; when?: Condition }
type Slot = { id: string; owner: string; outlet: string; min: number; max: number; fallback: string[];
  content: string[]; accept: {component: string; variants: 'all'}[] }
const flag = (name: string, initial = false) => ({ name, initial, choices: [false, true] })
const enabled = (key: string): Condition => ({ equals: [key, true] })

// Compile the authored order into the same addressable parts and outlets as Product DS.
function accountForm(registration: boolean) {
  const parts: Part[] = []
  const slots: Slot[] = []
  const bindings: Record<string, { source: string }> = {}
  function add(owner: string, id: string, component: string, name: string, settings?: Values, label?: string, when?: Condition, outlet = 'default') {
    parts.push({ id, component, name, ...settings && { settings }, ...label && { label }, ...when && { when } })
    if (!owner) return
    let slot = slots.find(s => s.owner === owner && s.outlet === outlet)
    if (!slot) {
      slot = { id: owner + '_' + outlet, owner, outlet, min: 0, max: 1, content: [], fallback: [], accept: [] }
      slots.push(slot)
    }
    slot.content.push(id)
    slot.max = slot.content.length
    if (!slot.accept.some(p => p.component === component)) slot.accept.push({ component, variants: 'all' })
  }
  const title = registration ? 'Create your account' : 'Login to your account'
  add('', 'form', 'form', 'Form', { native: true })
  add('form', 'panel', 'container', 'Container · Panel', { preset: 'panel', maxInlineSize: 'auth' })
  add('panel', 'body', 'stack', 'Stack', { gap: 'lg' })
  add('body', 'header', 'stack', 'Stack · Header', { gap: 'sm' })
  add('header', 'heading', 'text', 'Heading', { as: 'h2', variant: 'title-md' }, title)
  add('header', 'description', 'text', 'Text', { color: 'secondary' },
    registration ? 'Begin with Quantum Academy' : 'Enter your email below to login to your account')
  add('body', 'fields', 'stack', 'Stack · Fields', { gap: 'md' })
  function field(id: string, label: string, type: string, autocomplete: string) {
    const group = id + 'Group'
    const password = type === 'password'
    add('fields', group, 'field', 'FormField · ' + label)
    add(group, id + 'Label', 'label', 'Label', { for: id }, label)
    add(group, id, password ? 'passwordInput' : 'input', password ? 'PasswordInput' : 'Input', {
      name: id, required: true, autocomplete, ...password
        ? { showLabel: 'Show password', hideLabel: 'Hide password', maxlength: 128, ...registration && { minlength: 12 } }
        : { type },
    }, label)
    bindings[id + '.disabled'] = { source: 'disabled' }
  }
  if (registration) field('name', 'Name', 'text', 'name')
  field('email', 'Email', 'email', registration ? 'email' : 'username')
  field('password', 'Password', 'password', registration ? 'new-password' : 'current-password')
  if (registration) {
    add('passwordGroup', 'hint', 'text', 'Hint', { variant: 'caption-md', color: 'secondary' }, 'Use at least 12 characters.')
    field('confirm-password', 'Confirm password', 'password', 'new-password')
  } else {
    add('fields', 'recovery', 'inline', 'Inline · End', { justify: 'end' }, undefined, enabled('showRecovery'))
    add('recovery', 'recover', 'link', 'Link', { href: '#forgot-password' }, 'Forgot password?')
  }
  add('body', 'actions', 'stack', 'Stack · Actions', { gap: 'action' })
  add('actions', 'submitButton', 'button', 'Button · Submit', { type: 'submit', intent: 'accent', treatment: 'solid' },
    registration ? 'Create account' : 'Login')
  if (registration) add('actions', 'divider', 'text', 'Provider divider', { variant: 'caption-md', color: 'secondary' },
    'or continue with email', enabled('showProviders'))
  add('actions', 'provider', 'button', 'Button · Provider', { type: 'button', intent: 'neutral', treatment: 'solid' },
    registration ? 'Continue with Google' : 'Login with Google', enabled('showProviders'))
  add('provider', 'logo', 'almaBrand', 'Provider logo', { logo: 'google_mark_default', decorative: true, size: 'md' }, undefined, undefined, 'leading')
  add('body', 'navigation', 'inline', 'Inline · Center', { justify: 'center', wrap: true, gap: 'sm' }, undefined, enabled('showRegistration'))
  add('navigation', 'prompt', 'text', 'Text', undefined, registration ? 'Already have an account?' : "Don't have an account?")
  add('navigation', 'navigate', 'link', 'Link', { href: registration ? '#sign-in' : '#sign-up' }, registration ? 'Log in' : 'Sign up')
  add('body', 'footer', 'container', 'Container · Content', { preset: 'content' }, undefined, enabled('showFooter'))
  add('footer', 'privacy', 'text', 'Text', { variant: 'body-sm', color: 'secondary' }, 'Information about how we process your personal data can be found in our ')
  add('privacy', 'policy', 'link', 'Link', { href: '#privacy' }, 'Privacy Policy')
  for (const part of ['form','submitButton','provider']) bindings[part + '.disabled'] = { source: 'disabled' }
  bindings['form.busy'] = { source: 'loading' }
  return {
    id: registration ? 'registration-form' : 'login-form', name: registration ? 'RegistrationForm' : 'LoginForm',
    parts, slots, bindings, locks: {}, events: { submit: { part: 'form', on: 'submit' as const }, providerClick: { part: 'provider', on: 'click' as const } },
    facets: { disabled: flag('disabled'), loading: flag('loading'), showProviders: flag('showProviders', true),
      showRegistration: flag('showRegistration', true), showFooter: flag('showFooter', true),
      ...!registration && { showRecovery: flag('showRecovery', true) } },
  }
}
export const compositions = { loginForm: accountForm(false), registrationForm: accountForm(true) }
export type CompositionRecipe = ReturnType<typeof accountForm>

// The runtime adapter consumes the same facet bindings as the exported mapping.
export function recipeParts(recipe: CompositionRecipe, values: Record<string, boolean>) {
  const initial = Object.fromEntries(Object.entries(recipe.facets).map(([key, f]) => [key, f.initial]))
  const args = { ...initial, ...values }
  const mapped = mapInputs({ ...recipe, inherited: {}, variantOverrides: {}, initial }, args)
  return recipe.parts.filter(part => !part.when || test(part.when, key => args[key])).map(part => {
    const props = { ...part.settings }
    for (const [address, value] of Object.entries(mapped)) {
      const [owner, prop] = address.split('.')
      if (owner === part.id) props[prop] = value
    }
    return { ...part, props }
  })
}
