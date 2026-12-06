import type { Signal } from '@angular/core';

/** Minimal view of `RiveCanvasComponent` shared by both renderer packages. */
export interface RiveHandle {
  readonly isLoaded: Signal<boolean>;
  readonly isPlaying: Signal<boolean>;
  readonly isPaused: Signal<boolean>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly riveInstance: Signal<any | null>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly viewModelInstance: Signal<any | null>;
  playAnimation(animations?: string | string[]): void;
  pauseAnimation(animations?: string | string[]): void;
  stopAnimation(animations?: string | string[]): void;
  reset(): void;
  setInput(stateMachine: string, input: string, value: number | boolean): void;
  fireTrigger(stateMachine: string, trigger: string): void;
  setTextRunValue(name: string, value: string): void;
  setDataBinding(path: string, value: unknown): void;
  getDataBinding(path: string): unknown;
  fireViewModelTrigger(path: string): void;
  setColor(path: string, color: string): void;
}

export interface LogEntry {
  id: number;
  time: string;
  type: string;
  detail: string;
}

export const FIT_OPTIONS = [
  'contain',
  'cover',
  'fill',
  'fitWidth',
  'fitHeight',
  'none',
  'scaleDown',
] as const;

export const ALIGNMENT_OPTIONS = [
  'center',
  'topLeft',
  'topCenter',
  'topRight',
  'centerLeft',
  'centerRight',
  'bottomLeft',
  'bottomCenter',
  'bottomRight',
] as const;

let logId = 0;

export function makeLogEntry(type: string, detail = ''): LogEntry {
  const now = new Date();
  const time =
    now.toTimeString().slice(0, 8) +
    '.' +
    String(now.getMilliseconds()).padStart(3, '0');
  return { id: ++logId, time, type, detail };
}
