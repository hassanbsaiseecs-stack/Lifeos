import { esc } from './util.js';

export const $ = (s, r = document) => r.querySelector(s);
let toastT;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2200);
}

let sheetClose = null;
export function openSheet(html, onMount) {
  const w = $('#sheet-wrap'), s = $('#sheet');
  s.innerHTML = html; w.hidden = false; s.scrollTop = 0;
  sheetClose = null;
  if (onMount) onMount(s);
}
export function closeSheet() { $('#sheet-wrap').hidden = true; $('#sheet').innerHTML = ''; if (sheetClose) sheetClose(); }
export const sheetOpen = () => !$('#sheet-wrap').hidden;

/**
 * Generic form. fields: [{key,label,type:'text'|'number'|'time'|'date'|'select'|'textarea'|'scale'|'toggle'|'chips', options, value, min,max,step, hint}]
 */
export function form({ title, fields, submit = 'Save', onSave, onDelete, extra = '' }) {
  const f = fields.map(fd => {
    const v = fd.value ?? '';
    const lab = fd.label ? `<label class="f">${esc(fd.label)}</label>` : '';
    const hint = fd.hint ? `<div class="sub small" style="margin-top:4px">${esc(fd.hint)}</div>` : '';
    switch (fd.type) {
      case 'select': return `${lab}<select class="i" name="${fd.key}">${fd.options.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select>${hint}`;
      case 'textarea': return `${lab}<textarea class="i" name="${fd.key}" placeholder="${esc(fd.ph || '')}">${esc(v)}</textarea>${hint}`;
      case 'scale': return `${lab}<div class="scale" data-scale="${fd.key}">${fd.options.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<button type="button" data-v="${esc(val)}" class="${String(val) === String(v) ? 'on' : ''}">${esc(txt)}</button>`; }).join('')}</div><input type="hidden" name="${fd.key}" value="${esc(v)}">${hint}`;
      case 'toggle': return `<label class="row sp" style="margin:12px 0"><span>${esc(fd.label)}</span><input type="checkbox" name="${fd.key}" ${v ? 'checked' : ''} style="width:22px;height:22px;accent-color:#14b8a6"></label>${hint}`;
      case 'html': return fd.html;
      default: return `${lab}<input class="i" name="${fd.key}" type="${fd.type || 'text'}" value="${esc(v)}" ${fd.min != null ? `min="${fd.min}"` : ''} ${fd.max != null ? `max="${fd.max}"` : ''} ${fd.step != null ? `step="${fd.step}"` : ''} placeholder="${esc(fd.ph || '')}" ${fd.type === 'number' ? 'inputmode="decimal"' : ''}>${hint}`;
    }
  }).join('');
  openSheet(`<form id="fm"><div class="row sp"><h2 class="mb0">${esc(title)}</h2><button type="button" class="btn g" data-close>✕</button></div>${f}${extra}
    <div class="row" style="margin-top:16px">${onDelete ? '<button type="button" class="btn d" data-del>Delete</button>' : ''}<div class="grow"></div><button class="btn p">${esc(submit)}</button></div></form>`, s => {
    s.querySelectorAll('[data-scale]').forEach(sc => sc.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      sc.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      s.querySelector(`input[name="${sc.dataset.scale}"]`).value = b.dataset.v;
    }));
    s.querySelector('[data-close]').onclick = closeSheet;
    if (onDelete) s.querySelector('[data-del]').onclick = () => { if (confirm('Delete this?')) { onDelete(); closeSheet(); } };
    s.querySelector('#fm').onsubmit = async e => {
      e.preventDefault();
      const out = {};
      for (const fd of fields) {
        if (!fd.key) continue;
        const el = s.querySelector(`[name="${fd.key}"]`); if (!el) continue;
        out[fd.key] = fd.type === 'toggle' ? el.checked : fd.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim();
      }
      const r = await onSave(out);
      if (r !== false) closeSheet();
    };
  });
}

export function confirmSheet(title, body, okText, onOk, danger) {
  openSheet(`<h2>${esc(title)}</h2><p class="sub">${body}</p><div class="row" style="margin-top:14px"><button class="btn" data-x>Cancel</button><div class="grow"></div><button class="btn ${danger ? 'd' : 'p'}" data-ok>${esc(okText)}</button></div>`, s => {
    s.querySelector('[data-x]').onclick = closeSheet;
    s.querySelector('[data-ok]').onclick = () => { closeSheet(); onOk(); };
  });
}

export function lineChart(series, { h = 120, max = 100, color = '#14b8a6', label = '' } = {}) {
  const w = 320, pad = 6, n = series.length;
  const pts = series.map((v, i) => v == null ? null : [pad + i * (w - 2 * pad) / Math.max(1, n - 1), h - pad - (v / max) * (h - 2 * pad)]);
  let d = '', open = false;
  pts.forEach(p => { if (!p) { open = false; return; } d += (open ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); open = true; });
  const dots = pts.filter(Boolean).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${color}"/>`).join('');
  const grid = [0.25, 0.5, 0.75].map(g => `<line x1="0" x2="${w}" y1="${(h - pad - g * (h - 2 * pad)).toFixed(1)}" y2="${(h - pad - g * (h - 2 * pad)).toFixed(1)}" stroke="#1d2943" stroke-width="1"/>`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${grid}<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}
export function bars(values, { h = 70, max, color = '#14b8a6', labels = [], goal } = {}) {
  const w = 320, n = values.length, bw = (w - (n - 1) * 6) / n; max = max || Math.max(1, ...values, goal || 0);
  const g = goal ? `<line x1="0" x2="${w}" y1="${(h - 14 - goal / max * (h - 18)).toFixed(1)}" y2="${(h - 14 - goal / max * (h - 18)).toFixed(1)}" stroke="#f59e0b" stroke-dasharray="4 4"/>` : '';
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${values.map((v, i) => { const bh = Math.max(2, v / max * (h - 18)); const x = i * (bw + 6); return `<rect x="${x.toFixed(1)}" y="${(h - 14 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${goal && v >= goal ? '#22c55e' : color}"/><text x="${(x + bw / 2).toFixed(1)}" y="${h - 2}" fill="#8b9ab8" font-size="10" text-anchor="middle">${esc(labels[i] || '')}</text>`; }).join('')}${g}</svg>`;
}
