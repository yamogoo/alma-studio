export interface AuthFormProps {
  title?: string
  description?: string
  emailLabel?: string
  passwordLabel?: string
  showPasswordLabel?: string
  hidePasswordLabel?: string
  submitLabel?: string
  pendingLabel?: string
  /** Disable editing and submission while the application handles a request. */
  pending?: boolean
  disabled?: boolean
  loading?: boolean
  showProviders?: boolean
  showRegistration?: boolean
  /** Submission error supplied by the application. */
  error?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegistrationCredentials extends LoginCredentials {
  name: string
}
