import { HttpErrorResponse } from '@angular/common/http';

export function serverFieldErrors(cause: unknown): Readonly<Record<string, string>> {
  if (!(cause instanceof HttpErrorResponse)) return {};
  const body: unknown = cause.error;
  if (!body || typeof body !== 'object' || !('fieldErrors' in body) || !Array.isArray(body.fieldErrors)) return {};
  const entries: [string, string][] = [];
  for (const entry of body.fieldErrors) {
    if (entry && typeof entry === 'object' && 'field' in entry && 'message' in entry
      && typeof entry.field === 'string' && typeof entry.message === 'string') {
      entries.push([entry.field, entry.message]);
    }
  }
  return Object.fromEntries(entries);
}

export function serverMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof HttpErrorResponse)) return fallback;
  const body: unknown = cause.error;
  return body && typeof body === 'object' && 'message' in body
    && typeof body.message === 'string' && body.message.trim() ? body.message : fallback;
}

export function requestErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof HttpErrorResponse) {
    if (cause.status === 0) return 'No se pudo conectar con el servidor. Vuelve a intentarlo.';
    if (cause.status === 403) return 'No tienes permisos para realizar esta operación.';
    if (cause.status >= 500) return 'Se produjo un error en el servidor. Vuelve a intentarlo.';
  }
  return serverMessage(cause, fallback);
}
