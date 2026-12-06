import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';

export interface Result { correct: number; total: number; timeMs: number; }
export interface SchoolRow {
  id: string; name: string; l1Done: boolean; l2Done: boolean; qualified: boolean;
  l1: Result | null; l2: Result | null;
}
export interface State { phase: 1 | 2 | 3; l1Total: number; l2Total: number; qualifiedCount: number; schools: SchoolRow[]; }
export interface Me { id: string; name: string; qualified: boolean; l1: Result | null; l2: Result | null; inProgressLevel: number | null; }
export interface Question {
  level: number; index: number; total: number; difficulty: string; text: string; options: string[];
  rtlOptions: boolean; totalElapsedMs: number; questionElapsedMs: number;
}
export interface AnswerResponse { finished: boolean; next: Question | null; result: Result | null; }

const TOKEN = 'tahadi-token', PIN = 'tahadi-pin';
const read = (s: Storage, k: string) => { try { return s.getItem(k); } catch { return null; } };
const write = (s: Storage, k: string, v: string | null) => { try { v ? s.setItem(k, v) : s.removeItem(k); } catch { /* private mode */ } };

/** The school's token lives in localStorage so a reload keeps the device registered. */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  readonly token = signal(read(localStorage, TOKEN));
  readonly pin = signal(read(sessionStorage, PIN));

  private get school() { return { headers: new HttpHeaders({ 'X-School-Token': this.token() ?? '' }) }; }
  private get admin() { return { headers: new HttpHeaders({ 'X-Admin-Pin': this.pin() ?? '' }) }; }

  setToken(t: string | null) { write(localStorage, TOKEN, t); this.token.set(t); }
  setPin(p: string | null) { write(sessionStorage, PIN, p); this.pin.set(p); }

  state() { return this.http.get<State>('/api/state'); }
  register(name: string) {
    return this.http.post<{ id: string; name: string; token: string }>('/api/schools', { name })
      .pipe(tap(r => this.setToken(r.token)));
  }
  me() { return this.http.get<Me>('/api/me', this.school); }
  start(level: number) { return this.http.post<Question>(`/api/quiz/${level}/start`, null, this.school); }
  answer(level: number, index: number, choice: number) {
    return this.http.post<AnswerResponse>(`/api/quiz/${level}/answer`, { index, choice }, this.school);
  }

  login(pin: string) { return this.http.post<void>('/api/admin/login', null, { headers: new HttpHeaders({ 'X-Admin-Pin': pin }) }); }
  adminState() { return this.http.get<State>('/api/admin/state', this.admin); }
  qualify() { return this.http.post<void>('/api/admin/qualify', null, this.admin); }
  announce() { return this.http.post<void>('/api/admin/announce', null, this.admin); }
  reset() { return this.http.post<void>('/api/admin/reset', null, this.admin); }
  deleteSchool(id: string) { return this.http.delete<void>(`/api/admin/schools/${id}`, this.admin); }
}

/** Always Arabic: the server's own Arabic message when it sent one, otherwise a message chosen by status. */
export function errorText(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const detail = e.error?.detail;
    if (typeof detail === 'string' && /[\u0621-\u064A]/.test(detail)) return detail;
    switch (e.status) {
      case 0: return 'تعذّر الاتصال بالخادم، تحقق من الشبكة وحاول مرة أخرى.';
      case 401: return 'غير مصرّح، سجّل الدخول مرة أخرى.';
      case 403: return 'لا تملك صلاحية لهذا الإجراء.';
      case 404: return 'الصفحة أو العنصر غير موجود.';
      case 409: return 'لا يمكن تنفيذ هذا الإجراء الآن.';
      case 429: return 'طلبات كثيرة، انتظر قليلًا ثم حاول مرة أخرى.';
    }
    if (e.status >= 500) return 'حدث خطأ في الخادم، حاول مرة أخرى بعد قليل.';
  }
  return 'حدث خطأ، حاول مرة أخرى.';
}

/** Most correct first, then fastest — the same order the server uses. */
export function ranked(schools: SchoolRow[], level: 1 | 2): SchoolRow[] {
  const r = (s: SchoolRow) => (level === 1 ? s.l1 : s.l2)!;
  return schools.filter(s => (level === 1 ? s.l1 : s.l2)).sort((a, b) => r(b).correct - r(a).correct || r(a).timeMs - r(b).timeMs);
}
