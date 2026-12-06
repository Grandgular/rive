import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DEMO_FILES } from '../../core/demo-files';
import type { RendererKind } from '../../core/renderer.service';
import { RiveStage } from '../../shared/rive-stage.component';

interface BenchResult {
  renderer: RendererKind;
  instances: number;
  loadMs: number;
  frameAvgMs: number;
  frameP95Ms: number;
  slowFramesPct: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

@Component({
  selector: 'app-renderers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>Renderers</h1>
        <p>
          The same component API ships in two packages. Pick the runtime that
          fits your app: <b>Canvas2D</b> uses the browser's 2D API,
          <b>WebGL2</b>
          uses the Rive Renderer. Both render the same file below.
        </p>
      </header>

      <div class="duo">
        <section class="card">
          <h2>Canvas2D · &#64;grandgular/rive-angular-canvas</h2>
          <div class="stage small">
            <app-rive-stage
              renderer="canvas"
              [src]="file.url"
              stateMachines="bumpy"
            />
          </div>
        </section>
        <section class="card">
          <h2>WebGL2 · &#64;grandgular/rive-angular-webgl2</h2>
          <div class="stage small">
            <app-rive-stage
              renderer="webgl2"
              [src]="file.url"
              stateMachines="bumpy"
            />
          </div>
        </section>
      </div>

      <section class="card">
        <h2>Benchmark on your device</h2>
        <p class="hint">
          Mounts N animations per renderer, waits until all are loaded, then
          samples frame pacing for ~2 s. Results depend on your hardware and
          browser; WebGL2 uses a shared offscreen renderer here so many
          instances don't exhaust the browser's WebGL context limit.
        </p>
        <div class="row">
          <label class="field-inline grow">
            <span
              >Instances: <b>{{ count() }}</b></span
            >
            <input
              type="range"
              min="1"
              max="60"
              [value]="count()"
              [disabled]="running()"
              (input)="count.set(+$any($event.target).value)"
            />
          </label>
          <button
            class="btn primary"
            type="button"
            [disabled]="running()"
            (click)="run()"
          >
            {{ running() ? 'Running ' + running() + '…' : 'Run benchmark' }}
          </button>
        </div>

        @if (results().length) {
          <table>
            <thead>
              <tr>
                <th>Renderer</th>
                <th>Instances</th>
                <th>Load</th>
                <th>Frame avg</th>
                <th>Frame p95</th>
                <th>Slow frames</th>
              </tr>
            </thead>
            <tbody>
              @for (r of results(); track $index) {
                <tr>
                  <td>{{ r.renderer }}</td>
                  <td>{{ r.instances }}</td>
                  <td>{{ r.loadMs }} ms</td>
                  <td>{{ r.frameAvgMs }} ms</td>
                  <td>{{ r.frameP95Ms }} ms</td>
                  <td>{{ r.slowFramesPct }} %</td>
                </tr>
              }
            </tbody>
          </table>
        }

        @if (running()) {
          <div class="grid">
            @for (i of items(); track i) {
              <div class="cell">
                <app-rive-stage
                  [renderer]="running()!"
                  [src]="file.url"
                  stateMachines="bumpy"
                  [useOffscreenRenderer]="running() === 'webgl2'"
                  (loaded)="onCellLoaded()"
                />
              </div>
            }
          </div>
        }
      </section>

      <section class="card">
        <h2>Which one should I use?</h2>
        <ul class="notes">
          <li>
            <b>Canvas2D</b>: smaller runtime download, simplest graphics. A good
            default for content like icons, buttons and illustrations.
          </li>
          <li>
            <b>WebGL2</b>: the Rive Renderer, with support for Rive's advanced
            rendering features. Browsers cap the number of live WebGL contexts;
            use <code>[useOffscreenRenderer]="true"</code> when showing many
            animations.
          </li>
          <li>
            The component API is identical: switching packages is an import
            change. See Rive's
            <a
              href="https://rive.app/docs/runtimes/web/canvas-vs-webgl"
              target="_blank"
              rel="noopener"
              >Canvas vs WebGL</a
            >
            guide for the exact feature differences.
          </li>
        </ul>
      </section>
    </div>
  `,
  styles: `
    .duo {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 900px) {
      .duo {
        grid-template-columns: 1fr;
      }
    }
    .stage.small {
      height: 260px;
    }
    .grow {
      flex: 1;
      min-width: 220px;

      > span {
        white-space: nowrap;
      }
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.875rem;
    }
    th,
    td {
      text-align: left;
      padding: 7px 10px;
      border-bottom: 1px solid var(--border);
    }
    th {
      color: var(--muted);
      font-weight: 600;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .grid {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-height: 200px;
      overflow: hidden;
    }
    .cell {
      width: 90px;
      height: 56px;
      background: var(--stage);
      border-radius: 6px;
      overflow: hidden;
    }
    .notes {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 8px;
    }
  `,
})
export class Renderers {
  protected readonly file = DEMO_FILES.vehicles;
  protected readonly count = signal(20);
  protected readonly running = signal<RendererKind | null>(null);
  protected readonly results = signal<BenchResult[]>([]);
  protected readonly items = signal<number[]>([]);

  #loaded = 0;
  #resolveLoaded: (() => void) | null = null;

  protected onCellLoaded(): void {
    this.#loaded++;
    if (this.#loaded >= this.count()) this.#resolveLoaded?.();
  }

  protected async run(): Promise<void> {
    const n = this.count();
    this.results.set([]);

    for (const kind of ['canvas', 'webgl2'] as const) {
      this.#loaded = 0;
      const allLoaded = new Promise<void>((r) => (this.#resolveLoaded = r));
      const t0 = performance.now();
      this.items.set(Array.from({ length: n }, (_, i) => i));
      this.running.set(kind);
      await Promise.race([allLoaded, sleep(20000)]);
      const loadMs = performance.now() - t0;

      await sleep(800); // let the first frames settle
      const frames = await this.#sampleFrames(2000);
      this.results.update((r) => [
        ...r,
        { renderer: kind, instances: n, loadMs: round(loadMs), ...frames },
      ]);

      this.running.set(null);
      this.items.set([]);
      await sleep(300);
    }
  }

  #sampleFrames(
    durationMs: number,
  ): Promise<Pick<BenchResult, 'frameAvgMs' | 'frameP95Ms' | 'slowFramesPct'>> {
    return new Promise((resolve) => {
      const deltas: number[] = [];
      let last = performance.now();
      const start = last;
      const tick = (now: number) => {
        deltas.push(now - last);
        last = now;
        if (now - start < durationMs) {
          requestAnimationFrame(tick);
          return;
        }
        deltas.shift();
        const sorted = [...deltas].sort((a, b) => a - b);
        const avg = deltas.reduce((a, b) => a + b, 0) / (deltas.length || 1);
        const slow = deltas.filter((d) => d > 20).length;
        resolve({
          frameAvgMs: round(avg),
          frameP95Ms: round(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
          slowFramesPct: round((slow / (deltas.length || 1)) * 100),
        });
      };
      requestAnimationFrame(tick);
    });
  }
}
