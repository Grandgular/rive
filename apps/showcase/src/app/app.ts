import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RendererService } from './core/renderer.service';

interface NavItem {
  path: string;
  label: string;
  hint: string;
}

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly rendererService = inject(RendererService);
  protected readonly theme = signal<'auto' | 'light' | 'dark'>('auto');

  protected readonly nav: NavItem[] = [
    { path: '/', label: 'Overview', hint: 'Install & quick start' },
    {
      path: '/playback',
      label: 'Playback & layout',
      hint: 'Animations, fit, alignment',
    },
    {
      path: '/state-machines',
      label: 'State machines',
      hint: 'Inputs, triggers, events',
    },
    {
      path: '/data-binding',
      label: 'Data binding',
      hint: 'ViewModel, controlled inputs',
    },
    { path: '/renderers', label: 'Renderers', hint: 'Canvas2D vs WebGL2' },
    {
      path: '/playground',
      label: 'Playground',
      hint: 'Try your own .riv file',
    },
  ];

  protected cycleTheme(): void {
    const next = { auto: 'light', light: 'dark', dark: 'auto' } as const;
    this.theme.update((t) => next[t]);
    const root = document.documentElement;
    if (this.theme() === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', this.theme());
  }
}
