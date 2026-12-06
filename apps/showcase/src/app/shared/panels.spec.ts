import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DataBindingPanel } from './data-binding-panel.component';
import type { RiveHandle } from './rive-handle';
import { StateInputsPanel } from './state-inputs-panel.component';

function fakeHandle(
  overrides: Partial<Record<keyof RiveHandle, unknown>> = {},
): RiveHandle {
  return {
    isLoaded: signal(true),
    isPlaying: signal(false),
    isPaused: signal(false),
    riveInstance: signal(null),
    viewModelInstance: signal(null),
    playAnimation: jest.fn(),
    pauseAnimation: jest.fn(),
    stopAnimation: jest.fn(),
    reset: jest.fn(),
    setInput: jest.fn(),
    fireTrigger: jest.fn(),
    setTextRunValue: jest.fn(),
    setDataBinding: jest.fn(),
    getDataBinding: jest.fn(),
    fireViewModelTrigger: jest.fn(),
    setColor: jest.fn(),
    ...overrides,
  } as unknown as RiveHandle;
}

describe('StateInputsPanel', () => {
  const setup = (handle: RiveHandle | null) => {
    const fixture = TestBed.createComponent(StateInputsPanel);
    fixture.componentRef.setInput('handle', handle);
    fixture.componentRef.setInput('stateMachine', 'Main');
    fixture.detectChanges();
    return fixture;
  };

  it('builds a control per input type and drives them', () => {
    const rive = {
      stateMachineInputs: jest.fn(() => [
        { name: 'level', type: 56, value: 2 },
        { name: 'on', type: 59, value: true },
        { name: 'bump', type: 58 },
      ]),
    };
    const handle = fakeHandle({ riveInstance: signal(rive) });
    const el = setup(handle).nativeElement as HTMLElement;

    expect(el.querySelector('input[type=range]')).toBeTruthy();
    expect(el.querySelector('input[type=checkbox]')).toBeTruthy();

    el.querySelector<HTMLButtonElement>('button')?.click();
    expect(handle.fireTrigger).toHaveBeenCalledWith('Main', 'bump');

    const range = el.querySelector('input[type=range]') as HTMLInputElement;
    range.value = '7';
    range.dispatchEvent(new Event('input'));
    expect(handle.setInput).toHaveBeenCalledWith('Main', 'level', 7);
  });

  it('shows a hint before the file has loaded', () => {
    const handle = fakeHandle({ isLoaded: signal(false) });

    expect((setup(handle).nativeElement as HTMLElement).textContent).toContain(
      'once the file has loaded',
    );
  });
});

describe('DataBindingPanel', () => {
  const setup = (handle: RiveHandle | null) => {
    const fixture = TestBed.createComponent(DataBindingPanel);
    fixture.componentRef.setInput('handle', handle);
    fixture.detectChanges();
    return fixture;
  };

  it('builds controls from the ViewModel properties', () => {
    const vmi = {
      properties: [
        { name: 'score', type: 'number' },
        { name: 'name', type: 'string' },
        { name: 'flag', type: 'boolean' },
        { name: 'go', type: 'trigger' },
      ],
    };
    const handle = fakeHandle({
      viewModelInstance: signal(vmi),
      getDataBinding: jest.fn((p: string) => (p === 'score' ? 5 : undefined)),
    });
    const el = setup(handle).nativeElement as HTMLElement;

    expect(el.querySelector('input[type=range]')).toBeTruthy();
    expect(el.querySelector('input[type=text]')).toBeTruthy();
    expect(el.querySelector('input[type=checkbox]')).toBeTruthy();

    el.querySelector<HTMLButtonElement>('button')?.click();
    expect(handle.fireViewModelTrigger).toHaveBeenCalledWith('go');

    const range = el.querySelector('input[type=range]') as HTMLInputElement;
    range.value = '9';
    range.dispatchEvent(new Event('input'));
    expect(handle.setDataBinding).toHaveBeenCalledWith('score', 9);
  });

  it('explains when a file has no ViewModel properties', () => {
    const handle = fakeHandle({
      viewModelInstance: signal({ properties: [] }),
    });

    expect((setup(handle).nativeElement as HTMLElement).textContent).toContain(
      'no ViewModel properties',
    );
  });
});
