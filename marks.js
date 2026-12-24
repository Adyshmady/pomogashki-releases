/* Мелкие детали голограммы (holo.js). Возвращает отрезки [x0, y0, x1, y1, толщина, сила] в координатах фольги: −1…1, вверх плюс.
   Подробности: supabase/README.md */
(() => {
  const line = (turn, r0, r1, w) => { const a = turn * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); return [x * r0, y * r0, x * r1, y * r1, w]; };
  const api = {
    dial: (s) => [...(s || '')].flatMap((c, i) => (c === '|' ? [line(i / 60, 0.668, 0.702, 0.012)] : c === '.' ? [line(i / 60, 0.688, 0.688, 0.018)] : [])),
    hands: (t) => {
      const m = /^(\d\d):(\d\d)(?::(\d\d))?$/.exec(t || '');
      if (!m) return [];
      const list = [line((m[1] % 12 + m[2] / 60) / 12, 0, 0.42, 0.024), line(m[2] / 60, 0, 0.55, 0.012)];
      if (m[3]) list.push([...line(m[3] / 60, -0.16, 0.65, 0.008), 0.6]); // самая длинная, тонкая и бледная, с хвостиком за центром
      return list;
    },
    // Небо «ММ:ДД:УУ». Луна идёт по дуге сверху: слева январь, справа декабрь (дуга сдвинута влево, чтобы не лечь под галочку); ДД — тридцатая доля лунного месяца от новолуния.
    moon: (t) => {
      const m = /^(\d\d):(\d\d):(\d\d)$/.exec(t || '');
      if (!m) return null;
      const R = 0.06, a = (-55 + (m[1] - 1) / 11 * 80) / 180 * Math.PI, x = Math.sin(a) * 0.56, y = Math.cos(a) * 0.56, p = m[2] / 30, c = Math.cos(p * Math.PI * 2), side = p < 0.5 ? 1 : -1;
      const arc = (k) => Array.from({ length: 25 }, (_, i) => { const b = (i / 24 - 0.5) * Math.PI; return [x + Math.cos(b) * k * R, y + Math.sin(b) * R]; });
      return { x, y, r: R, dark: [...arc(-side), ...arc(side * c).reverse()] };
    },
    // Море снизу: УУ — уровень 0–10. В прилив вода выше и с волнами, в отлив ниже и гладкая. Справа шкала из пяти делений.
    // roll — сдвиг волны в её длинах, swell — насколько вода сейчас качнулась вверх или вниз (живая голограмма)
    tide: (t, roll = 0, swell = 0) => {
      const m = /^\d\d:\d\d:(\d\d)$/.exec(t || '');
      if (!m) return [];
      const k = Math.max(0, Math.min(1, m[1] / 10 + swell)), y = (x) => -0.6 + 0.18 * k + 0.035 * k * Math.sin((x / 0.14 - roll) * Math.PI * 2);
      const at = (i) => -0.21 + i * 0.0175, wave = Array.from({ length: 24 }, (_, i) => [at(i), y(at(i)), at(i + 1), y(at(i + 1)), 0.012]);
      return [...wave, ...[0, 1, 2, 3, 4].map((i) => [i % 2 ? 0.255 : 0.24, -0.6 + 0.045 * i, 0.275, -0.6 + 0.045 * i, 0.008, 0.7])];
    },
    // то же небо, что считает private.holo_moon в базе, но для этой минуты и часов посетителя
    now: (d = new Date()) => {
      const two = (n) => String(n).padStart(2, '0'), day = 864e5, C = Math.PI * 4;
      const moon = (d - Date.UTC(2000, 0, 6, 18, 14)) / day / 29.530588853, sun = d / day + 28.86 / 360 - 0.5;
      const level = Math.round(5 + 5 * (Math.cos(C * (sun - moon)) + 0.46 * Math.cos(C * sun)) / 1.46);
      return { time: [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(':'), moon: [d.getMonth() + 1, Math.round((moon - Math.floor(moon)) * 30) % 30, level].map(two).join(':') };
    },
  };
  window.PomoMarks = api;
})();
