# Changelog

All notable changes to this project will be documented in this file.

## [2.1.0] - 2026-12-07

Applies to both `@grandgular/rive-angular-canvas` and `@grandgular/rive-angular-webgl2`. The public API is unchanged.

### Fixed

- **ViewModel initialized twice after load.** `bindViewModelInstance` ran again as soon as the animation finished loading, and the previous `ViewModelInstance` was never released when `viewModelName` changed. It now initializes once and cleans up the old instance on re-initialization.
- **Local data binding writes echoed back as `dataBindingChange`.** Values set with `setDataBinding()`, `setColor()` or the `dataBindings` input were reported again as if the animation had changed them, because Rive delivers change callbacks on the next frame. Echoes are now recognized by value, and a different value from the animation is still reported.
- **`NG0953` warning on destroy.** Rive fires `onStop` synchronously during `cleanup()`, after the component's outputs are destroyed. Callbacks are now ignored while the component is being destroyed.
- **Console error `Could not find a View Model linked to Artboard`** for files without ViewModels. The ViewModel lookup is skipped when the file has none; requesting a named ViewModel from such a file still reports `ViewModelNotFound`.
- **`shouldUseIntersectionObserver` ignored after init.** Changing the input now starts or stops viewport-based rendering pause, and turning it off resumes an animation that was paused off-screen.
- **Lost resize.** A pending canvas resize could be cancelled when an unchanged size was reported next.
- **Duplicate warning** logged for a data binding type mismatch.

### Changed

- **npm packages are much smaller**: the showcase GIF (1.4 MB) is no longer shipped. The tarball drops from 1.4 MB to about 62 kB, and the README image now loads from GitHub.
- Internal refactor with no API changes: data binding, canvas resizing and viewport visibility moved out of `RiveCanvasComponent` into dedicated controllers (the component shrank from ~1850 to ~1000 lines), and validation errors are built through a shared helper.

### Repository

- **Showcase** rewritten as a multi-page demo: overview, playback and layout, state machines, data binding, a Canvas2D vs WebGL2 comparison with an on-device benchmark, and a playground that inspects any `.riv` file and builds controls for it. Both renderers load lazily and the WASM is self-hosted. Sample animations are official Rive files loaded from Rive's CDN and are not part of the repository.
- Developer-only `/stress` route in the showcase for load and leak testing.
- CI now fails when the embedded `rive-angular-core` sources are out of sync (`npm run sync:rive-angular-core`).
- Spec `tsconfig` files resolve modules the way Angular 21 expects, so editors no longer report `TS2307` for `@angular/core/testing`.

## [2.0.0] - 2026-04-26

### Added

- **`@grandgular/rive-angular-canvas`**: Canvas2D runtime (peer: [`@rive-app/canvas`](https://www.npmjs.com/package/@rive-app/canvas)).
- **`@grandgular/rive-angular-webgl2`**: WebGL2 / Rive Renderer runtime (peer: [`@rive-app/webgl2`](https://www.npmjs.com/package/@rive-app/webgl2)).
- **Embedded shared sources** at `src/rive-angular-core` in each published package; `npm run sync:rive-angular-core` updates them from `libs/rive-angular-core` (and aligns shared renderer code between the two packages).
- **Tests** for shared error utilities in `libs/rive-angular-core`.

### Removed

- **`@grandgular/rive-angular`** (meta package) — removed from the monorepo. Published packages are only **`@grandgular/rive-angular-canvas`** and **`@grandgular/rive-angular-webgl2`**.

### Migration

- Uninstall the old meta package: `npm uninstall @grandgular/rive-angular` (and `@grandgular/rive-angular-canvas` if you only had it as a peer).
- Install one renderer:  
  `npm install @grandgular/rive-angular-webgl2 @rive-app/webgl2` **or** `npm install @grandgular/rive-angular-canvas @rive-app/canvas`.
- Change imports from `'@grandgular/rive-angular'` to `'@grandgular/rive-angular-webgl2'` or `'@grandgular/rive-angular-canvas'` (API is the same; pick runtime by Rive [Canvas vs WebGL2](https://rive.app/docs/runtimes/web/canvas-vs-webgl)).

## [1.1.0] - 2026-04-16

### Added

- **Configurable runtime initialization** via new `provideRiveRuntime()` provider.
  - `provideRiveRuntime({ wasmUrl })` enables **eager** runtime initialization on app startup.
  - `provideRiveRuntime({ wasmUrl, lazy: true })` enables **lazy** initialization at first real usage.
- **New public type export**: `RiveRuntimeConfig`.

### Changed

- Rive WASM runtime initialization is now internally coordinated by a shared, idempotent initializer.
- `RiveCanvasComponent` and `RiveFileService` now ensure runtime readiness before creating Rive instances.

### Notes

- Existing integrations remain backward compatible.
- `provideAppInitializer(() => RuntimeLoader.setWasmUrl(...))` is no longer required for typical setups; use `provideRiveRuntime()` instead.

## [1.0.0] - 2026-04-07

### Added

- **Animation lifecycle events**: New outputs that mirror Rive constructor callbacks.
  - `animationPlay` — emitted when animation starts playing.
  - `animationPause` — emitted when animation pauses.
  - `animationStop` — emitted when animation stops.
  - `animationLoop` — emitted when a loop iteration completes; `event.data` contains `LoopEvent` (animation name and `LoopType`).
  - `animationAdvance` — emitted on every advance tick (high frequency; for advanced use only). Emitted outside `NgZone.run` to avoid change detection every frame; call `ChangeDetectorRef` manually if the template must update.

- **New exports**: `LoopType` enum and `LoopEvent` type re-exported from `@rive-app/canvas` for use with `animationLoop`.

### Changed

- `onPlay`, `onPause`, and `onStop` handlers now emit the corresponding outputs in addition to updating `isPlaying` / `isPaused` (backward compatible).

### Notes

- **Stable release**: This version is treated as production-ready; [Semantic Versioning](https://semver.org/) applies from **1.0.0** onward.
- **No breaking changes** relative to 0.4.0: all changes since 0.4.0 are additive.

## [0.4.0] - 2026-02-23

### Added

- **Data Binding (ViewModel) Support**: Full integration with Rive's ViewModel system for dynamic data binding.
  - `viewModelName` input to select which ViewModel to use (defaults to artboard's default ViewModel). Changing this input after load automatically reinitializes the ViewModel.
  - `dataBindings` input for declarative, reactive data binding from templates (controlled keys).
  - `dataBindingChange` output for two-way reactivity — emits when ViewModel properties change from within the animation, including trigger events (with `value: true`).
  - `viewModelInstance` signal for advanced ViewModel access.
  - Auto-detect property types: automatically determines if a property is color, number, string, boolean, enum, or trigger.
  - Controlled/uncontrolled semantics: keys in `dataBindings` input are controlled (source of truth), keys outside are managed imperatively.

- **Universal Data Binding Methods**:
  - `setDataBinding(path, value)` — set any ViewModel property value (auto-detects type).
  - `getDataBinding(path)` — get any ViewModel property value (auto-detects type).
  - `fireViewModelTrigger(path)` — fire a trigger property in the ViewModel.

- **Color Manipulation Methods** (resolves [ng-rive issue #56](https://github.com/dappsnation/ng-rive/issues/56)):
  - `setColor(path, color)` — set color using hex string (`'#RRGGBB'` or `'#RRGGBBAA'`), ARGB integer, or `RiveColor` object.
  - `getColor(path)` — get color as `RiveColor` object.
  - `setColorRgba(path, r, g, b, a)` — set color using RGBA components (0-255).
  - `setColorOpacity(path, opacity)` — set opacity (0.0-1.0) while preserving RGB values.

- **Color Utilities** (exported for consumer use):
  - `parseRiveColor(input)` — parse hex string, ARGB integer, or `RiveColor` object into normalized `RiveColor`.
  - `riveColorToArgb(color)` — convert `RiveColor` to ARGB 32-bit integer.
  - `riveColorToHex(color)` — convert `RiveColor` to hex string (`'#RRGGBBAA'`).

- **New Types**:
  - `RiveColor` — color representation with `r`, `g`, `b`, `a` components (0-255).
  - `DataBindingValue` — union type for all ViewModel property values.
  - `DataBindingChangeEvent` — event emitted when ViewModel property changes.
  - `DataBindingPropertyType` — enum of ViewModel property types.

- **Error Codes**: New `RIVE_4xx` range for Data Binding validation (emitted via `loadError` output):
  - `RIVE_401` (`ViewModelNotFound`) — specified ViewModel not found in file.
  - `RIVE_402` (`DataBindingPropertyNotFound`) — property path not found in ViewModel (both declarative and imperative APIs).
  - `RIVE_403` (`DataBindingTypeMismatch`) — value type doesn't match property type, invalid color format, or opacity out of range (0.0-1.0).

### Changed

- **ViewModel vs Direct API**: Color changes now use Rive's official ViewModel / Data Binding system instead of direct shape manipulation (which doesn't exist in Rive SDK). This provides a more robust, designer-friendly approach where ViewModels are created in the Rive editor and bound to animation elements.

### Notes

- **No Breaking Changes**: All new features are additive. Existing code continues to work without modification.
- **Optional Feature**: Data Binding is only used if your `.riv` file contains ViewModels. Files without ViewModels work exactly as before.
- **Feature Parity**: This release brings Angular library to feature parity with React's `@rive-app/react-webgl2` hooks for ViewModel support.

### Examples

**Declarative (Controlled) — Reactive via Input:**

```typescript
@Component({
  template: `
    <rive-canvas
      src="animation.riv"
      [dataBindings]="{
        backgroundColor: '#FF5733',
        score: playerScore(),
        playerName: userName(),
        isActive: true
      }"
    />
  `
})
export class MyComponent {
  playerScore = signal(42);
  userName = signal('Alice');
}
```

**Imperative (Uncontrolled) — Direct Method Calls:**

```typescript
riveRef = viewChild.required(RiveCanvasComponent);

updateColor() {
  this.riveRef().setColor('backgroundColor', '#00FF00');
  this.riveRef().setColorOpacity('backgroundColor', 0.5);
}

updateData() {
  this.riveRef().setDataBinding('score', 100);
  this.riveRef().fireViewModelTrigger('onComplete');
}
```

## [0.3.0] - 2026-02-17

### Added

- **Text Run Support**: Read and update Rive text runs at runtime.
  - `textRuns` input for declarative, reactive text setting from templates (controlled keys).
  - `getTextRunValue()` / `setTextRunValue()` methods for imperative control (uncontrolled keys).
  - `getTextRunValueAtPath()` / `setTextRunValueAtPath()` for nested text runs in components.
  - Controlled/uncontrolled semantics: keys in `textRuns` input are controlled by the input (source of truth), keys outside are managed imperatively.
- **Error Code**: `RIVE_205` (`TextRunNotFound`) for text run validation errors.

## [0.2.0] - 2026-02-16

### Added

- **Debug Mode**: New `debugMode` input on `rive-canvas` component and `debug` option in `RiveFileService` to enable verbose logging.
- **Global Debug Config**: `provideRiveDebug()` provider to configure log levels globally (`'none' | 'error' | 'warn' | 'info' | 'debug'`).
- **Validation**: Automatic validation of artboard, animation, state machine, and input names against the loaded file.
- **Error Codes**: Structured error codes (`RIVE_1xx` for load errors, `RIVE_2xx` for validation, `RIVE_3xx` for config) to help identify issues programmatically.
- **Types**: Exported `RiveErrorCode`, `RiveValidationError`, `RiveErrorOptions`, `LogLevel`, `RiveDebugConfig`.
- **Reactive Configuration**: All component inputs (`fit`, `alignment`, `artboard`, `animations`, `stateMachines`) are now reactive and trigger appropriate updates.
- **DI Integration**: `ElementObserver` converted to Angular service for better testability and integration.

### Changed

- **Validation Behavior**: Validation errors (e.g., missing animation name) are now non-fatal and emitted via `loadError` output with detailed suggestions.
- **Logging**: Enhanced error messages with actionable suggestions. All logging now goes through the logger system (respects `provideRiveDebug` configuration).
- **Signal API**: Public signals (`isPlaying`, `isPaused`, `isLoaded`, `riveInstance`) are now readonly to prevent external mutation. ⚠️ **BREAKING CHANGE**
- **riveReady Timing**: The `riveReady` output now emits after the animation is fully loaded (in `onLoad` callback), not immediately after Rive instance creation. This ensures the instance is ready for use. ⚠️ **BREAKING CHANGE**
- **Layout Updates**: Changes to `fit` and `alignment` inputs now update the layout without full reload (performance optimization).
- **Type Safety**: Replaced unsafe `Record<string, unknown>` configuration with properly typed object construction.

### Fixed

- **Race Condition**: Fixed a race condition in `RiveFileService` where event listeners were attached after initialization started, potentially missing load events.
- **Error Handling**: Improved error handling during file initialization to properly catch and report WASM/format errors.
- **Device Pixel Ratio**: DPR is now read dynamically on every resize, supporting multi-monitor setups and zoom changes.
- **ArrayBuffer Mutation**: Service no longer mutates `ArrayBuffer` objects; uses `WeakMap` for internal tracking.
- **Cache Race Condition**: Fixed `clearCache()` to properly handle pending loads, preventing memory leaks.
- **Signal Encapsulation**: Public signals are now properly encapsulated as readonly, preventing external state mutation.

### Developer Experience

- **Comprehensive Audit**: Conducted full library audit and resolved all critical and medium-priority issues.
- **Code Quality**: Improved ESLint compliance and code clarity.

### Migration Guide

#### Breaking Change 1: Readonly Signals

**Before (v0.1.x):**
```typescript
// This was possible but incorrect
component.isPlaying.set(true); // ❌ Direct mutation
```

**After (v0.2.0):**
```typescript
// Signals are readonly - use component methods instead
component.playAnimation(); // ✅ Correct way
// component.isPlaying.set(true); // ❌ TypeScript error
```

#### Breaking Change 2: riveReady Timing

**Before (v0.1.x):**
```typescript
// riveReady emitted immediately, instance might not be ready
<rive-canvas (riveReady)="onReady($event)" />

onReady(rive: Rive) {
  // ⚠️ artboardNames might not be available yet
  console.log(rive.artboardNames);
}
```

**After (v0.2.0):**
```typescript
// riveReady emits after load, instance is fully ready
<rive-canvas (riveReady)="onReady($event)" />

onReady(rive: Rive) {
  // ✅ artboardNames are guaranteed to be available
  console.log(rive.artboardNames);
}
```

**Alternative:** Use `loaded` output if you don't need the Rive instance:
```typescript
<rive-canvas (loaded)="onLoaded()" />
```

## [0.1.2] - 2025-10-10

### Added

- Initial release of @grandgular/rive-angular
- Standalone `RiveCanvasComponent` with signal-based inputs
- `RiveFileService` for caching and preloading
- SSR support
- ResizeObserver and IntersectionObserver integration
