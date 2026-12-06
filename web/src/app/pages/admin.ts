import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Api, SchoolRow, State, errorText, ranked } from '../core/api';
import { ArPipe } from '../core/format';
import { Live } from '../core/live';
import { Footer, Header } from '../shared/header';
import { Podium } from '../shared/podium';
import { RankTable } from '../shared/rank-table';

/** The organizer's control panel: live results, finalists, winners, reset. */
@Component({
  selector: 'app-admin',
  imports: [FormsModule, RouterLink, ArPipe, Header, Footer, Podium, RankTable],
  template: `
    <main>
      <app-header />
      @if (!api.pin()) {
        <form class="card" (ngSubmit)="login()">
          <h3>دخول المنظم</h3>
          <p>أدخل كلمة مرور المنظم لعرض النتائج وإدارة المسابقة.</p>
          <div class="row">
            <input name="pin" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr" [(ngModel)]="pin" placeholder="كلمة مرور المنظم" aria-label="كلمة مرور المنظم">
            <button class="btn y" [disabled]="busy() || !pin">دخول</button>
          </div>
          @if (error()) {<p class="warn" role="alert">{{ error() }}</p>}
        </form>
      } @else {
        @if (!live.online()) {<p class="warn">انقطع الاتصال المباشر بالخادم، نحاول إعادة الاتصال…</p>}
        @if (error()) {<p class="warn" role="alert">{{ error() }}</p>}
        @if (state(); as st) {
          @if (st.phase === 1) {
            <div class="card">
              <h3>لوحة المنظم</h3>
              <p>شارك هذا الرابط مع المدارس، فتسجّل كل مدرسة اسمها وتجيب من جهازها، وتظهر نتائجها هنا مباشرة:</p>
              <p class="row"><bdi dir="ltr" class="link">{{ origin }}</bdi><button class="btn g" type="button" (click)="copy()">{{ copied() ? 'تم النسخ ✓' : 'نسخ الرابط' }}</button></p>
            </div>
            <app-rank-table [title]="'المستوى الأول — المدارس المشاركة (' + (st.schools.length | ar) + ')'" [rows]="st.schools"
              [status]="true" [canDelete]="true" (remove)="remove($event)" />
            <div class="card">
              <button class="btn" [disabled]="busy() || finished1() < st.qualifiedCount" (click)="run(api.qualify())">تصحيح وفرز المدارس وإعلان المتأهلين</button>
              @if (finished1() >= st.qualifiedCount && finished1() < st.schools.length) {
                <p class="warn">تنبيه: {{ st.schools.length - finished1() | ar }} من المدارس لم تُنهِ المستوى الأول بعد، ولن تدخل الفرز إذا أعلنت الآن.</p>
              }
              <p class="muted">يتفعل الزر بعد أن تنهي {{ st.qualifiedCount | ar }} مدارس على الأقل المستوى الأول. تتأهل أعلى {{ st.qualifiedCount | ar }} مدارس (الأكثر إجابات صحيحة، ثم الأسرع عند التعادل).</p>
            </div>
          } @else {
            <app-rank-table title="ترتيب المستوى الأول" [rows]="l1Ranking()" [ranking]="true" />
            <app-rank-table title="المستوى الثاني — المدارس المتأهلة" [rows]="finalists()" [level]="2" [status]="true" />
            @if (st.phase === 2) {
              <div class="card">
                <button class="btn" [disabled]="busy() || finished2() === 0" (click)="run(api.announce())">إعلان الفائزين</button>
                @if (finished2() > 0 && finished2() < finalists().length) {
                  <p class="warn">تنبيه: {{ finalists().length - finished2() | ar }} من المدارس المتأهلة لم تُنهِ المستوى الثاني بعد.</p>
                }
              </div>
            } @else {
              <app-podium [schools]="st.schools" />
            }
          }
          <div class="center">
            <button class="btn g" [disabled]="busy()" (click)="reset()">{{ confirmReset() ? 'تأكيد: مسح كل المدارس والنتائج؟' : 'بدء مسابقة جديدة' }}</button>
            <button class="btn g" (click)="logout()">خروج</button>
          </div>
        } @else if (!error()) {
          <div class="card"><p>جارٍ التحميل…</p></div>
        }
      }
      <app-footer><br><a routerLink="/">صفحة المدارس</a></app-footer>
    </main>`,
  styles: `.link{flex:1;overflow-wrap:anywhere;font-weight:700}.center{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}`,
})
export class Admin {
  protected api = inject(Api);
  protected live = inject(Live);
  protected state = signal<State | null>(null);
  protected error = signal('');
  protected busy = signal(false);
  protected confirmReset = signal(false);
  protected copied = signal(false);
  protected pin = '';
  protected origin = location.origin;

  protected finished1 = computed(() => this.state()?.schools.filter(s => s.l1Done).length ?? 0);
  protected finalists = computed(() => this.state()?.schools.filter(s => s.qualified) ?? []);
  protected finished2 = computed(() => this.finalists().filter(s => s.l2Done).length);
  protected l1Ranking = computed(() => ranked(this.state()?.schools ?? [], 1));

  constructor() {
    effect(() => { this.live.tick(); if (this.api.pin()) this.load(); });
  }

  private load() {
    this.api.adminState().subscribe({
      next: s => { this.state.set(s); this.error.set(''); },
      error: e => { if (e.status === 401) this.api.setPin(null); else this.error.set(errorText(e)); },
    });
  }

  protected login() {
    this.busy.set(true);
    this.api.login(this.pin).subscribe({
      next: () => { this.busy.set(false); this.error.set(''); this.api.setPin(this.pin); this.pin = ''; },
      error: e => { this.busy.set(false); this.error.set(e.status === 401 ? 'كلمة المرور غير صحيحة.' : errorText(e)); },
    });
  }

  protected logout() { this.api.setPin(null); this.state.set(null); }

  protected run(call: Observable<void>) {
    this.busy.set(true);
    this.error.set('');
    call.subscribe({
      next: () => { this.busy.set(false); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorText(e)); },
    });
  }

  protected remove(s: SchoolRow) { this.run(this.api.deleteSchool(s.id)); }

  protected reset() {
    if (!this.confirmReset()) { this.confirmReset.set(true); return; }
    this.confirmReset.set(false);
    this.run(this.api.reset());
  }

  protected async copy() {
    try { await navigator.clipboard.writeText(this.origin); this.copied.set(true); setTimeout(() => this.copied.set(false), 2000); }
    catch { /* clipboard blocked: the link is visible to copy by hand */ }
  }
}
