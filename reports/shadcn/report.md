# Сверка Alma с shadcn/ui

Проверены [каталог shadcn/ui](https://ui.shadcn.com/docs/components), примеры Base UI и стандартный профиль `ds-vue` в Chromium. Запущены все 66 примеров Alma в светлой и тёмной темах. В обоих режимах у каждого примера есть видимый элемент.

## Токены для ревью

- [Новые значения](tokens.csv) включают 83 CSS-переменные и один порог Sass. Для каждой записи указаны светлое и тёмное значения, назначение, компоненты со статическими ссылками и зависимые токены. Для примитивов без прямых ссылок в компонентах проследите связи через зависимые токены.
- [Изменённые значения](changed.csv) позволяют сравнить 81 существующую переменную до и после миграции при стандартной плотности. База сравнения взята из собранного `alma.css` до изменения оформления.
- На ревью стоит отдельно проверить новую нейтральную шкалу `color-ink`, два оттенка ошибок, дополнительные радиусы, размеры специализированных панелей, тени и уровни наложения. Радиусы контролов и размер 32px собраны из существующих ступеней. Точка переключения ColorPicker остаётся в Sass, поскольку CSS-переменные не подставляются в условие media query.
- Изменения относятся к Vue-профилю. Идентификаторы Semantic/Core, пользовательские темы, формат экспорта рецептов и конфигурация проектов сохраняются.

## Что означает покрытие

Проверка `pnpm --dir packages/ds-vue test:coverage` компилирует общие стили и стили компонентов. Разворачиваются ссылки через локальные CSS-переменные. Проверяются литералы размеров, времени, цветов, начертания, интерлиньяжа, непрозрачности, z-index и толщины линий, включая смешанные значения. Повторная проверка по методике `ds-audit` с текущим списком имён и подключениями SCSS для Trace и Resizable дала тот же результат.

| Проверяемая группа | С токенами | С литералами или смешанные |
|---|---:|---:|
| Значимые свойства | 1 020 из 1 020 | 0 |
| Локальные объявления переменных | 3 501 из 3 501 | 0 |

Разбивка свойств по семействам — цвет 273, интервалы 188, геометрия 147, типографика 152, линии 101, радиусы 87, движение 40, наложение 22, тени 10.

**100% относится к проверяемым CSS-значениям ds-vue.** Из знаменателя исключены 1 498 структурных и служебных объявлений, в том числе раскладка, относительные пропорции, ноль, наследование и вычисляемая геометрия. Метрика не охватывает внутренние стили сторонних библиотек, произвольные параметры потребителя, содержимое SVG, подписи и разметку приложения, экспортируемые конфигурации проектов. Билдер подключает общий профиль. Его собственная вёрстка проверена отдельно сборкой и браузерными сценариями.

## Сравнение в браузере

[Значения из Chromium](measurements.csv) содержат 1 694 пары измерений для 63 страниц, включая части Trace, CodeBlock и Card. Внешние примеры измерялись по статической разметке и CSS документации при отключённых переходах. На странице Button выбрана основная кнопка. Для Alert Dialog, Dialog, Command, Hover Card, Popover, Sheet и Toast в примерах передан триггер с контурной кнопкой через intent=neutral и treatment=solid. Цвета сведены к RGBA через canvas. Радиусы, полностью скругляющие контрол, сопоставлены как эквивалентные. Ширина контейнеров, текст и количество строк у примеров различаются.

Из 63 сопоставленных страниц на 13 совпали все замеренные свойства. Ещё на 36 различаются только ширина или высота. На оставшихся 14 есть отличия в других свойствах. Например, у Bubble различаются фон и цвет текста, у Chart — цвет и расстояние между элементами, у Input Group — отступы и типографика. В последней колонке перечислены все отличия.

Слово «Совпало» в таблице относится к указанным свойствам и слотам в двух темах. Для закрытых оверлеев сопоставлен только триггер. Для Direction, Sidebar и Typography не найден отдельный сопоставимый слот. Скриншоты всех состояний, включая открытые панели, не сравнивались. Таблица показывает различия даже в размерах, зависящих от контента. Это не оценка попиксельного сходства.

| Компонент shadcn/ui | Экспорт Alma | Что измерялось | Свойства с отличиями |
|---|---|---|---|
| [accordion](https://ui.shadcn.com/docs/components/base/accordion) | `Accordion` | Слот `accordion-trigger` | Совпало |
| [alert-dialog](https://ui.shadcn.com/docs/components/base/alert-dialog) | `AlertDialog` | Триггер `alert-dialog-trigger` | width |
| [alert](https://ui.shadcn.com/docs/components/base/alert) | `Alert` | Слот `alert` | height, width |
| [aspect-ratio](https://ui.shadcn.com/docs/components/base/aspect-ratio) | `AspectRatio` | Слот `aspect-ratio` | Совпало |
| [attachment](https://ui.shadcn.com/docs/components/base/attachment) | `Attachment` | Слот `attachment` | height, width, color |
| [avatar](https://ui.shadcn.com/docs/components/base/avatar) | `Avatar` | Слот `avatar-fallback` | Совпало |
| [badge](https://ui.shadcn.com/docs/components/base/badge) | `Badge` | Слот `badge` | Совпало |
| [breadcrumb](https://ui.shadcn.com/docs/components/base/breadcrumb) | `Breadcrumb` | Слот `breadcrumb-list` | height, width |
| [bubble](https://ui.shadcn.com/docs/components/base/bubble) | `Bubble` | Слот `bubble-content` | width, color, backgroundColor |
| [button-group](https://ui.shadcn.com/docs/components/base/button-group) | `ButtonGroup` | Слот `button-group` | width, gap |
| [button](https://ui.shadcn.com/docs/components/base/button) | `Button` | Слот `button` | Совпало |
| [calendar](https://ui.shadcn.com/docs/components/base/calendar) | `Calendar` | Слот `calendar` | height, width |
| [card](https://ui.shadcn.com/docs/components/base/card) | `Card` | Слот `card` | height, width |
| [carousel](https://ui.shadcn.com/docs/components/base/carousel) | `Carousel` | Слот `carousel` | height, width, gap |
| [chart](https://ui.shadcn.com/docs/components/base/chart) | `Chart` | Слот `chart` | height, width, gap, color |
| [checkbox](https://ui.shadcn.com/docs/components/base/checkbox) | `Checkbox` | Слот `checkbox` | Совпало |
| [code-block](https://ui.shadcn.com/docs/components/base/code-block) | `CodeBlock` | Слот `code-block` | height, width |
| [collapsible](https://ui.shadcn.com/docs/components/base/collapsible) | `Collapsible` | Триггер `collapsible-trigger` | width, borderTopWidth, padding, gap |
| [combobox](https://ui.shadcn.com/docs/components/base/combobox) | `Select` searchable | Слот `input-group` | width, padding, gap, fontSize, lineHeight |
| [command](https://ui.shadcn.com/docs/components/base/command) | `Command` | Триггер `button` | width |
| [context-menu](https://ui.shadcn.com/docs/components/base/context-menu) | `ContextMenu` | Триггер `context-menu-trigger` | height, width, borderRadius, borderTopWidth, fontSize, lineHeight |
| [data-table](https://ui.shadcn.com/docs/components/base/data-table) | `DataTable` | Слот `table` | height, width |
| [date-picker](https://ui.shadcn.com/docs/components/base/date-picker) | `DatePicker` | Слот `popover-trigger` | width |
| [dialog](https://ui.shadcn.com/docs/components/base/dialog) | `Dialog` | Триггер `dialog-trigger` | width |
| [direction](https://ui.shadcn.com/docs/components/base/direction) | `Direction` | Только Alma  | Нет сопоставимого слота |
| [drawer](https://ui.shadcn.com/docs/components/base/drawer) | `Drawer` | Триггер `drawer-trigger` | width, borderRadius, padding, color, backgroundColor |
| [dropdown-menu](https://ui.shadcn.com/docs/components/base/dropdown-menu) | `Menu` | Триггер `dropdown-menu-trigger` | width |
| [empty](https://ui.shadcn.com/docs/components/base/empty) | `EmptyStateBlock` | Слот `empty` | height, width |
| [field](https://ui.shadcn.com/docs/components/base/field) | `Field` | Слот `field` | width |
| [hover-card](https://ui.shadcn.com/docs/components/base/hover-card) | `HoverCard` | Триггер `hover-card-trigger` | width |
| [input-group](https://ui.shadcn.com/docs/components/base/input-group) | `InputGroup` | Слот `input-group` | width, padding, gap, fontSize, lineHeight |
| [input-otp](https://ui.shadcn.com/docs/components/base/input-otp) | `InputOTP` | Слот `input-otp-slot` | Совпало |
| [input](https://ui.shadcn.com/docs/components/base/input) | `Input` | Слот `input` | width |
| [item](https://ui.shadcn.com/docs/components/base/item) | `ListItem` | Слот `item` | height, width |
| [kbd](https://ui.shadcn.com/docs/components/base/kbd) | `Kbd` | Слот `kbd` | Совпало |
| [label](https://ui.shadcn.com/docs/components/base/label) | `Label` | Слот `label` | height, width |
| [marker](https://ui.shadcn.com/docs/components/base/marker) | `Marker` | Слот `marker` | Совпало |
| [menubar](https://ui.shadcn.com/docs/components/base/menubar) | `Menubar` | Слот `menubar` | width |
| [message-scroller](https://ui.shadcn.com/docs/components/base/message-scroller) | `MessageScroller` | Слот `message-scroller` | height, color |
| [message](https://ui.shadcn.com/docs/components/base/message) | `Message` | Слот `message` | height |
| [native-select](https://ui.shadcn.com/docs/components/base/native-select) | `NativeSelect` | Слот `native-select` | width |
| [navigation-menu](https://ui.shadcn.com/docs/components/base/navigation-menu) | `NavigationMenu` | Слот `navigation-menu` | height, width |
| [pagination](https://ui.shadcn.com/docs/components/base/pagination) | `Pagination` | Слот `pagination` | height, width |
| [popover](https://ui.shadcn.com/docs/components/base/popover) | `Popover` | Триггер `popover-trigger` | width |
| [progress](https://ui.shadcn.com/docs/components/base/progress) | `ProgressBar` | Слот `progress-track` | width |
| [questionnaire](https://ui.shadcn.com/docs/components/base/questionnaire) | `Questionnaire` | Слот `questionnaire` | height, width |
| [radio-group](https://ui.shadcn.com/docs/components/base/radio-group) | `RadioGroup` | Слот `radio-group` | height, width |
| [resizable](https://ui.shadcn.com/docs/components/base/resizable) | `Resizable` | Слот `resizable-handle` | Совпало |
| [scroll-area](https://ui.shadcn.com/docs/components/base/scroll-area) | `ScrollView` | Слот `scroll-area` | height, width, borderTopWidth, gap |
| [select](https://ui.shadcn.com/docs/components/base/select) | `Select` | Слот `select-trigger` | width |
| [separator](https://ui.shadcn.com/docs/components/base/separator) | `Separator` | Слот `separator` | Совпало |
| [sheet](https://ui.shadcn.com/docs/components/base/sheet) | `Sheet` | Триггер `sheet-trigger` | width |
| [sidebar](https://ui.shadcn.com/docs/components/base/sidebar) | `Sidebar` | Только Alma  | Нет сопоставимого слота |
| [skeleton](https://ui.shadcn.com/docs/components/base/skeleton) | `Skeleton` | Слот `skeleton` | height, width |
| [slider](https://ui.shadcn.com/docs/components/base/slider) | `Slider` | Слот `slider` | height, width, borderRadius |
| [spinner](https://ui.shadcn.com/docs/components/base/spinner) | `Spinner` | Слот `spinner` | Совпало |
| [switch](https://ui.shadcn.com/docs/components/base/switch) | `Switch` | Слот `switch` | Совпало |
| [table](https://ui.shadcn.com/docs/components/base/table) | `Table` | Слот `table` | height, width |
| [tabs](https://ui.shadcn.com/docs/components/base/tabs) | `Tabs` | Слот `tabs-list` | width |
| [textarea](https://ui.shadcn.com/docs/components/base/textarea) | `Textarea` | Слот `textarea` | width |
| [toast](https://ui.shadcn.com/docs/components/base/toast) | `ActionMessageProvider` | Триггер `button` | width |
| [toggle-group](https://ui.shadcn.com/docs/components/base/toggle-group) | `ToggleGroup` | Слот `toggle-group` | width |
| [toggle](https://ui.shadcn.com/docs/components/base/toggle) | `Toggle` | Слот `toggle` | width |
| [tooltip](https://ui.shadcn.com/docs/components/base/tooltip) | `Tooltip` | Триггер `tooltip-trigger` | width, borderRadius, borderTopWidth, padding, gap, fontSize, fontWeight, lineHeight, color, backgroundColor |
| [trace](https://ui.shadcn.com/docs/components/base/trace) | `Trace` | Слот `trace` | height, width |
| [typography](https://ui.shadcn.com/docs/components/base/typography) | `Text` | Только Alma  | Нет сопоставимого слота |

## Повторная проверка

В каталоге `packages/ds-vue` выполните `pnpm test:catalog`, `pnpm test:composition`, `pnpm test:coverage` и `pnpm components:check`. Переменные окружения `ALMA_CATALOG` и `ALMA_MEASUREMENTS` задают пути для сохранения локальных замеров. Внешние значения в CSV зафиксированы на момент сверки. [Манифест MCP](../../packages/ds-vue/contracts/components.json) описывает состав, зависимости и правила построения.
