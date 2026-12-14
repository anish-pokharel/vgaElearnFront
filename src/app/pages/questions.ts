import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Auth, Ui } from '../core';
import { idOf } from '../shared';

@Component({
  imports: [FormsModule],
  template: `<h1>Question bank</h1>
  <div class="d-flex flex-wrap gap-2 mb-2">
    <button class="btn btn-primary" (click)="edit()">Add question</button>
    <label class="btn btn-outline-primary">Import CSV/Excel<input type="file" hidden accept=".csv,.xlsx" (change)="upload($event)"></label>
    <button class="btn btn-outline-secondary" (click)="api.download('/questions/template?format=xlsx', 'template.xlsx')">Import template</button>
    <button class="btn btn-outline-secondary" (click)="exportAs('xlsx')">Export Excel</button><button class="btn btn-outline-secondary" (click)="exportAs('csv')">Export CSV</button>
    <button class="btn btn-outline-secondary" (click)="loadStats()">Accuracy statistics</button>
  </div>
  @if (errors.length) { <div class="alert alert-warning"><b>Rows not imported</b>@for (e of errors; track $index) { <div>{{ e }}</div> }</div> }
  @if (stats) { <div class="card mb-3"><div class="card-body table-responsive"><h2>Question accuracy</h2><table class="table"><thead><tr><th>Question</th><th>Shown</th><th>Correct</th><th>Accuracy</th></tr></thead><tbody>
    @for (s of stats; track s._id) { <tr><td>{{ s.title }}</td><td>{{ s.shown }}</td><td>{{ s.correct }}</td><td>{{ s.accuracy }}%</td></tr> } @empty { <tr><td colspan="4" class="empty">No attempts yet</td></tr> }</tbody></table></div></div> }

  @if (m) {
    <div class="card mb-3 border-primary"><div class="card-body row g-2">
      <div class="col-12"><label class="form-label">Question title</label><textarea class="form-control" [(ngModel)]="m.title"></textarea></div>
      <div class="col-12"><label class="form-label">Description (optional)</label><textarea class="form-control" [(ngModel)]="m.description"></textarea></div>
      <div class="col-md-4"><label class="form-label">Subject</label><select class="form-select" [(ngModel)]="m.subject" (change)="m.chapter = ''; m.topic = ''"><option value="">Choose</option>@for (s of subjects(); track s._id) { <option [value]="s._id">{{ label(s) }}</option> }</select></div>
      <div class="col-md-4"><label class="form-label">Chapter</label><select class="form-select" [(ngModel)]="m.chapter" (change)="m.topic = ''"><option value="">None</option>@for (c of chapters(m.subject); track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select></div>
      <div class="col-md-4"><label class="form-label">Topic</label><select class="form-select" [(ngModel)]="m.topic"><option value="">None</option>@for (t of topics(m.chapter); track t._id) { <option [value]="t._id">{{ t.name }}</option> }</select></div>
      <div class="col-md-3"><label class="form-label">Type</label><select class="form-select" [(ngModel)]="m.type" (change)="m.correct = []">@for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }</select></div>
      <div class="col-md-3"><label class="form-label">Difficulty</label><select class="form-select" [(ngModel)]="m.difficulty">@for (d of difficulties; track d) { <option>{{ d }}</option> }</select></div>
      <div class="col-4 col-md-2"><label class="form-label">Marks</label><input class="form-control" type="number" step="0.25" [(ngModel)]="m.marks"></div>
      <div class="col-4 col-md-2"><label class="form-label">Negative</label><input class="form-control" type="number" step="0.05" min="0" [(ngModel)]="m.negativeMarks"></div>
      <div class="col-4 col-md-2"><label class="form-label">Exam year</label><input class="form-control" type="number" [(ngModel)]="m.examYear"></div>
      <div class="col-12"><label class="form-label">Image or diagram</label><input class="form-control" type="file" accept="image/png,image/jpeg,image/webp" (change)="image($event)">
        @if (m.imageUrl) { <img [src]="m.imageUrl" class="img-thumbnail mt-2" style="max-height:160px" alt="Question figure"><button class="btn btn-link" (click)="m.imageUrl = ''">Remove</button> }</div>
      <div class="col-12">
        @if (choice()) {
          <label class="form-label">Options (tick the correct one{{ m.type === 'multi' ? 's' : '' }})</label>
          @for (o of m.options; track o.key) { <div class="input-group mb-1"><span class="input-group-text"><input type="checkbox" [checked]="m.correct.includes(o.key)" (change)="mark(o.key)" aria-label="Correct"></span><input class="form-control" [(ngModel)]="o.text" [placeholder]="'Option ' + o.key"></div> }
          @if (m.options.length < 8) { <button class="btn btn-sm btn-link" (click)="addOption()">Add option</button> }
        } @else if (m.type === 'truefalse') {
          <label class="form-label">Correct answer</label><select class="form-select" [ngModel]="m.correct[0]" (ngModelChange)="m.correct = [$event]"><option value="T">True</option><option value="F">False</option></select>
        } @else {
          <label class="form-label">Accepted answer(s), separated by |</label><input class="form-control" [(ngModel)]="answers">
          @if (m.type === 'numerical') { <label class="form-label mt-2">Tolerance (±)</label><input class="form-control" type="number" min="0" step="any" [(ngModel)]="m.tolerance"> }
        }
      </div>
      <div class="col-12"><label class="form-label">Explanation / solution</label><textarea class="form-control" rows="3" [(ngModel)]="m.explanation"></textarea></div>
      <div class="col-12">
        @if (auth.user().role === 'admin') { <button class="btn btn-primary" (click)="save(true)">Save</button> }
        @else { <button class="btn btn-primary" (click)="save(true)">Save and submit for approval</button> <button class="btn btn-outline-primary" (click)="save(false)">Save draft</button> }
        <button class="btn btn-light" (click)="m = null">Cancel</button></div>
    </div></div>
  }

  <div class="filters">
    <input class="form-control" placeholder="Search title" [(ngModel)]="f.search" (change)="load(1)">
    <select class="form-select" [(ngModel)]="f.category" (change)="f.subject = f.chapter = f.topic = ''; load(1)"><option value="">Category</option>@for (c of catalog.categories; track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.subject" (change)="f.chapter = f.topic = ''; load(1)"><option value="">Subject</option>@for (s of filterSubjects(); track s._id) { <option [value]="s._id">{{ s.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.chapter" (change)="f.topic = ''; load(1)"><option value="">Chapter</option>@for (c of chapters(f.subject); track c._id) { <option [value]="c._id">{{ c.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.topic" (change)="load(1)"><option value="">Topic</option>@for (t of topics(f.chapter); track t._id) { <option [value]="t._id">{{ t.name }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.difficulty" (change)="load(1)"><option value="">Difficulty</option>@for (d of difficulties; track d) { <option>{{ d }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.type" (change)="load(1)"><option value="">Type</option>@for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }</select>
    <select class="form-select" [(ngModel)]="f.status" (change)="load(1)"><option value="">Status</option>@for (s of ['draft','pending','approved','rejected']; track s) { <option>{{ s }}</option> }</select>
    <input class="form-control" type="number" placeholder="Year" [(ngModel)]="f.examYear" (change)="load(1)">
  </div>
  <div class="card table-responsive"><table class="table mb-0"><thead><tr><th>Question</th><th>Subject</th><th>Difficulty</th><th>Status</th><th>By</th><th></th></tr></thead><tbody>
    @for (q of items; track q._id) { <tr><td>{{ q.title }}@if (q.reviewNote) { <small class="d-block text-danger">{{ q.reviewNote }}</small> }</td><td>{{ q.subject?.name }}</td><td>{{ q.difficulty }}</td>
      <td><span class="badge status-{{ q.status }}">{{ q.status }}</span></td><td>{{ q.createdBy?.name }}</td><td class="text-end text-nowrap">
      @if (auth.user().role === 'admin' && q.status === 'pending') { <button class="btn btn-sm btn-success me-1" (click)="review(q, 'approved')">Approve</button><button class="btn btn-sm btn-outline-danger" (click)="review(q, 'rejected')">Reject</button> }
      @if (auth.user().role === 'teacher' && (q.status === 'draft' || q.status === 'rejected')) { <button class="btn btn-sm btn-link" (click)="submit(q)">Submit</button> }
      <button class="btn btn-sm btn-link" (click)="edit(q)">Edit</button><button class="btn btn-sm btn-link text-danger" (click)="remove(q)">Delete</button></td></tr> }
    @empty { <tr><td colspan="6" class="empty">No questions match</td></tr> }
  </tbody></table></div>
  <div class="d-flex gap-2 align-items-center mt-2"><button class="btn btn-sm btn-light border" (click)="load(page - 1)" [disabled]="page === 1">Previous</button><span>Page {{ page }} · {{ total }} questions</span><button class="btn btn-sm btn-light border" (click)="load(page + 1)" [disabled]="page * 25 >= total">Next</button></div>`,
})
export class Questions implements OnInit {
  api = inject(Api); auth = inject(Auth); private ui = inject(Ui);
  catalog: any = { categories: [], subjects: [], chapters: [], topics: [] };
  items: any[] = []; total = 0; page = 1; m: any = null; answers = ''; errors: string[] = []; stats: any[] | null = null;
  f: any = { search: '', category: '', subject: '', chapter: '', topic: '', difficulty: '', type: '', status: '', examYear: '' };
  difficulties = ['easy', 'medium', 'hard', 'advanced'];
  types = [['mcq', 'Multiple choice'], ['multi', 'Multiple select'], ['truefalse', 'True / False'], ['fill', 'Fill in the blank'], ['numerical', 'Numerical'], ['short', 'Short answer'], ['image', 'Image based'], ['diagram', 'Diagram based']];
  async ngOnInit() { this.catalog = await this.api.get('/catalog'); await this.load(1); }
  async load(page: number) { const r = await this.api.get('/questions', { ...this.f, page }); this.items = r.items; this.total = r.total; this.page = page; }
  subjects() { const u = this.auth.user(); return this.catalog.subjects.filter((s: any) => u.role === 'admin' || u.subjects.includes(s._id)); }
  filterSubjects() { return this.subjects().filter((s: any) => !this.f.category || s.category === this.f.category); }
  label(s: any) { return `${s.name} (${this.catalog.categories.find((c: any) => c._id === s.category)?.name})`; }
  chapters(s: string) { return this.catalog.chapters.filter((c: any) => c.subject === s); }
  topics(c: string) { return this.catalog.topics.filter((t: any) => t.chapter === c); }
  choice() { return ['mcq', 'multi', 'image', 'diagram'].includes(this.m.type); }
  addOption() { this.m.options.push({ key: 'ABCDEFGH'[this.m.options.length], text: '' }); }
  mark(k: string) { this.m.correct = this.m.type === 'multi' ? (this.m.correct.includes(k) ? this.m.correct.filter((x: string) => x !== k) : [...this.m.correct, k]) : [k]; }
  edit(q?: any) {
    const options = q?.options?.length && q.type !== 'truefalse' ? q.options.map((o: any) => ({ ...o })) : 'ABCD'.split('').map(key => ({ key, text: '' }));
    this.m = { _id: q?._id, title: q?.title || '', description: q?.description || '', imageUrl: q?.imageUrl || '', subject: idOf(q?.subject), chapter: idOf(q?.chapter), topic: idOf(q?.topic),
      type: q?.type || 'mcq', options, correct: [...(q?.correct || [])], tolerance: q?.tolerance || 0, explanation: q?.explanation || '', difficulty: q?.difficulty || 'medium',
      marks: q?.marks ?? 1, negativeMarks: q?.negativeMarks ?? 0, examYear: q?.examYear ?? null };
    this.answers = ['fill', 'short', 'numerical'].includes(this.m.type) ? this.m.correct.join(' | ') : '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async image(e: any) { const body = new FormData(); body.append('file', e.target.files[0]); this.m.imageUrl = (await this.api.post('/questions/image', body)).url; }
  async save(submit: boolean) {
    const { _id, ...body } = this.m;
    body.options = this.choice() ? body.options.filter((o: any) => o.text.trim()) : [];
    if (['fill', 'short', 'numerical'].includes(body.type)) body.correct = this.answers.split('|').map(s => s.trim()).filter(Boolean);
    body.submit = submit;
    _id ? await this.api.put(`/questions/${_id}`, body) : await this.api.post('/questions', body);
    this.m = null; this.ui.toast('Question saved'); await this.load(this.page);
  }
  async remove(q: any) { if (await this.ui.confirm('Delete this question?')) { await this.api.delete(`/questions/${q._id}`); await this.load(this.page); } }
  async submit(q: any) { await this.api.post(`/questions/${q._id}/submit`); await this.load(this.page); }
  async review(q: any, status: string) {
    const note = status === 'rejected' ? window.prompt('Reason for rejection (sent to the teacher)') : '';
    if (note === null) return;
    await this.api.post(`/questions/${q._id}/review`, { status, note }); await this.load(this.page);
  }
  exportAs(format: string) { const q = new URLSearchParams(Object.entries({ ...this.f, format }).filter(([, v]) => v) as string[][]); return this.api.download(`/questions/export?${q}`, `questions.${format}`); }
  async upload(e: any) {
    const body = new FormData(); body.append('file', e.target.files[0]); e.target.value = '';
    const r = await this.api.post('/questions/import', body); this.errors = r.errors; this.ui.toast(`${r.imported} question(s) imported`); await this.load(1);
  }
  async loadStats() { this.stats = this.stats ? null : await this.api.get('/questions/stats/accuracy'); }
}
