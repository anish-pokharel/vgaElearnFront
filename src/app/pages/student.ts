import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Auth } from '../core';
import { ChartBox, when } from '../shared';

@Component({
  imports: [RouterLink, ChartBox],
  template: `<h1>Dashboard</h1>
  @if (d) {
    <p class="text-muted">Enrolled: @for (c of d.categories; track c._id) { <span class="badge text-bg-light border me-1">{{ c.name }}</span> }</p>
    <div class="stats">
      <div class="stat"><b>{{ d.available }}</b>Available exams</div><div class="stat"><b>{{ d.tests }}</b>Tests attempted</div>
      <div class="stat"><b>{{ d.averagePercentage }}%</b>Average score</div><div class="stat"><b>{{ d.highestPercentage }}%</b>Highest score</div>
      <div class="stat"><b>{{ d.accuracy }}%</b>Overall accuracy</div><div class="stat"><b>{{ d.level }}</b>Preparation level</div>
    </div>
    <div class="row g-3">
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Score over time (%)</h2><app-chart type="line" [labels]="labels" [data]="scores" label="Score %" [max]="100" /></div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Subject accuracy (%)</h2><app-chart [labels]="subjectNames" [data]="subjectAcc" label="Accuracy %" [max]="100" /></div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Recommended practice</h2>
        @for (e of d.recommended; track e._id) { <div class="line"><span>{{ e.title }}<small class="d-block text-muted">{{ e.category }} · {{ e.mode }}</small></span><a class="btn btn-sm btn-primary" [routerLink]="['/prepare']">Open</a></div> }
        @empty { <div class="empty">No examinations available yet</div> }
      </div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-body"><h2>Recent results</h2>
        @for (h of recent; track h._id) { <div class="line"><span>{{ h.exam }}<small class="d-block text-muted">{{ when(h.at) }}</small></span><a [routerLink]="['/result', h._id]">{{ h.percentage }}%</a></div> }
        @empty { <div class="empty">Take your first test to see results</div> }
      </div></div></div>
    </div>
  }`,
})
export class Dashboard implements OnInit {
  private api = inject(Api);
  d: any; labels: string[] = []; scores: number[] = []; subjectNames: string[] = []; subjectAcc: number[] = []; recent: any[] = []; when = when;
  async ngOnInit() {
    this.d = await this.api.get('/insights/me');
    this.labels = this.d.history.map((h: any) => new Date(h.at).toLocaleDateString()); this.scores = this.d.history.map((h: any) => h.percentage);
    this.subjectNames = this.d.bySubject.map((s: any) => s.name); this.subjectAcc = this.d.bySubject.map((s: any) => s.accuracy);
    this.recent = [...this.d.history].reverse().slice(0, 5);
  }
}

@Component({
  imports: [FormsModule, RouterLink],
  template: `<h1>Preparation</h1>
  <div class="filters">
    <select class="form-select" [(ngModel)]="category" (change)="subject = ''; chapter = ''; load()">@for (c of categories; track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="subject" (change)="chapter = ''"><option value="">All subjects</option>@for (s of subjects(); track s._id) { <option [value]="s._id">{{ s.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="chapter"><option value="">All chapters</option>@for (c of chapters(); track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="kind"><option value="">All test types</option>@for (k of kinds; track k) { <option [value]="k">{{ k }}</option> }</select>
  </div>
  <h2>Examinations</h2>
  <div class="row g-3 mb-4">
    @for (e of shown(); track e._id) {
      <div class="col-md-6 col-xl-4"><div class="card h-100"><div class="card-body">
        <h3 class="h6">{{ e.title }}</h3>
        <span class="badge me-1" [class]="e.mode === 'mock' ? 'text-bg-warning' : 'text-bg-success'">{{ e.mode }}</span><span class="badge text-bg-light border me-1">{{ e.kind }}</span>@if (e.adaptive) { <span class="badge text-bg-info">adaptive</span> }
        <p class="small text-muted my-2">{{ e.questionCount }} questions · {{ e.durationMin }} min · pass {{ e.passPercentage }}%
          @if (e.negativeEnabled) { · negative marking }<br>Attempts: {{ e.attemptsUsed }}{{ e.maxAttempts ? ' / ' + e.maxAttempts : '' }}</p>
        @if (e.inProgress) { <a class="btn btn-warning btn-sm" [routerLink]="['/exam', e._id]">Resume</a> }
        @else if (e.open && (!e.maxAttempts || e.attemptsUsed < e.maxAttempts)) { <a class="btn btn-primary btn-sm" [routerLink]="['/exam', e._id]">Start</a> }
        @else { <button class="btn btn-secondary btn-sm" disabled>{{ e.open ? 'No attempts left' : 'Not open' }}</button> }
      </div></div></div>
    } @empty { <div class="col-12 empty">No examinations match these filters</div> }
  </div>
  <h2>Study materials</h2>
  @for (m of notes(); track m._id) {
    <div class="card mb-2"><div class="card-body">
      <div class="line"><span><b>{{ m.title }}</b><small class="d-block text-muted">{{ m.subject?.name }} {{ m.chapter?.name }} · {{ m.kind }}</small></span>
        @if (m.file) { <button class="btn btn-sm btn-outline-primary" (click)="api.download('/materials/' + m._id + '/file', m.originalName)">Download</button> }</div>
      @if (m.body) { <details><summary>Read notes</summary><div class="pre">{{ m.body }}</div></details> }
    </div></div>
  } @empty { <div class="empty">No materials yet</div> }`,
})
export class Prepare implements OnInit {
  api = inject(Api); private auth = inject(Auth);
  catalog: any = { categories: [], subjects: [], chapters: [] };
  categories: any[] = []; exams: any[] = []; materials: any[] = [];
  category = ''; subject = ''; chapter = ''; kind = '';
  kinds = ['topic', 'chapter', 'subject', 'full', 'daily', 'weekly'];
  async ngOnInit() {
    this.catalog = await this.api.get('/catalog');
    this.categories = this.catalog.categories.filter((c: any) => this.auth.user().categories.includes(c._id));
    this.category = this.categories[0]?._id || '';
    await this.load();
  }
  async load() {
    if (!this.category) return;
    [this.exams, this.materials] = await Promise.all([this.api.get('/exams', { category: this.category }), this.api.get('/materials', { category: this.category })]);
  }
  subjects() { return this.catalog.subjects.filter((s: any) => s.category === this.category); }
  chapters() { return this.catalog.chapters.filter((c: any) => c.subject === this.subject); }
  shown() {
    return this.exams.filter(e => (!this.kind || e.kind === this.kind) && (!this.subject || e.distribution.some((d: any) => d.subject === this.subject && (!this.chapter || d.chapter === this.chapter))));
  }
  notes() { return this.materials.filter(m => (!this.subject || m.subject?._id === this.subject) && (!this.chapter || m.chapter?._id === this.chapter)); }
}

@Component({
  imports: [RouterLink],
  template: `<h1>Examination history</h1>
  <div class="table-responsive card"><table class="table mb-0"><thead><tr><th>Examination</th><th>Mode</th><th>Submitted</th><th>Marks</th><th>%</th><th>Accuracy</th><th></th></tr></thead><tbody>
    @for (a of list; track a._id) { <tr><td>{{ a.exam?.title }}</td><td>{{ a.exam?.mode }}</td><td>{{ when(a.submittedAt) }}</td><td>{{ a.result.obtainedMarks }} / {{ a.result.totalMarks }}</td><td>{{ a.result.percentage }}</td><td>{{ a.result.accuracy }}%</td><td><a [routerLink]="['/result', a._id]">Review</a></td></tr> }
    @empty { <tr><td colspan="7" class="empty">No attempts yet</td></tr> }
  </tbody></table></div>`,
})
export class History implements OnInit {
  private api = inject(Api); list: any[] = []; when = when;
  async ngOnInit() { this.list = await this.api.get('/attempts/history'); }
}

@Component({
  imports: [ChartBox],
  template: `<h1>Performance analytics</h1>
  @if (d) {
    <div class="stats">
      <div class="stat"><b>{{ d.attempted }}</b>Questions attempted</div><div class="stat"><b>{{ d.correct }}</b>Correct</div><div class="stat"><b>{{ d.incorrect }}</b>Incorrect</div>
      <div class="stat"><b>{{ d.accuracy }}%</b>Accuracy</div><div class="stat"><b>{{ d.averageMarks }}</b>Average marks</div><div class="stat"><b>{{ d.highestMarks }}</b>Highest marks</div><div class="stat"><b>{{ d.secondsPerQuestion }}s</b>Time per question</div>
    </div>
    <div class="row g-3">
      @for (c of charts; track c.title) { <div class="col-lg-6"><div class="card"><div class="card-body"><h2>{{ c.title }}</h2><app-chart [type]="c.type" [labels]="c.labels" [data]="c.data" [label]="c.title" [max]="c.max" /></div></div></div> }
    </div>
    <div class="card mt-3"><div class="card-body"><h2>Weak topics</h2>
      @for (w of d.weakTopics; track w.id) { <div class="line"><span>{{ w.name }}: <b class="text-danger">{{ w.accuracy }}%</b> over {{ w.attempted }} answers
        @for (m of w.materials; track m._id) { <small class="d-block">Study: {{ m.title }}</small> }</span></div> }
      @empty { <div class="empty">No weak topics detected (needs 3 or more answers per topic)</div> }
    </div></div>
    <div class="card mt-3"><div class="card-body"><h2>Your level by subject</h2><div class="table-responsive"><table class="table"><thead><tr><th>Subject</th><th>Level</th><th>Topics</th></tr></thead><tbody>
      @for (s of d.subjectLevels; track s.id) { <tr><td>{{ s.name }}</td><td>{{ s.label }}</td><td>@for (t of s.topics; track $index) { <span class="badge text-bg-light border me-1">{{ t.name }}: {{ t.label }}</span> }</td></tr> }
      @empty { <tr><td colspan="3" class="empty">Levels appear after your first test</td></tr> }
    </tbody></table></div></div></div>
  }`,
})
export class Analytics implements OnInit {
  private api = inject(Api); d: any; charts: any[] = [];
  async ngOnInit() {
    const d = this.d = await this.api.get('/insights/me');
    const chart = (title: string, list: any[], type = 'bar', max: number | undefined = 100) => ({ title, type, max, labels: list.map(x => x.name ?? x.id), data: list.map(x => x.accuracy) });
    this.charts = [
      { title: 'Score history (%)', type: 'line', max: 100, labels: d.history.map((h: any) => new Date(h.at).toLocaleDateString()), data: d.history.map((h: any) => h.percentage) },
      { title: 'Correct, incorrect, unattempted', type: 'doughnut', labels: d.tests ? ['Correct', 'Incorrect', 'Unattempted'] : [], data: [d.correct, d.incorrect, d.unattempted] },
      chart('Subject accuracy (%)', d.bySubject), chart('Chapter accuracy (%)', d.byChapter), chart('Topic accuracy (%)', d.byTopic), chart('Difficulty accuracy (%)', d.byDifficulty),
    ];
  }
}
