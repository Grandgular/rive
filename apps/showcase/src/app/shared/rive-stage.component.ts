import {
  ChangeDetectionStrategy,
  Component,
  ViewContainerRef,
  effect,
  inject,
  input,
  inputBinding,
  output,
  outputBinding,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RendererService, type RendererKind } from '../core/renderer.service';
import { RiveLoaderService } from '../core/rive-loader.service';
import type { RiveHandle } from './rive-handle';

/**
 * Renders a Rive animation with whichever renderer the visitor selected
 * (Canvas2D or WebGL2) and exposes the underlying component as `handle()`.
 *
 * The renderer packages are loaded lazily and the component is created
 * dynamically with Angular's `inputBinding` / `outputBinding`, so the rest of
 * the showcase never depends on a specific renderer.
 */
@Component({
  selector: 'app-rive-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container #host />
    @if (loading()) {
      <div class="loading" aria-live="polite">Loading renderer…</div>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      width: 100%;
      height: 100%;
    }
    .loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--muted);
      font-size: 0.875rem;
    }
  `,
})
export class RiveStage {
  readonly #renderer = inject(RendererService);
  readonly #loader = inject(RiveLoaderService);
  protected readonly host = viewChild.required('host', {
    read: ViewContainerRef,
  });

  /** Pin this stage to one renderer; defaults to the global selection. */
  readonly renderer = input<RendererKind>();

  // Mirrors the inputs of RiveCanvasComponent that the showcase uses
  readonly src = input<string>();
  readonly buffer = input<ArrayBuffer>();
  readonly artboard = input<string>();
  readonly animations = input<string | string[]>();
  readonly stateMachines = input<string | string[]>();
  readonly autoplay = input<boolean>(true);
  readonly fit = input<string>('contain');
  readonly alignment = input<string>('center');
  readonly dataBindings = input<Record<string, unknown>>();
  readonly textRuns = input<Record<string, string>>();
  readonly viewModelName = input<string>();
  readonly useOffscreenRenderer = input<boolean>(false);
  readonly debugMode = input<boolean>(false);

  readonly loaded = output<void>();
  readonly loadError = output<Error>();
  readonly stateChange = output<unknown>();
  readonly riveEvent = output<unknown>();
  readonly animationPlay = output<unknown>();
  readonly animationPause = output<unknown>();
  readonly animationStop = output<unknown>();
  readonly animationLoop = output<unknown>();
  readonly dataBindingChange = output<{
    path: string;
    value: unknown;
    propertyType: string;
  }>();

  /** The live component of the selected renderer (null while (re)loading). */
  readonly handle = signal<RiveHandle | null>(null);
  protected readonly loading = signal(true);

  #mountId = 0;

  constructor() {
    effect(() => {
      const kind = this.renderer() ?? this.#renderer.renderer();
      untracked(() => void this.#mount(kind));
    });
  }

  async #mount(kind: RendererKind): Promise<void> {
    const id = ++this.#mountId;
    const host = this.host();
    host.clear();
    this.handle.set(null);
    this.loading.set(true);

    const { component, injector } = await this.#loader.load(kind);
    if (id !== this.#mountId) return; // a newer mount superseded this one

    const ref = host.createComponent(component, {
      environmentInjector: injector,
      bindings: [
        inputBinding('src', this.src),
        inputBinding('buffer', this.buffer),
        inputBinding('artboard', this.artboard),
        inputBinding('animations', this.animations),
        inputBinding('stateMachines', this.stateMachines),
        inputBinding('autoplay', this.autoplay),
        inputBinding('fit', this.fit),
        inputBinding('alignment', this.alignment),
        inputBinding('dataBindings', this.dataBindings),
        inputBinding('textRuns', this.textRuns),
        inputBinding('viewModelName', this.viewModelName),
        inputBinding('useOffscreenRenderer', this.useOffscreenRenderer),
        inputBinding('debugMode', this.debugMode),
        outputBinding('loaded', () => this.loaded.emit()),
        outputBinding<Error>('loadError', (e) => this.loadError.emit(e)),
        outputBinding('stateChange', (e) => this.stateChange.emit(e)),
        outputBinding('riveEvent', (e) => this.riveEvent.emit(e)),
        outputBinding('animationPlay', (e) => this.animationPlay.emit(e)),
        outputBinding('animationPause', (e) => this.animationPause.emit(e)),
        outputBinding('animationStop', (e) => this.animationStop.emit(e)),
        outputBinding('animationLoop', (e) => this.animationLoop.emit(e)),
        outputBinding<{ path: string; value: unknown; propertyType: string }>(
          'dataBindingChange',
          (e) => this.dataBindingChange.emit(e),
        ),
      ],
    });
    this.handle.set(ref.instance as unknown as RiveHandle);
    this.loading.set(false);
  }
}
