import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import Tree from './Tree.vue'
import TreeContainer from './TreeContainer.vue'
import TreeStack from './TreeStack.vue'
import TreeItem from './TreeItem.vue'

const meta = {
  title: 'Components/Navigation/Tree',
  component: Tree,
  args: { label: 'Library', inlineDensity: 'default', defaultSelectedValue: 'colors', guides: true },
  argTypes: { inlineDensity: { control: 'select', options: ['compact', 'default', 'comfortable'] } },
} satisfies Meta<typeof Tree>

export default meta
type Story = StoryObj<typeof meta>

export const Navigation: Story = {
  render: args => ({
    components: { Tree, TreeStack, TreeContainer, TreeItem },
    setup: () => ({ args }),
    template: `
      <Tree v-bind="args">
        <TreeContainer><TreeStack>
          <TreeItem value="library" label="Library" default-expanded>
            <template #children>
              <TreeItem value="colors" label="Colors" />
              <TreeItem value="archived" label="Archived" disabled />
              <TreeItem value="shapes" label="Shapes" />
            </template>
          </TreeItem>
        </TreeStack></TreeContainer>
      </Tree>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const branch = canvas.getByRole('treeitem', { name: 'Library' })
    const colors = canvas.getByRole('treeitem', { name: 'Colors' })
    const shapes = canvas.getByRole('treeitem', { name: 'Shapes' })
    await waitFor(() => expect(colors).toHaveAttribute('tabindex', '0'))
    colors.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(shapes).toHaveFocus()
    await expect(colors).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard(' {ArrowLeft}{Enter}')
    await expect(branch).toHaveFocus()
    await expect(branch).toHaveAttribute('aria-expanded', 'false')
    await expect(shapes).not.toBeVisible()
    await userEvent.keyboard('{ArrowRight}')
    await expect(shapes).toHaveAttribute('aria-selected', 'true')
  },
}
