import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { DEMO_FILES, type DemoFile } from '../../core/demo-files';
import { CodeBlock } from '../../shared/code-block.component';
import { DataBindingPanel } from '../../shared/data-binding-panel.component';
import { EventLog } from '../../shared/event-log.component';
import { type LogEntry, makeLogEntry } from '../../shared/rive-handle';
import { RiveStage } from '../../shared/rive-stage.component';

const FILES: DemoFile[] = [
  DEMO_FILES.listenTo,
  DEMO_FILES.randomizeExit,
  DEMO_FILES.reducedMotion,
];

/** Presets for the controlled `[dataBindings]` input, per sample file. */
const PRESETS: Record<string, Record<string, Record<string, unknown>>> = {
  randomizeExit: {
    'positionToggle on': { positionToggle: true },
    'positionToggle off': { positionToggle: false },
  },
};

@Component({
  selector: 'app-data-binding',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage, DataBindingPanel, EventLog, CodeBlock],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>Data binding</h1>
        <p>
          Rive ViewModels expose typed properties. Bind them declaratively with
          the <code>[dataBindings]</code> input (controlled) or imperatively
          with <code>setDataBinding()</code>. Changes made <i>inside</i> the
          animation come back through <code>(dataBindingChange)</code>. The
          panel is generated from the loaded file's ViewModel.
        </p>
      </header>

      <div class="split">
        <div class="stack">
          <div class="stage">
            <app-rive-stage
              #stage
              [src]="file().url"
              [viewModelName]="file().viewModel"
              [dataBindings]="controlled()"
              (loaded)="onLoaded()"
              (dataBindingChange)="onChange($event)"
              (loadError)="log('loadError', $any($event).message)"
            />
          </div>

          @if (presetNames().length) {
            <section class="card">
              <h2>Controlled input presets</h2>
              <div class="row">
                @for (name of presetNames(); track name) {
                  <button class="btn" type="button" (click)="applyPreset(name)">
                    {{ name }}
                  </button>
                }
                <button
                  class="btn"
                  type="button"
                  (click)="controlled.set(undefined)"
                >
                  Release control
                </button>
              </div>
              <p class="hint">
                Presets set <code>[dataBindings]</code>; keys in that object are
                owned by the input, other properties stay imperative.
              </p>
            </section>
          }

          <app-event-log
            title="dataBindingChange / events"
            [entries]="entries()"
            (cleared)="entries.set([])"
          />
        </div>

        <div class="stack">
          <section class="card">
            <h2>File</h2>
            <label class="field">
              <span>Sample (Rive docs)</span>
              <select (change)="selectFile($any($event.target).value)">
                @for (f of files; track f.id) {
                  <option [value]="f.id" [selected]="f.id === file().id">
                    {{ f.title }}
                  </option>
                }
              </select>
            </label>
            <p class="hint">{{ file().description }}</p>
            @if (file().id === 'listenTo') {
              <p class="hint">
                Move, press or drag over the animation (or press
                <b>Fire</b>): each ViewModel trigger lights up its label and is
                reported through <code>(dataBindingChange)</code>.
              </p>
            }
          </section>

          <app-data-binding-panel
            [handle]="stage.handle()"
            [changes]="changes()"
          />
          <app-code-block label="Template &amp; API" [code]="snippet()" />
        </div>
      </div>
    </div>
  `,
})
export class DataBinding {
  protected readonly stage = viewChild.required<RiveStage>('stage');
  protected readonly files = FILES;
  protected readonly file = signal<DemoFile>(FILES[0]);
  protected readonly controlled = signal<Record<string, unknown> | undefined>(
    undefined,
  );
  protected readonly changes = signal<Record<string, unknown>>({});
  protected readonly refresh = signal(0);
  protected readonly entries = signal<LogEntry[]>([]);

  protected readonly presetNames = computed(() =>
    Object.keys(PRESETS[this.file().id] ?? {}),
  );

  protected readonly snippet = computed(
    () => `<rive-canvas
  src="${this.file().url}"${this.file().viewModel ? `\n  viewModelName="${this.file().viewModel}"` : ''}
  [dataBindings]="bindings()"
  (dataBindingChange)="onChange($event)"
/>

// declarative (controlled): readonly bindings = signal({ red: 255 });
// imperative:
this.rive().setDataBinding('red', 255);
this.rive().setColor('background', '#ff8800');
this.rive().fireViewModelTrigger('onClick');`,
  );

  protected selectFile(id: string): void {
    const next = FILES.find((f) => f.id === id);
    if (!next) return;
    this.file.set(next);
    this.controlled.set(undefined);
    this.changes.set({});
    this.entries.set([]);
  }

  protected applyPreset(name: string): void {
    this.controlled.set(PRESETS[this.file().id]?.[name]);
    this.changes.set({});
    // controlled values are applied by an effect; re-read them afterwards
    setTimeout(() => this.refresh.update((n) => n + 1), 50);
    this.log('dataBindings', `preset ${name}`);
  }

  protected onLoaded(): void {
    this.log('loaded', this.file().title);
  }

  protected onChange(e: {
    path: string;
    value: unknown;
    propertyType: string;
  }): void {
    this.changes.update((c) => ({ ...c, [e.path]: e.value }));
    this.log(
      'dataBindingChange',
      `${e.path} (${e.propertyType}) = ${JSON.stringify(e.value)}`,
    );
  }

  protected log(type: string, detail = ''): void {
    this.entries.update((e) => [...e.slice(-59), makeLogEntry(type, detail)]);
  }
}
