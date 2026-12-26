import { Routes } from '@angular/router';

export const PROJECTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/projects-list/projects-list').then((m) => m.ProjectsListComponent),
    title: 'Projects | BuildTrack',
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/project-details/project-details').then((m) => m.ProjectDetailsComponent),
    title: 'Project Details | BuildTrack',
  },
];
