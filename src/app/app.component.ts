import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TuiRoot } from '@taiga-ui/core';
import { PwaUpdateService } from './core/state/pwa-update.service';
import { MarkoraOtaService } from './core/state/ota.service';
import { ThemeService } from './core/state/theme.service';

@Component({
  selector: 'mk-root',
  standalone: true,
  imports: [RouterOutlet, TuiRoot],
  template: `
    <tui-root>
      <router-outlet />
    </tui-root>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit {
  private readonly theme = inject(ThemeService);
  private readonly pwa = inject(PwaUpdateService);
  private readonly ota = inject(MarkoraOtaService);

  ngOnInit(): void {
    this.theme.initialize();
    this.pwa.initialize();
    this.ota.start();
  }
}
