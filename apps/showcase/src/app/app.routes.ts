import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    // Developer-only stress/leak test page, see stress.component.ts
    path: 'stress',
    loadComponent: () =>
      import('./stress/stress.component').then((m) => m.StressComponent),
  },
  {
    path: '',
    loadComponent: () =>
      import('./feedback-stars/feedback-stars.component').then(
        (m) => m.FeedbackStarsComponent,
      ),
  },
];
