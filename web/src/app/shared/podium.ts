import { Component, computed, input } from '@angular/core';
import { ArPipe, MmssPipe } from '../core/format';
import { SchoolRow, ranked } from '../core/api';

@Component({
  selector: 'app-podium',
  imports: [ArPipe, MmssPipe],
  template: `
    <div class="card">
      <h3>🏆 الفائزون بمسابقة تحدي العقول</h3>
      <div class="pod">
        @for (p of places; track p.i) {
          @if (winners()[p.i]; as w) {
            <div [style.background]="p.color" [style.min-height.px]="150 - p.i * 25">
              <div class="medal">{{ p.medal }}</div>
              {{ w.name }}<br><small>{{ w.l2!.correct | ar }}/{{ w.l2!.total | ar }} — {{ w.l2!.timeMs | mmss }}</small>
            </div>
          }
        }
      </div>
    </div>`,
  styles: `
    .pod{display:flex;gap:10px;align-items:flex-end;justify-content:center;margin:16px 0}
    .pod>div{flex:1;min-width:0;max-width:220px;overflow-wrap:anywhere;border-radius:14px 14px 0 0;text-align:center;padding:10px;font-weight:900;color:#2B1B6B}
    .medal{font-size:34px}`,
})
export class Podium {
  schools = input.required<SchoolRow[]>();
  winners = computed(() => ranked(this.schools().filter(s => s.qualified), 2));
  // Second, first, third — the classic podium order.
  readonly places = [
    { i: 1, medal: '🥈', color: '#D9DEE8' },
    { i: 0, medal: '🥇', color: '#FFD54A' },
    { i: 2, medal: '🥉', color: '#E8A56B' },
  ];
}
