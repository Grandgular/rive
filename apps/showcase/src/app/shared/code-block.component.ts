import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';

@Component({
  selector: 'app-code-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      @if (label()) {
        <span class="label">{{ label() }}</span>
      }
      <button type="button" class="copy" (click)="copy()">
        {{ copied() ? 'Copied' : 'Copy' }}
      </button>
      <pre><code>{{ code() }}</code></pre>
    </div>
  `,
  styles: `
    .wrap {
      position: relative;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      min-width: 0;
    }
    pre {
      margin: 0;
      padding: 14px;
      overflow: auto;
      max-height: 340px;
    }
    code {
      background: none;
      padding: 0;
    }
    .label {
      position: absolute;
      left: 12px;
      top: -9px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0 6px;
      font-size: 0.6875rem;
      color: var(--muted);
    }
    .copy {
      position: absolute;
      right: 8px;
      top: 8px;
      font: inherit;
      font-size: 0.75rem;
      background: var(--surface);
      color: var(--muted);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 2px 8px;
      cursor: pointer;
    }
  `,
})
export class CodeBlock {
  readonly code = input.required<string>();
  readonly label = input<string>();
  protected readonly copied = signal(false);

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch {
      // clipboard may be blocked; nothing else to do
    }
  }
}
