import { Component, input } from '@angular/core';

@Component({
  selector: 'app-header',
  template: `
    <header class="hd">
      <img src="logo.jpg" alt="شعار مدرسة التفوق للتعليم الأساسي" [class.small]="compact()">
      <h1>مسابقة تحدي العقول</h1>
      <div class="sub">على مستوى المدارس</div>
    </header>
    @if (!compact()) {
      <div class="chips">
        <span class="chip">الصف الرابع</span><span class="chip">٨ / ١٢ / ٢٠٢٦ م</span>
        <span class="chip">الحصة الثالثة — الساعة ٩</span><span class="chip">مركز مصادر التعلم</span>
      </div>
    }`,
  styles: `
    .hd{text-align:center}
    .hd{padding-top:6px}
    img{width:132px;height:132px;object-fit:contain;background:#fff;border-radius:32px;padding:8px;
      border:1px solid rgba(255,255,255,.8);box-shadow:0 12px 34px rgba(60,30,140,.22),0 0 0 6px rgba(255,255,255,.35)}
    img.small{width:84px;height:84px;border-radius:22px;padding:5px}
    h1{margin:6px 0 0;padding:4px 0 10px;font-size:clamp(28px,6vw,40px);line-height:1.6;font-weight:900;
      background:linear-gradient(135deg,var(--pu),var(--pu2) 55%,#2EA8FF);-webkit-background-clip:text;background-clip:text;color:transparent}
    .sub{font-weight:700;font-size:18px;color:var(--muted)}`,
})
export class Header { compact = input(false); }

@Component({
  selector: 'app-footer',
  template: `<footer class="ft">إعداد: معلمات المجال الثاني<br>مديرة المدرسة: نورة الهطالي<ng-content /></footer>`,
})
export class Footer {}

@Component({
  selector: 'app-intro',
  template: `
    <div class="card">
      <p><b>مسائل حل مشكلات في (الأعداد ونظرية العدد والعمليات الحسابية)</b> تقيس التفكير والاستنتاج وإيجاد الحلول.</p>
      <p><span class="tag">المستوى الأول</span> لجميع المدارس المشاركة — {{ l1() }} أسئلة (بسيط، متوسط، عالي)</p>
      <p><span class="tag">المستوى الثاني</span> المدارس الثلاث المتأهلة — {{ l2() }} أسئلة (استدلال عالي)</p>
    </div>`,
})
export class Intro { l1 = input('١٠'); l2 = input('٥'); }
