// Authored constraints that can't be inferred from imports or the SFC compiler.
export const composition = {
  Sidebar: { suggestedChildren: ['SidebarContainer', 'ListSectionHeader', 'TreeSectionHeader', 'SidebarSeparator'] },
  SidebarContainer: { suggestedChildren: ['Panel', 'SidebarSeparator'] },
  Tree: { suggestedChildren: ['TreeContainer'], singleElementSlots: ['default'] },
  TreeContainer: { suggestedChildren: ['TreeStack'], singleElementSlots: ['default'] },
  TreeStack: { suggestedChildren: ['TreeItem'] },
  TreeSectionHeader: { suggestedChildren: ['Text', 'IconButton'] },
  TreeItem: { suggestedChildren: ['TreeItem','Icon','Tag'], singleElementSlots: ['leading','expandedLeading','trailing'] },
  Menu: { suggestedChildren: ['MenuSectionHeader', 'MenuContainer'] },
  MenuItem: { suggestedChildren: ['Icon', 'Tag', 'Checkbox', 'Button', 'Menu'], singleElementSlots: ['children'] },
  MenuContainer: { suggestedChildren: ['MenuStack'] },
  MenuStack: { suggestedChildren: ['MenuItem'] },
  MenuSectionHeader: { suggestedChildren: ['Text', 'IconButton'] },
  Panel: { suggestedChildren: ['PanelContainer'] },
  PanelContainer: { suggestedChildren: ['List', 'Menu', 'Tree', 'Item', 'Separator', 'ListSeparator'] },
  List: { suggestedChildren: ['ListContainer', 'ListStack', 'ListGroup', 'ListItem', 'Separator'] },
  ListContainer: { suggestedChildren: ['ListStack', 'ItemContent'] },
  ListStack: { suggestedChildren: ['ListSectionHeader', 'ListItem', 'ListSeparator', 'ListGroup'] },
  ListGroup: { suggestedChildren: ['ListStack', 'ListSectionHeader', 'ListItem', 'ListSeparator'] },
  ListItem: { suggestedChildren: ['ItemControl', 'ItemContainer', 'ListContainer', 'ItemContent'] },
  ItemControl: { suggestedChildren: ['Checkbox', 'Switch', 'Button', 'Icon'] },
  ItemContent: { suggestedChildren: ['ItemInfo'] },
  Group: { accepts: 'default slot content', suggestedChildren: ['Button', 'Text', 'Group'] },
  Field: { suggestedChildren: ['Input', 'Button', 'Select', 'Textarea', 'Switch'] },
  Card: { suggestedChildren: ['CardHeader', 'CardContent', 'CardFooter'] },
  CardHeader: { parent: 'Card', suggestedChildren: ['CardTitle', 'CardDescription', 'CardAction'] },
  CardTitle: { parent: 'CardHeader' },
  CardDescription: { parent: 'CardHeader' },
  CardAction: { parent: 'CardHeader' },
  CardContent: { parent: 'Card' },
  CardFooter: { parent: 'Card' },
  Trace: {
    alternatives: [{ prop: 'steps' }, { slot: 'default', children: ['TraceLine', 'TraceCollapsible'] }],
    precedence: 'default slot',
  },
  TraceCollapsible: { parent: 'Trace', sequence: ['TraceCollapsibleTrigger', 'TraceCollapsibleContent'] },
  TraceCollapsibleTrigger: { parent: 'TraceCollapsible', sequence: ['TraceLine'], semantics: 'button', forbidInteractiveDescendants: true },
  TraceCollapsibleContent: { parent: 'TraceCollapsible', suggestedChildren: ['CodeBlock', 'Text', 'Link'] },
  TraceLine: { suggestedChildren: ['TraceIcon', 'TraceTitle', 'TraceDescription'] },
  TraceIcon: { parent: 'TraceLine', suggestedChildren: ['Icon'], accepts: 'svg' },
  TraceTitle: { parent: 'TraceLine', accepts: 'text' },
  TraceDescription: { parent: 'TraceLine', accepts: 'text' },
  CodeBlock: { alternatives: [{ prop: 'code' }, { slot: 'default', children: ['CodeBlockContent'] }], precedence: 'default slot' },
  CodeBlockContent: { parent: 'CodeBlock', accepts: 'text', escapeUserInput: true },
  Resizable: { requiredSlots: ['first', 'second'], units: { size: 'percent', firstMin: 'percent', secondMin: 'percent' } },
  ResizablePanelGroup: {
    sequence: ['ResizablePanel', { repeat: ['ResizableHandle', 'ResizablePanel'], min: 1 }],
    constraints: ['Use direct children. Nest another group inside a panel for a second axis.',
      'Use one size per panel in document order. The sum of minSize must not exceed 100.'],
    units: { size: 'percent' }, sum: { prop: 'size', value: 100 },
  },
  ResizablePanel: { parent: 'ResizablePanelGroup', units: { defaultSize: 'percent', minSize: 'percent' } },
  ResizableHandle: { parent: 'ResizablePanelGroup', accessibleName: ['label', 'aria-label', 'aria-labelledby'], semantics: 'separator', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'] },
  Accordion: { sequence: [{ repeat: ['AccordionItem'], min: 1 }] },
  AccordionItem: { parent: 'Accordion', uniqueAmongSiblings: 'value', sequence: ['AccordionTrigger', 'AccordionContent'] },
  AccordionTrigger: { parent: 'AccordionItem', forbidInteractiveDescendants: true },
  AccordionContent: { parent: 'AccordionItem' },
  Tabs: { alternatives: [{ prop: 'items' }, { slot: 'tabs', children: ['Tab'] }], panelSlots: 'items[].value' },
  Tab: { parent: 'Tabs', parentSlot: 'tabs', uniqueAmongSiblings: 'value' },
  RadioGroup: { suggestedChildren: ['RadioButton'] },
  Button: { appearances: {
    primary: { intent: 'accent', treatment: 'solid' },
    outline: { intent: 'neutral', treatment: 'solid' },
    secondary: { intent: 'action', treatment: 'subtle' },
    ghost: { intent: 'action', treatment: 'transparent' },
    destructive: { intent: 'danger', treatment: 'solid' },
  }, forbidInteractiveDescendants: true, accessibleName: ['default slot', 'aria-label', 'aria-labelledby'] },
  Dialog: { singleElementSlots: ['trigger'], semantics: 'dialog' },
  Collapsible: { singleElementSlots: ['trigger'] },
}

export const examples = {
  Group: `<Group orientation="horizontal" gap="sm" width-strategy="auto">
  <Button>Cancel</Button>
  <Button intent="accent">Save</Button>
</Group>`,
  Field: `<Field label="Attachment">
  <Button>Choose file</Button>
</Field>`,
  Card: `<Card>
  <CardHeader><CardTitle>Workspace</CardTitle><CardDescription>{{ description }}</CardDescription></CardHeader>
  <CardContent>{{ content }}</CardContent>
  <CardFooter><Button>Save</Button></CardFooter>
</Card>`,
  Trace: `<Trace>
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
  ResizablePanelGroup: `<ResizablePanelGroup v-model:size="sizes" orientation="horizontal">
  <ResizablePanel :default-size="35" :min-size="15">Files</ResizablePanel>
  <ResizableHandle label="Resize files" with-handle />
  <ResizablePanel :min-size="25">Editor</ResizablePanel>
</ResizablePanelGroup>`,
  Accordion: `<Accordion collapsible>
  <AccordionItem value="details">
    <AccordionTrigger>Details</AccordionTrigger>
    <AccordionContent>{{ details }}</AccordionContent>
  </AccordionItem>
</Accordion>`,
}

export const catalog = {
  combobox: 'Select', 'dropdown-menu': 'Menu', empty: 'EmptyStateBlock', item: 'ListItem',
  ItemContnent: 'ItemContent',
  LeadingControl: 'ItemControl', TrailingControl: 'ItemControl',
  progress: 'ProgressBar', 'scroll-area': 'ScrollView', toast: 'ActionMessageProvider', typography: 'Text',
}
