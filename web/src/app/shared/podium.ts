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
    .pod>div{flex:1;min-width:0;max-width:220px;overflow-wrap:anywhere;border-radius:20px 20px 6px 6px;text-align:center;padding:12px 10px;font-weight:900;color:#2B1B6B;
      border:1px solid rgba(255,255,255,.7);box-shadow:0 12px 30px rgba(60,30,140,.2),inset 0 1px 0 rgba(255,255,255,.8);
      -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
    .medal{font-size:34px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.2))}`,
})
export class Podium {
  schools = input.required<SchoolRow[]>();
  winners = computed(() => ranked(this.schools().filter(s => s.qualified), 2));
  // Second, first, third — the classic podium order.
  readonly places = [
    { i: 1, medal: '🥈', color: 'linear-gradient(160deg,rgba(240,244,252,.9),rgba(196,204,222,.75))' },
    { i: 0, medal: '🥇', color: 'linear-gradient(160deg,rgba(255,236,150,.95),rgba(255,190,40,.8))' },
    { i: 2, medal: '🥉', color: 'linear-gradient(160deg,rgba(250,206,166,.92),rgba(222,146,88,.8))' },
  ];
}
