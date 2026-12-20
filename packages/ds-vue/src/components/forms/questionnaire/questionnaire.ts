import type { RadioOption } from '../radio-group/RadioGroup.vue'

interface Question {
  id: string
  label: string
  description?: string
  required?: boolean
}

export type QuestionnaireQuestion = Question & (
  | { type: 'text'; placeholder?: string }
  | { type: 'single' | 'multiple'; options: readonly RadioOption[] }
)
export type QuestionnaireAnswer = string | string[]
