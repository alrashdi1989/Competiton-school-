import { Component, input, output } from '@angular/core';
import { ArPipe, MmssPipe } from '../core/format';
import { SchoolRow } from '../core/api';

/** A table of schools with their result for one level. */
@Component({
  selector: 'app-rank-table',
  imports: [ArPipe, MmssPipe],
  template: `
    <div class="card">
      <h3>{{ title() }}</h3>
      @if (rows().length) {
        <table>
          <tr><th>{{ ranking() ? 'الترتيب' : '#' }}</th><th>المدرسة</th><th>الصحيحة</th><th>الزمن</th>
            @if (status()) {<th></th>}</tr>
          @for (s of rows(); track s.id; let i = $index) {
            @let r = level() === 1 ? s.l1 : s.l2;
            <tr>
              <td>{{ i + 1 | ar }}</td>
              <td>{{ s.name }}@if (ranking() && s.qualified) { ✅}@if (s.id === mine()) { <span class="tag">مدرستك</span>}</td>
              <td>{{ r ? (r.correct | ar) + '/' + (r.total | ar) : '—' }}</td>
              <td class="time">{{ r ? (r.timeMs | mmss) : '—' }}</td>
              @if (status()) {
                <td>
                  @if (level() === 1 ? s.l1Done : s.l2Done) {<span class="ok">تم</span>} @else {<small>لم تُنهِ</small>}
                  @if (canDelete() && !s.l1Done) {
                    <button class="del" title="حذف المدرسة" aria-label="حذف المدرسة" (click)="remove.emit(s)">✕</button>
                  }
                </td>
              }
            </tr>
          }
        </table>
      } @else {
        <p>لا توجد مدارس بعد.</p>
      }
    </div>`,
})
export class RankTable {
  title = input.required<string>();
  rows = input.required<SchoolRow[]>();
  level = input<1 | 2>(1);
  ranking = input(false);
  status = input(false);
  canDelete = input(false);
  mine = input<string | null>(null);
  remove = output<SchoolRow>();
}
