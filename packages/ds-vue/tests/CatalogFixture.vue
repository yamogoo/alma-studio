<script setup lang="ts">
import * as UI from '../src'

const items = [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }]
const rowKey = (row: typeof items[number]) => row.value
const column = { key: 'label', label: 'Name', value: (row: typeof items[number]) => row.label }
</script>

<template>
  <div data-case="accordion"><UI.Accordion><UI.AccordionItem value="one"><UI.AccordionTrigger>First</UI.AccordionTrigger><UI.AccordionContent>First panel</UI.AccordionContent></UI.AccordionItem></UI.Accordion></div>
  <div data-case="alert-dialog"><UI.AlertDialog title="Confirm"><template #trigger><UI.Button intent="neutral" treatment="solid">Confirm</UI.Button></template></UI.AlertDialog></div>
  <div data-case="alert"><UI.Alert title="Saved" description="Changes saved" /></div>
  <div data-case="aspect-ratio"><UI.AspectRatio :ratio="16 / 9">Photo</UI.AspectRatio></div>
  <div data-case="attachment"><UI.Attachment name="notes.txt" /></div>
  <div data-case="avatar"><UI.Avatar label="Jane" /></div>
  <div data-case="badge"><UI.Badge>Badge</UI.Badge></div>
  <div data-case="breadcrumb"><UI.Breadcrumb :items="items" /></div>
  <div data-case="bubble"><UI.Bubble>Message</UI.Bubble></div>
  <div data-case="button-group"><UI.ButtonGroup label="Actions"><UI.Button>One</UI.Button><UI.Button>Two</UI.Button></UI.ButtonGroup></div>
  <div data-case="button"><UI.Button>Button</UI.Button></div>
  <div data-case="calendar"><UI.Calendar label="Calendar" /></div>
  <div data-case="card"><UI.Card><UI.CardHeader><UI.CardTitle>Title</UI.CardTitle><UI.CardDescription>Details</UI.CardDescription></UI.CardHeader><UI.CardContent>Content</UI.CardContent><UI.CardFooter>Footer</UI.CardFooter></UI.Card></div>
  <div data-case="carousel"><UI.Carousel label="Images"><div>One</div><div>Two</div></UI.Carousel></div>
  <div data-case="chart"><UI.Chart label="Visits" :data="[{ label: 'Jan', value: 1 }, { label: 'Feb', value: 2 }]" /></div>
  <div data-case="checkbox"><UI.Checkbox aria-label="Accept" /></div>
  <div data-case="code-block"><UI.CodeBlock><UI.CodeBlockContent>git status</UI.CodeBlockContent></UI.CodeBlock></div>
  <div data-case="collapsible"><UI.Collapsible label="Details">Details</UI.Collapsible></div>
  <div data-case="combobox"><UI.Select searchable label="Search" :items="items" model-value="" /></div>
  <div data-case="command"><UI.Command :items="items" title="Search"><template #trigger><UI.Button intent="neutral" treatment="solid">Commands</UI.Button></template></UI.Command></div>
  <div data-case="context-menu"><UI.ContextMenu :items="items"><div>Right click</div></UI.ContextMenu></div>
  <div data-case="data-table"><UI.DataTable label="Items" :rows="items" :columns="[column]" :row-key="rowKey" /></div>
  <div data-case="date-picker"><UI.DatePicker label="Date" /></div>
  <div data-case="dialog"><UI.Dialog title="Dialog"><template #trigger><UI.Button intent="neutral" treatment="solid">Open</UI.Button></template>Body</UI.Dialog></div>
  <div data-case="direction"><UI.Direction dir="rtl" locale="ar"><UI.Text>مرحبا</UI.Text></UI.Direction></div>
  <div data-case="drawer"><UI.Drawer title="Drawer"><template #trigger><UI.Button>Open</UI.Button></template>Body</UI.Drawer></div>
  <div data-case="dropdown-menu"><UI.Menu :items="items" label="Actions" /></div>
  <div data-case="empty"><UI.EmptyStateBlock title="No results" /></div>
  <div data-case="field"><UI.Field label="Search"><UI.Input /></UI.Field></div>
  <div data-case="hover-card"><UI.HoverCard><template #trigger><UI.Button intent="neutral" treatment="solid">Info</UI.Button></template>Body</UI.HoverCard></div>
  <div data-case="input-group"><UI.InputGroup aria-label="Search"><template #leading-slot><UI.Icon name="console" /></template></UI.InputGroup></div>
  <div data-case="input-otp"><UI.InputOTP label="PIN" /></div>
  <div data-case="input"><UI.Input aria-label="Name" /></div>
  <div data-case="item"><UI.ListItem>Item</UI.ListItem></div>
  <div data-case="kbd"><UI.Kbd>K</UI.Kbd></div>
  <div data-case="label"><UI.Label>Name</UI.Label></div>
  <div data-case="marker"><UI.Marker>Today</UI.Marker></div>
  <div data-case="menubar"><UI.Menubar label="Menu" :groups="[{ id: 'file', label: 'File', items }]" /></div>
  <div data-case="message-scroller"><UI.MessageScroller label="Messages">Messages</UI.MessageScroller></div>
  <div data-case="message"><UI.Message>Message</UI.Message></div>
  <div data-case="native-select"><UI.NativeSelect aria-label="Name"><option>One</option></UI.NativeSelect></div>
  <div data-case="navigation-menu"><UI.NavigationMenu label="Navigation" :groups="[{ value: 'home', label: 'Home', links: [{ label: 'Home', href: '/' }] }]" /></div>
  <div data-case="pagination"><UI.Pagination label="Pages" :count="4" variant="numbered" /></div>
  <div data-case="popover"><UI.Popover title="Details"><template #trigger><UI.Button intent="neutral" treatment="solid">Open</UI.Button></template>Details</UI.Popover></div>
  <div data-case="progress"><UI.ProgressBar :value="0.4" /></div>
  <div data-case="questionnaire"><UI.Questionnaire :questions="[{ type: 'text', id: 'name', label: 'Name' }]" /></div>
  <div data-case="radio-group"><UI.RadioGroup label="Options" :options="items" /></div>
  <div data-case="resizable"><UI.Resizable label="Split" with-handle><template #first>Files</template><template #second>Editor</template></UI.Resizable></div>
  <div data-case="scroll-area"><UI.ScrollView>Content</UI.ScrollView></div>
  <div data-case="select"><UI.Select label="Name" :items="items" model-value="" /></div>
  <div data-case="separator"><UI.Separator /></div>
  <div data-case="sheet"><UI.Sheet title="Sheet"><template #trigger><UI.Button intent="neutral" treatment="solid">Open</UI.Button></template>Body</UI.Sheet></div>
  <div data-case="sidebar"><UI.Sidebar>Sidebar</UI.Sidebar></div>
  <div data-case="skeleton"><UI.Skeleton /></div>
  <div data-case="slider"><UI.Slider :model-value="50" /></div>
  <div data-case="spinner"><UI.Spinner /></div>
  <div data-case="switch"><UI.Switch label="Switch" /></div>
  <div data-case="table"><UI.Table><thead><tr><th>Label</th></tr></thead><tbody><tr><td>One</td></tr></tbody></UI.Table></div>
  <div data-case="tabs"><UI.Tabs label="Tabs" model-value="one" :items="items"><template #one>One</template></UI.Tabs></div>
  <div data-case="textarea"><UI.Textarea aria-label="Details" /></div>
  <div data-case="toast"><UI.ActionMessageProvider :messages="[{ id: 1, title: 'Saved', duration: 0 }]"><UI.Button intent="neutral" treatment="solid">Save</UI.Button></UI.ActionMessageProvider></div>
  <div data-case="toggle-group"><UI.ToggleGroup label="Layout" :options="items" /></div>
  <div data-case="toggle"><UI.Toggle>Bold</UI.Toggle></div>
  <div data-case="tooltip"><UI.Tooltip text="Help"><UI.Button>Info</UI.Button></UI.Tooltip></div>
  <div data-case="trace"><UI.Trace :steps="[{ id: 'cmd', title: 'Running', detail: 'Output' }]" /></div>
  <div data-case="typography"><UI.Text>Text</UI.Text></div>
</template>
