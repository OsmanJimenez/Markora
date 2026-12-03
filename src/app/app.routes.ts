import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { WorkspaceShellComponent } from './features/workspace/workspace-shell.component';

export const routes: Routes = [
  {
    path: '',
    component: WorkspaceShellComponent,
  },
  ...(environment.enablePlayground
    ? [
        {
          path: 'playground',
          loadComponent: () =>
            import('./features/playground/playground.component').then(
              (m) => m.PlaygroundComponent,
            ),
        },
      ]
    : []),
  {
    path: '**',
    redirectTo: '',
  },
];
