import type { StoredBrand as Brand } from './theme/editor/workbench/product/brand';
import type { ExportFormat } from './theme/editor/exportWorkspace';
import type { DensityModeId } from './theme/editor/themeAxes';
import type { ThemeBuilderConfig } from './theme/editor/domain';
import type { FacetExclusions } from './theme/editor/dtcg/facets';

export type ProjectSettings = {
  brand?: Brand;
  themeExtensions?: NonNullable<import('@alma-tokens/ds-vue/theme').AlmaThemeOverrides['extends']>;
  excludedThemes?: string[];
  excludedFacets?: FacetExclusions;
  format?: ExportFormat | 'dtcg-public' | 'figma';
  filename?: string;
  density?: DensityModeId;
  appearance?: string;
  prefix?: string;
  dtcgMode?: string;
  dtcgPrefix?: string;
  aliasPolicy?: string;
  dtcgContext?: Record<string, string>;
  figmaProfile?: string;
  figmaContext?: Record<string, string>;
  contrast?: boolean;
};
export type ProjectDocument = {
  format: 'alma.project';
  version: 1;
  config: ThemeBuilderConfig;
  settings: ProjectSettings;
};

const params = new URLSearchParams(globalThis.location?.search);
export const projectId = params.get('project');
export const inProjects = params.has('projects');

export function projectDocument(config: ThemeBuilderConfig, settings: ProjectSettings = {}): ProjectDocument {
  return { format: 'alma.project', version: 1, config, settings };
}

const DATABASE = 'alma-tokens-builder';
const STORE = 'projects';
const KEY = 'draft';
const DRAFT_VERSION = 2;

interface DraftRecord { version: 1 | 2; config: unknown; brand?: Brand; themeExtensions?: ProjectSettings['themeExtensions'] }

type Project = { id: string; name: string; revision: number; updated: number };

export function createDraftStorage() {
  let connection: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Close other Alma Tokens tabs to update draft storage.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
    }).catch(error => { connection = undefined; throw error; });
  }
  async function transact(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error ?? new Error('Draft storage transaction aborted.'));
      tx.onerror = () => reject(tx.error ?? request.error);
    });
  }
  // Keep the list small. Metadata and the full document commit in the same transaction.
  return {
    async projects() {
      const range = IDBKeyRange.bound('meta:', 'meta:~');
      const rows = await transact('readonly', store => store.getAll(range)) as Project[];
      return rows.sort((a,b) => b.updated - a.updated);
    },
    async create(name: string, document: ProjectDocument) {
      const id = crypto.randomUUID();
      await transact('readwrite', store => {
        store.add({ id, name: name.trim(), revision: 1, updated: Date.now() }, 'meta:' + id);
        return store.add(document, 'project:' + id);
      });
      return id;
    },
    async openProject(id: string) {
      let body: IDBRequest<ProjectDocument>;
      const project = await transact('readonly', store => {
        body = store.get('project:' + id);
        return store.get('meta:' + id);
      }) as Project | undefined;
      if (!project || !body!.result) throw new Error('Project not found in this browser.');
      return { ...project, document: body!.result };
    },
    async save(id: string, revision: number, document: ProjectDocument) {
      const project = await transact('readwrite', store => {
        const current = store.get('meta:' + id);
        current.onsuccess = () => {
          if (current.result?.revision !== revision) return;
          store.put({ ...current.result, revision: revision + 1, updated: Date.now() }, 'meta:' + id);
          store.put(document, 'project:' + id);
        };
        return current;
      }) as Project | undefined;
      if (project?.revision !== revision) throw new Error('Project changed in another tab. Export edits before reloading.');
      return revision + 1;
    },
    async read() {
      const record = await transact('readonly', store => store.get(KEY)) as DraftRecord | undefined;
      if (record && record.version !== 1 && record.version !== DRAFT_VERSION) throw new Error('This draft was saved by a newer version of Alma Tokens Builder.');
      return record;
    },
    async write(config: ThemeBuilderConfig, brand?: Brand, themeExtensions?: ProjectSettings['themeExtensions']) { await transact('readwrite', store => store.put({ version: DRAFT_VERSION, config, brand, themeExtensions }, KEY)); },
    async clear() { await transact('readwrite', store => store.delete(KEY)); },
  };
}
