import type { NgZone } from '@angular/core';
import { RiveDataBindingController } from './data-binding.controller';
import { RiveLogger } from '../../rive-angular-core/lib/utils/logger';
import { RiveErrorCode } from '../../rive-angular-core/lib/utils/error-codes';
import { RiveValidationError } from '../../rive-angular-core/lib/models/rive-errors';
import type { DataBindingChangeEvent } from '../../rive-angular-core/lib/models/data-binding.types';
import type { Rive } from '../rive-sdk';

describe('RiveDataBindingController', () => {
  const zone = {
    run: <T>(fn: () => T) => fn(),
    runOutsideAngular: <T>(fn: () => T) => fn(),
  } as unknown as NgZone;

  let listeners: Record<string, () => void>;
  let numberProp: { value: number; on: jest.Mock };
  let stringProp: { value: string; on: jest.Mock };
  let vmi: {
    properties: { name: string; type: string }[];
    number: jest.Mock;
    string: jest.Mock;
    color: jest.Mock;
    boolean: jest.Mock;
    enum: jest.Mock;
    trigger: jest.Mock;
    cleanup: jest.Mock;
  };
  let rive: {
    defaultViewModel: jest.Mock;
    viewModelByName: jest.Mock;
    viewModelByIndex: jest.Mock;
    viewModelCount: number;
    bindViewModelInstance: jest.Mock;
  };
  let controlled: Set<string>;
  let errors: Error[];
  let changes: DataBindingChangeEvent[];
  let controller: RiveDataBindingController;

  const makeProp = <T>(name: string, value: T) => ({
    value,
    on: jest.fn((cb: () => void) => {
      listeners[name] = cb;
    }),
  });

  beforeEach(() => {
    listeners = {};
    numberProp = makeProp('score', 1);
    stringProp = makeProp('title', 'a');
    vmi = {
      properties: [
        { name: 'score', type: 'number' },
        { name: 'title', type: 'string' },
      ],
      number: jest.fn((p: string) => (p === 'score' ? numberProp : null)),
      string: jest.fn((p: string) => (p === 'title' ? stringProp : null)),
      color: jest.fn(() => null),
      boolean: jest.fn(() => null),
      enum: jest.fn(() => null),
      trigger: jest.fn(() => null),
      cleanup: jest.fn(),
    };
    const viewModel = { name: 'Main', instance: () => vmi };
    rive = {
      defaultViewModel: jest.fn(() => viewModel),
      viewModelByName: jest.fn((n: string) =>
        n === 'Main' ? viewModel : null,
      ),
      viewModelByIndex: jest.fn(() => viewModel),
      viewModelCount: 1,
      bindViewModelInstance: jest.fn(),
    };
    controlled = new Set();
    errors = [];
    changes = [];

    controller = new RiveDataBindingController({
      ngZone: zone,
      logger: new RiveLogger(null, false),
      getRive: () => rive as unknown as Rive,
      isControlled: (path) => controlled.has(path),
      onError: (e) => errors.push(e),
      onChange: (e) => changes.push(e),
    });
  });

  it('initializes the default ViewModel and exposes the instance', () => {
    expect(controller.instance()).toBeNull();

    controller.initialize(undefined);

    expect(rive.bindViewModelInstance).toHaveBeenCalledWith(vmi);
    expect(controller.instance()).toBe(vmi);
  });

  it('does not query ViewModels when the file has none', () => {
    rive.viewModelCount = 0;

    controller.initialize(undefined);

    // Querying a file without ViewModels makes the Rive runtime log an error
    expect(rive.defaultViewModel).not.toHaveBeenCalled();
    expect(rive.bindViewModelInstance).not.toHaveBeenCalled();
    expect(errors).toHaveLength(0);
    expect(controller.instance()).toBeNull();
  });

  it('reports a missing named ViewModel when the file has none', () => {
    rive.viewModelCount = 0;

    controller.initialize('Main');

    expect(rive.viewModelByName).not.toHaveBeenCalled();
    const error = errors[0] as RiveValidationError;
    expect(error.code).toBe(RiveErrorCode.ViewModelNotFound);
    expect(error.availableOptions).toEqual([]);
  });

  it('reports available ViewModels when the named one is missing', () => {
    controller.initialize('Nope');

    const error = errors[0] as RiveValidationError;
    expect(error.code).toBe(RiveErrorCode.ViewModelNotFound);
    expect(error.availableOptions).toEqual(['Main']);
    expect(controller.instance()).toBeNull();
  });

  it('only needs re-initialization when the name changes', () => {
    expect(controller.needsInitialization(undefined)).toBe(true);
    controller.initialize(undefined);
    expect(controller.needsInitialization(undefined)).toBe(false);
    expect(controller.needsInitialization('Main')).toBe(true);
  });

  it('sets and gets values with auto-detected types', () => {
    controller.initialize(undefined);

    controller.setDataBinding('score', 42);

    expect(numberProp.value).toBe(42);
    expect(controller.getDataBinding('score')).toBe(42);
  });

  it('emits exactly one error on a type mismatch', () => {
    controller.initialize(undefined);

    controller.setDataBinding('score', 'not a number');

    expect(errors).toHaveLength(1);
    expect((errors[0] as RiveValidationError).code).toBe(
      RiveErrorCode.DataBindingTypeMismatch,
    );
    expect(numberProp.value).toBe(1);
  });

  it('emits DataBindingPropertyNotFound for unknown paths', () => {
    controller.initialize(undefined);

    controller.setDataBinding('missing', 1);

    expect((errors[0] as RiveValidationError).code).toBe(
      RiveErrorCode.DataBindingPropertyNotFound,
    );
  });

  it('applies controlled bindings in bulk', () => {
    controller.initialize(undefined);

    controller.applyDataBindings({ score: 7, title: 'hello' });

    expect(numberProp.value).toBe(7);
    expect(stringProp.value).toBe('hello');
    expect(errors).toHaveLength(0);
  });

  it('forwards changes made inside the animation but not local mutations', async () => {
    controller.initialize(undefined);

    // Change coming from the animation
    numberProp.value = 5;
    listeners['score']();
    expect(changes).toEqual([
      { path: 'score', value: 5, propertyType: 'number' },
    ]);

    // Change we made ourselves must not echo back
    controller.setDataBinding('score', 9);
    listeners['score']();
    expect(changes).toHaveLength(1);
  });

  it('does not echo a local change that Rive reports asynchronously', async () => {
    controller.initialize(undefined);

    controller.setDataBinding('score', 9);
    // Rive reports property changes on the next frame, after any sync window
    await new Promise((r) => setTimeout(r, 20));
    listeners['score']();

    expect(changes).toHaveLength(0);
  });

  it('still reports a different value from the animation after a local change', async () => {
    controller.initialize(undefined);

    controller.setDataBinding('score', 9);
    await new Promise((r) => setTimeout(r, 20));
    numberProp.value = 3; // the animation overrides our value
    listeners['score']();

    expect(changes).toEqual([
      { path: 'score', value: 3, propertyType: 'number' },
    ]);
  });

  it('releases the instance and resets state on cleanup', () => {
    controller.initialize(undefined);

    controller.cleanup();

    expect(vmi.cleanup).toHaveBeenCalledTimes(1);
    expect(controller.instance()).toBeNull();
    expect(controller.needsInitialization(undefined)).toBe(true);
  });

  it('cleans up the previous instance when re-initializing', () => {
    controller.initialize(undefined);

    controller.initialize('Main');

    expect(vmi.cleanup).toHaveBeenCalledTimes(1);
    expect(rive.bindViewModelInstance).toHaveBeenCalledTimes(2);
  });

  it('is a no-op without a ViewModel instance', () => {
    expect(controller.getDataBinding('score')).toBeUndefined();
    controller.setDataBinding('score', 1);
    expect(errors).toHaveLength(0);
  });
});
