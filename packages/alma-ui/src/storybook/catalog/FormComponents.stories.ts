import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { ref } from 'vue'
import { Calendar, DatePicker, InputGroup, InputOTP, Label, NativeSelect, Questionnaire, RadioGroup, Text, Textarea, type QuestionnaireAnswer, type QuestionnaireQuestion } from '../../index'

const meta = { title: 'Components/Forms/Catalog Examples' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Fields: Story = {
  render: () => ({
    components: { InputGroup, InputOTP, Label, NativeSelect, RadioGroup, Text, Textarea },
    setup: () => ({ otp: ref(''), notes: ref(''), options: [{ value: 'personal', label: 'Personal' }, { value: 'team', label: 'Team' }] }),
    template: `<div class="story-stack" style="max-width: 420px">
      <Label for="catalog-project">Project URL</Label>
      <InputGroup id="catalog-project">
        <template #leading-slot><Text color="secondary">https://</Text></template>
      </InputGroup>
      <Label for="catalog-format">Format</Label>
      <NativeSelect id="catalog-format"><option>JSON</option><option>CSS</option></NativeSelect>
      <Label for="catalog-notes">Notes</Label>
      <Textarea v-model="notes" id="catalog-notes" />
      <RadioGroup label="Workspace type" :options="options" />
      <InputOTP label="Verification code" :length="4" @complete="otp = $event" />
      <output aria-label="Entered code">{{ otp }}</output>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Format'), 'CSS')
    await expect(canvas.getByLabelText('Format')).toHaveValue('CSS')
    await userEvent.click(canvas.getByRole('radio', { name: 'Team' }))
    await expect(canvas.getByRole('radio', { name: 'Team' })).toBeChecked()
    const fields = canvas.getAllByRole('textbox').filter(field => field.getAttribute('autocomplete') === 'one-time-code')
    await userEvent.click(fields[0])
    await userEvent.keyboard('2649')
    await expect(canvas.getByLabelText('Entered code')).toHaveTextContent('2649')
  },
}

export const Dates: Story = {
  render: () => ({
    components: { Calendar, DatePicker },
    setup: () => ({ date: ref(['2026-06-12']) }),
    template: `<div class="story-stack">
      <DatePicker v-model="date" locale="en-US" label="Choose a date" />
      <Calendar v-model="date" locale="en-US" label="June calendar" />
      <output aria-label="Selected date">{{ date.join(' – ') }}</output>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Choose a date' }))
    const calendar = await canvas.findByRole('button', { name: 'Choose a date', expanded: true })
    const panel = canvas.getByText('16', { selector: '#' + CSS.escape(calendar.getAttribute('aria-controls')!) + ' *' })
    await userEvent.click(panel)
    await expect(canvas.getByLabelText('Selected date')).toHaveTextContent('2026-06-16')
    const inline = within(canvas.getByRole('group', { name: 'June calendar' }))
    await expect(inline.getByText('16').getAttribute('data-selected')).not.toBeNull()
  },
}

const questions: QuestionnaireQuestion[] = [
  { id: 'format', type: 'single', label: 'Export format', required: true, options: [{ label: 'CSS', value: 'css' }, { label: 'JSON', value: 'json' }] },
  { id: 'assets', type: 'multiple', label: 'Include assets', options: [{ label: 'Icons', value: 'icons' }, { label: 'Fonts', value: 'fonts' }] },
  { id: 'notes', type: 'text', label: 'Additional notes' },
]

export const ExportQuestionnaire: Story = {
  render: () => ({
    components: { Questionnaire },
    setup: () => ({ questions, submitted: ref<Record<string, QuestionnaireAnswer>>({}) }),
    template: `<div class="story-stack" style="max-width: 420px">
      <Questionnaire :questions="questions" @submit="submitted = $event" />
      <output aria-label="Answers">{{ JSON.stringify(submitted) }}</output>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('button', { name: 'Next' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('radio', { name: 'CSS' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Next' }))
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Icons' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Next' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Skip' }))
    await expect(canvas.getByLabelText('Answers')).toHaveTextContent('{"format":"css","assets":["icons"]}')
  },
}
