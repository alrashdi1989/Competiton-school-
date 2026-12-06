import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, Me, State, errorText, ranked } from '../core/api';
import { ArPipe, MmssPipe, toAr } from '../core/format';
import { Live } from '../core/live';
import { Footer, Header, Intro } from '../shared/header';
import { Podium } from '../shared/podium';
import { RankTable } from '../shared/rank-table';

/** What a school sees on its own device: register, play, wait, see results. */
@Component({
  selector: 'app-home',
  imports: [FormsModule, RouterLink, ArPipe, MmssPipe, Header, Footer, Intro, Podium, RankTable],
  template: `
    <main>
      <app-header />
      <app-intro [l1]="ar(state()?.l1Total ?? 10)" [l2]="ar(state()?.l2Total ?? 5)" />
      @if (!live.online()) {<p class="warn">انقطع الاتصال المباشر بالخادم، نحاول إعادة الاتصال…</p>}
      @if (error()) {<p class="warn" role="alert">{{ error() }}</p>}

      @if (state(); as st) {
        @if (me(); as m) {
          <div class="card">
            <h3>مدرستك: {{ m.name }}</h3>
            @switch (st.phase) {
              @case (1) {
                @if (m.l1) {
                  <p class="ok">✅ أنهيتم المستوى الأول: {{ m.l1.correct | ar }}/{{ m.l1.total | ar }} — {{ m.l1.timeMs | mmss }}</p>
                  <p>بانتظار انتهاء باقي المدارس وإعلان المتأهلين…</p>
                } @else {
                  <p>عندما تكونون جاهزين اضغطوا «ابدأ». يُحسب الزمن من ظهور كل سؤال، ولا يمكن الإعادة بعد الإرسال.</p>
                  <button class="btn y" (click)="play(1)">{{ m.inProgressLevel === 1 ? 'متابعة المستوى الأول' : 'ابدأ المستوى الأول' }}</button>
                }
              }
              @case (2) {
                @if (!m.qualified) {
                  <p>شكرًا لمشاركتكم! لم تتأهل مدرستكم هذه المرة.</p>
                } @else if (m.l2) {
                  <p class="ok">✅ أنهيتم المستوى الثاني: {{ m.l2.correct | ar }}/{{ m.l2.total | ar }} — {{ m.l2.timeMs | mmss }}</p>
                  <p>بانتظار إعلان الفائزين…</p>
                } @else {
                  <p class="ok">🎉 مبروك! تأهلت مدرستكم إلى المستوى الثاني.</p>
                  <button class="btn y" (click)="play(2)">{{ m.inProgressLevel === 2 ? 'متابعة المستوى الثاني' : 'ابدأ المستوى الثاني' }}</button>
                }
              }
              @case (3) {<p>انتهت المسابقة، شكرًا لمشاركتكم!</p>}
            }
          </div>
        } @else if (st.phase === 1) {
          <form class="card" (ngSubmit)="register()">
            <h3>تسجيل مدرستك</h3>
            <p>اكتب اسم مدرستك مرة واحدة، ثم ابدأ المستوى الأول من هذا الجهاز.</p>
            <div class="row">
              <input name="name" [(ngModel)]="name" placeholder="اسم المدرسة" maxlength="60" aria-label="اسم المدرسة" required>
              <button class="btn y" [disabled]="busy() || !name.trim()">تسجيل</button>
            </div>
          </form>
        } @else {
          <div class="card"><h3>انتهى التسجيل</h3><p>بدأ المستوى الثاني، ولا يمكن تسجيل مدارس جديدة الآن.</p></div>
        }

        @if (st.phase === 3) {<app-podium [schools]="st.schools" />}
        @if (st.phase === 1) {
          <div class="card">
            <h3>المدارس المسجلة ({{ st.schools.length | ar }})</h3>
            <p>@for (s of st.schools; track s.id; let last = $last) {<span>{{ s.name }}@if (s.l1Done) { ✓}@if (!last) { · }</span>} @empty {لا توجد مدارس بعد.}</p>
          </div>
        } @else {
          <app-rank-table title="ترتيب المستوى الأول" [rows]="l1Ranking()" [ranking]="true" [mine]="me()?.id ?? null" />
        }
      } @else if (!error()) {
        <div class="card"><p>جارٍ التحميل…</p></div>
      }
      <app-footer><br><a routerLink="/admin">لوحة المنظم</a></app-footer>
    </main>`,
})
export class Home {
  private api = inject(Api);
  private router = inject(Router);
  protected live = inject(Live);
  protected state = signal<State | null>(null);
  protected me = signal<Me | null>(null);
  protected error = signal('');
  protected busy = signal(false);
  protected name = '';
  protected l1Ranking = computed(() => ranked(this.state()?.schools ?? [], 1));
  protected ar = toAr;

  constructor() {
    effect(() => { this.live.tick(); this.load(); });
  }

  private load() {
    this.api.state().subscribe({ next: s => { this.state.set(s); this.error.set(''); }, error: e => this.error.set(errorText(e)) });
    if (!this.api.token()) return;
    this.api.me().subscribe({
      next: m => this.me.set(m),
      error: e => { if (e.status === 401) { this.api.setToken(null); this.me.set(null); } },
    });
  }

  protected register() {
    const name = this.name.trim();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.api.register(name).subscribe({
      next: () => { this.busy.set(false); this.error.set(''); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorText(e)); },
    });
  }

  protected play(level: number) { this.router.navigate(['/quiz', level]); }
}
