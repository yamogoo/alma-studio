import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import Button from '../actions/button/Button.vue'
import Icon from '../data-display/icon/Icon.vue'
import OpacityInput from '../forms/opacity-input/OpacityInput.vue'
import SearchField from '../forms/search-input/SearchField.vue'
import PageTransition from '../motion/page-transition/PageTransition.vue'
import Footer from './footer/Footer.vue'
import Form from './form/Form.vue'
import GroupHeader from './group-header/GroupHeader.vue'
import ValuesGroup from './group-header/ValuesGroup.vue'
import Container from './layout/Container.vue'
import Content from './layout/Content.vue'
import Inset from './layout/Inset.vue'
import Layout from './layout/Layout.vue'
import Spacer from './layout/Spacer.vue'
import ScrollView from './scroll-view/ScrollView.vue'

const meta = { title: 'Components/Layout/Layout Patterns' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const SettingsPanel: Story = {
  render: () => ({
    components: { Content, Container, Footer, Form, GroupHeader, Icon, Inset, Layout, OpacityInput, ScrollView, SearchField, Spacer, ValuesGroup },
    setup: () => ({ search: ref('Palette'), opacity: ref(0.5) }),
    template: `<Container style="max-width:480px">
      <GroupHeader title="Appearance" align="start" />
      <Inset horizontal="md" vertical="sm">
        <ScrollView label="Appearance settings" style="max-height:140px">
          <Form label="Appearance">
            <ValuesGroup>
              <template #icon><Icon name="palette" /></template>
              <SearchField v-model="search" aria-label="Search palettes" />
            </ValuesGroup>
            <OpacityInput v-model="opacity" />
          </Form>
        </ScrollView>
      </Inset>
      <Footer><Layout orientation="horizontal"><Content>Selected opacity</Content><Spacer /><output aria-label="Current opacity">{{ opacity }}</output></Layout></Footer>
    </Container>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: 'Search palettes' })
    await userEvent.click(search)
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }))
    await expect(search).toHaveValue('')
    await expect(search).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: 'Increase value' }))
    await expect(canvas.getByRole('spinbutton', { name: 'Opacity percent' })).toHaveValue(51)
    await expect(canvas.getByLabelText('Current opacity')).toHaveTextContent('0.51')
  },
}

export const DirectionalPages: Story = {
  render: () => ({
    components: { Button, PageTransition },
    setup: () => ({ page: ref(1), direction: ref<'forward' | 'back'>('forward') }),
    template: `<div class="story-stack">
      <div class="story-row">
        <Button :disabled="page === 1" @click="direction = 'back'; page--">Back</Button>
        <Button :disabled="page === 3" @click="direction = 'forward'; page++">Next</Button>
      </div>
      <PageTransition :direction="direction"><p :key="page">Page {{ page }} of 3</p></PageTransition>
    </div>`,
  }),
}
