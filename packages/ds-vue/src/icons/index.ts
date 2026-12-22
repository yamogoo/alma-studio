// Explicit, tree-shakable subset of the project owner's npm alma-icons package.
import Moon from 'alma-icons/vue/icons/MoonOutline300'
import Sun from 'alma-icons/vue/icons/SunOutline300'
import ArrowRight from 'alma-icons/vue/icons/ArrowRightOutline300'
import Help from 'alma-icons/vue/icons/HelpCircleOutline300'
import QuestionmarkFill300 from 'alma-icons/vue/icons/HelpCircleFill300'
import Menu from 'alma-icons/vue/icons/SidebarLeftOutline300'
import Shuffle from 'alma-icons/vue/icons/MediaShuffleFill400'
import Play from 'alma-icons/vue/icons/MdeiaPlayOutline400'
import Lamp from 'alma-icons/vue/icons/LampOutline400'
import FunctionSymbol from 'alma-icons/vue/icons/FunctionSymbolOutline400'
import Cross from 'alma-icons/vue/icons/CrossOutline400'
import Reload from 'alma-icons/vue/icons/ReloadOutline400'
import Delete from 'alma-icons/vue/icons/DeleteOutline400'
import ReloadFilled from 'alma-icons/vue/icons/ReloadFill400'
import ArrowDown from 'alma-icons/vue/icons/ArrowDownOutline300'
import ArrowDownBold from 'alma-icons/vue/icons/ArrowDownOutline500'
import Check from 'alma-icons/vue/icons/CheckOutline400'
import Console from 'alma-icons/vue/icons/ConsoleOutline300'
import ArrowUp from 'alma-icons/vue/icons/ArrowUpOutline500'
import DragHandle from 'alma-icons/vue/icons/DragHandleLinesHorizontalOutline200'
import SelectPointer from 'alma-icons/vue/icons/CursorOutline300'
import Eraser from 'alma-icons/vue/icons/EraseOutline300'
import GateTool from 'alma-icons/vue/icons/SquarePlusOutline300'
import Eye from 'alma-icons/vue/icons/EyeOutline300'
import EyeOff from 'alma-icons/vue/icons/EyeOffOutline300'
import CrossSmall from 'alma-icons/vue/icons/CrossOutline300'
export const icons = {
  eye: Eye,
  'eye-off': EyeOff,
  'close-small': CrossSmall,
  'tool-select': SelectPointer,
  'tool-erase': Eraser,
  'tool-gate': GateTool,
  'drag-handle': DragHandle,
  check: Check,
  console: Console,
  'arrow-up': ArrowUp,
  moon: Moon,
  sun: Sun,
  'arrow-right': ArrowRight,
  help: Help,
  questionmark_fill_300: QuestionmarkFill300,
  menu: Menu,
  play: Play,
  shuffle: Shuffle,
  lamp: Lamp,
  function: FunctionSymbol,
  close: Cross,
  reset: Reload,
  delete: Delete,
  'reset-filled': ReloadFilled,
  'arrow-down': ArrowDown,
  'arrow-down-bold': ArrowDownBold,
} as const
export type AlmaIconName = keyof typeof icons
export type IconName = AlmaIconName | `${string}:${string}`
