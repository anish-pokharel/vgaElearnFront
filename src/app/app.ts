import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth, Ui } from './core';

const NAV: Record<string, string[][]> = {
  student: [['/dashboard', 'speedometer2', 'Dashboard'], ['/prepare', 'journal-check', 'Prepare'], ['/history', 'clock-history', 'History'], ['/analytics', 'bar-chart', 'Analytics']],
  teacher: [['/manage', 'speedometer2', 'Dashboard'], ['/manage/questions', 'question-circle', 'Questions'], ['/manage/materials', 'folder', 'Materials'], ['/manage/exams', 'ui-checks', 'Examinations']],
  admin: [['/manage', 'speedometer2', 'Dashboard'], ['/admin/users', 'people', 'Users'], ['/admin/catalog', 'diagram-3', 'Categories'], ['/manage/questions', 'question-circle', 'Questions'],
    ['/manage/materials', 'folder', 'Materials'], ['/manage/exams', 'ui-checks', 'Examinations'], ['/admin/reports', 'file-earmark-bar-graph', 'Reports'], ['/admin/audit', 'shield-check', 'Audit log']],
};
const COMMON = [['/leaderboard', 'trophy', 'Leaderboard'], ['/notifications', 'bell', 'Notifications'], ['/profile', 'person', 'Profile']];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (ui.busy()) { <div class="loading-bar" role="progressbar" aria-label="Loading"></div> }
    @if (auth.user() && !focus()) {
      <button class="btn btn-primary menu-btn d-lg-none" (click)="open.set(!open())" aria-label="Menu"><i class="bi bi-list"></i></button>
      <nav class="sidebar" [class.open]="open()">
        <div class="brand">PrepNepal</div>
        <div class="who">{{ auth.user().name }}<small>{{ auth.user().role }}</small></div>
        @for (l of links(); track l[0]) {
          <a [routerLink]="l[0]" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: l[0] === '/manage' }" (click)="open.set(false)"><i class="bi bi-{{ l[1] }}"></i> {{ l[2] }}</a>
        }
        <button class="logout" (click)="auth.logout()"><i class="bi bi-box-arrow-right"></i> Sign out</button>
      </nav>
    }
    <main [class.with-sidebar]="auth.user() && !focus()"><router-outlet /></main>
    <div class="toasts" aria-live="polite">@for (t of ui.toasts(); track t.id) { <div class="alert alert-{{ t.type }} shadow">{{ t.text }}</div> }</div>
    @if (ui.dialog(); as d) {
      <div class="overlay"><div class="card dialog" role="alertdialog"><div class="card-body">
        <p>{{ d.text }}</p>
        <div class="text-end"><button class="btn btn-light me-2" (click)="d.done(false)">Cancel</button><button class="btn btn-primary" (click)="d.done(true)">Confirm</button></div>
      </div></div></div>
    }`,
})
export class App {
  auth = inject(Auth); ui = inject(Ui);
  open = signal(false); focus = signal(false);
  constructor() {
    const router = inject(Router);
    router.events.subscribe(e => { if (e instanceof NavigationEnd) this.focus.set(router.url.startsWith('/exam/')); });
  }
  links() { return [...NAV[this.auth.user().role], ...COMMON]; }
}
