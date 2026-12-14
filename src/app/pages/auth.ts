import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth } from '../core';
import { toggle } from '../shared';

@Component({
  imports: [FormsModule, RouterLink],
  template: `<div class="auth card"><div class="card-body p-4">
    <h1 class="h4">PrepNepal</h1><p class="text-muted">CMAT, Engineering and Loksewa preparation</p>
    <form (ngSubmit)="submit()" #f="ngForm">
      <label class="form-label">Email</label><input class="form-control mb-3" type="email" name="email" [(ngModel)]="email" required email autocomplete="username">
      <label class="form-label">Password</label><input class="form-control mb-3" type="password" name="password" [(ngModel)]="password" required autocomplete="current-password">
      <button class="btn btn-primary w-100" [disabled]="f.invalid">Sign in</button>
    </form>
    <p class="mt-3 mb-0">New student? <a routerLink="/register">Create an account</a></p>
  </div></div>`,
})
export class Login {
  private api = inject(Api); private auth = inject(Auth);
  email = ''; password = '';
  async submit() { const r = await this.api.post('/auth/login', { email: this.email, password: this.password }); await this.auth.start(r.token); }
}

@Component({
  imports: [FormsModule, RouterLink],
  template: `<div class="auth wide card"><div class="card-body p-4">
    <h1 class="h4">Student registration</h1>
    <form (ngSubmit)="submit()" #f="ngForm" class="row g-3">
      <div class="col-md-6"><label class="form-label">Full name</label><input class="form-control" name="name" [(ngModel)]="m.name" required minlength="2"></div>
      <div class="col-md-6"><label class="form-label">Email</label><input class="form-control" type="email" name="email" [(ngModel)]="m.email" required email></div>
      <div class="col-md-6"><label class="form-label">Phone</label><input class="form-control" name="phone" [(ngModel)]="m.phone" required pattern="\\+?[0-9]{7,15}" placeholder="98XXXXXXXX"></div>
      <div class="col-md-6"><label class="form-label">Password (8 or more)</label><input class="form-control" type="password" name="password" [(ngModel)]="m.password" required minlength="8" autocomplete="new-password"></div>
      <div class="col-md-6"><label class="form-label">Confirm password</label><input class="form-control" type="password" name="confirm" [(ngModel)]="confirm" required autocomplete="new-password">
        @if (confirm && confirm !== m.password) { <div class="text-danger small mt-1">Passwords do not match</div> }</div>
      <div class="col-md-6"><label class="form-label">Academic qualification</label><input class="form-control" name="q" [(ngModel)]="m.qualification"></div>
      <div class="col-md-6"><label class="form-label">Profile picture (optional)</label><input class="form-control" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)"></div>
      <div class="col-12"><label class="form-label">Preparation categories (choose at least one)</label>
        @if (!catalog.categories.length) { <div class="text-danger small">No categories found. Ask the administrator to add categories (or run the seed).</div> }<div>
        @for (c of catalog.categories; track c._id) { @if (c.active !== false) { <label class="chip"><input type="checkbox" [checked]="m.categories.includes(c._id)" (change)="m.categories = flip(m.categories, c._id)"> {{ c.name }}</label> } }
      </div></div>
      @if (m.categories.length) { <div class="col-12"><label class="form-label">Preferred subjects</label><div>
        @for (s of subjects(); track s._id) { <label class="chip"><input type="checkbox" [checked]="m.subjects.includes(s._id)" (change)="m.subjects = flip(m.subjects, s._id)"> {{ s.name }}</label> }
      </div></div> }
      <div class="col-12"><button class="btn btn-primary" [disabled]="f.invalid || !m.categories.length || m.password !== confirm">Create account</button> <a routerLink="/login" class="ms-3">Sign in instead</a></div>
    </form>
  </div></div>`,
})
export class Register implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  m: any = { name: '', email: '', phone: '', password: '', qualification: '', categories: [], subjects: [] };
  catalog: any = { categories: [], subjects: [] };
  photo?: File; confirm = '';
  flip = toggle;
  async ngOnInit() { this.catalog = await this.api.get('/catalog'); }
  subjects() { return this.catalog.subjects.filter((s: any) => this.m.categories.includes(s.category)); }
  pick(e: any) { this.photo = e.target.files[0]; }
  async submit() {
    const r = await this.api.post('/auth/register', this.m);
    await this.auth.start(r.token);
    if (this.photo) { const body = new FormData(); body.append('file', this.photo); this.auth.user.set(await this.api.post('/auth/avatar', body)); }
  }
}
