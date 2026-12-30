import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import RegistrationForm from './RegistrationForm.vue'
import AuthFormStory from '../../../storybook/auth/AuthFormStory.vue'

const meta = {
  title: 'Templates/RegistrationForm',
  component: RegistrationForm,
  args: {
    description: 'Enter your details to get started.',
    submitLabel: 'Create Account',
    passwordHint: 'Use 12–128 characters; avoid common passwords.',
    onSubmit: fn(),
    loginHref: '/login',
  },
  render: args => ({
    components: { AuthFormStory },
    setup: () => ({ args }),
    template: '<AuthFormStory v-bind="args" kind="registration" />',
  }),
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'Registration template with email and password confirmation. Handle the submit event in the application and pass pending, error or success to present the result.' } },
  },
} satisfies Meta<typeof RegistrationForm>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Validation: Story = {
  tags: ['!autodocs'],
  play: async ({ args, canvas, userEvent }) => {
    const password = canvas.getByLabelText('Password', { selector: 'input', exact: true })
    const confirmation = canvas.getByLabelText('Confirm password', { selector: 'input' })
    const submit = canvas.getByRole('button', { name: 'Create Account' })

    await userEvent.type(canvas.getByRole('textbox', { name: 'Name' }), 'Sample Person')
    await userEvent.type(canvas.getByRole('textbox', { name: 'Email' }), 'person@example.com')
    await userEvent.type(password, 'storybook-registration')
    await userEvent.type(confirmation, 'different-password')
    await userEvent.click(submit)
    await expect(confirmation).toBeInvalid()
    await expect(confirmation).toHaveAccessibleDescription('Passwords do not match.')
    await expect(confirmation).toHaveFocus()
    await expect(args.onSubmit).not.toHaveBeenCalled()

    await userEvent.clear(confirmation)
    await userEvent.type(confirmation, 'storybook-registration')
    await userEvent.click(submit)
    await expect(confirmation).toBeValid()
    await expect(args.onSubmit).toHaveBeenCalledTimes(1)
    await expect(args.onSubmit).toHaveBeenCalledWith({
      name: 'Sample Person',
      email: 'person@example.com',
      password: 'storybook-registration',
    })
  },
}

export const Success: Story = {
  args: { success: 'Check your email to verify your account.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Check your email')
    await expect(canvas.getByRole('button', { name: 'Create Account' })).toBeDisabled()
    await expect(canvas.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  },
}
