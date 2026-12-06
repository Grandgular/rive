import { CanvasResizeController } from './canvas-resize.controller';

describe('CanvasResizeController', () => {
  let trigger: (width: number, height: number) => void;
  let observe: jest.Mock;
  let disconnect: jest.Mock;
  let canvas: HTMLCanvasElement;
  let rive: { resizeDrawingSurfaceToCanvas: jest.Mock };
  let controller: CanvasResizeController;

  beforeEach(() => {
    jest.useFakeTimers();
    observe = jest.fn();
    disconnect = jest.fn();

    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        trigger = (width, height) =>
          cb(
            [{ contentRect: { width, height } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
      }
      observe = observe;
      disconnect = disconnect;
      unobserve = jest.fn();
    }
    (globalThis as { ResizeObserver: unknown }).ResizeObserver =
      FakeResizeObserver;

    Object.defineProperty(window, 'devicePixelRatio', {
      value: 2,
      configurable: true,
    });

    canvas = document.createElement('canvas');
    rive = { resizeDrawingSurfaceToCanvas: jest.fn() };
    controller = new CanvasResizeController({ canvas, getRive: () => rive });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('observes the canvas once even when started twice', () => {
    controller.start();
    controller.start();

    expect(observe).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(canvas);
  });

  it('applies the size with DPR on the next frame and resizes Rive', () => {
    controller.start();

    trigger(100, 50);
    expect(canvas.width).not.toBe(200); // deferred
    jest.advanceTimersByTime(20);

    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(100);
    expect(rive.resizeDrawingSurfaceToCanvas).toHaveBeenCalledTimes(1);
  });

  it('coalesces rapid resizes into the latest size', () => {
    controller.start();

    trigger(100, 50);
    trigger(120, 60);
    jest.advanceTimersByTime(20);

    expect(canvas.width).toBe(240);
    expect(rive.resizeDrawingSurfaceToCanvas).toHaveBeenCalledTimes(1);
  });

  it('keeps the pending resize when an unchanged size is reported', () => {
    controller.start();

    trigger(100, 50);
    trigger(100, 50); // same size: must not cancel the pending frame
    jest.advanceTimersByTime(20);

    expect(canvas.width).toBe(200);
    expect(rive.resizeDrawingSurfaceToCanvas).toHaveBeenCalledTimes(1);
  });

  it('does not throw when no Rive instance is loaded', () => {
    controller = new CanvasResizeController({ canvas, getRive: () => null });
    controller.start();

    trigger(10, 10);
    expect(() => jest.advanceTimersByTime(20)).not.toThrow();
    expect(canvas.width).toBe(20);
  });

  it('stop() disconnects and drops the pending frame', () => {
    controller.start();
    trigger(100, 50);

    controller.stop();
    jest.advanceTimersByTime(20);

    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(rive.resizeDrawingSurfaceToCanvas).not.toHaveBeenCalled();
  });

  it('can be restarted after stop()', () => {
    controller.start();
    controller.stop();
    controller.start();

    expect(observe).toHaveBeenCalledTimes(2);
  });
});
