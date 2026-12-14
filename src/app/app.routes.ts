import { Routes } from '@angular/router';
import { roles } from './core';
import { Login, Register } from './pages/auth';
import { Dashboard, Prepare, History, Analytics } from './pages/student';
import { ExamRunner, Result } from './pages/exam';
import { Leaderboard, Notifications, Profile } from './pages/common';
import { Overview, Materials, Exams, ExamResults } from './pages/staff';
import { Questions } from './pages/questions';
import { Users, UserDetail, Catalog, Reports, Audit } from './pages/admin';

const student = [roles('student')], staff = [roles('admin', 'teacher')], admin = [roles('admin')], any = [roles()];
export const routes: Routes = [
  { path: 'login', component: Login }, { path: 'register', component: Register },
  { path: 'dashboard', component: Dashboard, canActivate: student },
  { path: 'prepare', component: Prepare, canActivate: student },
  { path: 'history', component: History, canActivate: student },
  { path: 'analytics', component: Analytics, canActivate: student },
  { path: 'exam/:id', component: ExamRunner, canActivate: student, data: { focus: true } },
  { path: 'result/:id', component: Result, canActivate: any },
  { path: 'leaderboard', component: Leaderboard, canActivate: any },
  { path: 'notifications', component: Notifications, canActivate: any },
  { path: 'profile', component: Profile, canActivate: any },
  { path: 'manage', component: Overview, canActivate: staff },
  { path: 'manage/questions', component: Questions, canActivate: staff },
  { path: 'manage/materials', component: Materials, canActivate: staff },
  { path: 'manage/exams', component: Exams, canActivate: staff },
  { path: 'manage/results/:id', component: ExamResults, canActivate: staff },
  { path: 'admin/users', component: Users, canActivate: admin },
  { path: 'admin/users/:id', component: UserDetail, canActivate: admin },
  { path: 'admin/catalog', component: Catalog, canActivate: admin },
  { path: 'admin/reports', component: Reports, canActivate: admin },
  { path: 'admin/audit', component: Audit, canActivate: admin },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' }, { path: '**', redirectTo: 'dashboard' },
];
