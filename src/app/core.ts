import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';

const KEY = 'prep.token';

@Injectable({ providedIn: 'root' })
export class Ui {
  toasts = signal<{ id: number; text: string; type: string }[]>([]);
  dialog = signal<{ text: string; done: (ok: boolean) => void } | null>(null);
  busy = signal(0);
  private n = 0;
  toast(text: string, type = 'success') {
    const id = ++this.n;
    this.toasts.update(t => [...t, { id, text, type }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 5000);
  }
  confirm(text: string) {
    return new Promise<boolean>(resolve => this.dialog.set({ text, done: ok => { this.dialog.set(null); resolve(ok); } }));
  }
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private ui = inject(Ui);
  private async run<T>(p: Promise<T>, quiet = false): Promise<T> {
    if (!quiet) this.ui.busy.update(n => n + 1);
    try { return await p; }
    catch (e: any) { if (!quiet) this.ui.toast(e.error?.error || 'Cannot reach the server', 'danger'); throw e; }
    finally { if (!quiet) this.ui.busy.update(n => n - 1); }
  }
  get<T = any>(url: string, params: Record<string, any> = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    return this.run(firstValueFrom(this.http.get<T>(`/api${url}`, { params: clean })));
  }
  post<T = any>(url: string, body: any = {}, quiet = false) { return this.run(firstValueFrom(this.http.post<T>(`/api${url}`, body)), quiet); }
  put<T = any>(url: string, body: any) { return this.run(firstValueFrom(this.http.put<T>(`/api${url}`, body))); }
  patch<T = any>(url: string, body: any) { return this.run(firstValueFrom(this.http.patch<T>(`/api${url}`, body)), true); }
  delete<T = any>(url: string) { return this.run(firstValueFrom(this.http.delete<T>(`/api${url}`))); }
  async download(url: string, name: string) {
    const blob = await this.run(firstValueFrom(this.http.get(`/api${url}`, { responseType: 'blob' })));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  private router = inject(Router);
  user = signal<any>(null);
  get token() { return localStorage.getItem(KEY); }
  home(role = this.user()?.role) { return role === 'student' ? '/dashboard' : '/manage'; }
  async start(token: string) {
    localStorage.setItem(KEY, token);
    this.user.set(await this.api.get('/auth/me'));
    await this.router.navigateByUrl(this.home());
  }
  async load() {
    if (!this.user() && this.token) try { this.user.set(await this.api.get('/auth/me')); } catch { /* handled below */ }
    return this.user();
  }
  logout() { localStorage.removeItem(KEY); this.user.set(null); this.router.navigateByUrl('/login'); }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth), token = localStorage.getItem(KEY);
  if (token && req.url.startsWith('/api')) req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(req).pipe(catchError((e: HttpErrorResponse) => {
    if (e.status === 401 && !req.url.endsWith('/auth/login')) auth.logout();
    return throwError(() => e);
  }));
};

/** UI convenience only: the API enforces every permission itself. */
export const roles = (...allowed: string[]): CanActivateFn => async () => {
  const auth = inject(Auth), router = inject(Router);
  const user = await auth.load();
  if (!user) return router.parseUrl('/login');
  return !allowed.length || allowed.includes(user.role) ? true : router.parseUrl(auth.home(user.role));
};
