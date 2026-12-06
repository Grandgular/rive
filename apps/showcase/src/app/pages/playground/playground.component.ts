import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { ALL_DEMO_FILES, DEMO_FILES } from '../../core/demo-files';
import { CodeBlock } from '../../shared/code-block.component';
import { DataBindingPanel } from '../../shared/data-binding-panel.component';
import { EventLog } from '../../shared/event-log.component';
import {
  ALIGNMENT_OPTIONS,
  FIT_OPTIONS,
  type LogEntry,
  makeLogEntry,
} from '../../shared/rive-handle';
import { RiveStage } from '../../shared/rive-stage.component';
import { StateInputsPanel } from '../../shared/state-inputs-panel.component';

interface FileInfo {
  artboards: string[];
  animations: string[];
  stateMachines: string[];
  viewModels: string[];
}

const EMPTY_INFO: FileInfo = {
  artboards: [],
  animations: [],
  stateMachines: [],
  viewModels: [],
};

@Component({
  selector: 'app-playground',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage, StateInputsPanel, DataBindingPanel, EventLog, CodeBlock],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>Playground</h1>
        <p>
          Load any <code>.riv</code> file: drop it here, pick a sample or paste
          a URL. The playground inspects it and builds controls for its
          artboards, state machines, ViewModel properties and text runs. Files
          dropped here never leave your browser.
        </p>
      </header>

      <div
        class="drop"
        [class.over]="dragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
      >
        <label class="btn primary">
          Choose .riv file
          <input type="file" accept=".riv" hidden (change)="onFile($event)" />
        </label>
        <span class="muted">or drop it here</span>
        <select class="sample" (change)="loadSample($any($event.target).value)">
          <option value="" disabled selected>Sample file…</option>
          @for (f of samples; track f.id) {
            <option [value]="f.id">{{ f.title }}</option>
          }
        </select>
        <form class="url" (submit)="loadUrl($event, urlInput.value)">
          <input #urlInput type="url" placeholder="https://…/file.riv" />
          <button class="btn" type="submit">Load URL</button>
        </form>
      </div>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <div class="split">
        <div class="stack">
          <div class="stage">
            @if (source()) {
              <app-rive-stage
                #stage
                [src]="source()!.url"
                [buffer]="source()!.buffer"
                [artboard]="artboard() || undefined"
                [animations]="animation() || undefined"
                [stateMachines]="machine() || undefined"
                [viewModelName]="viewModel() || undefined"
                [autoplay]="autoplay()"
                [fit]="fit()"
                [alignment]="alignment()"
                [debugMode]="debug()"
                (loaded)="onLoaded()"
                (loadError)="onError($event)"
                (stateChange)="log('stateChange', json($any($event).data))"
                (riveEvent)="log('riveEvent', json($event))"
                (animationPlay)="log('animationPlay')"
                (animationPause)="log('animationPause')"
                (animationStop)="log('animationStop')"
                (animationLoop)="log('animationLoop')"
                (dataBindingChange)="onBindingChange($event)"
              />
            } @else {
              <div class="empty">Load a file to get started.</div>
            }
          </div>

          @if (source()) {
            <div class="row">
              <button
                class="btn"
                type="button"
                (click)="stage()?.handle()?.playAnimation()"
              >
                Play
              </button>
              <button
                class="btn"
                type="button"
                (click)="stage()?.handle()?.pauseAnimation()"
              >
                Pause
              </button>
              <button
                class="btn"
                type="button"
                (click)="stage()?.handle()?.stopAnimation()"
              >
                Stop
              </button>
              <button
                class="btn"
                type="button"
                (click)="stage()?.handle()?.reset()"
              >
                Reset
              </button>
              <span class="muted">{{ source()!.name }}</span>
            </div>
          }

          <app-event-log [entries]="entries()" (cleared)="entries.set([])" />
        </div>

        <div class="stack">
          <section class="card">
            <h2>File contents</h2>
            @if (!source()) {
              <p class="hint">Nothing loaded yet.</p>
            } @else {
              <label class="field">
                <span>Artboard ({{ info().artboards.length }})</span>
                <select (change)="setArtboard($any($event.target).value)">
                  <option value="" [selected]="!artboard()">(default)</option>
                  @for (a of info().artboards; track a) {
                    <option [value]="a" [selected]="a === artboard()">
                      {{ a }}
                    </option>
                  }
                </select>
              </label>
              <label class="field">
                <span>Animation ({{ info().animations.length }})</span>
                <select
                  (change)="animation.set($any($event.target).value)"
                  [disabled]="!info().animations.length"
                >
                  <option value="" [selected]="!animation()">(none)</option>
                  @for (a of info().animations; track a) {
                    <option [value]="a" [selected]="a === animation()">
                      {{ a }}
                    </option>
                  }
                </select>
              </label>
              <label class="field">
                <span>ViewModel ({{ info().viewModels.length }})</span>
                <select
                  (change)="viewModel.set($any($event.target).value)"
                  [disabled]="!info().viewModels.length"
                >
                  <option value="" [selected]="!viewModel()">(default)</option>
                  @for (v of info().viewModels; track v) {
                    <option [value]="v" [selected]="v === viewModel()">
                      {{ v }}
                    </option>
                  }
                </select>
              </label>
              <label class="field">
                <span>State machine ({{ info().stateMachines.length }})</span>
                <select
                  (change)="machine.set($any($event.target).value)"
                  [disabled]="!info().stateMachines.length"
                >
                  <option value="" [selected]="!machine()">(none)</option>
                  @for (m of info().stateMachines; track m) {
                    <option [value]="m" [selected]="m === machine()">
                      {{ m }}
                    </option>
                  }
                </select>
              </label>
              <div class="row">
                <label class="field">
                  <span>fit</span>
                  <select (change)="fit.set($any($event.target).value)">
                    @for (f of fits; track f) {
                      <option [value]="f" [selected]="f === fit()">
                        {{ f }}
                      </option>
                    }
                  </select>
                </label>
                <label class="field">
                  <span>alignment</span>
                  <select (change)="alignment.set($any($event.target).value)">
                    @for (a of alignments; track a) {
                      <option [value]="a" [selected]="a === alignment()">
                        {{ a }}
                      </option>
                    }
                  </select>
                </label>
              </div>
              <label class="field-inline">
                <span>autoplay</span>
                <input
                  type="checkbox"
                  [checked]="autoplay()"
                  (change)="autoplay.set($any($event.target).checked)"
                />
              </label>
              <label class="field-inline">
                <span>debugMode (console logs)</span>
                <input
                  type="checkbox"
                  [checked]="debug()"
                  (change)="debug.set($any($event.target).checked)"
                />
              </label>
            }
          </section>

          @if (machine()) {
            <app-state-inputs-panel
              [handle]="stage()?.handle() ?? null"
              [stateMachine]="machine()"
              [refreshKey]="refresh()"
            />
          }

          @if (info().viewModels.length) {
            <app-data-binding-panel
              [handle]="stage()?.handle() ?? null"
              [changes]="changes()"
            />
          }

          @if (source()) {
            <section class="card">
              <h2>Text run</h2>
              <div class="row">
                <input type="text" placeholder="run name" #runName />
                <input type="text" placeholder="new value" #runValue />
                <button
                  class="btn"
                  type="button"
                  (click)="setText(runName.value, runValue.value)"
                >
                  Set
                </button>
              </div>
              <p class="hint">
                Text run names aren't discoverable at runtime. A wrong name is
                reported as an error in the log.
              </p>
            </section>
          }

          @if (source()) {
            <app-code-block label="Generated template" [code]="snippet()" />
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .drop {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      padding: 14px;
      border: 2px dashed var(--border);
      border-radius: var(--radius);
      background: var(--surface);

      &.over {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
    }
    .sample {
      width: auto;
    }
    .url {
      display: flex;
      gap: 8px;
      flex: 1;
      min-width: 240px;
    }
    .empty {
      height: 100%;
      display: grid;
      place-items: center;
      color: var(--muted);
    }
  `,
})
export class Playground {
  protected readonly stage = viewChild<RiveStage>('stage');
  protected readonly samples = ALL_DEMO_FILES;
  protected readonly fits = FIT_OPTIONS;
  protected readonly alignments = ALIGNMENT_OPTIONS;

  protected readonly source = signal<{
    name: string;
    url?: string;
    buffer?: ArrayBuffer;
  } | null>(null);
  protected readonly info = signal<FileInfo>(EMPTY_INFO);

  protected readonly artboard = signal('');
  protected readonly animation = signal('');
  protected readonly machine = signal('');
  protected readonly viewModel = signal('');
  protected readonly fit = signal<string>('contain');
  protected readonly alignment = signal<string>('center');
  protected readonly autoplay = signal(true);
  protected readonly debug = signal(false);

  protected readonly dragging = signal(false);
  protected readonly error = signal('');
  protected readonly entries = signal<LogEntry[]>([]);
  protected readonly changes = signal<Record<string, unknown>>({});
  protected readonly refresh = signal(0);

  protected readonly snippet = computed(() => {
    const s = this.source();
    if (!s) return '';
    const attrs = [
      s.url ? `src="${s.url}"` : `[buffer]="buffer"  // ${s.name}`,
      this.artboard() && `artboard="${this.artboard()}"`,
      this.animation() && `animations="${this.animation()}"`,
      this.machine() && `stateMachines="${this.machine()}"`,
      this.viewModel() && `viewModelName="${this.viewModel()}"`,
      this.fit() !== 'contain' && `fit="${this.fit()}"`,
      this.alignment() !== 'center' && `alignment="${this.alignment()}"`,
      !this.autoplay() && '[autoplay]="false"',
    ].filter(Boolean);
    return `<rive-canvas\n  ${attrs.join('\n  ')}\n/>`;
  });

  protected onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void this.#readFile(file);
  }

  protected onFile(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) void this.#readFile(file);
  }

  protected loadSample(id: string): void {
    const file = ALL_DEMO_FILES.find((f) => f.id === id) ?? DEMO_FILES.vehicles;
    this.#setSource({ name: file.title, url: file.url });
  }

  protected loadUrl(event: Event, url: string): void {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    this.#setSource({
      name: trimmed.split('/').pop() ?? trimmed,
      url: trimmed,
    });
  }

  protected setArtboard(name: string): void {
    this.artboard.set(name);
    this.animation.set('');
    this.machine.set('');
    this.viewModel.set('');
  }

  protected setText(name: string, value: string): void {
    if (!name) return;
    this.stage()?.handle()?.setTextRunValue(name, value);
    this.log('setTextRunValue', `${name} = ${value}`);
  }

  protected onLoaded(): void {
    const rive = this.stage()?.handle()?.riveInstance();
    if (rive) {
      const vms: string[] = [];
      for (let i = 0; i < (rive.viewModelCount ?? 0); i++) {
        const vm = rive.viewModelByIndex(i);
        if (vm) vms.push(vm.name);
      }
      this.info.set({
        artboards: this.info().artboards.length
          ? this.info().artboards
          : ((rive.contents?.artboards ?? []) as { name: string }[]).map(
              (a) => a.name,
            ),
        animations: rive.animationNames ?? [],
        stateMachines: rive.stateMachineNames ?? [],
        viewModels: vms,
      });
    }
    this.error.set('');
    this.refresh.update((n) => n + 1);
    this.log('loaded', this.source()?.name ?? '');
  }

  protected onError(error: Error): void {
    this.error.set(error.message);
    this.log('loadError', error.message);
  }

  protected onBindingChange(e: {
    path: string;
    value: unknown;
    propertyType: string;
  }): void {
    this.changes.update((c) => ({ ...c, [e.path]: e.value }));
    this.log('dataBindingChange', `${e.path} = ${JSON.stringify(e.value)}`);
  }

  protected json(value: unknown): string {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  protected log(type: string, detail = ''): void {
    this.entries.update((e) => [...e.slice(-79), makeLogEntry(type, detail)]);
    if (type === 'stateChange') this.refresh.update((n) => n + 1);
  }

  async #readFile(file: File): Promise<void> {
    if (!file.name.toLowerCase().endsWith('.riv')) {
      this.error.set('Please choose a .riv file.');
      return;
    }
    const buffer = await file.arrayBuffer();
    this.#setSource({ name: file.name, buffer });
  }

  #setSource(source: {
    name: string;
    url?: string;
    buffer?: ArrayBuffer;
  }): void {
    this.error.set('');
    this.info.set(EMPTY_INFO);
    this.artboard.set('');
    this.animation.set('');
    this.machine.set('');
    this.viewModel.set('');
    this.changes.set({});
    this.source.set(source);
  }
}
