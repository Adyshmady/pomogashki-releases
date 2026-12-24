/* Голограмма подлинности: фольга с логотипом, которая переливается от наклона, как знак на купюре евро.
   Наклон задаёт мышка или палец, а без них — прокрутка страницы. Слои лежат на разной глубине и едут друг относительно друга. Три картинки в одной: прямо логотип, наклон вправо — галочка, наклон влево — лапка.
   Разметка: <div class="holo" data-text="НАДПИСЬ ПО КРУГУ"><span>✓</span></div>, с data-live детали идут в реальном времени. Без WebGL остаётся обычная печать с галочкой. */
'use strict';
(() => {
  const ROOT = (window.SITE && window.SITE.root) || './';
  const V = `?v=${(window.SITE && window.SITE.v) || ''}`;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEX = 1024;

  const VERT = 'attribute vec2 p; varying vec2 q; void main(){ q = p; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
precision highp float;
varying vec2 q;
uniform vec2 tilt;       // наклон, -1..1
uniform float px;        // размер пикселя в координатах печати
uniform sampler2D logo;  // цветной логотип
uniform sampler2D marks; // r: галочка, g: надпись по кругу, b: лапка
uniform sampler2D secret; // мелкие детали
uniform float teeth;     // число зубчиков
uniform float grain;     // зерно фольги; в письмах выключено, чтобы GIF был лёгким

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// радуга дифракционной решётки: один проход спектра, по краям серебро
vec3 spectrum(float x){
  x = fract(x);
  vec3 c = exp(-pow((vec3(x) - vec3(.72, .5, .28)) / vec3(.15, .14, .13), vec3(2.)));
  c.r += .55 * exp(-pow((x - .14) / .08, 2.));
  return c;
}
vec3 foil(float phase, float power){
  vec3 silver = vec3(.86, .86, .93);
  return mix(silver, silver * .62 + spectrum(phase) * .62, power);
}
vec4 pic(sampler2D t, vec2 p){
  vec2 u = p * .5 + .5;
  if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec4(0.);
  return texture2D(t, u);
}
void main(){
  float r = length(q), a = atan(q.y, q.x);
  float edge = .965 + .022 * cos(a * teeth);
  float shape = 1. - smoothstep(edge - px, edge + px, r);
  if (shape <= 0.) { gl_FragColor = vec4(0.); return; }

  vec2 light = tilt + vec2(.16, .22);
  float toLight = cos(a - atan(light.y, light.x));
  float amp = length(light);

  // дальний слой: волны и лучи уезжают вглубь, картинка впереди едет им навстречу
  vec2 back = q - tilt * .15;
  float br = length(back), ba = atan(back.y, back.x);
  // середина: кольца, которые разбегаются от наклона
  float rings = br * 1.7 - dot(tilt, vec2(.9, .7)) + dot(q, light) * .55;
  float fine = .5 + .5 * sin(br * 150. + 5. * sin(ba * 12. + tilt.x * 3.));
  vec3 col = foil(rings, .62);
  col *= mix(1., .86 + .2 * fine, smoothstep(.03, .012, px));

  // веер лучей: загораются те, что смотрят на свет
  float fan = .5 + .5 * cos(ba * 20. + tilt.x * 5. - tilt.y * 5.);
  col += .22 * smoothstep(.55, 1., fan) * smoothstep(.2, .75, r) * (.35 + .65 * max(toLight, 0.));

  // ободок с надписью: своя решётка, цвет бежит по кругу
  float rim = smoothstep(.745 - px, .745 + px, r);
  vec3 rimCol = foil(a / 6.28318 * 2. + dot(tilt, vec2(1.1, -.8)) + r * .6, .72) * (.86 + .24 * toLight * min(amp, 1.));
  col = mix(col, rimCol, rim);
  float line = 1. - smoothstep(.006, .006 + px * 1.5, abs(r - .745));
  col = mix(col, vec3(.17, .12, .25), line * .75);
  float word = pic(marks, q).g; // ободок неподвижен: от него видно, как едут остальные слои
  col = mix(col, vec3(.17, .12, .25), word * .88);

  vec4 sc = pic(secret, q);
  col = mix(col, vec3(.17, .12, .25), max(sc.g * .55, sc.b * .8));

  // три картинки живут на разной глубине и сменяются полосками, как на переливной открытке
  float strip = .09 * sin(q.x * 70.);
  float right = smoothstep(.42, .56, tilt.x + strip), left = smoothstep(.42, .56, -tilt.x + strip);
  float swap = max(right, left);
  vec2 lp = (q + tilt * .06) / .66;
  vec4 lg = pic(logo, lp);
  vec3 inkless = lg.rgb / max(lg.a, .001);
  float luma = dot(inkless, vec3(.3, .59, .11));
  vec3 shine = foil(dot(q, vec2(.8, -.6)) * .9 + dot(tilt, vec2(1.3, 1.1)) + .35, .8);
  vec3 lcol = mix(inkless, inkless * (.55 + .75 * shine) + shine * .16, smoothstep(.14, .4, luma));
  float halo = 0.;
  for (int i = 0; i < 8; i++) { float k = float(i) * .7854; halo = max(halo, pic(logo, lp + vec2(cos(k), sin(k)) * .045).a); }
  // тень между картинкой и фоном: чем сильнее наклон, тем дальше она отходит
  float shade = pic(logo, (q - tilt * .06 + vec2(0., .035)) / .68).a * (1. - swap);
  col *= 1. - .34 * shade * (1. - rim);
  col = mix(col, vec3(.97, .96, 1.), halo * .8 * (1. - swap));
  col = mix(col, lcol, lg.a * (1. - swap));

  vec4 mk = pic(marks, q + tilt * .06), ms = pic(marks, q - tilt * .05 + vec2(0., .03));
  float ck = max(mk.r * right, mk.b * left);
  col *= 1. - .34 * max(ms.r * right, ms.b * left) * (1. - rim);
  col = mix(col, col * .5 + spectrum(dot(q, vec2(.5, .8)) - tilt.y + .1) * .7, .45 * swap * (1. - rim));
  col = mix(col, vec3(.17, .12, .25), pic(secret, q + tilt * .06).r * right * .42);
  col = mix(col, vec3(.17, .12, .25), ck);

  // блик от лампы и зерно фольги
  float glare = exp(-pow((dot(q, normalize(vec2(.8, .6))) - tilt.x * 1.1 - tilt.y * .8 + .55) / .13, 2.));
  col += glare * .3;
  col += (hash(floor(q / .012)) - .5) * .05 * grain;
  float rimLine = smoothstep(edge - .03 - px, edge - .03 + px, r);
  col = mix(col, vec3(.17, .12, .25), rimLine);
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.) * shape;
}`;

  function marksCanvas(text) {
    const c = document.createElement('canvas'); c.width = c.height = TEX;
    const g = c.getContext('2d'), m = TEX / 2;
    g.fillStyle = '#000'; g.fillRect(0, 0, TEX, TEX);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#f00'; g.lineWidth = 74; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(m - 165, m + 10); g.lineTo(m - 45, m + 130); g.lineTo(m + 175, m - 140); g.stroke();
    g.fillStyle = '#00f'; // лапка: подушечка и четыре пальца
    const pad = new Path2D('M0 -20 C58 -20 128 62 128 118 C128 168 76 172 0 152 C-76 172 -128 168 -128 118 C-128 62 -58 -20 0 -20 Z');
    g.save(); g.translate(m, m); g.fill(pad);
    for (const [x, y, turn] of [[-142, -14, -.45], [-56, -112, -.12], [56, -112, .12], [142, -14, .45]]) { g.beginPath(); g.ellipse(x, y, 42, 60, turn, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // надпись по кругу: подгоняем размер, чтобы она замкнулась ровно
    const R = m * 0.842, round = Math.PI * 2 * R;
    const font = (s) => `900 ${s}px "Unbounded", "Onest", sans-serif`;
    let size = 74; g.font = font(size);
    let n = Math.max(1, Math.round(round / (g.measureText(text).width * 1.06)));
    const line = text.repeat(n), wide = [...line].reduce((s, ch) => s + g.measureText(ch).width, 0);
    if (wide * 1.04 > round) { size *= round / (wide * 1.04); g.font = font(size); }
    const chars = [...line], w = chars.map((ch) => g.measureText(ch).width);
    const gap = (round - w.reduce((s, x) => s + x, 0)) / chars.length;
    g.fillStyle = '#0f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let at = -Math.PI / 2 - (text.length ? w.slice(0, text.length).reduce((s, x) => s + x + gap, 0) / 2 / R : 0);
    chars.forEach((ch, i) => {
      const step = (w[i] + gap) / R; at += step / 2;
      g.save(); g.translate(m + Math.cos(at) * R, m + Math.sin(at) * R); g.rotate(at + Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
      at += step / 2;
    });
    return c;
  }

  // мелкие детали: r — под галочкой, g — микротекст, b — по кругу
  function secretCanvas(text, dial, time, moon, roll, swell, c = document.createElement('canvas'), foil) {
    c.width = c.height = TEX;
    const g = c.getContext('2d'), m = TEX / 2, M = window.PomoMarks;
    g.fillStyle = '#000'; g.fillRect(0, 0, TEX, TEX);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const draw = (list, color) => list.forEach(([x0, y0, x1, y1, w, k = 1]) => {
      g.globalAlpha = k; g.strokeStyle = color; g.lineWidth = w * m;
      g.beginPath(); g.moveTo(m + x0 * m, m - y0 * m); g.lineTo(m + x1 * m + 0.01, m - y1 * m); g.stroke();
    });
    if (M) { draw(M.dial(dial), '#00f'); draw([...M.hands(time), ...M.tide(moon, roll, swell)], '#f00'); g.globalAlpha = 1; }
    const l = M && M.moon(moon);
    if (l) {
      g.fillStyle = g.strokeStyle = '#f00'; g.lineWidth = 0.009 * m;
      g.beginPath(); l.dark.forEach(([x, y]) => g.lineTo(m + x * m, m - y * m)); g.fill();
      g.beginPath(); g.arc(m + l.x * m, m - l.y * m, l.r * m, 0, Math.PI * 2); g.stroke();
    }
    if (foil) { g.drawImage(foil, 0, 0); return c; } // микротекст не меняется: берём готовый
    const R = m * 0.727, word = text.replace(/\s/g, ''), n = Math.floor(Math.PI * 2 * R / (word.length * 12)), chars = [...word.repeat(n)];
    g.fillStyle = '#0f0'; g.font = '800 13px "Onest", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wrong = Math.round(chars.length * 0.62);
    chars.forEach((ch, i) => {
      const a = -Math.PI / 2 + i / chars.length * Math.PI * 2;
      g.save(); g.translate(m + Math.cos(a) * R, m + Math.sin(a) * R); g.rotate(a + Math.PI / 2 + (i === wrong ? Math.PI : 0)); g.fillText(ch, 0, 0); g.restore();
    });
    return c;
  }

  function logoCanvas(img) {
    const c = document.createElement('canvas'); c.width = c.height = TEX;
    c.getContext('2d').drawImage(img, 0, 0, TEX, TEX);
    return c;
  }

  function build(el, img) {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('holo', gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // data-live: часы, Луна и море идут сами; точки по кругу и микротекст остаются прежними
    const M = window.PomoMarks, live = 'live' in el.dataset && M, d = el.dataset;
    const fixed = live ? secretCanvas(d.text || '', d.dial, '', '') : null, moving = document.createElement('canvas');
    const secret = () => {
      if (!live) return secretCanvas(d.text || '', d.dial, d.time, d.moon);
      const now = new Date(), s = RM ? 0 : (performance.now() / 1000), sky = M.now(now);
      return secretCanvas('', '', sky.time, sky.moon, (s / 5) % 1, 0.12 * Math.sin(s / 8 * Math.PI * 2), moving, fixed);
    };
    [['logo', logoCanvas(img)], ['marks', marksCanvas(el.dataset.text || '')], ['secret', secret()]].forEach(([name, src], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(prog, name), i);
    });
    const uTilt = gl.getUniformLocation(prog, 'tilt'), uPx = gl.getUniformLocation(prog, 'px');
    gl.uniform1f(gl.getUniformLocation(prog, 'teeth'), Number(el.dataset.teeth) || 40);
    gl.uniform1f(gl.getUniformLocation(prog, 'grain'), 'still' in el.dataset ? 0 : 1);

    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, held = false, last = 0;
    function draw() {
      const size = Math.round(el.clientWidth * Math.min(3, devicePixelRatio || 1));
      if (!size) return;
      if (cv.width !== size) { cv.width = cv.height = size; gl.viewport(0, 0, size, size); }
      gl.uniform2f(uTilt, x, y); gl.uniform1f(uPx, 2 / size);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!RM) cv.style.transform = `perspective(520px) rotateY(${(x * 20).toFixed(2)}deg) rotateX(${(y * 20).toFixed(2)}deg)`;
    }
    // data-still: кадрами управляет сборщик GIF для писем (tools/mail/holo-gif.py)
    if ('still' in el.dataset) {
      el.append(cv); el.classList.add('on');
      el.holoDraw = (nx, ny) => { x = nx; y = ny; draw(); return cv; };
      return;
    }
    // живые детали видны только под галочкой: обновляем их, лишь пока она повёрнута к зрителю и печать на экране
    let pulse = 0;
    function beat() {
      pulse = 0;
      if (!el.isConnected || !el.classList.contains('on') || Math.max(x, tx) < 0.3) return;
      const b = el.getBoundingClientRect();
      if (!document.hidden && b.bottom > 0 && b.top < innerHeight) {
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, secret()); gl.generateMipmap(gl.TEXTURE_2D);
        if (!raf) draw();
      }
      pulse = setTimeout(beat, RM ? 1000 : 80);
    }
    // рисуем, только пока наклон меняется: в покое видеокарта свободна
    function tick(now) {
      const k = 1 - Math.exp(-Math.min(50, now - last || 16) / 90); last = now;
      x += (tx - x) * k; y += (ty - y) * k;
      const done = Math.abs(tx - x) + Math.abs(ty - y) < 0.002;
      if (done) { x = tx; y = ty; }
      draw();
      raf = done ? 0 : requestAnimationFrame(tick);
    }
    const lean = (nx, ny) => {
      tx = Math.max(-1, Math.min(1, nx)); ty = Math.max(-1, Math.min(1, ny));
      if (live && !pulse && tx > 0.3) beat();
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };

    const touch = matchMedia('(hover: none)').matches;
    const rest = () => { if (RM) lean(0, 0); else onScroll(); };
    const follow = (e) => {
      const b = el.getBoundingClientRect();
      held = true;
      lean((e.clientX - b.left - b.width / 2) / (b.width / 2), -(e.clientY - b.top - b.height / 2) / (b.height / 2));
    };
    el.addEventListener('pointerdown', follow);
    el.addEventListener('pointermove', follow);
    for (const ev of ['pointerleave', 'pointercancel']) el.addEventListener(ev, () => { held = false; rest(); });

    // прокрутка тоже наклоняет фольгу: на телефоне меняются и картинки, на компьютере цвета и слои (картинки меняет мышка)
    function onScroll() {
      if (held) return;
      const b = el.getBoundingClientRect(), h = innerHeight;
      if (b.bottom < 0 || b.top > h) return;
      const s = ((b.top + b.height / 2) / h - 0.5) * 2;
      lean(-s * (touch ? 1.1 : 0.35), s * 0.65);
    }
    if (!RM) addEventListener('scroll', onScroll, { passive: true });

    cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); el.classList.remove('on'); cv.remove(); });
    addEventListener('resize', draw);
    el.append(cv); el.classList.add('on');
    draw(); rest();
  }

  const start = (el) => {
    const img = new Image();
    img.onload = () => Promise.all(document.fonts ? ['900 40px "Unbounded"', '800 13px "Onest"'].map((f) => document.fonts.load(f, el.dataset.text)) : []).catch(() => {}).then(() => build(el, img));
    img.src = `${ROOT}logo.svg${V}`;
  };
  window.PomoHolo = { start }; // для голограмм, которые появляются на странице позже
  const list = [...document.querySelectorAll('.holo')];
  if (!list.length) return;
  if (!('IntersectionObserver' in window)) return list.forEach(start);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } }), { rootMargin: '400px' });
  list.forEach((el) => io.observe(el));
})();
