import type { CatalogId } from './entries';
import type { BrandSheet, CardPart, CardPath, Cell } from '../product/brand';

export interface CompositionSample {
  owner: string;
  tokens: Record<string, string>;
}

// Paths are relative to one authored set. The same path may render in several variants.
export interface CanvasSelection {
  variant?: number;
  path?: CardPath;
  part?: CardPart;
  compositionPart?: string;
  group?: boolean;
}

export interface ProductScene {
  variantSource?: {
    scopeData?:import('../../scopeColors').ScopeData;
    product: import('../product/contracts/model').Product;
    context: import('../product/contracts/model').Context;
    calls: Record<string, import('../product/contracts/model').Call | undefined>;
  };
  propPins?: Record<string, import('../product/contracts/model').Values>;
  selection?: CanvasSelection;
  editor?: import('../product/canvasEditing').ComponentEditor;
  textRequest?: number;
  matrix?: {
    columns: import('../product/stateMatrices').MatrixColumns;
    variant: number;
  };
  instances?: Record<string, import('../product/contracts/model').Instance>;
  definitions?: Record<string, import('../product/contracts/model').Definition>;
  defaults?: Record<string, import('../product/contracts/model').Values>;
  instructions?: Record<string, string>;
  sheets: BrandSheet[];
  colors: { name: string; hex: string }[];
  title: string;
  selected: string;
  interactive: boolean;
  reveal: number;
}

export interface CanvasSettings {
  facetPreview?: {
    tree: import('../product/contracts/model').Instance;
    definitions: Record<string, import('../product/contracts/model').Definition>;
  };
  mode?: 'canvas' | 'docs' | 'matrices' | 'kit' | 'materials';
  surfaceMaterials?: import('@alma-tokens/tokens/materials').MaterialConfig;
  colorMode?: 'light' | 'dark';
  product?: ProductScene;
  group: string;
  query: string;
  compositions: CompositionSample[];
}

export type CanvasAction =
  | { kind: 'openKit' | 'insertKit'; component: CatalogId }
  | { kind: 'previewProp'; id: string; key?: string; value?: import('../product/contracts/model').Value }
  | { kind: 'selfState'; id: string; scope: string; key: string; value?: string }
  | { kind: 'clipboard'; command: import('../product/clipboard').ClipboardCommand }
  | { kind: 'inputPresence'; id: string; scope: string; filled: boolean }
  | { kind: 'output'; id: string; scope: string; name: string }
  | { kind: 'select'; id: string; inspect?: boolean; selection?: CanvasSelection; editText?: boolean }
  | { kind: 'changeComponent'; target: string; change: import('../product/canvasEditing').ComponentChange }
  | { kind: 'addToCard'; target: string; part: CardPart }
  | { kind: 'dropInCard'; id: string; component: CatalogId; part: CardPart; path: CardPath }
  | { kind: 'edit' | 'locate'; id: string }
  | { kind: 'drop'; component: CatalogId; section?: string; group?: string; cell: Cell }
  | { kind: 'addGroup' | 'append' | 'section' | 'group'; id: string }
  | { kind: 'move'; id: string; cell: Cell }
  | { kind: 'resizeSection'; id: string; width?: number; height?: number }
  | { kind: 'tidy' }
  | { kind: 'duplicate' | 'remove' | 'undo' | 'redo' | 'insert' | 'stop' };

export function sendAction(action: CanvasAction) {
  window.parent.postMessage({ type: 'alma:canvas-action', action }, window.location.origin);
}
