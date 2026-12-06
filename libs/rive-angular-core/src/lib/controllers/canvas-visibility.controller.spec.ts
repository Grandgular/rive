import { CanvasVisibilityController } from './canvas-visibility.controller';

describe('CanvasVisibilityController', () => {
  let canvas: HTMLCanvasElement;
  let rive: { startRendering: jest.Mock; stopRendering: jest.Mock };
  let observer: { registerCallback: jest.Mock; removeCallback: jest.Mock };
  let controller: CanvasVisibilityController;

  const emit = (isIntersecting: boolean, width = 100): void => {
    const callback = observer.registerCallback.mock.calls[0][1] as (
      entry: IntersectionObserverEntry,
    ) => void;
    callback({
      isIntersecting,
      boundingClientRect: { width },
    } as IntersectionObserverEntry);
  };

  beforeEach(() => {
    jest.useFakeTimers();
    canvas = document.createElement('canvas');
    rive = { startRendering: jest.fn(), stopRendering: jest.fn() };
    observer = { registerCallback: jest.fn(), removeCallback: jest.fn() };
    controller = new CanvasVisibilityController({
      canvas,
      elementObserver: observer,
      getRive: () => rive,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('registers once even when started twice', () => {
    controller.start();
    controller.start();

    expect(observer.registerCallback).toHaveBeenCalledTimes(1);
    expect(observer.registerCallback.mock.calls[0][0]).toBe(canvas);
  });

  it('stops rendering when hidden and starts it when visible', () => {
    controller.start();

    emit(false);
    expect(rive.stopRendering).toHaveBeenCalledTimes(1);

    emit(true);
    expect(rive.startRendering).toHaveBeenCalledTimes(1);
  });

  it('retests a zero-width hidden canvas and resumes if it is on screen', () => {
    controller.start();
    jest.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      width: 100,
      height: 100,
      top: 0,
      bottom: 100,
      left: 0,
      right: 100,
    } as DOMRect);

    emit(false, 0);
    expect(rive.startRendering).not.toHaveBeenCalled();

    jest.advanceTimersByTime(10);
    expect(rive.startRendering).toHaveBeenCalledTimes(1);
  });

  it('does not retest when the canvas has a real size', () => {
    controller.start();
    emit(false, 100);

    jest.advanceTimersByTime(50);
    expect(rive.startRendering).not.toHaveBeenCalled();
  });

  it('stop() unregisters and resumes rendering it had paused', () => {
    controller.start();
    emit(false);

    controller.stop();

    expect(observer.removeCallback).toHaveBeenCalledWith(canvas);
    expect(rive.startRendering).toHaveBeenCalledTimes(1);
  });

  it('stop() does not touch rendering when it never paused it', () => {
    controller.start();

    controller.stop();

    expect(rive.startRendering).not.toHaveBeenCalled();
  });

  it('stop() cancels a pending retest', () => {
    controller.start();
    emit(false, 0);

    controller.stop();
    rive.startRendering.mockClear();
    jest.advanceTimersByTime(50);

    expect(rive.startRendering).not.toHaveBeenCalled();
  });

  it('ignores a missing Rive instance', () => {
    controller = new CanvasVisibilityController({
      canvas,
      elementObserver: observer,
      getRive: () => null,
    });
    controller.start();

    expect(() => emit(false)).not.toThrow();
    expect(() => controller.stop()).not.toThrow();
  });

  it('can be restarted after stop()', () => {
    controller.start();
    controller.stop();
    controller.start();

    expect(observer.registerCallback).toHaveBeenCalledTimes(2);
  });
});
