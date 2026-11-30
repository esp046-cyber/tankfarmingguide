import { toast } from './dom.js';

export function download0(name, txt, type) {
  const u = URL.createObjectURL(new Blob([txt], { type }));
  const a = document.createElement('a');
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1500);
  toast('Exported ' + name);
}

export function download(name, txt, type) {
  try {
    const f = new File([txt], name, { type });
    const standalone =
      navigator.standalone ||
      (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (standalone && navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator
        .share({ files: [f], title: name })
        .catch(err => {
          if (!err || err.name !== 'AbortError') download0(name, txt, type);
        });
      return;
    }
  } catch {
    /* fallback */
  }
  download0(name, txt, type);
}

export function toCsv(headers, rowArrays) {
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  return [headers.map(cell).join(','), ...rowArrays.map(r => r.map(cell).join(','))].join('\n');
}
