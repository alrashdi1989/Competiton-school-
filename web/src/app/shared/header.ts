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
    img{width:150px;height:150px;object-fit:contain}img.small{width:90px;height:90px}
    h1{margin:4px 0;font-size:34px;font-weight:900;color:var(--pu)}
    .sub{font-weight:700;font-size:18px}`,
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
