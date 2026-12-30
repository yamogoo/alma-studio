import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, userEvent, within } from 'storybook/test'
import Accordion from './Accordion.vue'
import AccordionItem from './AccordionItem.vue'
import AccordionTrigger from './AccordionTrigger.vue'
import AccordionContent from './AccordionContent.vue'

const components = { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
const meta = {
  title: 'Components/Data Display/Accordion',
  component: Accordion,
  subcomponents: { AccordionItem, AccordionTrigger, AccordionContent },
  args: { multiple: false, collapsible: true, disabled: false, defaultValue: [] },
  parameters: {
    design: {
      type: 'figma',
      url: 'https://www.figma.com/design/kK2aPhBCSrX3cYnON2JwS8?node-id=2261-16702',
    },
    docs: {
      description: {
        component:
          'Compose AccordionItem, AccordionTrigger and AccordionContent. v-model is an array of expanded item values; omit it to use defaultValue. Slots accept rich content. Ark owns native buttons, ARIA relationships and keyboard navigation.',
      },
    },
  },
  render: (args) => ({
    components,
    setup: () => ({ args }),
    template: `<div style="inline-size: min(835px, 100%)">
      <Accordion v-bind="args">
        <AccordionItem value="start">
          <AccordionTrigger>Where do I start?</AccordionTrigger>
          <AccordionContent><p>Start Foundations in Academy. Its first lesson uses the X gate to turn |0⟩ into |1⟩.</p></AccordionContent>
        </AccordionItem>
        <AccordionItem value="knowledge">
          <AccordionTrigger>What knowledge does the start require?</AccordionTrigger>
          <AccordionContent><p>The first lesson introduces basis states, the X gate and measurement probabilities.</p></AccordionContent>
        </AccordionItem>
        <AccordionItem value="disabled" disabled>
          <AccordionTrigger>Unavailable chapter</AccordionTrigger>
          <AccordionContent><p>This chapter is not available yet.</p></AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>`,
  }),
} satisfies Meta<typeof Accordion>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const first = canvas.getByRole('button', { name: 'Where do I start?' })
    await expect(first).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(first)
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(first)
    await expect(first).toHaveAttribute('aria-expanded', 'false')
  },
}
export const Expanded: Story = { args: { defaultValue: ['start'] } }
export const Multiple: Story = {
  args: { multiple: true, defaultValue: ['start', 'knowledge'] },
}
export const NonCollapsible: Story = { args: { collapsible: false } }
export const Disabled: Story = { args: { disabled: true } }
export const Narrow: Story = {
  decorators: [
    () => ({ template: '<div style="inline-size: 320px; max-inline-size: 100%"><story /></div>' }),
  ],
  args: { multiple: true, defaultValue: ['start', 'knowledge'] },
}
export const RichContent: Story = {
  render: (args) => ({
    components,
    setup: () => ({ args }),
    template: `<Accordion v-bind="args" :default-value="['sources']">
      <AccordionItem value="sources">
        <AccordionTrigger>Project details</AccordionTrigger>
        <AccordionContent>
          <p>Review the project details and record any follow-up items.</p>
          <ul><li><a href="#accordion-example-notes">Go to notes</a></li></ul>
          <label>Notes <input id="accordion-example-notes" placeholder="Add a note" /></label>
        </AccordionContent>
      </AccordionItem>
    </Accordion>`,
  }),
}
