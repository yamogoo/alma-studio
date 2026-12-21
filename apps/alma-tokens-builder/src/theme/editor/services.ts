import type { services } from './engine/services';
import type { Diagnostic } from './dtcg/types';

type Services = typeof services;
type Operation = keyof Services;
type Result<K extends Operation> = K extends 'download' ? Blob : Awaited<ReturnType<Services[K]>>;
export type ProjectInfo = Result<'initialize'>;
export type ProjectEdit = Parameters<Services['edit']>[0]['edit'];
export type ThemeResult = Result<'build'>;
export type FacetSummary = Result<'facets'>;
export type PackageSummary = Result<'inspect'>;
export type ExportSelection = Parameters<Services['facets']>[0];

class ServiceError extends Error {
  constructor(
    message: string,
    readonly diagnostics?: Diagnostic[],
  ) {
    super(message);
  }
}

export function serviceMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Could not calculate tokens.';
}

export function serviceDiagnostics(error: unknown): Diagnostic[] {
  return error instanceof ServiceError && error.diagnostics?.length
    ? error.diagnostics
    : [
        {
          severity: 'error',
          code: 'export',
          id: 'registry',
          message: serviceMessage(error),
          correction: 'Check the project and retry.',
        },
      ];
}

// Reuse the warm worker between edits. Concurrent operations can cancel independently.
let idle: Worker | undefined;

export async function requestService<K extends Operation>(
  operation: K,
  input: Parameters<Services[K]>[0],
  signal?: AbortSignal,
): Promise<Result<K>> {
  signal?.throwIfAborted();
  // Vue proxies cannot be structured-cloned. Snapshot before dispatching mutable edits.
  const body = JSON.stringify(input);
  const worker = idle ?? new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
  idle = undefined;
  const timeout = AbortSignal.timeout(operation === 'download' ? 300000 : 90000);
  const cancel = signal ? AbortSignal.any([timeout, signal]) : timeout;
  try {
    return await new Promise<Result<K>>((resolve, reject) => {
      cancel.onabort = () => reject(cancel.reason);
      worker.onerror = event => reject(new Error(event.message || 'Could not start the token worker.'));
      worker.onmessage = ({ data }) => {
        if (!idle) idle = worker;
        if (data.error) reject(new ServiceError(data.error, data.diagnostics));
        else resolve(data.result);
      };
      worker.postMessage({ operation, body });
    });
  } finally {
    cancel.onabort = worker.onerror = worker.onmessage = null;
    if (idle !== worker) worker.terminate();
  }
}
