import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LOCAL_STARS } from '../core/demo-files';
import { RiveStage } from '../shared/rive-stage.component';

type Renderer = 'canvas' | 'webgl2';

interface CycleResult {
  cycle: number;
  loadMs: number;
  frameAvgMs: number;
  frameP95Ms: number;
  frameMaxMs: number;
  longTaskMs: number;
  heapAfterUnmountMB: number | null;
}

interface StressResult {
  renderer: Renderer;
  count: number;
  cycles: number;
  baselineHeapMB: number | null;
  cyclesResult: CycleResult[];
  heapGrowthMB: number | null;
  domNodesAfter: number;
}

/**
 * Developer-only stress page: mounts N Rive canvases, unmounts them, repeats,
 * and reports load time, frame pacing, long tasks and JS heap after GC.
 *
 * Query params: renderer=canvas|webgl2, count=30, cycles=5, settleMs=1500.
 * Result is exposed on window.__stressResult and in #result.
 */
@Component({
  selector: 'app-stress',
  standalone: true,
  imports: [RiveStage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Stress: {{ renderer() }} × {{ count() }} ({{ status() }})</h3>
    <div class="grid">
      @if (mounted()) {
        @for (i of items(); track i) {
          <div class="cell">
            <app-rive-stage
              [renderer]="renderer()"
              [src]="stars"
              stateMachines="Default"
              [useOffscreenRenderer]="renderer() === 'webgl2'"
              (loaded)="onCellLoaded()"
            />
          </div>
        }
      }
    </div>
    <pre id="result">{{ resultJson() }}</pre>
  `,
  styles: `
    .grid {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .cell {
      width: 150px;
      height: 50px;
    }
  `,
})
export class StressComponent implements OnInit {
  readonly #params = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly renderer = signal<Renderer>(
    this.#params.get('renderer') === 'canvas' ? 'canvas' : 'webgl2',
  );
  protected readonly count = signal(Number(this.#params.get('count') ?? 30));
  readonly #cycles = Number(this.#params.get('cycles') ?? 5);
  readonly #settleMs = Number(this.#params.get('settleMs') ?? 1500);

  protected readonly items = computed(() =>
    Array.from({ length: this.count() }, (_, i) => i),
  );
  protected readonly stars = LOCAL_STARS;
  protected readonly mounted = signal(false);
  protected readonly status = signal('idle');
  protected readonly resultJson = signal('');

  #loadedCount = 0;
  #resolveAllLoaded: (() => void) | null = null;

  ngOnInit(): void {
    void this.#run();
  }

  protected onCellLoaded(): void {
    this.#loadedCount++;
    if (this.#loadedCount >= this.count()) this.#resolveAllLoaded?.();
  }

  async #run(): Promise<void> {
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const baselineHeap = await this.#heapMB();
    const cyclesResult: CycleResult[] = [];

    for (let cycle = 1; cycle <= this.#cycles; cycle++) {
      this.status.set(`cycle ${cycle}/${this.#cycles}`);

      // Mount and wait for every animation to report loaded
      this.#loadedCount = 0;
      const allLoaded = new Promise<void>((r) => (this.#resolveAllLoaded = r));
      const t0 = performance.now();
      this.mounted.set(true);
      await Promise.race([allLoaded, sleep(30000)]);
      const loadMs = performance.now() - t0;

      // Sample steady-state frame pacing and long tasks
      await sleep(this.#settleMs);
      const sample = await this.#sampleFrames(1500);

      // Unmount, let teardown settle, then measure heap after GC
      this.mounted.set(false);
      await sleep(300);
      cyclesResult.push({
        cycle,
        loadMs: round(loadMs),
        ...sample,
        heapAfterUnmountMB: await this.#heapMB(),
      });
    }

    const last = cyclesResult[cyclesResult.length - 1]?.heapAfterUnmountMB;
    const result: StressResult = {
      renderer: this.renderer(),
      count: this.count(),
      cycles: this.#cycles,
      baselineHeapMB: baselineHeap,
      cyclesResult,
      heapGrowthMB:
        baselineHeap !== null && last != null
          ? round(last - baselineHeap)
          : null,
      domNodesAfter: document.querySelectorAll('*').length,
    };
    (window as unknown as { __stressResult: StressResult }).__stressResult =
      result;
    this.resultJson.set(JSON.stringify(result, null, 2));
    this.status.set('done');
  }

  async #heapMB(): Promise<number | null> {
    const w = window as unknown as { gc?: () => void };
    const mem = (
      performance as unknown as {
        memory?: { usedJSHeapSize: number };
      }
    ).memory;
    if (!mem) return null;
    // Run GC a few times so finalizers and weak refs get a chance
    for (let i = 0; i < 3; i++) {
      w.gc?.();
      await new Promise((r) => setTimeout(r, 50));
    }
    return round(mem.usedJSHeapSize / 1024 / 1024);
  }

  #sampleFrames(
    durationMs: number,
  ): Promise<
    Pick<CycleResult, 'frameAvgMs' | 'frameP95Ms' | 'frameMaxMs' | 'longTaskMs'>
  > {
    return new Promise((resolve) => {
      let longTaskMs = 0;
      let po: PerformanceObserver | null = null;
      try {
        po = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) longTaskMs += e.duration;
        });
        po.observe({ entryTypes: ['longtask'] });
      } catch {
        po = null;
      }

      const deltas: number[] = [];
      let last = performance.now();
      const start = last;
      const tick = (now: number) => {
        deltas.push(now - last);
        last = now;
        if (now - start < durationMs) {
          requestAnimationFrame(tick);
        } else {
          po?.disconnect();
          deltas.shift();
          deltas.sort((a, b) => a - b);
          const avg = deltas.reduce((a, b) => a + b, 0) / (deltas.length || 1);
          resolve({
            frameAvgMs: round(avg),
            frameP95Ms: round(deltas[Math.floor(deltas.length * 0.95)] ?? 0),
            frameMaxMs: round(deltas[deltas.length - 1] ?? 0),
            longTaskMs: round(longTaskMs),
          });
        }
      };
      requestAnimationFrame(tick);
    });
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
