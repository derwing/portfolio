import type { BlobStoreLike } from '../blob-counter';

interface Entry {
  value: string;
  etag: string;
}

/**
 * Doble de una tienda de Netlify Blobs para pruebas, con CAS atómico: la comprobación de la
 * condición y la escritura ocurren en la misma sección síncrona, sin `await` entre ambas.
 * Imita la API real verificada en el spike S4:
 * - `onlyIfNew` con clave existente: `modified: false`.
 * - `onlyIfMatch` con ETag distinto: `modified: false`.
 * - `onlyIfMatch` sobre clave inexistente: lanza un error `BlobsInternalError` con `status` 404.
 */
export class FakeBlobStore implements BlobStoreLike {
  private readonly entries = new Map<string, Entry>();
  private version = 0;
  /** Número de llamadas a `set` (útil para contar reintentos). */
  setCalls = 0;
  /** Si se define, cada operación lanza este error (simula Blobs caído). */
  failWith: Error | null = null;
  /** Si es mayor que 0, los próximos `n` `set` condicionados devuelven `modified: false` sin escribir. */
  forceConflicts = 0;
  /** Se invoca tras cada lectura y antes de devolverla; permite intercalar escrituras o borrados. */
  afterRead: ((key: string) => void) | null = null;

  async getWithMetadata(key: string): Promise<{ data: unknown; etag?: string } | null> {
    if (this.failWith) {
      throw this.failWith;
    }
    const entry = this.entries.get(key);
    const result = entry ? { data: JSON.parse(entry.value) as unknown, etag: entry.etag } : null;
    this.afterRead?.(key);
    return result;
  }

  async set(
    key: string,
    value: string,
    options: { onlyIfNew: true } | { onlyIfMatch: string }
  ): Promise<{ modified: boolean; etag?: string }> {
    if (this.failWith) {
      throw this.failWith;
    }
    this.setCalls++;
    if (this.forceConflicts > 0) {
      this.forceConflicts--;
      return { modified: false };
    }
    const existing = this.entries.get(key);
    if ('onlyIfNew' in options) {
      if (existing) {
        return { modified: false };
      }
    } else {
      if (!existing) {
        const error = new Error('Netlify Blobs has generated an internal error (404 status code)');
        error.name = 'BlobsInternalError';
        (error as Error & { status: number }).status = 404;
        throw error;
      }
      if (existing.etag !== options.onlyIfMatch) {
        return { modified: false };
      }
    }
    const etag = `"${++this.version}"`;
    this.entries.set(key, { value, etag });
    return { modified: true, etag };
  }

  /** Listado paginado (una sola página), compatible con `BlobListStore` de la limpieza. */
  async *list(): AsyncGenerator<{ blobs: { key: string }[] }> {
    if (this.failWith) {
      throw this.failWith;
    }
    yield { blobs: [...this.entries.keys()].map((key) => ({ key })) };
  }
  /** Borrado como en Blobs: idempotente. Los fallos se simulan con `failDeleteKeys`. */
  async delete(key: string): Promise<void> {
    if (this.failWith || this.failDeleteKeys.has(key)) {
      throw this.failWith ?? new Error('delete failed');
    }
    this.entries.delete(key);
  }
  /** Claves cuyo `delete` lanza un error (para probar que un fallo no detiene el resto). */
  readonly failDeleteKeys = new Set<string>();
  /** Lectura directa del valor guardado, para aserciones. */
  peek(key: string): unknown {
    const entry = this.entries.get(key);
    return entry ? (JSON.parse(entry.value) as unknown) : undefined;
  }

  /** Borrado directo, para simular una clave eliminada entre lectura y escritura. */
  remove(key: string): void {
    this.entries.delete(key);
  }
}
