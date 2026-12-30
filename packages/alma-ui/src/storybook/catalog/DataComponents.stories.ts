import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { Alert, AspectRatio, Avatar, Button, ButtonGroup, Chart, CodeBlock, DataTable, Direction, Kbd, Resizable, Spinner, Text, Toggle, ToggleGroup } from '../../index'

const meta = { title: 'Components/Data Display/Catalog Examples' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const rows = [
  { name: 'Workspace', count: 12 },
  { name: 'Archive', count: 3 },
  { name: 'Shared', count: 8 },
  { name: 'Drafts', count: 5 },
]
const columns = [
  { key: 'name', label: 'Collection', value: (row: typeof rows[number]) => row.name, sortable: true },
  { key: 'count', label: 'Files', value: (row: typeof rows[number]) => row.count, sortable: true },
]

export const SortableTable: Story = {
  render: () => ({
    components: { DataTable },
    setup: () => ({ rows, columns, rowKey: (row: typeof rows[number]) => row.name }),
    template: '<DataTable label="Collections" :rows="rows" :columns="columns" :row-key="rowKey" :page-size="2" filterable />',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Files' }))
    const table = canvas.getByRole('table', { name: 'Collections' })
    await expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Archive')
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }))
    await expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Shared')
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Filter rows' }), 'draft')
    await expect(within(table).getAllByRole('row')).toHaveLength(2)
    await expect(within(table).getByText('Drafts')).toBeVisible()
  },
}

export const ChartAndCode: Story = {
  render: () => ({
    components: { Chart, CodeBlock },
    setup: () => ({ data: rows.map(row => ({ label: row.name, value: row.count })), code: 'const preview = { format: "json" }' }),
    template: `<div class="story-stack" style="max-width: 600px">
      <Chart label="Files by collection" :data="data" />
      <CodeBlock title="Export settings" language="javascript" :code="code" />
    </div>`,
  }),
}

export const Primitives: Story = {
  render: () => ({
    components: { Alert, AspectRatio, Avatar, Button, ButtonGroup, Direction, Kbd, Resizable, Spinner, Text, Toggle, ToggleGroup },
    setup: () => ({ options: [{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }, { value: 'board', label: 'Board', disabled: true }] }),
    template: `<div class="story-stack" style="max-width: 600px">
      <Alert title="Changes saved" intent="success">Your workspace is up to date.</Alert>
      <ButtonGroup label="View actions">
        <Toggle>Show grid</Toggle>
        <Button intent="action" treatment="transparent" size="md">Export <Kbd>⌘ E</Kbd></Button>
      </ButtonGroup>
      <ToggleGroup label="Layout" :options="options" />
      <Direction dir="rtl" locale="ar"><Text lang="ar">عرض مساحة العمل</Text></Direction>
      <Resizable label="Resize preview">
        <template #first><AspectRatio :ratio="2"><div class="story-stack"><Avatar label="Alex" initials="A" /></div></AspectRatio></template>
        <template #second><Spinner label="Loading preview" /></template>
      </Resizable>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button', { name: 'Show grid' })
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('radio', { name: 'List' }))
    await expect(canvas.getByRole('radio', { name: 'List' })).toHaveAttribute('aria-checked', 'true')
    const handle = canvas.getByRole('separator', { name: 'Resize preview' })
    const initial = handle.getAttribute('aria-valuenow')
    handle.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(handle.getAttribute('aria-valuenow')).not.toBe(initial)
  },
}
