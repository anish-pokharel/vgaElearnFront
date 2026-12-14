import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth, Ui } from '../core';
import { toggle, when } from '../shared';

@Component({
  imports: [FormsModule],
  template: `<h1>Leaderboard</h1>
  <div class="filters">
    <select class="form-select" [(ngModel)]="period" (change)="load()"><option value="">All time (overall)</option><option value="daily">Last 24 hours</option><option value="weekly">Last 7 days</option><option value="monthly">Last 30 days</option></select>
    <select class="form-select" [(ngModel)]="subject" (change)="load()"><option value="">All subjects</option>@for (s of catalog.subjects; track s._id) { <option [value]="s._id">{{ s.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="exam" (change)="load()"><option value="">All examinations</option>@for (e of exams; track e._id) { <option [value]="e._id">{{ e.title }}</option> }</select>
  </div>
  <p class="small text-muted">Score is the sum of each student's best attempt per examination.</p>
  <div class="card table-responsive"><table class="table mb-0 align-middle"><thead><tr><th>Rank</th><th>Student</th><th>Score</th><th>Accuracy</th></tr></thead><tbody>
    @for (r of rows; track r.rank) { <tr [class.table-primary]="r.self"><td>{{ r.rank }}</td><td>@if (r.avatar) { <img class="avatar" [src]="r.avatar" alt=""> } @else { <span class="avatar"><i class="bi bi-person"></i></span> } {{ r.name }}</td><td>{{ r.score }}</td><td>{{ r.accuracy }}%</td></tr> }
    @empty { <tr><td colspan="4" class="empty">No results for this selection</td></tr> }
  </tbody></table></div>`,
})
export class Leaderboard implements OnInit {
  private api = inject(Api); rows: any[] = []; catalog: any = { subjects: [] }; exams: any[] = []; period = ''; subject = ''; exam = '';
  async ngOnInit() { [this.catalog, this.exams] = await Promise.all([this.api.get('/catalog'), this.api.get('/exams')]); await this.load(); }
  async load() { this.rows = await this.api.get('/insights/leaderboard', { period: this.period, subject: this.subject, exam: this.exam }); }
}

@Component({
  imports: [RouterLink],
  template: `<h1>Notifications</h1>
  @if (unread) { <button class="btn btn-sm btn-outline-primary mb-2" (click)="read()">Mark all as read ({{ unread }})</button> }
  @for (n of items; track n._id) { <div class="card mb-2"><div class="card-body line"><span [class.fw-bold]="!n.read">{{ n.message }}<small class="d-block text-muted fw-normal">{{ when(n.createdAt) }}</small></span>
    @if (n.link) { <a [routerLink]="n.link.split('?')[0]">Open</a> }</div></div> }
  @empty { <div class="empty">Nothing new</div> }`,
})
export class Notifications implements OnInit {
  private api = inject(Api); items: any[] = []; unread = 0; when = when;
  async ngOnInit() { const r = await this.api.get('/insights/notifications'); this.items = r.items; this.unread = r.unread; }
  async read() { await this.api.post('/insights/notifications/read'); await this.ngOnInit(); }
}

@Component({
  imports: [FormsModule],
  template: `<h1>Profile</h1>
  <div class="row g-3"><div class="col-lg-7"><div class="card"><div class="card-body">
    <label class="form-label">Profile picture</label><input class="form-control mb-3" type="file" accept="image/png,image/jpeg,image/webp" (change)="photo($event)">
    <label class="form-label">Full name</label><input class="form-control mb-3" [(ngModel)]="m.name">
    <label class="form-label">Phone</label><input class="form-control mb-3" [(ngModel)]="m.phone">
    <label class="form-label">Qualification</label><input class="form-control mb-3" [(ngModel)]="m.qualification">
    @if (auth.user().role === 'student') {
      <label class="form-label">Preparation categories</label><div class="mb-3">@for (c of catalog.categories; track c._id) { <label class="chip"><input type="checkbox" [checked]="m.categories.includes(c._id)" (change)="m.categories = flip(m.categories, c._id)"> {{ c.name }}</label> }</div>
      <label class="form-label">Preferred subjects</label><div class="mb-3">@for (s of catalog.subjects; track s._id) { @if (m.categories.includes(s.category)) { <label class="chip"><input type="checkbox" [checked]="m.subjects.includes(s._id)" (change)="m.subjects = flip(m.subjects, s._id)"> {{ s.name }}</label> } }</div>
      <label class="form-check mb-3"><input class="form-check-input" type="checkbox" [(ngModel)]="m.hideFromLeaderboard"> Hide my name on leaderboards</label>
    }
    <button class="btn btn-primary" (click)="save()">Save</button>
  </div></div></div>
  <div class="col-lg-5"><div class="card"><div class="card-body"><h2>Change password</h2>
    <input class="form-control mb-2" type="password" placeholder="Current password" [(ngModel)]="current" autocomplete="current-password">
    <input class="form-control mb-2" type="password" placeholder="New password (8 or more)" [(ngModel)]="next" autocomplete="new-password">
    <button class="btn btn-outline-primary" (click)="password()" [disabled]="next.length < 8">Update password</button>
  </div></div></div></div>`,
})
export class Profile implements OnInit {
  auth = inject(Auth); private api = inject(Api); private ui = inject(Ui);
  m: any = {}; catalog: any = { categories: [], subjects: [] }; current = ''; next = ''; flip = toggle;
  async ngOnInit() {
    const u = this.auth.user();
    this.m = { name: u.name, phone: u.phone || '', qualification: u.qualification || '', categories: [...u.categories], subjects: [...u.subjects], hideFromLeaderboard: u.hideFromLeaderboard };
    this.catalog = await this.api.get('/catalog');
  }
  async save() { this.auth.user.set(await this.api.put('/auth/me', this.m)); this.ui.toast('Profile saved'); }
  async photo(e: any) { const body = new FormData(); body.append('file', e.target.files[0]); this.auth.user.set(await this.api.post('/auth/avatar', body)); this.ui.toast('Picture updated'); }
  async password() {
    const r = await this.api.put('/auth/password', { current: this.current, next: this.next });
    localStorage.setItem('prep.token', r.token); this.current = this.next = ''; this.ui.toast('Password changed');
  }
}
