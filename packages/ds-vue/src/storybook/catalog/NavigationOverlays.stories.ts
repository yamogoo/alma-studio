import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { ref } from 'vue'
import { AlertDialog, Breadcrumb, Button, Collapsible, Command, ContextMenu, Drawer, HoverCard, Menubar, NavigationMenu, Popover, Sheet, Text } from '../../index'

const meta = { title: 'Components/Overlays/Catalog Examples' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
const items = [{ value: 'edit', label: 'Edit title' }, { value: 'duplicate', label: 'Duplicate' }, { value: 'archive', label: 'Archive' }]

export const ModalPanels: Story = {
  render: () => ({
    components: { AlertDialog, Button, Drawer, Sheet },
    setup: () => ({ result: ref('') }),
    template: `<div class="story-stack">
      <AlertDialog destructive title="Archive this collection?" description="You can restore it from the archive." confirm-label="Archive" @confirm="result = 'Archived'">
        <template #trigger><Button size="md">Archive collection</Button></template>
      </AlertDialog>
      <Drawer title="Export options" description="Choose an export format."><template #trigger><Button size="md">Open drawer</Button></template></Drawer>
      <Sheet title="Collection details" description="View information about the selected collection."><template #trigger><Button size="md">Open side panel</Button></template></Sheet>
      <output aria-label="Result">{{ result }}</output>
    </div>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Archive collection' }))
    const dialog = await body.findByRole('alertdialog', { name: 'Archive this collection?' })
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus())
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }))
    await expect(canvas.getByLabelText('Result')).toHaveTextContent('Archived')
    await userEvent.click(canvas.getByRole('button', { name: 'Open drawer' }))
    await waitFor(() => expect(body.getByRole('dialog', { name: 'Export options' })).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await userEvent.click(await canvas.findByRole('button', { name: 'Open side panel' }))
    await waitFor(() => expect(body.getByRole('dialog', { name: 'Collection details' })).toBeVisible())
    await userEvent.keyboard('{Escape}')
  },
}

export const Commands: Story = {
  render: () => ({
    components: { Button, Command, ContextMenu, Menubar },
    setup: () => ({ items, result: ref(''), groups: [{ id: 'collection', label: 'Collection', items }, { id: 'view', label: 'View', items: [{ value: 'grid', label: 'Grid view' }] }] }),
    template: `<div class="story-stack">
      <Menubar label="Workspace commands" :groups="groups" @select="result = $event.label" />
      <ContextMenu label="Collection actions" :items="items" @select="result = $event.label">
        <Button size="md" intent="action" treatment="subtle">Collection context</Button>
      </ContextMenu>
      <Command :items="items" title="Command palette" @select="result = $event.label">
        <template #trigger><Button size="md">Find a command</Button></template>
      </Command>
      <output aria-label="Command result">{{ result }}</output>
    </div>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Find a command' }))
    await userEvent.type(await body.findByRole('searchbox', { name: 'Search commands' }), 'dupl')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(canvas.getByLabelText('Command result')).toHaveTextContent('Duplicate')
    const contextTrigger = canvas.getByRole('button', { name: 'Collection context' })
    await userEvent.pointer({ target: contextTrigger, keys: '[MouseRight]' })
    await userEvent.click(await body.findByRole('menuitem', { name: 'Archive' }))
    await expect(canvas.getByLabelText('Command result')).toHaveTextContent('Archive')
    await waitFor(() => expect(contextTrigger).toHaveAttribute('aria-expanded', 'false'))
    await waitFor(() => expect(body.queryByRole('menu')).not.toBeInTheDocument())
    contextTrigger.focus()
    await waitFor(() => expect(contextTrigger).toHaveFocus())
    await fireEvent.keyDown(contextTrigger, { key: 'F10', shiftKey: true })
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit title' }))
    await expect(canvas.getByLabelText('Command result')).toHaveTextContent('Edit title')
  },
}

export const Navigation: Story = {
  render: () => ({
    components: { Breadcrumb, Button, Collapsible, HoverCard, NavigationMenu, Popover, Text },
    setup: () => ({
      trail: [{ label: 'Workspace', href: '#workspace' }, { label: 'Collections' }],
      groups: [{ value: 'workspace', label: 'Workspace', links: [{ label: 'Overview', href: '#workspace', current: true }, { label: 'Settings', href: '#settings' }] }],
    }),
    template: `<div class="story-stack" id="workspace">
      <Breadcrumb :items="trail" />
      <NavigationMenu label="Workspace navigation" :groups="groups" />
      <Collapsible label="Show details"><Text>Updated today.</Text></Collapsible>
      <Popover title="Quick settings"><template #trigger><Button size="md">Settings</Button></template><Text>Choose a display mode.</Text></Popover>
      <HoverCard><template #trigger><a href="#workspace">View workspace</a></template><Text>Three active collections.</Text></HoverCard>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show details' }))
    await expect(canvas.getByText('Updated today.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Settings' }))
    await waitFor(() => expect(canvas.getByText('Choose a display mode.')).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await userEvent.click(canvas.getByRole('button', { name: 'Workspace' }))
    await waitFor(() => expect(canvas.getByRole('link', { name: 'Overview' })).toBeVisible())
  },
}
