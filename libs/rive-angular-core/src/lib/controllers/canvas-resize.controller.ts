/**
 * Minimal surface the resize controller needs from a Rive instance.
 */
export interface ResizableSurface {
  resizeDrawingSurfaceToCanvas(): void;
}

export interface CanvasResizeControllerOptions {
  canvas: HTMLCanvasElement;
  /** Returns the current Rive instance, or null when nothing is loaded. */
  getRive: () => ResizableSurface | null;
}

/**
 * Keeps the canvas drawing buffer in sync with its CSS size, accounting for
 * devicePixelRatio. Resizes are deferred to the next animation frame to avoid
 * excessive updates (notably in Safari).
 */
export class CanvasResizeController {
  readonly #canvas: HTMLCanvasElement;
  readonly #getRive: () => ResizableSurface | null;

  #observer: ResizeObserver | null = null;
  #rafId: number | null = null;
  #lastWidth = 0;
  #lastHeight = 0;

  constructor(options: CanvasResizeControllerOptions) {
    this.#canvas = options.canvas;
    this.#getRive = options.getRive;
  }

  /** Start observing. No-op if already started. */
  public start(): void {
    if (this.#observer) return;

    this.#observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;

        // Skip if dimensions haven't changed (prevents unnecessary updates)
        if (width === this.#lastWidth && height === this.#lastHeight) {
          continue;
        }

        this.#lastWidth = width;
        this.#lastHeight = height;
        this.#schedule(width, height);
      }
    });

    this.#observer.observe(this.#canvas);
  }

  /** Stop observing and drop any pending resize frame. */
  public stop(): void {
    this.#cancelPending();
    this.#observer?.disconnect();
    this.#observer = null;
    this.#lastWidth = 0;
    this.#lastHeight = 0;
  }

  #schedule(width: number, height: number): void {
    // Only the latest size matters: replace any pending frame
    this.#cancelPending();

    this.#rafId = requestAnimationFrame(() => {
      this.#rafId = null;

      // Read current DPR to support monitor changes and zoom
      const dpr = window.devicePixelRatio || 1;
      this.#canvas.width = width * dpr;
      this.#canvas.height = height * dpr;

      this.#getRive()?.resizeDrawingSurfaceToCanvas();
    });
  }

  #cancelPending(): void {
    if (this.#rafId !== null) {
      cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }
}
