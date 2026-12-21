import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Code from './code/Code.vue'
import AlmaBrand from './alma-brand/AlmaBrand.vue'
import Image from './image/Image.vue'
import LogoThumbnail from './logo-thumbnail/LogoThumbnail.vue'
import PaletteStripItem from './palette-preview/PaletteStripItem.vue'
import PaletteSwatch from './swatch/PaletteSwatch.vue'
import SwatchPreview from './swatch/SwatchPreview.vue'
import StaticField from './value-field/StaticField.vue'
import ValueField from './value-field/ValueField.vue'
import Icon from './icon/Icon.vue'
import PreviewArea from '../surfaces/preview-area/PreviewArea.vue'

const meta = { title: 'Components/Data Display/Display Patterns' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const CodeSample: Story = {
  render: () => ({
    components: { Code },
    setup: () => ({ code: 'const label = "<button>Export</button>"\nconsole.log(label)' }),
    template: '<Code :code="code" language="javascript" />',
  }),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('.token.keyword')).toHaveTextContent('const'))
    await expect(canvasElement.querySelector('code')).toHaveTextContent('<button>Export</button>')
    await expect(canvasElement.querySelector('code button')).not.toBeInTheDocument()
    const code = canvasElement.querySelector('code')!
    const style = getComputedStyle(code)
    const normalize = (value: string) => value.replace(/["']/g, '').replace(/\s*,\s*/g, ',').trim()
    for (const property of ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing']) {
      const token = `--${dsPrefix}-typography-code-md-${property.replaceAll('-', '')}`
      const fallback = property === 'font-family' ? ',Geist Mono Variable,monospace' : ''
      await expect(normalize(style.getPropertyValue(property))).toBe(normalize(style.getPropertyValue(token)) + fallback)
    }
  },
}

export const CodeFigure: Story = {
  render: () => ({
    components: { Code },
    setup: () => ({ code: JSON.stringify({ style: 'base-nova', rsc: true, tailwind: { config: '', css: 'app/globals.css', baseColor: 'neutral', cssVariables: true } }, null, 2) }),
    template: '<Code title="components.json" language="json" :code="code" :line-numbers="false" :active-line="8" />',
  }),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('figcaption')).toHaveTextContent('components.json')
    await expect(canvasElement.querySelector('[data-code-highlight="8"]')).toBeInTheDocument()
    await waitFor(() => expect(canvasElement.querySelector('.token.property')).toBeInTheDocument())
  },
}

export const ValuesAndSwatches: Story = {
  render: () => ({
    components: { Icon, LogoThumbnail, PaletteStripItem, PaletteSwatch, SwatchPreview, PreviewArea, StaticField, ValueField },
    setup: () => ({
      items: [
        { id: 'base', name: 'Base', color: '#4238fe' },
        { id: 'support', name: 'Support', color: '#8a9197' },
        { id: 'tint', name: 'Tint', color: '#e9eced' },
      ],
    }),
    template: `<div class="story-stack" style="max-width:420px">
      <PreviewArea><LogoThumbnail label="Palette"><Icon name="palette" :size="24" /></LogoThumbnail></PreviewArea>
      <PaletteStripItem title="Default palette" :items="items" selected />
      <div class="story-row"><PaletteSwatch color="#4238fe" name="Base" /><SwatchPreview color="#8a9197" name="Support" /></div>
      <ValueField label="Layer" value="12" align="start" />
      <StaticField value="100%" align="start" prominence="low" />
    </div>`,
  }),
}

export const CompanyLogos: Story = {
  render: () => ({
    components: { AlmaBrand },
    template: `<div class="story-row">
      <AlmaBrand logo="google_mark_default" size="lg" />
      <AlmaBrand logo="github_mark_monochrome" size="lg" />
      <AlmaBrand logo="stripe_standard_default" size="lg" />
    </div>`,
  }),
}

export const Thumbnails: Story = {
  render: () => ({
    components: { Image },
    template: '<div class="story-row"><Image size="sm" /><Image /><Image size="lg" /></div>',
  }),
}
