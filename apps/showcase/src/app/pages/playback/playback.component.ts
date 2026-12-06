import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { DEMO_FILES } from '../../core/demo-files';
import { CodeBlock } from '../../shared/code-block.component';
import { EventLog } from '../../shared/event-log.component';
import {
  ALIGNMENT_OPTIONS,
  FIT_OPTIONS,
  type LogEntry,
  makeLogEntry,
} from '../../shared/rive-handle';
import { RiveStage } from '../../shared/rive-stage.component';

const ANIMATIONS = ['idle', 'bouncing', 'windshield_wipers', 'broken'];

@Component({
  selector: 'app-playback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage, EventLog, CodeBlock],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>Playback &amp; layout</h1>
        <p>
          Control timeline animations with methods and signals, and change how
          the artboard fits its box with the <code>fit</code> and
          <code>alignment</code> inputs. Animation lifecycle events are emitted
          as outputs.
        </p>
      </header>

      <div class="split">
        <div class="stack">
          <div class="stage">
            <app-rive-stage
              #stage
              [src]="file.url"
              [animations]="animation()"
              [autoplay]="autoplay()"
              [fit]="fit()"
              [alignment]="alignment()"
              (animationPlay)="log('animationPlay')"
              (animationPause)="log('animationPause')"
              (animationStop)="log('animationStop')"
              (animationLoop)="log('animationLoop')"
              (loaded)="log('loaded', file.title)"
              (loadError)="log('loadError', $any($event).message)"
            />
          </div>
          <div class="row">
            <button class="btn primary" type="button" (click)="play()">
              Play
            </button>
            <button class="btn" type="button" (click)="pause()">Pause</button>
            <button class="btn" type="button" (click)="stop()">Stop</button>
            <button class="btn" type="button" (click)="reset()">Reset</button>
            <span class="badge" [class.on]="status().loaded">loaded</span>
            <span class="badge" [class.on]="status().playing">playing</span>
            <span class="badge" [class.on]="status().paused">paused</span>
          </div>
          <app-event-log [entries]="entries()" (cleared)="entries.set([])" />
        </div>

        <div class="stack">
          <section class="card">
            <h2>Inputs</h2>
            <label class="field">
              <span>animations</span>
              <select
                [value]="animation()"
                (change)="animation.set($any($event.target).value)"
              >
                @for (a of animations; track a) {
                  <option [value]="a">{{ a }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span>fit</span>
              <select
                [value]="fit()"
                (change)="fit.set($any($event.target).value)"
              >
                @for (f of fits; track f) {
                  <option [value]="f">{{ f }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span>alignment</span>
              <select
                [value]="alignment()"
                (change)="alignment.set($any($event.target).value)"
              >
                @for (a of alignments; track a) {
                  <option [value]="a">{{ a }}</option>
                }
              </select>
            </label>
            <label class="field-inline">
              <span>autoplay (applies on reload)</span>
              <input
                type="checkbox"
                [checked]="autoplay()"
                (change)="autoplay.set($any($event.target).checked)"
              />
            </label>
          </section>
          <app-code-block label="Template" [code]="snippet()" />
          <p class="hint">
            Sample: <b>{{ file.title }}</b
            >, Rive docs. {{ file.description }}
          </p>
        </div>
      </div>
    </div>
  `,
})
export class Playback {
  protected readonly stage = viewChild.required<RiveStage>('stage');
  protected readonly file = DEMO_FILES.offRoadCar;
  protected readonly animations = ANIMATIONS;
  protected readonly fits = FIT_OPTIONS;
  protected readonly alignments = ALIGNMENT_OPTIONS;

  protected readonly animation = signal('idle');
  protected readonly fit = signal<string>('contain');
  protected readonly alignment = signal<string>('center');
  protected readonly autoplay = signal(true);
  protected readonly entries = signal<LogEntry[]>([]);

  protected readonly status = computed(() => {
    const h = this.stage().handle();
    return {
      loaded: h?.isLoaded() ?? false,
      playing: h?.isPlaying() ?? false,
      paused: h?.isPaused() ?? false,
    };
  });

  protected readonly snippet = computed(
    () => `<rive-canvas
  src="${this.file.url}"
  animations="${this.animation()}"
  fit="${this.fit()}"
  alignment="${this.alignment()}"
  [autoplay]="${this.autoplay()}"
  (animationPlay)="onPlay()"
  (animationLoop)="onLoop($event)"
/>

// imperative control
this.rive().playAnimation('idle');
this.rive().pauseAnimation();`,
  );

  protected log(type: string, detail = ''): void {
    this.entries.update((e) => [...e.slice(-59), makeLogEntry(type, detail)]);
  }

  protected play(): void {
    this.stage().handle()?.playAnimation(this.animation());
  }
  protected pause(): void {
    this.stage().handle()?.pauseAnimation();
  }
  protected stop(): void {
    this.stage().handle()?.stopAnimation();
  }
  protected reset(): void {
    this.stage().handle()?.reset();
  }
}
