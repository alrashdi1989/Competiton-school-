import { Routes } from '@angular/router';
import { Admin } from './pages/admin';
import { Home } from './pages/home';
import { Quiz } from './pages/quiz';

export const routes: Routes = [
  { path: '', component: Home, title: 'مسابقة تحدي العقول' },
  { path: 'quiz/:level', component: Quiz, title: 'مسابقة تحدي العقول — الأسئلة' },
  { path: 'admin', component: Admin, title: 'مسابقة تحدي العقول — المنظم' },
  { path: '**', redirectTo: '' },
];
