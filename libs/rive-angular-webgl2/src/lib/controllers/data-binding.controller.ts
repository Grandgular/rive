import { NgZone, signal, type Signal } from '@angular/core';
import type { Rive, ViewModelInstance } from '../rive-sdk';
import type {
  DataBindingValue,
  DataBindingChangeEvent,
  DataBindingPropertyType,
  RiveColor,
} from '../../rive-angular-core/lib/models/data-binding.types';
import { RiveErrorCode } from '../../rive-angular-core/lib/utils/error-codes';
import { createValidationError } from '../../rive-angular-core/lib/models/rive-errors';
import type { RiveLogger } from '../../rive-angular-core/lib/utils/logger';
import { parseRiveColor } from '../../rive-angular-core/lib/utils/color-parser';

/**
 * Dependencies the controller needs from its host (the Rive component).
 */
export interface RiveDataBindingControllerOptions {
  ngZone: NgZone;
  logger: RiveLogger;
  /** Returns the current Rive instance, or null when nothing is loaded. */
  getRive: () => Rive | null;
  /** True when the path is controlled by the host's dataBindings input. */
  isControlled: (path: string) => boolean;
  /** Report a validation/runtime error to the host. Called inside the Angular zone. */
  onError: (error: Error) => void;
  /** Report a ViewModel property change made inside the animation. Called inside the Angular zone. */
  onChange: (event: DataBindingChangeEvent) => void;
}

/**
 * Owns everything related to Rive ViewModel data binding: instance lifecycle,
 * typed property access, two-way change subscriptions and controlled bindings.
 *
 * Plain class (no DI) so it can be unit-tested without TestBed.
 */
export class RiveDataBindingController {
  readonly #instance = signal<ViewModelInstance | null>(null);
  /** The active ViewModel instance, or null before load / without ViewModels. */
  public readonly instance: Signal<ViewModelInstance | null> =
    this.#instance.asReadonly();

  readonly #viewModelSubscriptionDisposers = new Set<() => void>();
  /**
   * Last value written locally per path. Rive reports property changes
   * asynchronously (next frame), so the matching callback is recognised as an
   * echo by value rather than by a time window.
   */
  readonly #localValues = new Map<string, DataBindingValue>();
  /** viewModelName used for the last initialization (null = none yet) */
  #initializedViewModelName: string | undefined | null = null;

  readonly #ngZone: NgZone;
  private readonly logger: RiveLogger;
  readonly #getRive: () => Rive | null;
  readonly #isControlled: (path: string) => boolean;
  readonly #onError: (error: Error) => void;
  readonly #onChange: (event: DataBindingChangeEvent) => void;

  constructor(options: RiveDataBindingControllerOptions) {
    this.#ngZone = options.ngZone;
    this.logger = options.logger;
    this.#getRive = options.getRive;
    this.#isControlled = options.isControlled;
    this.#onError = options.onError;
    this.#onChange = options.onChange;
  }

  /**
   * Whether (re)initialization is needed for the given viewModelName.
   * onLoad initializes once; later calls only matter when the name changes.
   */
  public needsInitialization(viewModelName: string | undefined): boolean {
    return viewModelName !== this.#initializedViewModelName;
  }

  /**
   * Release the ViewModel instance and all subscriptions.
   */
  public cleanup(): void {
    this.cleanupViewModelSubscriptions();
    this.#localValues.clear();
    this.#initializedViewModelName = null;

    const vmi = this.instance();
    if (vmi) {
      try {
        vmi.cleanup();
      } catch (error) {
        this.logger.warn('Error during ViewModel cleanup:', error);
      }
    }
    this.#instance.set(null);
  }

  private emitValidationError(
    code: RiveErrorCode,
    params: Record<string, string> = {},
    options?: { message?: string; availableOptions?: string[] },
  ): void {
    this.#ngZone.run(() =>
      this.#onError(createValidationError(code, params, options)),
    );
  }

  /**
   * Set a data binding value in the ViewModel.
   * Auto-detects the property type and applies the value accordingly.
   * Warning: If the property is controlled by dataBindings input, this change
   * will be overwritten on the next input update.
   */
  public setDataBinding(path: string, value: DataBindingValue): void {
    const vmi = this.instance();
    if (!vmi) {
      this.logger.warn('No ViewModel instance available');
      return;
    }

    // Check if this key is controlled by dataBindings input
    if (this.#isControlled(path)) {
      this.logger.warn(
        `Data binding "${path}" is controlled by dataBindings input. This change will be overwritten on next input update.`,
      );
    }

    this.#ngZone.runOutsideAngular(() => {
      this.withLocalMutation(path, () => {
        const resolved = this.resolveViewModelProperty(vmi, path);
        if (!resolved) {
          this.logger.warn(
            `Data binding property "${path}" not found in ViewModel`,
          );
          this.emitValidationError(RiveErrorCode.DataBindingPropertyNotFound, {
            path,
          });
          return;
        }
        this.tryApplyBinding(path, value, resolved);
      });
    });
  }

  /**
   * Get a data binding value from the ViewModel.
   * Auto-detects the property type and returns the value accordingly.
   * Returns undefined if the property doesn't exist or ViewModel is not loaded.
   */
  public getDataBinding(path: string): DataBindingValue | undefined {
    const vmi = this.instance();
    if (!vmi) return undefined;

    return this.#ngZone.runOutsideAngular(() => {
      // Try each property type
      const colorProp = vmi.color(path);
      if (colorProp) {
        const argb = colorProp.value;
        const a = (argb >> 24) & 0xff;
        const r = (argb >> 16) & 0xff;
        const g = (argb >> 8) & 0xff;
        const b = argb & 0xff;
        return { r, g, b, a } as RiveColor;
      }

      const numberProp = vmi.number(path);
      if (numberProp) return numberProp.value;

      const stringProp = vmi.string(path);
      if (stringProp) return stringProp.value;

      const boolProp = vmi.boolean(path);
      if (boolProp) return boolProp.value;

      const enumProp = vmi.enum(path);
      if (enumProp) return enumProp.value;

      return undefined;
    });
  }

  /**
   * Fire a trigger property in the ViewModel.
   * Use this for ViewModel-based triggers (data binding).
   * For state machine triggers, use fireTrigger(stateMachineName, triggerName).
   */
  public fireViewModelTrigger(path: string): void {
    const vmi = this.instance();
    if (!vmi) {
      this.logger.warn('No ViewModel instance available');
      return;
    }

    this.#ngZone.runOutsideAngular(() => {
      const triggerProp = vmi.trigger(path);
      if (triggerProp) {
        triggerProp.trigger();
        this.logger.debug(`ViewModel trigger "${path}" fired`);
      } else {
        this.logger.warn(`ViewModel trigger "${path}" not found`);
        this.emitValidationError(RiveErrorCode.DataBindingPropertyNotFound, {
          path,
        });
      }
    });
  }

  /**
   * Set a color value in the ViewModel.
   * Accepts hex string ('#RRGGBB' or '#RRGGBBAA'), ARGB integer, or RiveColor object.
   * Warning: If the property is controlled by dataBindings input, this change
   * will be overwritten on the next input update.
   */
  public setColor(path: string, color: string | number | RiveColor): void {
    const vmi = this.instance();
    if (!vmi) {
      this.logger.warn('No ViewModel instance available');
      return;
    }

    // Check if this key is controlled by dataBindings input
    if (this.#isControlled(path)) {
      this.logger.warn(
        `Color "${path}" is controlled by dataBindings input. This change will be overwritten on next input update.`,
      );
    }

    this.#ngZone.runOutsideAngular(() => {
      this.withLocalMutation(path, () => {
        const colorProp = vmi.color(path);
        if (!colorProp) {
          this.logger.warn(`Color property "${path}" not found in ViewModel`);
          this.emitValidationError(RiveErrorCode.DataBindingPropertyNotFound, {
            path,
          });
          return;
        }

        try {
          const parsedColor = parseRiveColor(color);
          colorProp.rgba(
            parsedColor.r,
            parsedColor.g,
            parsedColor.b,
            parsedColor.a,
          );
          this.logger.debug(`Color "${path}" set to:`, parsedColor);
        } catch (error) {
          this.logger.warn(`Failed to set color "${path}":`, error);
          this.emitValidationError(
            RiveErrorCode.DataBindingTypeMismatch,
            {},
            {
              message: `Failed to parse color value for "${path}": ${error instanceof Error ? error.message : String(error)}`,
            },
          );
        }
      });
    });
  }

  /**
   * Get a color value from the ViewModel.
   * Returns undefined if the property doesn't exist or ViewModel is not loaded.
   */
  public getColor(path: string): RiveColor | undefined {
    const vmi = this.instance();
    if (!vmi) return undefined;

    return this.#ngZone.runOutsideAngular(() => {
      const colorProp = vmi.color(path);
      if (!colorProp) return undefined;

      const argb = colorProp.value;
      const a = (argb >> 24) & 0xff;
      const r = (argb >> 16) & 0xff;
      const g = (argb >> 8) & 0xff;
      const b = argb & 0xff;

      return { r, g, b, a };
    });
  }

  /**
   * Set the opacity of a color (0.0-1.0) while preserving RGB values.
   * Warning: If the property is controlled by dataBindings input, this change
   * will be overwritten on the next input update.
   */
  public setColorOpacity(path: string, opacity: number): void {
    const vmi = this.instance();
    if (!vmi) {
      this.logger.warn('No ViewModel instance available');
      return;
    }

    // Validate opacity range
    if (opacity < 0 || opacity > 1) {
      this.logger.warn(
        `Invalid opacity value ${opacity}: must be between 0.0 and 1.0`,
      );
      this.emitValidationError(
        RiveErrorCode.DataBindingTypeMismatch,
        {},
        {
          message: `Invalid opacity value for "${path}": ${opacity}. Expected value between 0.0 and 1.0.`,
        },
      );
      return;
    }

    // Check if this key is controlled by dataBindings input
    if (this.#isControlled(path)) {
      this.logger.warn(
        `Color "${path}" is controlled by dataBindings input. This change will be overwritten on next input update.`,
      );
    }

    this.#ngZone.runOutsideAngular(() => {
      this.withLocalMutation(path, () => {
        const colorProp = vmi.color(path);
        if (!colorProp) {
          this.logger.warn(`Color property "${path}" not found in ViewModel`);
          this.emitValidationError(RiveErrorCode.DataBindingPropertyNotFound, {
            path,
          });
          return;
        }

        colorProp.opacity(opacity);
        this.logger.debug(`Color "${path}" opacity set to ${opacity}`);
      });
    });
  }

  /**
   * Initialize ViewModel instance if available in the loaded file.
   * Called once after animation loads successfully.
   */
  public initialize(viewModelName: string | undefined): void {
    const rive = this.#getRive();
    if (!rive) return;

    this.#ngZone.runOutsideAngular(() => {
      try {
        this.#initializedViewModelName = viewModelName;

        // Release the previous instance when re-initializing (e.g. name change)
        const previousVmi = this.instance();
        if (previousVmi) {
          this.cleanupViewModelSubscriptions();
          try {
            previousVmi.cleanup();
          } catch (error) {
            this.logger.warn('Error during ViewModel cleanup:', error);
          }
        }

        // Files without ViewModels: querying them makes the Rive runtime log an
        // error to the console, so bail out early. A named ViewModel can't exist.
        if (rive.viewModelCount === 0) {
          if (viewModelName) {
            this.logger.warn(
              `ViewModel "${viewModelName}" not found. File has no ViewModels.`,
            );
            this.emitValidationError(
              RiveErrorCode.ViewModelNotFound,
              { name: viewModelName },
              { availableOptions: [] },
            );
          } else {
            this.logger.debug(
              'No ViewModel found in file (file may not use ViewModels)',
            );
          }
          return;
        }

        let viewModel;

        // Get ViewModel by name or use default
        if (viewModelName) {
          viewModel = rive.viewModelByName(viewModelName);
          if (!viewModel) {
            this.logger.warn(
              `ViewModel "${viewModelName}" not found. Available ViewModels:`,
              this.getAvailableViewModelNames(),
            );
            this.emitValidationError(
              RiveErrorCode.ViewModelNotFound,
              { name: viewModelName },
              { availableOptions: this.getAvailableViewModelNames() },
            );
            return;
          }
        } else {
          viewModel = rive.defaultViewModel();
        }

        // If no ViewModel found (file doesn't use ViewModels), that's OK
        if (!viewModel) {
          this.logger.debug(
            'No ViewModel found in file (file may not use ViewModels)',
          );
          return;
        }

        // Get ViewModel instance
        const viewModelInstance = viewModel.instance();
        if (!viewModelInstance) {
          this.logger.warn('Failed to create ViewModel instance');
          return;
        }

        // Bind to artboard
        rive.bindViewModelInstance(viewModelInstance);

        // Update signal
        this.#ngZone.run(() => {
          this.#instance.set(viewModelInstance);
        });

        // Log ViewModel info in debug mode
        this.logger.debug('ViewModel initialized:', {
          name: viewModel.name,
          properties: this.getViewModelPropertyInfo(viewModelInstance),
        });

        // Subscribe to ViewModel property changes for two-way binding
        this.subscribeToViewModelChanges(viewModelInstance);
      } catch (error) {
        this.logger.error('Error initializing ViewModel:', error);
      }
    });
  }

  /**
   * Get list of available ViewModel names for error messages.
   */
  private getAvailableViewModelNames(): string[] {
    const rive = this.#getRive();
    if (!rive) return [];
    const names: string[] = [];
    const count = rive.viewModelCount;
    for (let i = 0; i < count; i++) {
      const vm = rive.viewModelByIndex(i);
      if (vm) names.push(vm.name);
    }
    return names;
  }

  /**
   * Get ViewModel property information for debug logging.
   */
  private getViewModelPropertyInfo(
    vmi: ViewModelInstance,
  ): Record<string, string> {
    const info: Record<string, string> = {};
    try {
      const properties = vmi.properties;
      for (const prop of properties) {
        // Property has name and type
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const propAny = prop as any;
        const propertyType = this.normalizeViewModelPropertyType(propAny?.type);
        info[propAny.name || 'unknown'] =
          propertyType ?? (propAny.type || 'unknown');
      }
    } catch (error) {
      this.logger.warn('Failed to get ViewModel property info:', error);
    }
    return info;
  }

  /**
   * Subscribe to ViewModel property changes for two-way data binding.
   * Emits dataBindingChange output when properties change from within the animation.
   */
  private subscribeToViewModelChanges(vmi: ViewModelInstance): void {
    this.cleanupViewModelSubscriptions();

    const properties = vmi.properties ?? [];
    if (!Array.isArray(properties)) {
      return;
    }

    for (const property of properties) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const propertyAny = property as any;
      const path = propertyAny?.name;
      if (typeof path !== 'string') {
        continue;
      }

      const resolved = this.resolveViewModelProperty(vmi, path);
      if (!resolved) {
        continue;
      }

      const subscription = this.subscribeToPropertyChanges(
        path,
        resolved.type,
        resolved.accessor,
      );

      if (subscription) {
        this.#viewModelSubscriptionDisposers.add(subscription);
      }
    }
  }

  /**
   * Subscribe to changes for a specific ViewModel property.
   * Uses multiple event APIs to maximize compatibility with Rive Web runtime versions.
   */
  private subscribeToPropertyChanges(
    path: string,
    propertyType: DataBindingPropertyType,
    property: unknown,
  ): (() => void) | undefined {
    const propertyAny = property as any;
    if (!propertyAny) {
      return undefined;
    }

    const callback = (): void => {
      const value = this.readPropertyValue(propertyType, propertyAny);
      if (value === undefined) return;

      if (this.shouldSuppressLocalMutation(path, value)) return;

      this.#ngZone.run(() => {
        this.#onChange({
          path,
          value,
          propertyType,
        });
      });
    };

    let unsubscribe: (() => void) | undefined;
    try {
      if (typeof propertyAny.on === 'function') {
        try {
          const handler = propertyAny.on(callback);
          unsubscribe = this.buildUnsubscribeFromHandler(
            propertyAny,
            callback,
            handler,
          );
        } catch {
          const handler = propertyAny.on('change', callback);
          unsubscribe = this.buildUnsubscribeFromHandler(
            propertyAny,
            callback,
            handler,
            true,
          );
        }
      } else if (typeof propertyAny.subscribe === 'function') {
        const handler = propertyAny.subscribe(callback);
        unsubscribe = this.buildUnsubscribeFromHandler(
          propertyAny,
          callback,
          handler,
        );
      } else if (typeof propertyAny.addEventListener === 'function') {
        propertyAny.addEventListener('change', callback);
        unsubscribe = () =>
          propertyAny.removeEventListener?.('change', callback);
      } else if (typeof propertyAny.addListener === 'function') {
        propertyAny.addListener('change', callback);
        unsubscribe = () => propertyAny.removeListener?.('change', callback);
      } else if (typeof propertyAny.onChange === 'function') {
        const handler = propertyAny.onChange(callback);
        unsubscribe = this.buildUnsubscribeFromHandler(
          propertyAny,
          callback,
          handler,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Failed to subscribe to ViewModel property "${path}":`,
        error,
      );
    }

    if (!unsubscribe) {
      this.logger.warn(
        `No supported subscription API found for ViewModel property "${path}"`,
      );
    }

    return unsubscribe;
  }

  private buildUnsubscribeFromHandler(
    property: any,
    callback: () => void,
    handler: unknown,
    useLegacyEventApi?: boolean,
  ): (() => void) | undefined {
    if (typeof handler === 'function') {
      return handler as () => void;
    }

    if (
      handler &&
      typeof handler === 'object' &&
      'unsubscribe' in handler &&
      typeof handler.unsubscribe === 'function'
    ) {
      return () => (handler as { unsubscribe: () => void }).unsubscribe();
    }

    if (
      handler &&
      typeof handler === 'object' &&
      'dispose' in handler &&
      typeof handler.dispose === 'function'
    ) {
      return () => (handler as { dispose: () => void }).dispose();
    }

    if (typeof property.off === 'function') {
      return useLegacyEventApi
        ? () => property.off('change', callback)
        : () => property.off(callback);
    }

    if (typeof property.remove === 'function') {
      return useLegacyEventApi
        ? () => property.remove('change', callback)
        : () => property.remove(callback);
    }

    if (typeof property.removeListener === 'function') {
      return useLegacyEventApi
        ? () => property.removeListener('change', callback)
        : () => property.removeListener(callback);
    }

    if (typeof property.unsubscribe === 'function') {
      return () => property.unsubscribe();
    }

    return undefined;
  }

  /**
   * Run a local write and remember the value it produced, so the change
   * callback Rive fires for it is not reported as an animation-side change.
   */
  private withLocalMutation(path: string, fn: () => void): void {
    fn();

    const vmi = this.instance();
    const resolved = vmi ? this.resolveViewModelProperty(vmi, path) : null;
    if (!resolved || resolved.type === 'trigger') return;

    const value = this.readPropertyValue(resolved.type, resolved.accessor);
    if (value !== undefined) this.#localValues.set(path, value);
  }

  /**
   * True when `value` is the echo of a local write to `path` (consumed once).
   * A different value means the animation changed it, so it is reported.
   */
  private shouldSuppressLocalMutation(
    path: string,
    value: DataBindingValue,
  ): boolean {
    if (!this.#localValues.has(path)) return false;

    const local = this.#localValues.get(path);
    this.#localValues.delete(path);
    return JSON.stringify(local) === JSON.stringify(value);
  }

  private readPropertyValue(
    propertyType: DataBindingPropertyType,
    property: any,
  ): DataBindingValue | undefined {
    if (propertyType === 'color') {
      if (!property || typeof property.value !== 'number') return undefined;
      const argb = property.value;
      const a = (argb >> 24) & 0xff;
      const r = (argb >> 16) & 0xff;
      const g = (argb >> 8) & 0xff;
      const b = argb & 0xff;
      return { r, g, b, a };
    }

    if (propertyType === 'number' && typeof property.value === 'number') {
      return property.value;
    }

    if (propertyType === 'string' && typeof property.value === 'string') {
      return property.value;
    }

    if (propertyType === 'boolean' && typeof property.value === 'boolean') {
      return property.value;
    }

    if (propertyType === 'enum' && typeof property.value === 'string') {
      return property.value;
    }

    if (propertyType === 'trigger') {
      // Triggers don't have a meaningful value, but we return true to indicate the trigger fired
      return true;
    }

    return undefined;
  }

  private normalizeViewModelPropertyType(
    type: unknown,
  ): DataBindingPropertyType | null {
    if (typeof type !== 'string') {
      return null;
    }

    const normalized = type.toLowerCase();
    if (normalized.includes('color')) return 'color';
    if (normalized.includes('number')) return 'number';
    if (normalized.includes('string')) return 'string';
    if (normalized.includes('boolean')) return 'boolean';
    if (normalized.includes('enum')) return 'enum';
    if (normalized.includes('trigger')) return 'trigger';

    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private resolveViewModelProperty(
    vmi: ViewModelInstance,
    path: string,
  ): { accessor: any; type: DataBindingPropertyType } | null {
    const color = vmi.color(path);
    if (color) return { accessor: color, type: 'color' };

    const number = vmi.number(path);
    if (number) return { accessor: number, type: 'number' };

    const string = vmi.string(path);
    if (string) return { accessor: string, type: 'string' };

    const bool = vmi.boolean(path);
    if (bool) return { accessor: bool, type: 'boolean' };

    const enumProp = vmi.enum(path);
    if (enumProp) return { accessor: enumProp, type: 'enum' };

    const trigger = vmi.trigger(path);
    if (trigger) return { accessor: trigger, type: 'trigger' };

    return null;
  }

  private emitDataBindingTypeMismatch(
    path: string,
    expectedType: DataBindingPropertyType,
    actualType: string,
  ): void {
    this.emitValidationError(RiveErrorCode.DataBindingTypeMismatch, {
      path,
      expected: expectedType,
      actual: actualType,
    });
  }

  private cleanupViewModelSubscriptions(): void {
    this.#viewModelSubscriptionDisposers.forEach((disposer) => {
      try {
        disposer();
      } catch (error) {
        this.logger.warn('Error during ViewModel subscription cleanup:', error);
      }
    });
    this.#viewModelSubscriptionDisposers.clear();
  }

  /**
   * Apply all data bindings from input (controlled keys).
   * Called on every input change or load.
   * Auto-detects property type from ViewModel and applies the value accordingly.
   */
  public applyDataBindings(bindings: Record<string, DataBindingValue>): void {
    const vmi = this.instance();
    if (!vmi) return;

    this.#ngZone.runOutsideAngular(() => {
      for (const [path, value] of Object.entries(bindings)) {
        try {
          const resolved = this.resolveViewModelProperty(vmi, path);
          if (!resolved) {
            this.logger.warn(
              `Data binding property "${path}" not found in ViewModel`,
            );
            this.emitValidationError(
              RiveErrorCode.DataBindingPropertyNotFound,
              { path },
            );
            continue;
          }

          let applied = false;
          this.withLocalMutation(path, () => {
            applied = this.tryApplyBinding(path, value, resolved);
          });
          // tryApplyBinding already logs and reports the reason on failure
          if (applied) {
            this.logger.debug(`Data binding "${path}" set to:`, value);
          }
        } catch (error) {
          this.logger.warn(`Failed to set data binding "${path}":`, error);
        }
      }
    });
  }

  /**
   * Try to apply a binding value to a resolved ViewModel property.
   * Returns true if successful, false on type mismatch.
   */
  private tryApplyBinding(
    path: string,
    value: DataBindingValue,
    resolved: { accessor: any; type: DataBindingPropertyType },
  ): boolean {
    const { accessor, type } = resolved;

    if (type === 'color') {
      if (typeof value === 'object' && value !== null && 'r' in value) {
        // RiveColor object
        const color = value as RiveColor;
        accessor.rgba(color.r, color.g, color.b, color.a);
        return true;
      }
      if (typeof value === 'string' || typeof value === 'number') {
        // Hex string or ARGB integer
        const color = parseRiveColor(value);
        accessor.rgba(color.r, color.g, color.b, color.a);
        return true;
      }
      this.logger.warn(
        `Invalid color value for "${path}": expected string, number, or RiveColor`,
      );
      this.emitDataBindingTypeMismatch(path, type, typeof value);
      return false;
    }

    if (type === 'number') {
      if (typeof value === 'number') {
        accessor.value = value;
        return true;
      }
      this.logger.warn(
        `Invalid number value for "${path}": expected number, got ${typeof value}`,
      );
      this.emitDataBindingTypeMismatch(path, type, typeof value);
      return false;
    }

    if (type === 'string') {
      if (typeof value === 'string') {
        accessor.value = value;
        return true;
      }
      this.logger.warn(
        `Invalid string value for "${path}": expected string, got ${typeof value}`,
      );
      this.emitDataBindingTypeMismatch(path, type, typeof value);
      return false;
    }

    if (type === 'boolean') {
      if (typeof value === 'boolean') {
        accessor.value = value;
        return true;
      }
      this.logger.warn(
        `Invalid boolean value for "${path}": expected boolean, got ${typeof value}`,
      );
      this.emitDataBindingTypeMismatch(path, type, typeof value);
      return false;
    }

    if (type === 'enum') {
      if (typeof value === 'string') {
        accessor.value = value;
        return true;
      }
      this.logger.warn(
        `Invalid enum value for "${path}": expected string, got ${typeof value}`,
      );
      this.emitDataBindingTypeMismatch(path, type, typeof value);
      return false;
    }

    if (type === 'trigger') {
      this.logger.warn(
        `Cannot set trigger property "${path}" via setDataBinding`,
      );
      return false;
    }

    return false;
  }
}
