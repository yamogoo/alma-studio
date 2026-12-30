import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import LoginForm from './LoginForm.vue'
import AuthFormStory from '../../../storybook/auth/AuthFormStory.vue'

const meta = {
  title: 'Templates/LoginForm',
  component: LoginForm,
  args: {
    title: 'Login to your account',
    description: 'Enter your email below to login to your account',
    submitLabel: 'Login',
    onSubmit: fn(),
    forgotPasswordHref: '/forgot-password',
    registerHref: '/register',
  },
  render: args => ({
    components: { AuthFormStory },
    setup: () => ({ args }),
    template: '<AuthFormStory v-bind="args" kind="login" />',
  }),
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'Email and password login template. Handle the submit event in the application and supply recovery and registration URLs when available.' } },
  },
} satisfies Meta<typeof LoginForm>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Validation: Story = {
  tags: ['!autodocs'],
  play: async ({ args, canvas, userEvent }) => {
    const email = canvas.getByRole('textbox', { name: 'Email' })
    const password = canvas.getByLabelText('Password', { selector: 'input' })
    const submit = canvas.getByRole('button', { name: 'Login' })

    await userEvent.type(email, 'invalid-email')
    await userEvent.type(password, 'storybook-login')
    await userEvent.click(submit)
    await expect(email).toBeInvalid()
    await expect(args.onSubmit).not.toHaveBeenCalled()

    await userEvent.clear(email)
    await userEvent.type(email, 'person@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    await expect(password).toHaveAttribute('type', 'text')
    await userEvent.click(canvas.getByRole('button', { name: 'Hide password' }))
    await userEvent.click(submit)
    await expect(args.onSubmit).toHaveBeenCalledTimes(1)
    await expect(args.onSubmit).toHaveBeenCalledWith({
      email: 'person@example.com',
      password: 'storybook-login',
    })
  },
}

export const Pending: Story = {
  args: { pending: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('form')).toHaveAttribute('aria-busy', 'true')
    await expect(canvas.getByRole('textbox', { name: 'Email' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Please wait…' })).toBeDisabled()
  },
}
