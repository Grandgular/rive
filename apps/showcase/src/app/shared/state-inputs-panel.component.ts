import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import type { RiveHandle } from './rive-handle';

interface InputView {
  name: string;
  kind: 'number' | 'boolean' | 'trigger';
  value: number | boolean | null;
}

// StateMachineInputType from @rive-app/*
const KIND: Record<number, InputView['kind']> = {
  56: 'number',
  58: 'trigger',
  59: 'boolean',
};

/**
 * Builds controls for every input of a state machine by introspecting the
 * loaded Rive instance, then drives them with setInput() / fireTrigger().
 */
@Component({
  selector: 'app-state-inputs-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h2>State machine inputs</h2>
      @for (i of inputs(); track i.name) {
        @switch (i.kind) {
          @case ('trigger') {
            <div class="field-inline">
              <code>{{ i.name }}</code>
              <button type="button" class="btn primary" (click)="fire(i)">
                Fire
              </button>
            </div>
          }
          @case ('boolean') {
            <label class="field-inline">
              <code>{{ i.name }}</code>
              <input
                type="checkbox"
                [checked]="i.value === true"
                (change)="setBool(i, $any($event.target).checked)"
              />
            </label>
          }
          @default {
            <label class="field">
              <span class="field-inline">
                <code>{{ i.name }}</code>
                <b>{{ i.value }}</b>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                [value]="i.value ?? 0"
                (input)="setNumber(i, +$any($event.target).value)"
              />
            </label>
          }
        }
      } @empty {
        <p class="hint">
          {{
            handle()?.isLoaded()
              ? 'This state machine has no inputs.'
              : 'Inputs appear once the file has loaded.'
          }}
        </p>
      }
    </section>
  `,
})
export class StateInputsPanel {
  readonly handle = input.required<RiveHandle | null>();
  readonly stateMachine = input.required<string>();
  /** Bump to re-read inputs (e.g. after a state change). */
  readonly refreshKey = input<unknown>(0);

  readonly #overrides = signal<Record<string, number | boolean>>({});

  protected readonly inputs = computed<InputView[]>(() => {
    this.refreshKey();
    const handle = this.handle();
    const rive = handle?.isLoaded() ? handle.riveInstance() : null;
    if (!rive) return [];
    const overrides = this.#overrides();
    try {
      return (rive.stateMachineInputs(this.stateMachine()) ?? []).map(
        (i: { name: string; type: number; value?: number | boolean }) => {
          const kind = KIND[i.type] ?? 'number';
          return {
            name: i.name,
            kind,
            value:
              kind === 'trigger'
                ? null
                : (overrides[i.name] ?? i.value ?? null),
          } satisfies InputView;
        },
      );
    } catch {
      return [];
    }
  });

  protected setNumber(i: InputView, value: number): void {
    this.handle()?.setInput(this.stateMachine(), i.name, value);
    this.#overrides.update((o) => ({ ...o, [i.name]: value }));
  }

  protected setBool(i: InputView, value: boolean): void {
    this.handle()?.setInput(this.stateMachine(), i.name, value);
    this.#overrides.update((o) => ({ ...o, [i.name]: value }));
  }

  protected fire(i: InputView): void {
    this.handle()?.fireTrigger(this.stateMachine(), i.name);
  }
}
