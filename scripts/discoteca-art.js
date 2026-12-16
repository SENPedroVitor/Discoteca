/* Discoteca • mesa de escuta, vista de cima.
 * Os sprites usam a própria grade do canvas. Só a capa do usuário é reamostrada.
 */
'use strict';
const DiscotecaArt = (() => {
  const ink = '#191521', brass = '#e2a358', cream = '#ffdf98';
  const tau = Math.PI * 2;
  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas;
  }

  function pixels(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    function line(x, y, u, v, color, size = 1) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(u-x), Math.abs(v-y))));
      for (let i = 0; i <= steps; i++)
        rect(x + (u-x)*i/steps, y + (v-y)*i/steps, size, size, color);
    }
    function oval(x, y, rx, ry, color) {
      for (let j = -ry; j <= ry; j++) {
        const a = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.15)) ** 2));
        rect(x-a, y+j, a*2+1, 1, color);
      }
    }
    function disk(x, y, r, color) { oval(x, y, r, r, color); }
    function bevel(x, y, w, h, top, face, base) {
      rect(x+2, y, w-4, h, ink); rect(x, y+2, w, h-4, ink);
      rect(x+1, y+1, w-2, h-2, base);
      rect(x+1, y+1, w-3, h-4, top);
      rect(x+2, y+2, w-4, h-5, face);
    }
    // Pequenos tipos de três por cinco, sem depender das fontes do sistema.
    const glyph = {3:'71717', C:'74447', D:'65556', 0:'75557', 1:'26227',
      2:'71747', 4:'55711', 5:'74717', 6:'74757', 7:'71111', 8:'75757', 9:'75717'};
    function print(str, x, y, color) {
      for (const char of str) {
        Array.from(glyph[char]).forEach((row, j) => {
          for (let i = 0; i < 3; i++) if (row & (4 >> i)) rect(x+i, y+j, 1, 1, color);
        });
        x += 4;
      }
    }
    return {ctx, rect, line, oval, disk, bevel, print};
  }

  function desk(p) {
    const {rect, line, oval, disk} = p;
    for (let y = -4; y < 200; y += 25) {
      rect(0, y, 320, 25, '#321f2b');
      rect(0, y+1, 320, 23, y%2 ? '#693932' : '#733d34');
      rect(0, y+1, 320, 1, '#a45538');
      rect(0, y+23, 320, 1, '#502b2b');
      for (let i = 0; i < 17; i++) {
        const x = (i*97 + y*13 + 340) % 340 - 18, v = y + 3 + (i*7 + y + 19)%18;
        rect(x, v, 6 + (i*11)%39, 1, i%4 ? '#60322e' : '#864636');
      }
    }
    // Luz do abajur e sombra fria da janela fora do quadro.
    for (let y = 0; y < 200; y++) {
      for (let i = 0; i < 6; i++) {
        rect(233 + i*20 - Math.floor(y/3), y, 160, 1, '#17183321');
        rect(0, y, Math.max(0, 195-i*23 - Math.floor(y*0.6)), 1, '#ff9f3910');
      }
      for (let x = 199; x < 430; x += 51)
        rect(x - Math.floor(y*0.6), y, 29, 1, '#797adc13');
    }
    // Cabos somem sob o aparelho.
    for (const x of [38, 281]) {
      const end = x < 160 ? 93 : 230;
      line(x, 65, x, 44, ink, 3);
      line(x, 44, end, 7, ink, 3);
      line(end, 7, 155, 7, ink, 3);
    }
    // Abajur plissado, parcialmente fora de campo.
    oval(22, 11, 33, 34, '#53232c55');
    disk(19, 7, 30, '#5a3028');
    disk(19, 6, 29, '#e2813c');
    disk(19, 6, 27, '#ffc66a');
    for (let a = 0; a < 32; a++) {
      const th = a*tau/32;
      line(19, 6, 19+Math.cos(th)*26, 6+Math.sin(th)*26, a%2 ? '#e99344' : '#fff3aa');
    }
    disk(19, 6, 15, '#b75729');
    disk(19, 5, 14, '#ffda7a');
    disk(19, 5, 12, '#87432d');
    disk(19, 5, 10, '#4b2631');
    disk(19, 6, 5, brass); disk(18, 5, 3, '#fff6b7');
    // Pires de cerâmica e café.
    oval(38, 177, 22, 19, '#351e27');
    disk(35, 173, 20, ink); disk(35, 173, 19, '#a95a3f');
    disk(35, 171, 18, '#ffe1a4'); disk(35, 172, 15, '#dda060');
    disk(54, 170, 6, ink); disk(54, 169, 5, cream); disk(54, 169, 3, '#693932');
    disk(36, 172, 14, '#824634'); disk(35, 170, 14, '#fff3c9');
    disk(35, 170, 12, '#ca814e'); disk(35, 171, 11, '#4a252a');
    disk(35, 172, 9, '#291a24'); oval(31, 166, 4, 2, '#96503a');
    rect(28, 166, 4, 1, cream); rect(33, 164, 2, 1, cream);
    // Jiboia: folhas em duas cores com nervuras.
    disk(302, 0, 30, ink); disk(302, 0, 27, '#ad5a49'); disk(302, 0, 23, '#432732');
    for (const [x,y,u,v] of [[302,3,264,21],[288,11,269,34],[297,0,275,-6],
      [302,3,317,32],[298,10,289,44],[302,5,308,26],[302,4,284,21],[301,5,325,-2]]) {
      const len = Math.hypot(u-x, v-y);
      for (let j = 0; j <= len; j++) {
        const f = j/len, a = x+(u-x)*f, b = y+(v-y)*f;
        const w = 8*Math.sin(Math.PI*f)*(1.25-f*0.6);
        const dx = (y-v)*w/len, dy = (u-x)*w/len;
        line(a, b, a+dx, b+dy, '#183337', 2);
        line(a, b, a-dx, b-dy, '#48705a', 2);
      }
      line(x, y, u, v, '#9ca260');
    }
    // É um fone de ouvido, com fio em direção ao móvel.
    line(277, 186, 263, 199, ink, 2); line(263, 199, 241, 199, ink, 2);
    for (let i = 0; i <= 74; i++) {
      const a = Math.PI * (0.93 + i/66);
      const x = 285+Math.cos(a)*23, y = 176+Math.sin(a)*23;
      disk(x, y, 3, ink); disk(x, y-1, 1, '#99605b');
    }
    for (const x of [261, 298]) {
      p.bevel(x, 172, 12, 19, '#bf7861', '#743f41', '#392533');
      p.bevel(x===261 ? x+8 : x-4, 170, 8, 23, '#5c4c58', '#31293a', ink);
      rect(x+3, 176, 4, 9, '#d78c50');
    }
  }

  function speaker(p, x) {
    const {rect, disk, bevel} = p;
    rect(x+4, 57, 45, 85, '#381c2b');
    bevel(x, 51, 46, 87, '#f2ad61', '#9a4e32', '#4c2931');
    bevel(x+3, 54, 40, 79, '#5f3b39', '#30202c', '#2a1924');
    for (let y = 57; y < 129; y += 3)
      for (let i = x+5 + y%2; i < x+41; i += 3) rect(i, y, 1, 1, '#543538');
    for (const [y,r] of [[72,11],[107,18]]) {
      disk(x+23,y,r,ink); disk(x+23,y-1,r-1,'#ad6040');
      disk(x+23,y,r-2,ink); disk(x+23,y,r-4,'#514047');
      disk(x+23,y-1,r-5,'#352e3b'); disk(x+23,y-2,r-7,'#262230');
      disk(x+23,y,Math.floor(r/3),'#100f1d');
      disk(x+22,y-1,Math.floor(r/4),'#483a45');
      rect(x+20,y-3,3,1,'#9e7563');
    }
    rect(x+18, 128, 10, 2, brass);
  }

  function chassis(cd) {
    const canvas = surface(320,200), p = pixels(canvas);
    const {rect, disk, bevel, print} = p;
    desk(p); speaker(p, 10); speaker(p, 264);
    rect(73, 24, 186, 163, '#1e122081');
    rect(79, 178, 22, 8, ink); rect(220,178,22,8,ink);
    bevel(68,15,184,166, ...(cd ? ['#bfc9dc','#75738a','#3c344c'] : ['#ffcb77','#be643b','#6b332b']));
    if (!cd) {
      for (let i = 0; i < 43; i++) {
        rect(71 + (i*29)%136, 18 + (i*47)%156, 4+(i*31)%39, 1, i%2 ? '#ad5136' : '#d98045');
      }
    }
    rect(71,176,177,1,cd ? '#49465f' : '#873d2d');
    bevel(74,21,172,139,cd ? '#dae7ea' : '#ffc67a',cd ? '#969ba9' : '#db9350','#6e4338');
    for (const x of [79,239]) for (const y of [26,153]) {
      disk(x,y,2,'#71403b'); rect(x-1,y-1,2,1,cream);
    }
    disk(145,91,67,ink); disk(145,90,66,'#70433a');
    disk(145,89,65,'#ffe39b'); disk(145,90,64,'#875344'); disk(145,90,63,ink);
    // Régua de ajuste e trava do braço.
    bevel(223,114,14,33,'#f8c57d','#805042','#5b3540');
    rect(229,117,2,24,ink);
    for (let i = 0; i < 6; i++) rect(225,118+i*4,2,1,cream);
    bevel(224,124,12,7,'#fff4bd','#c9af91',ink);
    if (!cd) bevel(217,79,25,8,'#e0aa63','#765057','#5b3642');
    else {
      bevel(219,32,22,62,'#38394f','#232335','#d2d5da');
      for (let i = 0; i < 8; i++) {
        rect(222,38+i*6,16,2,i<4 ? '#7289af' : '#444461');
      }
      rect(224,87,12,2,'#ee8648');
    }
    // Mostrador âmbar da velocidade ou do formato.
    bevel(77,162,22,13,'#693636',ink,'#eb9958');
    print(cd ? 'CD' : '33',84,165,'#ffb34c');
    for (const x of [105,118,131]) bevel(x,163,12,10,'#fff4bc','#deb574','#573232');
    for (const x of [159,182]) bevel(x,163,21,10,'#774331',ink,'#e4914f');
    for (const x of [217,236]) {
      disk(x,168,7,ink); disk(x,167,6,'#684453'); disk(x,166,5,'#efd096');
      rect(x,162,1,4,'#58384a');
    }
    return canvas;
  }

  // Rasteriza os sulcos e a refração uma vez por formato, não por quadro.
  function pressing(cd) {
    const canvas = surface(123,123), {rect} = pixels(canvas);
    const prism = ['#f2ddd9','#ffd899','#faab9e','#eeace5','#b8adf1','#98cff3','#97eee1','#c6eaaa'];
    for (let y = -61; y <= 61; y++) for (let x = -61; x <= 61; x++) {
      const r = Math.hypot(x,y);
      if (r > 61.4) continue;
      const a = (Math.atan2(y,x) + tau - 0.63) % Math.PI;
      const groove = Math.floor(r)%5 === 0 || Math.floor(r) === 56;
      let color;
      if (cd) {
        color = a < 1.15 ? prism[Math.floor(a*7)] : a < 1.85 ? '#c6ccdb' : '#9fadc3';
        if (r > 59 || a < 0.08 || (a > 1 && a < 1.12)) color = '#fff6dd';
        if (r < 26 || r > 56 && r < 57) color = '#80839e';
      } else {
        const band = (a < 0.08 || (a > .19 && a < .39)) ? 2 : a < .64 || a > 3 ? 1 : 0;
        color = (groove ? ['#2b283e','#453e54','#645569'] :
          ['#171626','#262538','#39374e'])[band];
        if (r > 60.2) color = y < -15 ? '#987565' : '#302937';
        if (r < 24 || r > 57 && r < 59) color = '#111322';
      }
      rect(x+61,y+61,1,1,color);
    }
    return canvas;
  }

  function arm(p, progress, loaded) {
    const {line, disk, bevel, rect} = p;
    const x = loaded ? 197-progress*30 : 226;
    const y = loaded ? 111+Math.sin(progress*Math.PI)*3 : 105;
    const tip = x+6;
    line(228,48,tip+7,y-9, '#7d483b', 5);
    line(228,43,tip+5,y-12,ink,5);
    line(229,43,tip+6,y-12,'#ab9386',3);
    line(229,43,tip+6,y-12,'#fff4c5');
    line(tip+5,y-12,x-1,y-1,ink,5);
    line(tip+6,y-12,x,y-1,cream,2);
    bevel(221,26,18,11,'#ffedbb','#7c6871','#352e42');
    disk(229,45,12,ink); disk(229,45,10,'#5c4950'); disk(228,44,8,'#c69466');
    disk(228,44,6,'#ede1ba'); disk(228,44,4,'#695864'); rect(226,43,4,1,'#f6d096');
    line(x+5,y-8,x-3,y,ink,7); line(x+5,y-7,x-2,y,'#c14531',5);
    line(x+5,y-7,x-2,y,'#ff9553',2);
    rect(x-2,y+2,4,2,'#fff2ba');
  }

  function createStage(canvas) {
    const p = pixels(canvas), {ctx, rect, disk, line} = p;
    const frames = new Map();
    return ({cd, playing, loaded, progress, angle, image, tick}) => {
      if (!frames.has(cd)) frames.set(cd, [chassis(cd), pressing(cd)]);
      const [background, disc] = frames.get(cd);
      ctx.drawImage(background,0,0);
      ctx.drawImage(disc,84,29);
      // Faixa luminosa e marca no anel externo permitem ver o giro em capas lisas.
      for (let j = 0; j < 9; j++) {
        const a = angle + j*.022;
        rect(145+Math.cos(a)*58,90+Math.sin(a)*58,2,1,cd ? '#fffdea' : '#908194');
      }
      const r = cd ? 19 : 21;
      disk(145,90,r+1,ink); disk(145,90,r,cream); disk(145,90,r-1,'#ce4c33');
      if (image) {
        // Recorte circular em degraus. A capa original não é modificada.
        ctx.save(); ctx.beginPath();
        for (let j = 1-r; j < r; j++) {
          const w = Math.round(Math.sqrt((r-1)**2 - j*j));
          ctx.rect(145-w,90+j,2*w+1,1);
        }
        ctx.clip(); ctx.translate(145,90); ctx.rotate(angle);
        const side = Math.min(image.naturalWidth,image.naturalHeight);
        ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,
          side,side,-r,-r,2*r,2*r);
        ctx.restore();
      } else {
        disk(145,86,10,'#ffcf6d');
        for (let i = 0; i < 4; i++) rect(132,86+i*3,26,1,'#ce4c33');
        for (let i = 0; i < 4; i++) rect(133+i*2,98+i*2,25-i*4,1,'#812839');
        line(134,82,136,80,ink); line(136,80,138,82,ink); line(138,82,141,79,ink);
      }
      if (cd) { disk(145,90,10,'#d9eff1'); disk(145,90,8,'#8492b3'); }
      disk(145,90,cd ? 6 : 3,ink); disk(145,89,2,cream); rect(144,88,2,1,'#fff9e3');
      if (!cd) arm(p, progress, loaded);
      rect(108,165,5,2,playing ? '#fc502c' : '#985038');
      for (const x of [159,182]) {
        const n = playing ? 3+Math.round(2*Math.sin((tick+x)*1.7)) : 0;
        for (let i = 0; i < 6; i++)
          rect(x+2+i*3,165,2,4,i < n ? (i === 4 ? '#ef6a3a' : '#ffcf56') : '#49323b');
      }
      for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) {
        const a = (tick*.55 + i*2 + j*.6);
        rect(29+i*9+Math.round(Math.cos(a)*1.7),159-j,2,1,j<5 ? '#ffe4ab99' : '#ffe4ab55');
      }
    };
  }

  // Três paisagens para as capas que não foram fornecidas pelo usuário.
  function cover(seed, variant) {
    const canvas = surface(64,64), {rect, line, disk} = pixels(canvas);
    const [sky,haze,sun,hill,front] = [
      ['#292947','#6f7194','#ffe3a4','#434665','#181b34'],
      ['#873d51','#e3694c','#ffda79','#973952','#3b1c39'],
      ['#18364b','#468284','#ffe596','#24576a','#101f34']
    ][variant];
    rect(0,0,64,64,sky); rect(0,23,64,41,haze);
    for (let i = 0; i < 23; i++) rect((i*13+seed)%64,(i*7+seed)%20,1,1,haze);
    const mx = 17+seed%30;
    disk(mx,23,12,sun);
    if (variant === 2) disk(mx-4,19,11,sky);
    for (let i = 0; i < 4; i++) rect(mx-13,24+i*3,27,1,haze);
    for (let x = 0; x < 64; x++) {
      const y = Math.round(34+Math.sin(x*.13+seed)*4+Math.sin(x*.04)*3);
      rect(x,y,1,64-y,hill);
    }
    for (let i = 0; i < 11; i++) {
      const x = i*6, y = 33 + (i*13+seed)%19;
      rect(x,y,7,64-y,front);
      for (let j = 0; j < 3; j++) if ((i+j)%3) rect(x+1,y+3+j*4,2,2,j ? hill : sun);
    }
    if (variant === 0) for (let i = 0; i < 31; i++) {
      const x = (i*11+seed)%64, y = i*17%61;
      line(x,y,x-1,y+3,'#becded70');
    }
    rect(4,4,8,2,sun); rect(4,7,5,1,sun);
    return canvas;
  }
  return {createStage,cover};
})();
