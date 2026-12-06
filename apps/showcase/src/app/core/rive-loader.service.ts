import {
  EnvironmentInjector,
  Injectable,
  Type,
  createEnvironmentInjector,
  inject,
} from '@angular/core';
import type { RendererKind } from './renderer.service';

export interface LoadedRenderer {
  component: Type<unknown>;
  injector: EnvironmentInjector;
}

/**
 * Lazily loads one renderer package and gives it its own runtime config.
 *
 * Each package is a separate chunk, so a page only downloads the renderer
 * the visitor selected. Each gets a child injector with `provideRiveRuntime`
 * pointing to a self-hosted WASM file (copied to assets/ at build time).
 */
@Injectable({ providedIn: 'root' })
export class RiveLoaderService {
  readonly #parent = inject(EnvironmentInjector);
  readonly #cache = new Map<RendererKind, Promise<LoadedRenderer>>();

  load(kind: RendererKind): Promise<LoadedRenderer> {
    let loaded = this.#cache.get(kind);
    if (!loaded) {
      loaded = this.#load(kind);
      this.#cache.set(kind, loaded);
    }
    return loaded;
  }

  async #load(kind: RendererKind): Promise<LoadedRenderer> {
    const pkg =
      kind === 'canvas'
        ? await import('@grandgular/rive-angular-canvas')
        : await import('@grandgular/rive-angular-webgl2');

    const injector = createEnvironmentInjector(
      [
        pkg.provideRiveRuntime({
          wasmUrl: `assets/rive/${kind}/rive.wasm`,
          lazy: true,
        }),
      ],
      this.#parent,
    );
    return { component: pkg.RiveCanvasComponent, injector };
  }
}
