import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { LogEntry } from './rive-handle';

@Component({
  selector: 'app-event-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <header class="head">
        <h2>{{ title() }}</h2>
        <button type="button" class="btn" (click)="cleared.emit()">
          Clear
        </button>
      </header>
      <ol class="log" aria-live="polite">
        @for (e of entries(); track e.id) {
          <li>
            <time>{{ e.time }}</time>
            <b>{{ e.type }}</b>
            <span>{{ e.detail }}</span>
          </li>
        } @empty {
          <li class="empty">{{ emptyText() }}</li>
        }
      </ol>
    </section>
  `,
  styles: `
    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .log {
      list-style: none;
      margin: 0;
      padding: 0;
      max-height: 220px;
      overflow: auto;
      display: flex;
      flex-direction: column-reverse;
      font-family: var(--mono);
      font-size: 0.75rem;
    }
    li {
      display: grid;
      grid-template-columns: auto auto 1fr;
      gap: 10px;
      padding: 3px 0;
      border-bottom: 1px solid var(--border);
      min-width: 0;
    }
    time {
      color: var(--muted);
    }
    b {
      color: var(--accent);
    }
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .empty {
      display: block;
      color: var(--muted);
      border: 0;
      font-family: inherit;
    }
  `,
})
export class EventLog {
  readonly entries = input.required<LogEntry[]>();
  readonly title = input('Event log');
  readonly emptyText = input('Events appear here as you interact.');
  readonly cleared = output<void>();
}
