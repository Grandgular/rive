import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.Home),
    title: 'Overview · rive-angular',
  },
  {
    path: 'playback',
    loadComponent: () =>
      import('./pages/playback/playback.component').then((m) => m.Playback),
    title: 'Playback & layout · rive-angular',
  },
  {
    path: 'state-machines',
    loadComponent: () =>
      import('./pages/state-machines/state-machines.component').then(
        (m) => m.StateMachines,
      ),
    title: 'State machines · rive-angular',
  },
  {
    path: 'data-binding',
    loadComponent: () =>
      import('./pages/data-binding/data-binding.component').then(
        (m) => m.DataBinding,
      ),
    title: 'Data binding · rive-angular',
  },
  {
    path: 'renderers',
    loadComponent: () =>
      import('./pages/renderers/renderers.component').then((m) => m.Renderers),
    title: 'Renderers · rive-angular',
  },
  {
    path: 'playground',
    loadComponent: () =>
      import('./pages/playground/playground.component').then(
        (m) => m.Playground,
      ),
    title: 'Playground · rive-angular',
  },
  {
    // Developer-only stress/leak test page, see stress.component.ts
    path: 'stress',
    loadComponent: () =>
      import('./stress/stress.component').then((m) => m.StressComponent),
  },
  { path: '**', redirectTo: '' },
];
