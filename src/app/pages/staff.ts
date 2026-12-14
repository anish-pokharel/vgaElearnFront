import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth, Ui } from '../core';
import { ChartBox, idOf, toggle, when } from '../shared';

@Component({
  imports: [ChartBox, RouterLink],
  template: `<h1>Dashboard</h1>
  @if (d) {
    <div class="stats">@for (s of stats; track s[0]) { <div class="stat"><b>{{ s[1] }}</b>{{ s[0] }}</div> }</div>
    @if (d.stats.pending) { <div class="alert alert-warning">{{ d.stats.pending }} question(s) pending approval. <a routerLink="/manage/questions">Open questions</a></div> }
    <div class="row g-3">
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Average score by day (%)</h2><app-chart type="line" [labels]="days" [data]="avg" [max]="100" label="Average %" /></div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Attempts by day</h2><app-chart [labels]="days" [data]="count" label="Attempts" /></div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Recent submissions</h2>
        @for (r of d.recent; track $index) { <div class="line"><span>{{ r.student }} · {{ r.exam }}<small class="d-block text-muted">{{ when(r.at) }}</small></span><b>{{ r.percentage }}%</b></div> } @empty { <div class="empty">No submissions yet</div> }</div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Recent activity</h2>
        @for (l of d.activity; track $index) { <div class="line"><span>{{ l.user }}: {{ l.action }} {{ l.entity }}<small class="d-block text-muted">{{ when(l.at) }}</small></span></div> } @empty { <div class="empty">No activity yet</div> }</div></div></div>
    </div>
  }`,
})
export class Overview implements OnInit {
  private api = inject(Api); d: any; stats: any[] = []; days: string[] = []; avg: number[] = []; count: number[] = []; when = when;
  async ngOnInit() {
    this.d = await this.api.get('/insights/dashboard');
    const labels: any = { students: 'Students', teachers: 'Teachers', courses: 'Active courses', questions: 'Questions', approved: 'Approved', pending: 'Pending', exams: 'Examinations', attempts: 'Attempts', averageScore: 'Average score %', passRate: 'Pass rate %' };
    this.stats = Object.entries(this.d.stats).map(([k, v]) => [labels[k], v]);
    this.days = this.d.trend.map((t: any) => t.date); this.avg = this.d.trend.map((t: any) => t.average); this.count = this.d.trend.map((t: any) => t.attempts);
  }
}

@Component({
  imports: [FormsModule],
  template: `<h1>Study materials</h1>
  <div class="card mb-3"><div class="card-body row g-2">
    <div class="col-md-4"><input class="form-control" placeholder="Title" [(ngModel)]="m.title"></div>
    <div class="col-md-2"><select class="form-select" [(ngModel)]="m.kind">@for (k of kinds; track k) { <option>{{ k }}</option> }</select></div>
    <div class="col-md-2"><select class="form-select" [(ngModel)]="m.subject" (change)="m.chapter = ''; m.topic = ''"><option value="">Subject</option>@for (s of subjects(); track s._id) { <option [value]="s._id">{{ label(s) }}</option> }</select></div>
    <div class="col-md-2"><select class="form-select" [(ngModel)]="m.chapter" (change)="m.topic = ''"><option value="">Chapter</option>@for (c of chapters(); track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select></div>
    <div class="col-md-2"><select class="form-select" [(ngModel)]="m.topic"><option value="">Topic</option>@for (t of topics(); track t._id) { <option [value]="t._id">{{ t.name }}</option> }</select></div>
    <div class="col-12"><textarea class="form-control" rows="3" placeholder="Lecture notes (optional if a file is attached)" [(ngModel)]="m.body"></textarea></div>
    <div class="col-md-8"><input class="form-control" type="file" #f (change)="file = f.files?.[0]"></div>
    <div class="col-md-4"><button class="btn btn-primary w-100" (click)="add(f)" [disabled]="!m.title || !m.subject">Upload</button></div>
  </div></div>
  <div class="card table-responsive"><table class="table mb-0"><thead><tr><th>Title</th><th>Type</th><th>Subject</th><th>By</th><th></th></tr></thead><tbody>
    @for (x of list; track x._id) { <tr><td>{{ x.title }}</td><td>{{ x.kind }}</td><td>{{ x.subject?.name }}</td><td>{{ x.createdBy?.name }}</td><td class="text-end">
      @if (x.file) { <button class="btn btn-sm btn-link" (click)="api.download('/materials/' + x._id + '/file', x.originalName)">Download</button> }<button class="btn btn-sm btn-link text-danger" (click)="remove(x)">Delete</button></td></tr> }
    @empty { <tr><td colspan="5" class="empty">No materials yet</td></tr> }
  </tbody></table></div>`,
})
export class Materials implements OnInit {
  api = inject(Api); private auth = inject(Auth); private ui = inject(Ui);
  catalog: any = { categories: [], subjects: [], chapters: [], topics: [] }; list: any[] = []; file?: File;
  kinds = ['Lecture notes', 'PDF notes', 'Chapter notes', 'Practice material', 'Important questions', 'Previous questions', 'Image', 'Document'];
  m: any = this.blank();
  blank() { return { title: '', kind: 'Lecture notes', subject: '', chapter: '', topic: '', body: '' }; }
  async ngOnInit() { [this.catalog, this.list] = await Promise.all([this.api.get('/catalog'), this.api.get('/materials')]); }
  subjects() { const u = this.auth.user(); return this.catalog.subjects.filter((s: any) => u.role === 'admin' || u.subjects.includes(s._id)); }
  label(s: any) { return `${s.name} (${this.catalog.categories.find((c: any) => c._id === s.category)?.name})`; }
  chapters() { return this.catalog.chapters.filter((c: any) => c.subject === this.m.subject); }
  topics() { return this.catalog.topics.filter((t: any) => t.chapter === this.m.chapter); }
  async add(input: HTMLInputElement) {
    const body = new FormData();
    for (const [k, v] of Object.entries(this.m)) body.append(k, v as string);
    if (this.file) body.append('file', this.file);
    await this.api.post('/materials', body);
    this.m = this.blank(); this.file = undefined; input.value = ''; this.ui.toast('Material added'); await this.ngOnInit();
  }
  async remove(x: any) { if (await this.ui.confirm(`Delete "${x.title}"?`)) { await this.api.delete(`/materials/${idOf(x)}`); await this.ngOnInit(); } }
}

const local = (d: any) => d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

@Component({
  imports: [FormsModule, RouterLink],
  template: `<h1>Examinations</h1>
  @if (!m) { <button class="btn btn-primary mb-3" (click)="edit()">New examination</button> }
  @if (m) {
    <div class="card mb-3"><div class="card-body row g-2">
      <div class="col-md-6"><label class="form-label">Title</label><input class="form-control" [(ngModel)]="m.title"></div>
      <div class="col-md-6"><label class="form-label">Category</label><select class="form-select" [(ngModel)]="m.category" (change)="m.distribution = []; picked = []; m.questions = []"><option value="">Choose</option>@for (c of catalog.categories; track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select></div>
      <div class="col-6 col-md-3"><label class="form-label">Mode</label><select class="form-select" [(ngModel)]="m.mode"><option value="practice">Practice</option><option value="mock">Mock</option></select></div>
      <div class="col-6 col-md-3"><label class="form-label">Type</label><select class="form-select" [(ngModel)]="m.kind">@for (k of kinds; track k) { <option>{{ k }}</option> }</select></div>
      <div class="col-6 col-md-3"><label class="form-label">Duration (min)</label><input class="form-control" type="number" min="1" [(ngModel)]="m.durationMin"></div>
      <div class="col-6 col-md-3"><label class="form-label">Passing %</label><input class="form-control" type="number" [(ngModel)]="m.passPercentage"></div>
      <div class="col-6 col-md-3"><label class="form-label">Total marks (optional)</label><input class="form-control" type="number" [(ngModel)]="m.totalMarks" placeholder="sum of questions"></div>
      <div class="col-6 col-md-3"><label class="form-label">Max attempts (0 = any)</label><input class="form-control" type="number" min="0" [(ngModel)]="m.maxAttempts"></div>
      <div class="col-md-3"><label class="form-label">Starts (optional)</label><input class="form-control" type="datetime-local" [(ngModel)]="m.startsAt"></div>
      <div class="col-md-3"><label class="form-label">Ends (optional)</label><input class="form-control" type="datetime-local" [(ngModel)]="m.endsAt"></div>
      <div class="col-12">@for (f of flags; track f[0]) { <label class="chip"><input type="checkbox" [(ngModel)]="m[f[0]]"> {{ f[1] }}</label> }</div>
      <div class="col-12"><h2>Question distribution</h2>
        @for (d of m.distribution; track $index) {
          <div class="filters">
            <select class="form-select" [(ngModel)]="d.subject" (change)="d.chapter = ''; d.topic = ''"><option value="">Subject</option>@for (s of subjects(); track s._id) { <option [value]="s._id">{{ s.name }}</option> }</select>
            <select class="form-select" [(ngModel)]="d.chapter" (change)="d.topic = ''"><option value="">All chapters</option>@for (c of chapters(d.subject); track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select>
            <select class="form-select" [(ngModel)]="d.topic"><option value="">All topics</option>@for (t of topics(d.chapter); track t._id) { <option [value]="t._id">{{ t.name }}</option> }</select>
            <input class="form-control" type="number" min="1" [(ngModel)]="d.count" aria-label="Number of questions">
            <button class="btn btn-outline-danger" (click)="m.distribution.splice($index, 1)">Remove</button>
          </div> }
        <button class="btn btn-sm btn-outline-primary" (click)="m.distribution.push({ subject: '', chapter: '', topic: '', count: 10 })">Add subject</button>
        <button class="btn btn-sm btn-outline-secondary ms-2" (click)="loadBank()" [disabled]="!m.category">Or pick questions by hand</button>
        @if (m.questions.length) { <span class="ms-2">{{ m.questions.length }} selected (overrides the distribution)</span> }
        @if (picked.length) { <div class="picker">@for (q of picked; track q._id) { <label class="d-block"><input type="checkbox" [checked]="m.questions.includes(q._id)" (change)="m.questions = flip(m.questions, q._id)"> {{ q.title }} <small class="text-muted">{{ q.subject?.name }} · {{ q.difficulty }}</small></label> }</div> }
      </div>
      <div class="col-12"><button class="btn btn-primary" (click)="save()">Save</button> <button class="btn btn-light" (click)="m = null">Cancel</button></div>
    </div></div>
  }
  <div class="card table-responsive"><table class="table mb-0"><thead><tr><th>Title</th><th>Category</th><th>Mode</th><th>Duration</th><th>Status</th><th></th></tr></thead><tbody>
    @for (e of list; track e._id) { <tr><td>{{ e.title }}</td><td>{{ e.category?.name }}</td><td>{{ e.mode }}</td><td>{{ e.durationMin }} min</td><td>{{ e.enabled ? 'Enabled' : 'Disabled' }}</td><td class="text-end text-nowrap">
      <a class="btn btn-sm btn-link" [routerLink]="['/manage/results', e._id]">Results</a><button class="btn btn-sm btn-link" (click)="edit(e)">Edit</button><button class="btn btn-sm btn-link text-danger" (click)="remove(e)">Delete</button></td></tr> }
    @empty { <tr><td colspan="6" class="empty">No examinations yet</td></tr> }
  </tbody></table></div>`,
})
export class Exams implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private ui = inject(Ui);
  catalog: any = { categories: [], subjects: [], chapters: [], topics: [] }; list: any[] = []; picked: any[] = []; m: any = null; flip = toggle;
  kinds = ['topic', 'chapter', 'subject', 'full', 'daily', 'weekly'];
  flags = [['enabled', 'Enabled'], ['negativeEnabled', 'Negative marking'], ['adaptive', 'Adaptive difficulty (off = fixed paper rules)'], ['instantFeedback', 'Instant feedback (practice only)'], ['shuffle', 'Shuffle questions and options'], ['allowResume', 'Allow resume']];
  async ngOnInit() { [this.catalog, this.list] = await Promise.all([this.api.get('/catalog'), this.api.get('/exams')]); }
  subjects() { const u = this.auth.user(); return this.catalog.subjects.filter((s: any) => s.category === this.m.category && (u.role === 'admin' || u.subjects.includes(s._id))); }
  chapters(s: string) { return this.catalog.chapters.filter((c: any) => c.subject === s); }
  topics(c: string) { return this.catalog.topics.filter((t: any) => t.chapter === c); }
  edit(e?: any) {
    this.picked = [];
    const base = { title: '', category: '', mode: 'practice', kind: 'subject', distribution: [], questions: [], durationMin: 30, totalMarks: null, passPercentage: 40,
      negativeEnabled: true, adaptive: false, instantFeedback: false, shuffle: true, allowResume: true, maxAttempts: 0, enabled: true, startsAt: '', endsAt: '' };
    this.m = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, e?.[k] ?? v]));
    if (e) Object.assign(this.m, { _id: e._id, category: idOf(e.category), startsAt: local(e.startsAt), endsAt: local(e.endsAt), distribution: e.distribution.map((d: any) => ({ chapter: '', topic: '', ...d })) });
  }
  async loadBank() { this.picked = (await this.api.get('/questions', { category: this.m.category, status: 'approved', size: 500 })).items; }
  async save() {
    const { _id, ...body } = this.m;
    body.startsAt = body.startsAt ? new Date(body.startsAt).toISOString() : '';
    body.endsAt = body.endsAt ? new Date(body.endsAt).toISOString() : '';
    body.distribution = body.distribution.filter((d: any) => d.subject);
    _id ? await this.api.put(`/exams/${_id}`, body) : await this.api.post('/exams', body);
    this.m = null; this.ui.toast('Examination saved'); await this.ngOnInit();
  }
  async remove(e: any) {
    if (!await this.ui.confirm(`Delete "${e.title}"? If it has attempts it will be disabled instead.`)) return;
    const r = await this.api.delete(`/exams/${e._id}`); this.ui.toast(r.disabled ? 'Disabled (results kept)' : 'Deleted'); await this.ngOnInit();
  }
}

@Component({
  imports: [RouterLink],
  template: `<h1>Results: {{ d?.exam.title }}</h1>
  <div class="card table-responsive"><table class="table mb-0"><thead><tr><th>Rank</th><th>Student</th><th>Marks</th><th>%</th><th>Accuracy</th><th>Submitted</th><th></th></tr></thead><tbody>
    @for (a of d?.attempts; track a._id) { <tr><td>{{ a.rank }}</td><td>{{ a.student }}<small class="d-block text-muted">{{ a.email }}</small></td><td>{{ a.result.obtainedMarks }}/{{ a.result.totalMarks }}</td><td>{{ a.result.percentage }}</td><td>{{ a.result.accuracy }}%</td><td>{{ when(a.submittedAt) }}</td><td><a [routerLink]="['/result', a._id]">View</a></td></tr> }
    @empty { <tr><td colspan="7" class="empty">No submissions yet</td></tr> }
  </tbody></table></div>`,
})
export class ExamResults implements OnInit {
  @Input() id = ''; private api = inject(Api); d: any; when = when;
  async ngOnInit() { this.d = await this.api.get(`/exams/${this.id}/results`); }
}
