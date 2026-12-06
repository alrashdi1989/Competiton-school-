import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Question, Result, errorText } from '../core/api';
import { ArPipe, MmssPipe } from '../core/format';
import { Header } from '../shared/header';

/** One level, one question at a time. Answers are checked and timed on the server. */
@Component({
  selector: 'app-quiz',
  imports: [RouterLink, ArPipe, MmssPipe, Header],
  template: `
    <main>
      <app-header [compact]="true" />
      @if (result(); as r) {
        <div class="card center">
          <h3>✅ تم تسجيل إجاباتكم</h3>
          <p class="big">الإجابات الصحيحة: {{ r.correct | ar }} من {{ r.total | ar }}</p>
          <p class="mid">الزمن الكلي: {{ r.timeMs | mmss }}</p>
          <p>شكرًا لمشاركتكم! سيتم إعلان الترتيب بعد انتهاء جميع المدارس.</p>
          <a class="btn y" routerLink="/">العودة للرئيسية</a>
        </div>
      } @else if (q(); as q) {
        <div class="card">
          <div class="top">
            <span class="tag">المستوى {{ q.level === 1 ? 'الأول' : 'الثاني' }} — {{ q.difficulty }}</span>
            <span>السؤال {{ q.index + 1 | ar }} من {{ q.total | ar }}</span>
          </div>
          <div class="bar"><i [style.width.%]="q.index / q.total * 100"></i></div>
          <div class="top" style="margin-top:8px">
            <span>⏱ زمن السؤال: <b>{{ now() - shownAt() | mmss }}</b></span>
            <span>الزمن الكلي: <b>{{ before() + now() - shownAt() | mmss }}</b></span>
          </div>
          <div class="q"><bdi dir="rtl">{{ q.text }}</bdi></div>
          <div class="opts" role="radiogroup">
            @for (o of q.options; track $index) {
              <button class="opt" role="radio" [attr.aria-checked]="sel() === $index" [class.s]="sel() === $index" (click)="sel.set($index)">
                @if (rtl(q, o)) {<bdi dir="rtl">{{ o }}</bdi>} @else {<bdi dir="ltr" class="eq">{{ o }}</bdi>}
              </button>
            }
          </div>
          @if (error()) {<p class="warn" role="alert">{{ error() }}</p>}
          <div class="nx">
            <button class="btn" [disabled]="sel() === null || busy()" (click)="next()">
              {{ q.index === q.total - 1 ? 'إنهاء وإرسال الإجابات' : 'السؤال التالي' }}
            </button>
          </div>
        </div>
      } @else {
        <div class="card center">
          @if (error()) {<p class="warn" role="alert">{{ error() }}</p><a class="btn y" routerLink="/">العودة للرئيسية</a>}
          @else {<p>جارٍ تحميل السؤال…</p>}
        </div>
      }
    </main>`,
  styles: `
    .top{display:flex;justify-content:space-between;font-weight:700;margin-bottom:8px;flex-wrap:wrap;gap:6px}
    .bar{height:12px;background:rgba(255,255,255,.35);border:1px solid var(--glass-bd);border-radius:999px;overflow:hidden}
    .bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));box-shadow:0 0 12px rgba(255,183,3,.6);transition:width .3s}
    .q{font-size:22px;font-weight:700;line-height:1.8;margin:12px 0;white-space:pre-line}
    .opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.opts{grid-template-columns:1fr}}
    .opt{background:var(--glass-hi);border:1px solid var(--glass-bd);border-radius:18px;padding:14px;font-size:20px;font-weight:700;cursor:pointer;color:var(--tx);min-height:60px;
      box-shadow:0 6px 18px rgba(60,30,140,.1),inset 0 1px 0 rgba(255,255,255,.6);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);transition:transform .12s,box-shadow .12s}
    .opt:hover{transform:translateY(-1px);box-shadow:0 10px 24px rgba(60,30,140,.16)}
    .opt.s{border-color:rgba(255,255,255,.6);background:linear-gradient(135deg,var(--pu2),var(--pu));color:#fff;box-shadow:0 10px 26px rgba(106,44,232,.4),inset 0 1px 0 rgba(255,255,255,.45)}
    @media(prefers-reduced-motion:reduce){.opt,.bar i{transition:none}}
    .eq{unicode-bidi:bidi-override}
    .nx{text-align:left;margin-top:14px}
    .big{font-size:24px;font-weight:900}.mid{font-size:20px}
    a.btn{display:inline-block;text-decoration:none;margin-top:8px}`,
})
export class Quiz implements OnInit {
  /** Route parameter :level. */
  level = input.required<string>();
  private api = inject(Api);
  protected q = signal<Question | null>(null);
  protected result = signal<Result | null>(null);
  protected sel = signal<number | null>(null);
  protected busy = signal(false);
  protected error = signal('');
  protected now = signal(performance.now());
  /** Local clock time when the current question appeared (adjusted for time already spent before a reload). */
  protected shownAt = signal(performance.now());
  /** Time spent on earlier questions, from the server. */
  protected before = signal(0);

  constructor() {
    const t = setInterval(() => this.now.set(performance.now()), 250);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  ngOnInit() {
    this.api.start(+this.level()).subscribe({ next: q => this.show(q), error: e => this.error.set(errorText(e)) });
  }

  /** Equations are shown left-to-right so they read like the textbook; text answers stay right-to-left. */
  protected rtl(q: Question, o: string) { return q.rtlOptions || /[ء-ي]/.test(o); }

  private show(q: Question) {
    const t = performance.now();
    this.q.set(q);
    this.sel.set(null);
    this.now.set(t);
    this.shownAt.set(t - q.questionElapsedMs);
    this.before.set(q.totalElapsedMs - q.questionElapsedMs);
  }

  protected next() {
    const q = this.q(), choice = this.sel();
    if (!q || choice === null || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    // Safe to retry: the server ignores a second answer for the same question.
    this.api.answer(q.level, q.index, choice).subscribe({
      next: r => { this.busy.set(false); r.finished ? this.result.set(r.result) : this.show(r.next!); },
      error: e => { this.busy.set(false); this.error.set(errorText(e) + ' اضغط الزر مرة أخرى لإعادة الإرسال.'); },
    });
  }
}
