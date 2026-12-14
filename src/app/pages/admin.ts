import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Ui } from '../core';
import { ChartBox, idOf, toggle, when } from '../shared';

@Component({
  imports: [FormsModule, RouterLink],
  template: `<h1>Users</h1>
  <div class="filters">
    <select class="form-select" [(ngModel)]="role" (change)="load()"><option value="">All roles</option><option value="student">Students</option><option value="teacher">Teachers</option><option value="admin">Admins</option></select>
    <input class="form-control" placeholder="Search name or email" [(ngModel)]="search" (change)="load()">
    <button class="btn btn-primary" (click)="edit()">Add user</button>
  </div>
  @if (m) {
    <div class="card mb-3"><div class="card-body row g-2">
      <div class="col-md-4"><input class="form-control" placeholder="Full name" [(ngModel)]="m.name"></div>
      <div class="col-md-4"><input class="form-control" type="email" placeholder="Email" [(ngModel)]="m.email"></div>
      <div class="col-md-4"><input class="form-control" placeholder="Phone" [(ngModel)]="m.phone"></div>
      <div class="col-md-4"><select class="form-select" [(ngModel)]="m.role" [disabled]="m._id"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></div>
      <div class="col-md-4"><input class="form-control" type="password" [placeholder]="m._id ? 'New password (blank keeps current)' : 'Password (8 or more)'" [(ngModel)]="m.password" autocomplete="new-password"></div>
      <div class="col-md-4"><label class="form-check mt-2"><input class="form-check-input" type="checkbox" [(ngModel)]="m.active"> Active</label></div>
      @if (m.role !== 'admin') {
        <div class="col-12"><label class="form-label">{{ m.role === 'teacher' ? 'Assigned categories' : 'Enrolled categories' }}</label><div>@for (c of catalog.categories; track c._id) { <label class="chip"><input type="checkbox" [checked]="m.categories.includes(c._id)" (change)="m.categories = flip(m.categories, c._id)"> {{ c.name }}</label> }</div></div>
        <div class="col-12"><label class="form-label">{{ m.role === 'teacher' ? 'Assigned subjects' : 'Preferred subjects' }}</label><div>@for (s of catalog.subjects; track s._id) { @if (m.categories.includes(s.category)) { <label class="chip"><input type="checkbox" [checked]="m.subjects.includes(s._id)" (change)="m.subjects = flip(m.subjects, s._id)"> {{ s.name }}</label> } }</div></div>
      }
      @if (m.role === 'teacher') { <div class="col-12"><label class="form-label">Permissions</label><div>
        <label class="chip"><input type="checkbox" [(ngModel)]="m.permissions.manageQuestions"> Questions</label><label class="chip"><input type="checkbox" [(ngModel)]="m.permissions.manageMaterials"> Materials</label><label class="chip"><input type="checkbox" [(ngModel)]="m.permissions.manageExams"> Examinations</label></div></div> }
      <div class="col-12"><button class="btn btn-primary" (click)="save()">Save</button> <button class="btn btn-light" (click)="m = null">Cancel</button></div>
    </div></div>
  }
  <div class="card table-responsive"><table class="table mb-0"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Assigned / enrolled</th><th>Status</th><th></th></tr></thead><tbody>
    @for (u of list; track u._id) { <tr><td><a [routerLink]="['/admin/users', u._id]">{{ u.name }}</a></td><td>{{ u.email }}</td><td>{{ u.role }}</td><td class="small">{{ names(u.categories) }}</td><td>{{ u.active ? 'Active' : 'Inactive' }}</td>
      <td class="text-end text-nowrap"><button class="btn btn-sm btn-link" (click)="edit(u)">Edit</button><button class="btn btn-sm btn-link text-danger" (click)="remove(u)">Delete</button></td></tr> }
    @empty { <tr><td colspan="6" class="empty">No users found</td></tr> }
  </tbody></table></div>`,
})
export class Users implements OnInit {
  private api = inject(Api); private ui = inject(Ui);
  list: any[] = []; catalog: any = { categories: [], subjects: [] }; role = ''; search = ''; m: any = null; flip = toggle;
  async ngOnInit() { this.catalog = await this.api.get('/catalog'); await this.load(); }
  async load() { this.list = await this.api.get('/admin/users', { role: this.role, search: this.search }); }
  names(x: any[]) { return x.map(c => c.name).join(', '); }
  edit(u?: any) {
    this.m = { _id: u?._id, name: u?.name || '', email: u?.email || '', phone: u?.phone || '', role: u?.role || 'teacher', password: '', active: u?.active ?? true,
      categories: (u?.categories || []).map(idOf), subjects: (u?.subjects || []).map(idOf), permissions: { manageQuestions: true, manageMaterials: true, manageExams: true, ...u?.permissions } };
  }
  async save() {
    const { _id, role, password, ...body } = this.m;
    if (password) body.password = password;
    _id ? await this.api.put(`/admin/users/${_id}`, body) : await this.api.post('/admin/users', { ...body, role, password });
    this.m = null; this.ui.toast('User saved'); await this.load();
  }
  async remove(u: any) {
    if (!await this.ui.confirm(`Delete ${u.name}? Accounts with history are deactivated instead.`)) return;
    const r = await this.api.delete(`/admin/users/${u._id}`); this.ui.toast(r.deactivated ? 'Deactivated' : 'Deleted'); await this.load();
  }
}

@Component({
  imports: [RouterLink, ChartBox],
  template: `<a routerLink="/admin/users">Back to users</a>
  @if (d) {
    <h1>{{ d.user.name }}</h1><p class="text-muted">{{ d.user.role }} · {{ d.user.email }} · {{ d.user.phone }}</p>
    @if (d.user.role === 'student') {
      <div class="stats"><div class="stat"><b>{{ d.summary.tests }}</b>Tests</div><div class="stat"><b>{{ d.summary.averagePercentage }}%</b>Average</div><div class="stat"><b>{{ d.summary.accuracy }}%</b>Accuracy</div></div>
      <div class="card mb-3"><div class="card-body"><h2>Subject progress (accuracy %)</h2><app-chart [labels]="labels" [data]="values" [max]="100" label="Accuracy %" /></div></div>
      <h2>Examination history</h2>
      @for (a of d.attempts; track a._id) { <div class="line"><span>{{ a.exam }} · {{ when(a.submittedAt) }}</span><a [routerLink]="['/result', a._id]">{{ a.result.percentage }}%</a></div> } @empty { <div class="empty">No attempts</div> }
    } @else {
      <h2>Questions created</h2>@for (q of d.questions; track q._id) { <div class="line"><span>{{ q.title }}</span><span class="badge status-{{ q.status }}">{{ q.status }}</span></div> } @empty { <div class="empty">None</div> }
      <h2 class="mt-3">Activity</h2>@for (l of d.logs; track l._id) { <div class="line"><span>{{ l.action }} {{ l.entity }}</span><small>{{ when(l.createdAt) }}</small></div> } @empty { <div class="empty">None</div> }
    }
  }`,
})
export class UserDetail implements OnInit {
  @Input() id = ''; private api = inject(Api); d: any; labels: string[] = []; values: number[] = []; when = when;
  async ngOnInit() {
    this.d = await this.api.get(`/admin/users/${this.id}/activity`);
    if (this.d.user.role !== 'student') return;
    const r = await this.api.get(`/insights/students/${this.id}`);
    this.labels = r.bySubject.map((s: any) => s.name); this.values = r.bySubject.map((s: any) => s.accuracy);
  }
}

@Component({
  imports: [FormsModule],
  template: `<h1>Categories and syllabus</h1><p class="text-muted">Select an item to see what is under it. Subtopics are comma separated on a topic.</p>
  <div class="row g-3">
    @for (col of columns; track col.level) {
      <div class="col-md-6 col-xl-3"><div class="card"><div class="card-body"><h2>{{ col.title }}</h2>
        @for (x of items(col); track x._id) {
          <div class="line tree" [class.selected]="sel[col.level] === x._id">
            <button class="btn btn-link text-start p-0" (click)="pick(col.level, x._id)">{{ x.name }}@if (x.subtopics?.length) { <small class="d-block text-muted">{{ x.subtopics.join(', ') }}</small> }@if (x.active === false) { <small> (inactive)</small> }</button>
            <span class="text-nowrap">
              @if (col.level === 'categories') { <button class="btn btn-sm btn-link" (click)="activate(x)">{{ x.active ? 'Disable' : 'Enable' }}</button> }
              @if (col.level === 'topics') { <button class="btn btn-sm btn-link" title="Subtopics" (click)="subtopics(x)"><i class="bi bi-list-nested"></i></button> }
              <button class="btn btn-sm btn-link" title="Rename" (click)="rename(col.level, x)"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-link text-danger" title="Delete" (click)="remove(col.level, x)"><i class="bi bi-trash"></i></button></span>
          </div>
        } @empty { <div class="empty">{{ col.parent && !sel[col.parent] ? 'Select a parent first' : 'Nothing yet' }}</div> }
        @if (!col.parent || sel[col.parent]) { <div class="input-group mt-2"><input class="form-control" placeholder="New name" [(ngModel)]="draft[col.level]" (keyup.enter)="add(col)"><button class="btn btn-primary" (click)="add(col)">Add</button></div> }
      </div></div></div>
    }
  </div>`,
})
export class Catalog implements OnInit {
  private api = inject(Api); private ui = inject(Ui);
  data: any = { categories: [], subjects: [], chapters: [], topics: [] }; sel: any = {}; draft: any = {};
  columns: any[] = [{ level: 'categories', title: 'Categories' }, { level: 'subjects', title: 'Subjects', parent: 'categories', key: 'category' },
    { level: 'chapters', title: 'Chapters', parent: 'subjects', key: 'subject' }, { level: 'topics', title: 'Topics', parent: 'chapters', key: 'chapter' }];
  async ngOnInit() { this.data = await this.api.get('/catalog'); }
  items(col: any) { return this.data[col.level].filter((x: any) => !col.parent || x[col.key] === this.sel[col.parent]); }
  pick(level: string, id: string) {
    this.sel[level] = id;
    const order = this.columns.map(c => c.level);
    for (const l of order.slice(order.indexOf(level) + 1)) delete this.sel[l];
  }
  async add(col: any) {
    const name = this.draft[col.level]?.trim(); if (!name) return;
    await this.api.post(`/catalog/${col.level}`, col.parent ? { name, [col.key]: this.sel[col.parent] } : { name });
    this.draft[col.level] = ''; await this.ngOnInit();
  }
  async rename(level: string, x: any) { const name = window.prompt('New name', x.name)?.trim(); if (name) { await this.api.put(`/catalog/${level}/${x._id}`, { name }); await this.ngOnInit(); } }
  async subtopics(x: any) { const v = window.prompt('Subtopics, comma separated', (x.subtopics || []).join(', ')); if (v !== null) { await this.api.put(`/catalog/topics/${x._id}`, { subtopics: v.split(',').map(s => s.trim()).filter(Boolean) }); await this.ngOnInit(); } }
  async activate(x: any) { await this.api.put(`/catalog/categories/${x._id}`, { active: !x.active }); await this.ngOnInit(); }
  async remove(level: string, x: any) { if (await this.ui.confirm(`Delete "${x.name}"?`)) { await this.api.delete(`/catalog/${level}/${x._id}`); delete this.sel[level]; await this.ngOnInit(); } }
}

@Component({
  template: `<h1>Reports</h1>
  <div class="d-flex flex-wrap gap-2 mb-3">@for (r of reports; track r[0]) { <button class="btn" [class]="type === r[0] ? 'btn-primary' : 'btn-outline-primary'" (click)="load(r[0])">{{ r[1] }}</button> }</div>
  @if (type) {
    <button class="btn btn-sm btn-outline-secondary me-2" (click)="api.download('/insights/reports/' + type + '?format=pdf', type + '.pdf')">Download PDF</button>
    <button class="btn btn-sm btn-outline-secondary" (click)="api.download('/insights/reports/' + type + '?format=xlsx', type + '.xlsx')">Download Excel</button>
    <div class="card table-responsive mt-2"><table class="table mb-0"><thead><tr>@for (c of cols; track c) { <th>{{ c }}</th> }</tr></thead><tbody>
      @for (row of rows; track $index) { <tr>@for (c of cols; track c) { <td>{{ row[c] }}</td> }</tr> } @empty { <tr><td class="empty">No data yet</td></tr> }</tbody></table></div>
  }`,
})
export class Reports {
  api = inject(Api); type = ''; rows: any[] = []; cols: string[] = [];
  reports = [['students', 'Student performance'], ['subjects', 'Subject-wise'], ['teachers', 'Teacher contribution'], ['participation', 'Exam participation'], ['questions', 'Question accuracy']];
  async load(type: string) { this.rows = await this.api.get(`/insights/reports/${type}`); this.cols = Object.keys(this.rows[0] || {}); this.type = type; }
}

@Component({
  template: `<h1>Audit log</h1><div class="card table-responsive"><table class="table mb-0"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Record</th><th>IP</th></tr></thead><tbody>
    @for (l of list; track l._id) { <tr><td>{{ when(l.createdAt) }}</td><td>{{ l.user?.name }}</td><td>{{ l.action }}</td><td>{{ l.entity }}</td><td>{{ l.ip }}</td></tr> } @empty { <tr><td colspan="5" class="empty">No entries</td></tr> }
  </tbody></table></div>`,
})
export class Audit implements OnInit {
  private api = inject(Api); list: any[] = []; when = when;
  async ngOnInit() { this.list = await this.api.get('/admin/audit'); }
}
