import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Daily Dev Guides',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'practice',
    loadComponent: () => import('./practice/practice').then((m) => m.PracticePage),
  },
  {
    path: ':section/:topic',
    loadComponent: () => import('./pages/guide/guide').then((m) => m.Guide),
  },
  {
    path: ':section/:topic/quiz',
    loadComponent: () => import('./pages/quiz/quiz').then((m) => m.QuizPage),
  },
  { path: '**', redirectTo: '' },
];
