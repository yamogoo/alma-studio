import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent } from 'storybook/test'
import { ref } from 'vue'
import { AccordionSection, Button, ColorInput, ColorSwatch, Field, InfoButton, Inline, LabeledCheckbox, Link, MainMenu, MainMenuItem, MetaInfo, PalettePreview, RangeBar, ScaleBar, Section, SectionHeader, Sidebar, Slider, Stack, Surface, SurfaceHeader, Swatch, Switch, Tag, Text, ThemePicker } from './index'

const components = { AccordionSection, Button, ColorInput, ColorSwatch, Field, InfoButton, Inline, LabeledCheckbox, Link, MainMenu, MainMenuItem, MetaInfo, PalettePreview, RangeBar, ScaleBar, Section, SectionHeader, Sidebar, Slider, Stack, Surface, SurfaceHeader, Swatch, Switch, Tag, Text, ThemePicker }
const meta = { title: 'Components/Editor/Compositions', parameters: { layout: 'padded' } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
export const FieldsAndStates: Story = {
  render: () => ({ components, setup: () => ({ checked: ref(true), value: ref(32), theme: ref('light'), color: ref('#12ab34') }), template: `<Stack style="max-width:500px">
    <SurfaceHeader title="Editor controls"><template #actions><InfoButton label="About editor"><template #content>Shared Alma components.</template></InfoButton></template></SurfaceHeader>
    <Field label="Seed color"><ColorInput v-model="color"/></Field>
    <LabeledCheckbox v-model="checked" label="Persist draft"/><LabeledCheckbox label="Unavailable" disabled/>
    <Switch v-model="checked" label="Live preview"/><Switch label="Unavailable switch" disabled/>
    <Field label="Control size"><Slider v-model="value" :min="16" :max="80"/></Field>
    <ThemePicker v-model="theme"/><Inline><Tag>Override</Tag><Swatch hex="#12ab34"/><ColorSwatch color="#6750a4"/></Inline>
    <Text as="div" variant="body-sm" color="error">Invalid reference</Text><Text as="div" variant="body-sm" disabled>Disabled message</Text><Text disabled>Disabled text</Text>
    <Surface disabled>Disabled surface</Surface><Link href="#reference" disabled>Disabled link</Link><MetaInfo message="Alma Tokens" version="0.1.0"/>
  </Stack>` }),
  play: async ({ canvas, userEvent }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Persist draft' })
    await expect(checkbox).toBeChecked()
    await userEvent.click(canvas.getByRole('switch', { name: 'Live preview' }))
    await expect(checkbox).not.toBeChecked()
    await expect(canvas.getByRole('checkbox', { name: 'Unavailable' })).toBeDisabled()
    const slider = canvas.getByRole('slider', { name: 'Control size' })
    await fireEvent.input(slider, { target: { value: '33' } })
    await expect(slider).toHaveValue('33')
  },
}
export const SectionsAndNavigation: Story = {
  render: () => ({ components, setup: () => ({ active: ref('colors') }), template: `<Inline style="align-items:stretch;max-width:700px">
    <Sidebar :width="180" divider><MainMenu aria-label="Editor"><MainMenuItem label="Colors" :active="active==='colors'" @click="active='colors'"/><MainMenuItem label="Typography" :active="active==='type'" @click="active='type'"/></MainMenu></Sidebar>
    <Section style="flex:1"><SectionHeader title="Color tools"/><AccordionSection title="Palette"><PalettePreview :items="[{id:'a',name:'Accent / 500',color:'#4238fe'},{id:'b',name:'Neutral / 500',color:'#8a9197'}]" layout="grid"/></AccordionSection><Field label="Range"><RangeBar :start="20" :end="65"/></Field><Field label="Scale"><ScaleBar :value="40"/></Field></Section>
  </Inline>` }),
}
