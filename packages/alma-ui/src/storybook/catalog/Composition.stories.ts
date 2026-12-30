import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import {
  Trace, TraceCollapsible, TraceCollapsibleTrigger, TraceCollapsibleContent, TraceLine, TraceIcon, TraceTitle,
  CodeBlock, CodeBlockContent, Icon, ResizablePanelGroup, ResizablePanel, ResizableHandle,
} from '../../index'

const meta = { title: 'Components/Composition' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const CommandTrace: Story = {
  render: () => ({
    components: {
      Trace, TraceCollapsible, TraceCollapsibleTrigger, TraceCollapsibleContent,
      TraceLine, TraceIcon, TraceTitle, CodeBlock, CodeBlockContent, Icon,
    },
    setup: () => ({ output: ' M src/index.ts\n?? src/application.vue' }),
    template: `<Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon><Icon name="console" /></TraceIcon>
            <TraceTitle>Ran git status --short</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <CodeBlock size="sm"><CodeBlockContent wrap>{{ output }}</CodeBlockContent></CodeBlock>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Ran git status --short' }))
    await expect(canvas.getByText(/src\/index.ts/)).toBeVisible()
  },
}

export const SplitWorkspace: Story = {
  render: () => ({
    components: { ResizablePanelGroup, ResizablePanel, ResizableHandle },
    setup: () => ({ sizes: ref([35, 65]) }),
    template: `<ResizablePanelGroup v-model:size="sizes" style="height: 40vh">
      <ResizablePanel :min-size="15">Files</ResizablePanel>
      <ResizableHandle label="Resize files" with-handle />
      <ResizablePanel :min-size="25">
        <ResizablePanelGroup orientation="vertical">
          <ResizablePanel :min-size="20">Editor</ResizablePanel>
          <ResizableHandle label="Resize editor" with-handle />
          <ResizablePanel :min-size="15">Terminal</ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>`,
  }),
}
