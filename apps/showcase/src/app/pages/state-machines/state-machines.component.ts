import {
  ChangeDetectionStrategy,
  Component,
  signal,
  viewChild,
} from '@angular/core';
import { DEMO_FILES } from '../../core/demo-files';
import { CodeBlock } from '../../shared/code-block.component';
import { EventLog } from '../../shared/event-log.component';
import { type LogEntry, makeLogEntry } from '../../shared/rive-handle';
import { RiveStage } from '../../shared/rive-stage.component';
import { StateInputsPanel } from '../../shared/state-inputs-panel.component';

const SNIPPET = `<rive-canvas
  src="https://cdn.rive.app/animations/vehicles.riv"
  stateMachines="bumpy"
  (stateChange)="onState($event)"
  (riveEvent)="onRiveEvent($event)"
/>

// number / boolean inputs
this.rive().setInput('bumpy', 'level', 3);

// trigger inputs
this.rive().fireTrigger('bumpy', 'bump');`;

@Component({
  selector: 'app-state-machines',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage, StateInputsPanel, EventLog, CodeBlock],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>State machines</h1>
        <p>
          The controls on the right are not hard-coded: they are built at
          runtime from <code>stateMachineInputs()</code> of the loaded file, so
          the same panel works for any state machine. Click the vehicle to
          interact with it directly.
        </p>
      </header>

      <div class="split">
        <div class="stack">
          <div class="stage">
            <app-rive-stage
              #stage
              [src]="file.url"
              [stateMachines]="machine"
              (loaded)="onLoaded()"
              (stateChange)="onState($event)"
              (riveEvent)="log('riveEvent', stringify($event))"
              (loadError)="log('loadError', $any($event).message)"
            />
          </div>
          <app-event-log [entries]="entries()" (cleared)="entries.set([])" />
        </div>

        <div class="stack">
          <app-state-inputs-panel
            [handle]="stage.handle()"
            [stateMachine]="machine"
            [refreshKey]="refresh()"
          />
          <app-code-block label="Template &amp; API" [code]="snippet" />
          <p class="hint">
            Sample: <b>{{ file.title }}</b
            >, Rive docs. {{ file.description }}
          </p>
        </div>
      </div>
    </div>
  `,
})
export class StateMachines {
  protected readonly stage = viewChild.required<RiveStage>('stage');
  protected readonly file = DEMO_FILES.vehicles;
  protected readonly machine = 'bumpy';
  protected readonly snippet = SNIPPET;
  protected readonly entries = signal<LogEntry[]>([]);
  protected readonly refresh = signal(0);

  protected onLoaded(): void {
    this.log('loaded', this.file.title);
    this.refresh.update((n) => n + 1);
  }

  protected onState(event: unknown): void {
    const data = (event as { data?: unknown }).data;
    this.log('stateChange', JSON.stringify(data));
    this.refresh.update((n) => n + 1);
  }

  protected stringify(value: unknown): string {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  protected log(type: string, detail = ''): void {
    this.entries.update((e) => [...e.slice(-59), makeLogEntry(type, detail)]);
  }
}
