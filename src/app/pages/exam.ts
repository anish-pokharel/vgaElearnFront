import { Component, HostListener, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, Ui } from '../core';
import { ChartBox, toggle, when } from '../shared';

const CHOICE = ['mcq', 'multi', 'truefalse', 'image', 'diagram'];

@Component({
  template: `
  @if (error) { <div class="alert alert-warning">{{ error }} <button class="btn btn-sm btn-dark ms-2" (click)="leave()">Back</button></div> }
  @if (a) {
    <header class="exam-bar"><b>{{ a.exam.title }}</b><span class="timer" [class.low]="left < 60">{{ clock() }}</span>
      <button class="btn btn-success btn-sm" (click)="submit()" [disabled]="sending">Submit</button></header>
    @if (offline) { <div class="alert alert-danger">Your last answer is not saved yet. Retrying…</div> }
    <div class="row g-3">
      <div class="col-lg-9"><div class="card"><div class="card-body">
        <div class="text-muted small">Question {{ i + 1 }} of {{ a.items.length }} · {{ q.marks }} mark(s)@if (a.exam.negativeEnabled && q.negativeMarks) { · −{{ q.negativeMarks }} if wrong }</div>
        <p class="fs-5 mt-2 pre">{{ q.title }}</p>
        @if (q.description) { <p class="pre">{{ q.description }}</p> }
        @if (q.imageUrl) { <img [src]="q.imageUrl" class="img-fluid mb-3" alt="Figure for this question"> }
        @if (isChoice()) {
          @for (o of q.options; track o.key) {
            <label class="option" [class.selected]="q.response.includes(o.key)" [class.right]="q.checked && q.correct.includes(o.key)">
              <input [type]="q.type === 'multi' ? 'checkbox' : 'radio'" name="opt{{ i }}" [checked]="q.response.includes(o.key)" [disabled]="q.checked" (change)="choose(o.key)"> {{ o.text }}</label>
          }
        } @else {
          <input class="form-control" [type]="q.type === 'numerical' ? 'number' : 'text'" step="any" [value]="q.response[0] || ''" [disabled]="q.checked" (input)="type($event)" (change)="save()" placeholder="Your answer">
        }
        @if (q.checked) { <div class="alert mt-3" [class]="feedback[i] === false ? 'alert-danger' : 'alert-info'">
          <b>{{ feedback[i] === true ? 'Correct.' : feedback[i] === false ? 'Not correct.' : 'Answer shown.' }}</b> @if (!isChoice()) { Accepted: {{ q.correct.join(', ') }}. } <div class="pre">{{ q.explanation }}</div></div> }
        <div class="d-flex flex-wrap gap-2 mt-3">
          <button class="btn btn-outline-secondary" (click)="go(i - 1)" [disabled]="i === 0">Previous</button>
          <button class="btn btn-primary" (click)="go(i + 1)" [disabled]="i === a.items.length - 1">Next</button>
          <button class="btn" [class]="q.marked ? 'btn-warning' : 'btn-outline-warning'" (click)="flag('marked')">{{ q.marked ? 'Marked for review' : 'Mark for review' }}</button>
          <button class="btn btn-outline-dark" (click)="flag('bookmarked')"><i class="bi" [class]="q.bookmarked ? 'bi-bookmark-fill' : 'bi-bookmark'"></i> Bookmark</button>
          @if (!q.checked && q.response.length && isChoice()) { <button class="btn btn-link" (click)="clear()">Clear answer</button> }
          @if (a.exam.instantFeedback && !q.checked) { <button class="btn btn-info" (click)="check()" [disabled]="!q.response.length">Check answer</button> }
        </div>
      </div></div></div>
      <div class="col-lg-3"><div class="card"><div class="card-body">
        <div class="palette">@for (x of a.items; track $index) {
          <button (click)="go($index)" [class.done]="x.response.length" [class.review]="x.marked" [class.now]="$index === i">{{ $index + 1 }}</button> }</div>
        <p class="small mt-2 mb-0">{{ answered() }} answered · blue = answered · yellow = review</p>
      </div></div></div>
    </div>
  }`,
})
export class ExamRunner implements OnInit, OnDestroy {
  @Input() id = '';
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router);
  a: any; i = 0; left = 0; error = ''; offline = false; sending = false; feedback: Record<number, boolean | null> = {};
  private timer: any; private deadline = 0; private shownAt = 0; private queue: Promise<any> = Promise.resolve();
  private failed = new Set<number>(); private gone = false;
  get q() { return this.a.items[this.i]; }

  async ngOnInit() {
    try { this.a = await this.api.post('/attempts', { exam: this.id }); }
    catch (e: any) { this.error = e.error?.error || 'Could not start'; return; }
    this.deadline = Date.now() + this.a.remainingSeconds * 1000; this.shownAt = Date.now();
    this.tick(); this.timer = setInterval(() => this.tick(), 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); if (this.a && !this.gone) this.save(); }
  @HostListener('window:beforeunload', ['$event']) warn(e: BeforeUnloadEvent) { if (this.a && !this.gone) e.preventDefault(); }

  private tick() {
    this.left = Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000));
    if (this.failed.size && this.left % 5 === 0) for (const n of [...this.failed]) this.save(n);
    if (this.left === 0 && !this.sending) this.send();
  }
  clock() { const h = Math.floor(this.left / 3600), m = Math.floor(this.left / 60) % 60, s = this.left % 60; return [h, m, s].map(n => String(n).padStart(2, '0')).join(':'); }
  isChoice() { return CHOICE.includes(this.q.type); }
  answered() { return this.a.items.filter((x: any) => x.response.length).length; }

  /** Saves run one after another so an older answer can never overwrite a newer one. */
  save(n = this.i) {
    const item = this.a.items[n];
    if (n === this.i) { item.seconds += (Date.now() - this.shownAt) / 1000; this.shownAt = Date.now(); }
    this.queue = this.queue.then(async () => {
      try {
        await this.api.patch(`/attempts/${this.a._id}/answer`, { index: n, response: item.response, marked: item.marked, bookmarked: item.bookmarked, seconds: Math.round(item.seconds) });
        this.failed.delete(n);
      } catch (e: any) { if (e.status !== 409) this.failed.add(n); else this.failed.delete(n); }
      this.offline = this.failed.size > 0;
    });
    return this.queue;
  }
  choose(key: string) { this.q.response = this.q.type === 'multi' ? toggle(this.q.response, key) : [key]; this.save(); }
  type(e: any) { this.q.response = e.target.value === '' ? [] : [e.target.value]; }
  clear() { this.q.response = []; this.save(); }
  flag(k: 'marked' | 'bookmarked') { this.q[k] = !this.q[k]; this.save(); }
  go(n: number) { this.save(); this.i = n; this.shownAt = Date.now(); }
  async check() {
    const n = this.i, item = this.q;
    await this.save();
    const r = await this.api.post(`/attempts/${this.a._id}/check`, { index: n, response: item.response });
    Object.assign(item, { checked: true, correct: r.correct, explanation: r.explanation }); this.feedback[n] = r.isCorrect;
  }
  async submit() {
    const blank = this.a.items.length - this.answered();
    if (await this.ui.confirm(`Submit now? ${blank} question(s) are unanswered.`)) await this.send();
  }
  private async send() {
    if (this.sending) return;
    this.sending = true;
    try {
      await this.save();
      await this.api.post(`/attempts/${this.a._id}/submit`);
      this.gone = true; clearInterval(this.timer);
      await this.router.navigate(['/result', this.a._id]);
    } catch { setTimeout(() => (this.sending = false), 5000); }
  }
  leave() { this.router.navigateByUrl('/prepare'); }
}

@Component({
  imports: [RouterLink, ChartBox],
  template: `
  @if (r) {
    <h1>{{ r.exam.title }}: result</h1>
    <p class="text-muted">Submitted {{ when(r.submittedAt) }} · <span class="badge" [class]="r.result.passed ? 'text-bg-success' : 'text-bg-danger'">{{ r.result.passed ? 'Passed' : 'Not passed' }}</span></p>
    <div class="stats">
      <div class="stat"><b>{{ r.result.totalMarks }}</b>Total marks</div><div class="stat"><b>{{ r.result.obtainedMarks }}</b>Obtained</div><div class="stat"><b>{{ r.result.percentage }}%</b>Percentage</div>
      <div class="stat"><b>{{ r.result.correct }}</b>Correct</div><div class="stat"><b>{{ r.result.incorrect }}</b>Incorrect</div><div class="stat"><b>{{ r.result.unattempted }}</b>Unattempted</div>
      <div class="stat"><b>{{ r.result.accuracy }}%</b>Accuracy</div><div class="stat"><b>{{ mins(r.result.timeSeconds) }}</b>Time used</div>
    </div>
    <div class="row g-3 mb-3">
      <div class="col-lg-5"><div class="card"><div class="card-body"><h2>Answers</h2><app-chart type="doughnut" [labels]="['Correct','Incorrect','Unattempted']" [data]="split" /></div></div></div>
      <div class="col-lg-7"><div class="card"><div class="card-body"><h2>Subject-wise</h2><div class="table-responsive"><table class="table"><thead><tr><th>Subject</th><th>Correct</th><th>Wrong</th><th>Blank</th><th>Marks</th></tr></thead><tbody>
        @for (s of r.subjects; track s.subject) { <tr><td>{{ s.subject }}</td><td>{{ s.correct }}/{{ s.total }}</td><td>{{ s.incorrect }}</td><td>{{ s.unattempted }}</td><td>{{ s.marks }}</td></tr> }</tbody></table></div>
        <h2>Comparison</h2><p class="mb-0">Rank {{ r.comparison.rank }} of {{ r.comparison.participants }} · class average {{ r.comparison.average }}% · highest {{ r.comparison.highest }}%</p>
      </div></div></div>
    </div>
    @if (r.answersHidden) { <div class="alert alert-info">Correct answers and explanations appear after the examination window closes.</div> }
    @for (q of r.items; track $index) {
      <div class="card mb-2 review-card {{ q.outcome }}"><div class="card-body">
        <div class="small text-muted">Q{{ $index + 1 }} · {{ q.outcome }} · {{ q.awarded }} marks @if (q.bookmarked) { · <i class="bi bi-bookmark-fill"></i> }</div>
        <p class="pre mb-1">{{ q.title }}</p>
        @if (q.description) { <p class="pre">{{ q.description }}</p> }
        @if (q.imageUrl) { <img [src]="q.imageUrl" class="img-fluid mb-2" alt="Figure"> }
        <div>Your answer: <b>{{ text(q, q.response) || 'none' }}</b></div>
        @if (!r.answersHidden) { <div>Correct answer: <b>{{ text(q, q.correct) }}</b></div> @if (q.explanation) { <div class="pre text-muted">{{ q.explanation }}</div> } }
      </div></div>
    }
    <a class="btn btn-primary" routerLink="/prepare">Back</a>
  }`,
})
export class Result implements OnInit {
  @Input() id = '';
  private api = inject(Api); r: any; split: number[] = []; when = when;
  async ngOnInit() { this.r = await this.api.get(`/attempts/${this.id}`); this.split = [this.r.result.correct, this.r.result.incorrect, this.r.result.unattempted]; }
  mins(s: number) { return `${Math.floor(s / 60)}m ${s % 60}s`; }
  text(q: any, keys: string[]) { return keys.map(k => q.options.find((o: any) => o.key === k)?.text ?? k).join(', '); }
}
