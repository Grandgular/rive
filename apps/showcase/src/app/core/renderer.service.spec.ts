import { TestBed } from '@angular/core/testing';
import { RendererService } from './renderer.service';

describe('RendererService', () => {
  const create = (): RendererService => {
    TestBed.resetTestingModule();
    return TestBed.inject(RendererService);
  };

  afterEach(() => {
    localStorage.clear();
    history.replaceState({}, '', '/');
  });

  it('defaults to webgl2', () => {
    expect(create().renderer()).toBe('webgl2');
  });

  it('persists the choice', () => {
    create().set('canvas');

    expect(localStorage.getItem('rive-showcase:renderer')).toBe('canvas');
    expect(create().renderer()).toBe('canvas');
  });

  it('lets the ?renderer= query param override storage', () => {
    localStorage.setItem('rive-showcase:renderer', 'canvas');
    history.replaceState({}, '', '/?renderer=webgl2');

    expect(create().renderer()).toBe('webgl2');
  });

  it('ignores invalid stored values', () => {
    localStorage.setItem('rive-showcase:renderer', 'bogus');

    expect(create().renderer()).toBe('webgl2');
  });
});
