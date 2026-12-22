import type { ComponentId } from '../specifications';

const groups = {
  Actions: ['Button', 'ButtonGroup', 'Checkbox', 'IconButton', 'InfoButton', 'RadioButton', 'SplitButton', 'Toggle', 'ToggleGroup'],
  'Data display': [
    'Accordion', 'AccordionContent', 'AccordionItem', 'AccordionTrigger', 'AlmaBrand', 'Attachment', 'Avatar', 'Bubble',
    'Chart', 'Code', 'CodeBlock', 'Collapsible', 'ColorSwatch', 'DataTable', 'Icon', 'Image', 'Kbd', 'Link',
    'LogoThumbnail', 'Marker', 'Message', 'MessageScroller', 'MetaInfo', 'PalettePreview', 'PaletteStripItem',
    'PaletteSwatch', 'RangeBar', 'ScaleBar', 'StaticField', 'Swatch', 'SwatchPreview', 'Table', 'Text', 'Trace', 'ValueField',
  ],
  Feedback: [
    'ActionMessage', 'ActionMessageProvider', 'Alert', 'Badge', 'EmptyStateBlock', 'Notice', 'NotificationSheet',
    'NotificationSheetContent', 'NotificationSheetHeader', 'NotificationSheetProvider', 'ProgressBar',
    'Skeleton', 'Spinner', 'SplashScreen', 'Tag',
  ],
  Forms: [
    'Calendar', 'ColorInput', 'ColorPicker', 'ColorPickerSlider', 'DatePicker', 'Input',
    'InputGroup', 'InputOTP', 'InputStepper', 'Label', 'LabeledCheckbox', 'LocaleSelector', 'NativeSelect', 'NumberInput',
    'OpacityInput', 'PasswordInput', 'Questionnaire', 'RadioGroup', 'SearchField', 'SearchInput',
    'SegmentedControl', 'Select', 'Slider', 'Switch', 'Textarea', 'TextInput', 'ThemePicker',
  ],
  Layout: [
    'AccordionSection', 'AspectRatio', 'Container', 'Content', 'Direction', 'Field', 'Footer', 'Form', 'Group', 'GroupHeader',
    'Inline', 'Inset', 'Layout', 'List', 'ListItem', 'Resizable', 'ScrollView', 'Section', 'SectionHeader',
    'Separator', 'Sidebar', 'Spacer', 'Stack', 'SurfaceHeader', 'ValuesGroup', 'VirtualList', 'ZoomCanvas',
  ],
  Motion: ['AnimatedContainer', 'Beam', 'PageTransition'],
  Navigation: ['Breadcrumb', 'Carousel', 'Command', 'HistoryPanel', 'MainMenu', 'MainMenuItem', 'Menubar', 'NavigationMenu', 'Pagination', 'Tab', 'Tabs'],
  Overlays: ['ActionSheet', 'ActionSheetHeader', 'AlertDialog', 'ContextMenu', 'Dialog', 'Drawer', 'HoverCard', 'Menu', 'MenuItem', 'Popover', 'Sheet', 'Tooltip'],
  Surfaces: ['Card', 'InteractiveCard', 'PreviewArea', 'Surface'],
  Templates: ['LoginForm', 'RegistrationForm'],
} as const;

export type CatalogGroup = keyof typeof groups;
export type ComponentName = typeof groups[CatalogGroup][number];
export type CatalogId = Uncapitalize<ComponentName>;

export const defaultSegments = () => [
  { value: 'css', label: 'CSS' }, { value: 'json', label: 'JSON' }, { value: 'scss', label: 'SCSS' },
];

export interface CatalogExampleProps {
  segments?: readonly import('@alma-tokens/ds-vue').SegmentedControlItem[];
  name: ComponentName;
  variant?: Record<string, string | boolean | number>;
  label?: string;
  fieldLabel?: string;
}

const tokenSpecimens: Readonly<Partial<Record<ComponentName, ComponentId>>> = {
  Button: 'button',
  Input: 'input',
  TextInput: 'textInput',
  PasswordInput: 'passwordInput',
  Icon: 'icon',
  Tooltip: 'tooltip',
  Card: 'card',
};

export const intentLabel = (intent: string) => intent.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, value => value.toUpperCase());

const aliases: Partial<Record<ComponentName, string>> = {
  ActionMessageProvider: 'toast',
  AlmaBrand: 'logo brand company alma brands',
  EmptyStateBlock: 'empty',
  Image: 'photo picture thumbnail',
  ListItem: 'item',
  Menu: 'dropdown menu',
  ProgressBar: 'progress',
  ScrollView: 'scroll area',
  Select: 'combobox',
  Separator: 'divider',
  Text: 'typography',
};

export const catalogGroups = (Object.keys(groups) as CatalogGroup[]).map(group => ({
  group,
  entries: groups[group].map(name => ({
    id: (name[0].toLowerCase() + name.slice(1)) as CatalogId,
    name,
    label: name === 'AlmaBrand' ? name : name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2'),
    aliases: aliases[name] ?? '',
    group,
    tokenSpecimen: tokenSpecimens[name],
  })),
}));

export const catalogEntries = catalogGroups.flatMap(({ entries }) => entries);
