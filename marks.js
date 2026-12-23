/* Мелкие детали голограммы (holo.js). Возвращает отрезки [x0, y0, x1, y1, толщина] в координатах фольги: −1…1, вверх плюс.
   Подробности: supabase/README.md */
(() => {
  const line = (turn, r0, r1, w) => { const a = turn * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); return [x * r0, y * r0, x * r1, y * r1, w]; };
  const api = {
    dial: (s) => [...(s || '')].flatMap((c, i) => (c === '|' ? [line(i / 60, 0.668, 0.702, 0.012)] : c === '.' ? [line(i / 60, 0.688, 0.688, 0.018)] : [])),
    hands: (t) => {
      const m = /^(\d\d):(\d\d)$/.exec(t || '');
      return m ? [line((m[1] % 12 + m[2] / 60) / 12, 0, 0.53, 0.024), line(m[2] / 60, 0, 0.65, 0.012)] : [];
    },
  };
  window.PomoMarks = api;
})();
