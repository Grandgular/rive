import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LOCAL_STARS } from '../../core/demo-files';
import { CodeBlock } from '../../shared/code-block.component';
import { RiveStage } from '../../shared/rive-stage.component';

const INSTALL = `# pick ONE renderer
npm install @grandgular/rive-angular-webgl2 @rive-app/webgl2
# or
npm install @grandgular/rive-angular-canvas @rive-app/canvas`;

const USAGE = `import { Component } from '@angular/core';
import { RiveCanvasComponent } from '@grandgular/rive-angular-webgl2';

@Component({
  selector: 'app-hero',
  imports: [RiveCanvasComponent],
  template: \`
    <rive-canvas
      src="animations/hero.riv"
      stateMachines="Main"
      (loaded)="onLoaded()"
    />
  \`,
})
export class Hero {}`;

const RUNTIME = `// app.config.ts: self-host the WASM and warm it up on app start
export const appConfig: ApplicationConfig = {
  providers: [
    provideRiveRuntime({ wasmUrl: 'assets/rive/rive.wasm' }),
    // or initialise lazily, at first use:
    // provideRiveRuntime({ wasmUrl: 'assets/rive/rive.wasm', lazy: true }),
  ],
};`;

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RiveStage, CodeBlock, RouterLink],
  template: `
    <div class="page">
      <header class="hero">
        <span class="badge on">Angular 18 – 21 · signals · zoneless-ready</span>
        <h1>Rive animations, the Angular way.</h1>
        <p>
          A standalone <code>&lt;rive-canvas&gt;</code> component with signal
          inputs, typed outputs, data binding for ViewModels and your choice of
          renderer: Canvas2D for a small footprint or WebGL2 for the Rive
          Renderer.
        </p>
      </header>

      <div class="split">
        <section class="card">
          <h2>Live: a rating widget</h2>
          <div class="rating">
            <app-rive-stage
              [src]="stars"
              stateMachines="Default"
              (stateChange)="onState($event)"
            />
          </div>
          <p class="hint">
            Local file, state machine <code>Default</code>. The
            <code>(stateChange)</code> output reports
            <b>{{ rating() ? rating() + ' / 5' : 'no rating yet' }}</b>
            as you click the stars.
          </p>
        </section>

        <section class="card">
          <h2>Explore</h2>
          <ul class="links">
            <li>
              <a routerLink="/playback">Playback &amp; layout</a>
              <span>play / pause / stop, fit, alignment</span>
            </li>
            <li>
              <a routerLink="/state-machines">State machines</a>
              <span>auto-built inputs, triggers, events</span>
            </li>
            <li>
              <a routerLink="/data-binding">Data binding</a>
              <span>triggers, ViewModel properties, events</span>
            </li>
            <li>
              <a routerLink="/renderers">Renderers</a>
              <span>Canvas2D vs WebGL2, live frame time</span>
            </li>
            <li>
              <a routerLink="/playground">Playground</a>
              <span>drop in your own .riv file</span>
            </li>
          </ul>
        </section>
      </div>

      <div class="split">
        <div class="stack">
          <app-code-block label="Install" [code]="install" />
          <app-code-block label="Use" [code]="usage" />
        </div>
        <div class="stack">
          <app-code-block label="Runtime (optional)" [code]="runtime" />
          <p class="hint">
            Sample animations on the other pages are official Rive files from
            the
            <a href="https://rive.app/docs" target="_blank" rel="noopener"
              >Rive docs</a
            >, loaded from Rive's CDN. They are not part of this repository.
          </p>
        </div>
      </div>
    </div>
  `,
  styles: `
    .hero {
      display: grid;
      gap: 12px;
      justify-items: start;
      padding: 12px 0 4px;

      h1 {
        font-size: clamp(1.9rem, 4vw, 2.75rem);
      }
      p {
        color: var(--muted);
        max-width: 62ch;
        font-size: 1.0625rem;
      }
    }
    .rating {
      width: 300px;
      height: 100px;
      max-width: 100%;
      background: var(--stage);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
    }
    .links {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 10px;

      li {
        display: grid;
      }
      a {
        font-weight: 600;
      }
      span {
        color: var(--muted);
        font-size: 0.8125rem;
      }
    }
  `,
})
export class Home {
  protected readonly stars = LOCAL_STARS;
  protected readonly install = INSTALL;
  protected readonly usage = USAGE;
  protected readonly runtime = RUNTIME;
  protected readonly rating = signal(0);

  protected onState(event: unknown): void {
    // stateChange arrives as { type: 'statechange', data: ['star 3'] }
    const data = (event as { data?: unknown[] }).data;
    const name = String(data?.[0] ?? '');
    const n = Number(name.replace('star ', ''));
    if (Number.isFinite(n) && n > 0) this.rating.set(n);
  }
}
