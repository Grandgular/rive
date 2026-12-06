import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { RiveCanvasComponent as CanvasRive } from '@grandgular/rive-angular-canvas';
import { RiveCanvasComponent as Webgl2Rive } from '@grandgular/rive-angular-webgl2';

/** One Canvas2D-rendered animation cell. */
@Component({
  selector: 'app-canvas-cell',
  standalone: true,
  imports: [CanvasRive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<rive-canvas
    src="animations/stars.riv"
    stateMachines="Default"
    (loaded)="loaded.emit()"
  />`,
  styles: `
    :host {
      display: block;
      width: 150px;
      height: 50px;
    }
  `,
})
export class CanvasCell {
  readonly loaded = output<void>();
}

/** One WebGL2-rendered animation cell (shared offscreen renderer by default). */
@Component({
  selector: 'app-webgl2-cell',
  standalone: true,
  imports: [Webgl2Rive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<rive-canvas
    src="animations/stars.riv"
    stateMachines="Default"
    [useOffscreenRenderer]="true"
    (loaded)="loaded.emit()"
  />`,
  styles: `
    :host {
      display: block;
      width: 150px;
      height: 50px;
    }
  `,
})
export class Webgl2Cell {
  readonly loaded = output<void>();
}
