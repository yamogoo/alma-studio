import { ExportError } from '../dtcg/types';
import { services } from './services';

type Task = { operation: keyof typeof services; body: string };

self.onmessage = async ({ data: { operation, body } }: MessageEvent<Task>) => {
  try {
    const result = await services[operation](JSON.parse(body));
    if (operation === 'download' && (typeof result === 'string' || result instanceof Uint8Array)) {
      const blob = typeof result === 'string'
        ? new Blob([result], { type: 'application/json' })
        : new Blob([new Uint8Array(result)], { type: 'application/zip' });
      self.postMessage({ result: blob });
    } else {
      self.postMessage({ result });
    }
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Could not process the project.',
      diagnostics: error instanceof ExportError ? error.diagnostics : undefined,
    });
  }
};
