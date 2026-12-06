import { Injectable, signal } from '@angular/core';

export type RendererKind = 'canvas' | 'webgl2';

const STORAGE_KEY = 'rive-showcase:renderer';

/**
 * Global renderer choice shared by every demo page.
 * Persisted in localStorage and overridable with `?renderer=canvas|webgl2`.
 */
@Injectable({ providedIn: 'root' })
export class RendererService {
  readonly #current = signal<RendererKind>(this.#initial());
  readonly renderer = this.#current.asReadonly();

  set(kind: RendererKind): void {
    this.#current.set(kind);
    try {
      localStorage.setItem(STORAGE_KEY, kind);
    } catch {
      // storage may be unavailable (private mode, SSR)
    }
  }

  #initial(): RendererKind {
    try {
      const fromQuery = new URLSearchParams(location.search).get('renderer');
      if (fromQuery === 'canvas' || fromQuery === 'webgl2') return fromQuery;
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'canvas' || stored === 'webgl2') return stored;
    } catch {
      // ignore
    }
    return 'webgl2';
  }
}
