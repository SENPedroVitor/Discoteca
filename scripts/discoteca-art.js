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


  // Parallel projection with an eye above and to the right of the front fascia.
  // x is cabinet width, y is depth towards the listener, z is height off the table.
  const project = (x,y,z=0) => [87+x-.40*y, 91+.155*x+.54*y-z];
  function poly(p,points,color) {
    const lo=Math.floor(Math.min(...points.map(v=>v[1]))), hi=Math.ceil(Math.max(...points.map(v=>v[1])));
    for(let y=lo;y<hi;y++){
      const xs=[];
      for(let i=0;i<points.length;i++){
        const [x0,y0]=points[i], [x1,y1]=points[(i+1)%points.length];
        if((y0<=y+.5&&y1>y+.5)||(y1<=y+.5&&y0>y+.5))xs.push(x0+(x1-x0)*(y+.5-y0)/(y1-y0));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2){const a=Math.round(xs[i]),b=Math.round(xs[i+1]);if(b>a)p.rect(a,y,b-a,1,color);}
    }
  }
  function plane(p,x,y,w,d,z,color){
    poly(p,[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([u,v])=>project(u,v,z)),color);
  }
  function face(p,x,y,w,top,h,color){
    poly(p,[project(x,y,top),project(x+w,y,top),project(x+w,y,top-h),project(x,y,top-h)],color);
  }
  function side(p,x,y,d,top,h,color){
    poly(p,[project(x,y,top),project(x,y+d,top),project(x,y+d,top-h),project(x,y,top-h)],color);
  }
  function box(p,x,y,w,d,z,h,colors){
    side(p,x+w,y,d,z,h,colors[2]);
    face(p,x,y+d,w,z,h,colors[1]);
    plane(p,x,y,w,d,z,colors[0]);
  }
  function circle(p,x,y,r,z,color){
    poly(p,Array.from({length:72},(_,i)=>project(x+Math.cos(i*tau/72)*r,y+Math.sin(i*tau/72)*r,z)),color);
  }
  function ray(p,x,y,r,z,start,end,color){
    poly(p,[project(x,y,z),...Array.from({length:13},(_,i)=>{
      const a=start+(end-start)*i/12;return project(x+r*Math.cos(a),y+r*Math.sin(a),z);
    })],color);
  }
  function background(p){
    const {rect,line,disk,oval,bevel}=p;
    rect(0,0,320,200,'#241e2e');
    for(let y=2;y<100;y+=14){
      rect(0,y,320,13,y%3?'#3a2934':'#412e35');
      rect(0,y+12,320,1,'#4a323b');
    }
    // Janela fria, vista ao fundo; moldura grossa e luzes distantes.
    bevel(214,5,91,70,'#886250','#201f36','#120f23');
    rect(221,11,77,55,'#272f4e');rect(223,31,73,33,'#353b62');
    disk(278,24,8,'#c7cee0');disk(282,21,8,'#272f4e');
    for(let i=0;i<18;i++){
      const x=223+i*4,y=50+(i*7)%11;
      rect(x,y,4,17,'#161b36');
      if(i%3===0) rect(x+1,y+2,1,1,'#ba886e');
    }
    rect(256,11,3,55,'#18192c');rect(221,41,77,2,'#1d1c31');
    rect(214,67,92,3,'#a16d52');rect(213,70,95,4,'#281e2d');
    // Bancada: veios correm no mesmo eixo do aparelho, não como fundo plano.
    rect(0,80,320,120,'#683c36');
    for(let y=-16;y<220;y+=21){
      line(-14,y+67,332,y+121,'#3c2631',2);
      line(-14,y+69,332,y+123,'#91523b');
      for(let i=0;i<18;i++){
        const x=(i*67+y*13+800)%330,h=y+71+i%15+x*.155;
        line(x,h,x+9+i%21,h+2,'#5b3232');
      }
    }
    for(let y=80;y<200;y++){
      rect(0,y,Math.max(0,224-Math.floor((y-80)*.53)),1,'#ff9a2713');
      rect(250-(y-80)/4,y,180,1,'#24204050');
    }
    // Abajur, cúpula plissada e haste de latão.
    oval(34,113,23,9,'#352533');oval(31,110,20,8,'#6a3e38');oval(31,108,18,7,'#b56f40');
    oval(31,106,15,6,'#e6a458');rect(28,40,6,65,'#67372f');rect(29,40,2,65,'#e3af5e');
    poly(p,[[10,13],[44,13],[59,46],[2,46]],'#f2ad58');
    for(let i=0;i<8;i++)line(12+i*4,14,3+i*7,45,i%2?'#ec8b42':'#ffe098',2);
    oval(30,46,28,6,'#8e4536');oval(30,44,27,5,'#ffd37b');oval(30,45,22,3,'#ba5e36');
    rect(9,13,37,2,'#ffe5a2');rect(10,12,35,1,'#b76a42');
  }

  function speaker(p,x,y,w,d,z){
    const {rect,oval,disk}=p;
    box(p,x+3,y+2,w,d,1,1,['#422a31','#422a31','#422a31']);
    box(p,x,y,w,d,z,z,['#c17a4f','#845041','#49303b']);
    face(p,x+2,y+d,w-4,z-2,z-6,'#c28059');
    face(p,x+4,y+d,w-8,z-3,z-8,'#332737');
    const [cx,cy]=project(x+w/2,y+d,z);
    for(let j=5;j<z-8;j+=3)for(let i=-10;i<11;i+=3)rect(cx+i,cy+j,1,1,'#62444a');
    for(const [v,r] of [[11,5],[25,10]]){
      disk(cx,cy+v,r,ink);disk(cx,cy+v-1,r-1,'#9b6654');
      disk(cx,cy+v,r-2,'#483a49');disk(cx,cy+v,r-4,'#211e30');
      disk(cx-1,cy+v-1,Math.max(1,r-7),'#594958');
    }
    rect(cx-4,cy+z-6,8,2,'#d59b68');
  }

  function chassis(cd){
    const canvas=surface(320,200),p=pixels(canvas);
    const {rect,oval,disk,line}=p;
    background(p);
    speaker(p,3,53,33,22,44); speaker(p,219,60,32,24,48);
    plane(p,11,7,204,138,0,'#2d1b296e');
    box(p,18,12,190,124,4,6,['#342631','#1f1725','#191321']);
    box(p,11,7,202,126,26,24,cd?['#a4a6bb','#626479','#414156']:['#d09356','#8c4a34','#57333b']);
    plane(p,13,9,198,121,27,cd?'#ccd0d9':'#fac274');
    plane(p,16,11,192,115,28,cd?'#9497ad':'#d99d5d');
    for(let i=0;i<24;i++)
      plane(p,18+(i*41)%155,14+(i*23)%105,9+i%18,1,29,cd?'#adadc1':i%2?'#c8874e':'#e8ac65');
    face(p,13,133,198,24,2,cd?'#c6cbd6':'#d28555');
    face(p,13,133,198,5,2,'#3d2731');
    side(p,213,8,123,23,2,cd?'#989ab0':'#965539');
    // Parafusos levantados no topo.
    for(let x of [23,200])for(let y of [18,118]){
      circle(p,x,y,3,30,'#70413b');circle(p,x-1,y-1,1.5,30,'#ffdf98');
    }
    const [dx,dy]=project(95,67,30);
    circle(p,95,67,60,29,'#61383a');circle(p,95,67,58,30,'#ffde90');circle(p,95,67,55,30,ink);
    for(const x of [178,195]){
      plane(p,x,76,11,35,30,'#86594d');plane(p,x+3,79,4,29,31,'#402c37');
      plane(p,x+1,91,9,6,32,'#f8d09c');
    }
    for(const x of [153,170,187]) face(p,x,133,10,20,11,'#402c36');
    for(const x of [158,175,192]){const [u,v]=project(x,133,15);disk(u,v,5,'#322331');disk(u,v-1,4,'#f5cc90');rect(u,v-5,1,4,'#73504c');}

    // Café na frente e à esquerda, com pires e asa à vista.
    oval(32,171,24,9,'#3c2731');oval(29,169,21,8,'#a76446');oval(29,167,20,7,'#ffd693');
    oval(47,155,8,6,'#efba7e');oval(47,155,5,3,'#623839');
    poly(p,[[13,151],[43,151],[40,164],[36,168],[22,169],[17,164]],'#db965d');
    rect(17,155,7,8,'#f2b978');oval(28,150,16,7,'#ffe7a7');oval(28,150,13,5,'#69362e');
    oval(29,151,11,4,'#321f2c');rect(22,149,8,1,'#b77850');
    return canvas;
  }

  function createStage(canvas){
    const p=pixels(canvas),{ctx,rect,line,disk,print}=p;
    const cache=new Map();
    const x=95,y=67,z=31;
    function base(cd){
      const b=surface(320,200), q=pixels(b),pal=cd?
        ['#4b475f','#e4e5e4','#adbcd0','#c7ccde','#9fadc3']:
        ['#171421','#6f5460','#201f31','#353046','#232234'];
      circle(q,x,y,55,z-1,pal[0]);circle(q,x,y,53,z,pal[1]);circle(q,x,y,52,z,pal[2]);
      for(let r=50;r>=24;r-=4){circle(q,x,y,r,z,pal[3]);circle(q,x,y,r-1.2,z,pal[4]);}
      return b;
    }
    return ({cd,playing,loaded,progress,angle,image,tick})=>{
      if(!cache.has(cd))cache.set(cd,[chassis(cd),base(cd)]);
      const [room,plate]=cache.get(cd);
      ctx.drawImage(room,0,0);ctx.drawImage(plate,0,0);
      const prism=['#ab8cc6','#b3a0dc','#b0bdea','#a0d4df','#bee5cf','#f4e3ab','#f1c9ae'];
      if(cd) for(let j=0;j<prism.length;j++)
        for(const a of [angle,angle+Math.PI])ray(p,x,y,50,z,a+j*.12,a+(j+1)*.12,prism[j]+'c8');
      else for(const a of [-.2,Math.PI-.2]) {
        ray(p,x,y,51,z,a,a+.29,'#95869b28');ray(p,x,y,51,z,a+.31,a+.39,'#c0a6a631');
      }
      const u=x+Math.cos(angle)*44,v=y+Math.sin(angle)*44;
      const [mx,my]=project(u,v,z);
      rect(mx,my,2,1,cd?'#f7fff0':'#a08ea1');
      circle(p,x,y,19,z,'#12101b');circle(p,x,y,18,z,'#f2c988');circle(p,x,y,17,z,cd?'#61728b':'#bd422e');
      const [cx,cy]=project(x,y,z);
      const label = (image || idleLabel);
      if(label){
        ctx.save();
        ctx.setTransform(1,.155,-.4,.54,cx,cy);
        ctx.beginPath();ctx.arc(0,0,16,0,tau);ctx.clip();
        ctx.rotate(angle);
        const w=label.naturalWidth||label.width, h=label.naturalHeight||label.height;
        const s=Math.min(w,h);
        ctx.drawImage(label,(w-s)/2,(h-s)/2,s,s,-17,-17,34,34);
        ctx.restore();
      }
      if(cd)circle(p,x,y,6,z,'#ccd8e8');
      disk(cx,cy,3,ink);rect(cx-1,cy-2,2,2,'#ffebae');
      if(!cd){
        const [px,py]=project(183,24,38);
        const [ax,ay]=loaded?project(135-progress*22,82-progress*5,35):project(178,102,37);
        const elbow=ax+12;
        line(px,py,elbow,ay-4,'#75463e',4);
        line(px,py-2,elbow,ay-7,ink,5);line(px+1,py-3,elbow+1,ay-8,'#ffe6af',2);
        line(elbow,ay-7,ax,ay,ink,5);line(elbow,ay-6,ax+1,ay-1,'#e4bb82',2);
        ovalPin(p,px,py);
        line(ax+4,ay-3,ax-2,ay,ink,5);line(ax+4,ay-3,ax-2,ay,'#f39a55',2);
        rect(ax,ay+2,2,2,'#ffe8a8');
      }
      const [lx,ly]=project(25,133,21);
      face(p,20,133,21,21,11,'#211b29');print(cd?'CD':'33',lx,ly+3,playing?'#ffd27b':'#ae7750');
      for(let i=0;i<12;i++){
        const [a,b]=project(58+i*5,133,19);
        const lit = playing && (i%6)<3+Math.round(2*Math.sin(tick*.95+Math.floor(i/6)));
        rect(a,b,3,5,lit?(i%6===4?'#f68442':'#f5c265'):'#573037');
      }
      for(let i=0;i<3;i++)for(let j=0;j<9;j++)
        rect(21+i*6+Math.round(2*Math.sin(tick*.38+i+j*.4)),143-j,2,1,j<4?'#ffe6b2aa':'#ffe6b244');
    };
  }
  function ovalPin(p,x,y){
    p.oval(x,y,10,6,ink);p.oval(x,y-2,8,5,'#ad785b');
    p.oval(x,y-3,6,4,'#f3cf91');p.oval(x,y-3,4,2,'#726070');
    p.rect(x-2,y-4,3,1,'#ffe5a1');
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
  const idleLabel = cover(15,1);
  return {createStage,cover};
})();
