import { Pipe, PipeTransform } from '@angular/core';

/** Western digits → Arabic-Indic digits. */
export const toAr = (v: number | string): string => String(v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

/** Milliseconds → "mm:ss" in Arabic-Indic digits, isolated left-to-right so minutes stay before seconds in RTL text. */
export const mmss = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  return '\u2066' + toAr(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`) + '\u2069';
};

@Pipe({ name: 'ar' })
export class ArPipe implements PipeTransform { transform = toAr; }

@Pipe({ name: 'mmss' })
export class MmssPipe implements PipeTransform { transform = mmss; }
