import type { ElementObserver } from '../utils/element-observer';

/**
 * Minimal surface the visibility controller needs from a Rive instance.
 */
export interface RenderToggle {
  startRendering(): void;
  stopRendering(): void;
}

export interface CanvasVisibilityControllerOptions {
  canvas: HTMLCanvasElement;
  elementObserver: Pick<ElementObserver, 'registerCallback' | 'removeCallback'>;
  /** Returns the current Rive instance, or null when nothing is loaded. */
  getRive: () => RenderToggle | null;
}

/**
 * Pauses rendering while the canvas is outside the viewport and resumes it
 * when it becomes visible again.
 */
export class CanvasVisibilityController {
  readonly #canvas: HTMLCanvasElement;
  readonly #elementObserver: CanvasVisibilityControllerOptions['elementObserver'];
  readonly #getRive: () => RenderToggle | null;

  #started = false;
  #pausedByObserver = false;
  #retestTimeoutId: ReturnType<typeof setTimeout> | null = null;

  constructor(options: CanvasVisibilityControllerOptions) {
    this.#canvas = options.canvas;
    this.#elementObserver = options.elementObserver;
    this.#getRive = options.getRive;
  }

  /** Start observing. No-op if already started. */
  public start(): void {
    if (this.#started) return;
    this.#started = true;

    this.#elementObserver.registerCallback(this.#canvas, (entry) =>
      this.#onIntersectionChange(entry),
    );
  }

  /**
   * Stop observing. If the observer had paused rendering, rendering resumes
   * so disabling the feature never leaves an animation frozen.
   */
  public stop(): void {
    this.#clearRetest();

    if (this.#started) {
      this.#started = false;
      this.#elementObserver.removeCallback(this.#canvas);
    }

    if (this.#pausedByObserver) {
      this.#pausedByObserver = false;
      this.#getRive()?.startRendering();
    }
  }

  #onIntersectionChange(entry: IntersectionObserverEntry): void {
    if (entry.isIntersecting) {
      // Canvas is visible - start rendering
      this.#getRive()?.startRendering();
      this.#pausedByObserver = false;
      return;
    }

    // Canvas is not visible - stop rendering
    this.#getRive()?.stopRendering();
    this.#pausedByObserver = true;

    // Workaround for Chrome bug with insertBefore:
    // retest after 10ms if boundingClientRect.width is 0
    this.#clearRetest();
    if (entry.boundingClientRect.width === 0) {
      this.#retestTimeoutId = setTimeout(() => this.#retest(), 10);
    }
  }

  #retest(): void {
    this.#retestTimeoutId = null;
    if (!this.#pausedByObserver) return;

    const rect = this.#canvas.getBoundingClientRect();
    const isIntersecting =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top <
        (window.innerHeight || document.documentElement.clientHeight) &&
      rect.bottom > 0 &&
      rect.left < (window.innerWidth || document.documentElement.clientWidth) &&
      rect.right > 0;

    const rive = this.#getRive();
    if (isIntersecting && rive) {
      rive.startRendering();
      this.#pausedByObserver = false;
    }
  }

  #clearRetest(): void {
    if (this.#retestTimeoutId !== null) {
      clearTimeout(this.#retestTimeoutId);
      this.#retestTimeoutId = null;
    }
  }
}
