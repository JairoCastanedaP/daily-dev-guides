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
    path: 'lessons',
    title: 'English Lessons · Daily Dev Guides',
    loadComponent: () => import('./lessons/lessons').then((m) => m.LessonsPage),
  },
  {
    path: 'lessons/:id',
    title: 'English Lesson · Daily Dev Guides',
    loadComponent: () => import('./lessons/lesson-player').then((m) => m.LessonPlayer),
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
