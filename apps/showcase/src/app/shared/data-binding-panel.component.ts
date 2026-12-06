import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import type { RiveHandle } from './rive-handle';

interface PropView {
  path: string;
  type: string;
  supported: boolean;
}

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/**
 * Builds a control for every ViewModel property of the loaded file and drives
 * them imperatively with setDataBinding() / fireViewModelTrigger().
 * Values changed from inside the animation arrive through `changes()`.
 */
@Component({
  selector: 'app-data-binding-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h2>ViewModel properties</h2>
      @for (p of properties(); track p.path) {
        @switch (p.type) {
          @case ('number') {
            <label class="field">
              <span class="field-inline">
                <code>{{ p.path }}</code>
                <b>{{ valueOf(p.path) }}</b>
              </span>
              <input
                type="range"
                min="0"
                [max]="rangeMax(p.path)"
                step="any"
                [value]="valueOf(p.path) ?? 0"
                (input)="set(p.path, +$any($event.target).value)"
              />
            </label>
          }
          @case ('boolean') {
            <label class="field-inline">
              <code>{{ p.path }}</code>
              <input
                type="checkbox"
                [checked]="valueOf(p.path) === true"
                (change)="set(p.path, $any($event.target).checked)"
              />
            </label>
          }
          @case ('string') {
            <label class="field">
              <span
                ><code>{{ p.path }}</code></span
              >
              <input
                type="text"
                [value]="valueOf(p.path) ?? ''"
                (input)="set(p.path, $any($event.target).value)"
              />
            </label>
          }
          @case ('enumType') {
            <label class="field">
              <span
                ><code>{{ p.path }}</code> (enum)</span
              >
              <input
                type="text"
                [value]="valueOf(p.path) ?? ''"
                (change)="set(p.path, $any($event.target).value)"
              />
            </label>
          }
          @case ('color') {
            <label class="field-inline">
              <code>{{ p.path }}</code>
              <input
                type="color"
                [value]="hex(p.path)"
                (input)="setColor(p.path, $any($event.target).value)"
              />
            </label>
          }
          @case ('trigger') {
            <div class="field-inline">
              <code>{{ p.path }}</code>
              <button type="button" class="btn primary" (click)="fire(p.path)">
                Fire
              </button>
            </div>
          }
          @default {
            <div class="field-inline">
              <code>{{ p.path }}</code>
              <span class="badge">{{ p.type }}</span>
            </div>
          }
        }
      } @empty {
        <p class="hint">
          {{
            handle()?.isLoaded()
              ? 'This file has no ViewModel properties.'
              : 'Properties appear once the file has loaded.'
          }}
        </p>
      }
    </section>
  `,
})
export class DataBindingPanel {
  readonly handle = input.required<RiveHandle | null>();
  /** Latest values reported by `dataBindingChange` (path → value). */
  readonly changes = input<Record<string, unknown>>({});
  /** Bump to re-read values (e.g. after a controlled `[dataBindings]` update). */
  readonly refreshKey = input<unknown>(0);

  readonly #local = signal<Record<string, unknown>>({});
  readonly #tick = signal(0);

  protected readonly properties = computed<PropView[]>(() => {
    const handle = this.handle();
    const vmi = handle?.isLoaded() ? handle.viewModelInstance() : null;
    if (!vmi) return [];
    return (vmi.properties ?? []).map((p: { name: string; type: string }) => ({
      path: p.name,
      type: p.type,
      supported: p.type !== 'viewModel',
    }));
  });

  protected valueOf(path: string): unknown {
    this.#tick();
    this.refreshKey();
    const changed = this.changes()[path];
    if (changed !== undefined) return changed;
    const local = this.#local()[path];
    if (local !== undefined) return local;
    try {
      return this.handle()?.getDataBinding(path);
    } catch {
      return undefined;
    }
  }

  protected rangeMax(path: string): number {
    const v = Number(this.valueOf(path)) || 0;
    return Math.max(100, Math.ceil(Math.abs(v) * 2));
  }

  protected hex(path: string): string {
    const c = this.valueOf(path) as Rgba | undefined;
    if (!c) return '#000000';
    const h = (n: number) => n.toString(16).padStart(2, '0');
    return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
  }

  protected set(path: string, value: unknown): void {
    this.handle()?.setDataBinding(path, value);
    this.#local.update((l) => ({ ...l, [path]: value }));
  }

  protected setColor(path: string, hex: string): void {
    this.handle()?.setColor(path, hex);
    const n = parseInt(hex.slice(1), 16);
    this.#local.update((l) => ({
      ...l,
      [path]: { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 255 },
    }));
  }

  protected fire(path: string): void {
    this.handle()?.fireViewModelTrigger(path);
  }
}
