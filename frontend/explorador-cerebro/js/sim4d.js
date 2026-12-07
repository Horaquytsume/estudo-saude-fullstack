/* Esquema 4D (3D + tempo): batimento, fluxo e atividade neural */
(function(){
const R=window.REGIONS,SC=window.SCENARIOS,DUR=8;
const cv=document.getElementById('brain4d'),ctx=cv.getContext('2d'),ec=document.getElementById('ecg'),ex=ec.getContext('2d');
const $=id=>document.getElementById(id);
const slider=$('timeSlider'),playB=$('play'),sel=$('scenario'),spd=$('speed'),bpm=$('bpm');
const paths={};Object.keys(R).forEach(k=>paths[k]=new Path2D(R[k].path));
const ART=['M495 560 C492 520 490 470 490 420','M490 420 C500 340 540 280 600 230 C620 215 640 205 662 218','M488 412 C470 330 440 250 420 160 C415 130 402 110 386 100','M490 412 C440 395 380 390 322 402','M482 420 C400 400 300 330 232 272 C200 246 172 230 150 214','M495 452 C450 472 400 478 340 456','M522 430 C545 405 565 385 585 372'].map(s=>new Path2D(s));
const VEN=['M250 112 C340 92 430 94 495 112','M600 232 C565 180 525 140 495 112','M232 272 C242 200 250 150 250 112','M420 200 C422 150 412 120 400 96','M250 112 C180 200 170 330 262 396 C320 430 420 440 487 445','M487 445 C500 485 520 525 542 575','M586 372 C560 395 540 420 528 446'].map(s=>new Path2D(s));
let t=0,playing=!window.matchMedia('(prefers-reduced-motion: reduce)').matches,selected='',last=0,hover='';
Object.keys(SC).forEach(k=>{const o=document.createElement('option');o.value=k;o.textContent=SC[k].name;sel.appendChild(o)});
sel.value='visao';
function setPlay(p){playing=p;playB.textContent=p?'Pausar':'Retomar';playB.setAttribute('aria-pressed',String(p))}
setPlay(playing);
playB.onclick=()=>setPlay(!playing);
slider.oninput=()=>{t=Number(slider.value);setPlay(false)};
bpm.oninput=()=>{$('bpmV').textContent=bpm.value};
sel.onchange=()=>{t=0;draw()};
function act(k,tt){
 const s=SC[sel.value];const base=k==='tronco'?.25:.1;
 if(s.act)return s.act[k];
 let v=base;const n=s.seq.length;
 s.seq.forEach((r,i)=>{if(r===k){const c=(i+.5)*DUR/n,w=DUR/n*.5;let d=Math.abs(tt-c);v=Math.max(v,base+(1-base)*Math.exp(-(d/w)*(d/w)))}});
 return Math.min(1,v)}
function beat(tt){const per=60/Number(bpm.value),ph=(tt/per)%1,p2=(ph-.2+1)%1,sys=p2<.35;
 return {ph,per,sys,pulse:sys?Math.sin(Math.PI*p2/.35):0,beats:tt/per}}
function g(x,c,w,a){return a*Math.exp(-((x-c)/w)*((x-c)/w))}
function ecgV(ph){return g(ph,.1,.025,.12)+g(ph,.17,.008,-.12)+g(ph,.2,.01,1)+g(ph,.235,.009,-.22)+g(ph,.42,.04,.28)}
function fit(c){const d=Math.min(window.devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}return d}
function draw(){
 const d=fit(cv),W=cv.width,H=cv.height,k=Math.min(W/900,H/610);
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
 const b=beat(t);
 ctx.setTransform(k,0,0,k,(W-900*k)/2,(H-610*k)/2);
 const sc=1+.008*b.pulse;ctx.translate(450,305);ctx.scale(sc,sc);ctx.translate(-450,-305);
 ctx.lineJoin='round';ctx.lineCap='round';
 const order=['tronco','cerebelo','occipital','parietal','frontal','temporal'];
 let best='',bv=-1;
 order.forEach(key=>{const r=R[key],a=act(key,t);if(a>bv){bv=a;best=key}
  ctx.fillStyle=r.color;ctx.globalAlpha=.42;ctx.fill(paths[key]);
  ctx.globalAlpha=Math.min(.85,a*.85);ctx.fillStyle='#ffc857';ctx.fill(paths[key]);ctx.globalAlpha=1;
  const on=key===selected;ctx.lineWidth=on?5:2.5;ctx.strokeStyle=on?'#f2cd8a':(key===hover?'#cfd8e0':'#5d3f3c');ctx.stroke(paths[key])});
 /* sulcos decorativos */
 ctx.globalAlpha=.25;ctx.strokeStyle='#e8b4a6';ctx.lineWidth=2;
 ['M255 121 C249 143 265 150 255 171 C245 193 250 204 236 214','M326 104 C315 126 333 142 323 162','M436 108 C424 126 442 143 431 162','M519 139 C539 151 548 145 560 163','M500 219 C518 212 532 231 550 223 C572 214 585 233 602 230','M278 331 C300 319 313 337 333 324 C349 313 367 332 384 322','M333 400 C354 390 365 403 383 394 C402 385 412 400 429 391'].forEach(s=>ctx.stroke(new Path2D(s)));
 ctx.globalAlpha=1;
 /* vasos: base + pulsos em movimento */
 const flow=-(b.beats*140);
 function vessel(list,col,glow,off){list.forEach((p,i)=>{
  ctx.setLineDash([]);ctx.globalAlpha=.55;ctx.strokeStyle=col;ctx.lineWidth=3.2;ctx.stroke(p);
  ctx.globalAlpha=.35+.65*(glow);ctx.setLineDash([14,70]);ctx.lineDashOffset=flow*off+i*23;ctx.strokeStyle=col==='#d6343c'?'#ff9aa0':'#9cc7ff';ctx.lineWidth=5.5;ctx.stroke(p);
  ctx.setLineDash([]);ctx.globalAlpha=1})}
 vessel(ART,'#d6343c',b.sys?.4+.6*b.pulse:.3,1);
 vessel(VEN,'#2f6fc4',.5,.6);
 /* rótulos */
 ctx.font='bold 15px Arial';ctx.textBaseline='middle';
 order.forEach(key=>{const r=R[key],lx=r.label[0],ly=r.label[1],on=key===selected;
  ctx.strokeStyle=on?'#f2cd8a':'rgba(225,231,230,.7)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(r.c[0],r.c[1]);ctx.lineTo(lx+(lx<450?100:0),ly);ctx.stroke();
  ctx.fillStyle='#f5f2e8';ctx.beginPath();ctx.arc(r.c[0],r.c[1],3.2,0,7);ctx.fill();
  ctx.lineWidth=4;ctx.strokeStyle='#10141c';ctx.strokeText(r.name,lx,ly);ctx.fillStyle=on?'#ffd997':'#f5f5f4';ctx.fillText(r.name,lx,ly)});
 /* leituras */
 $('tV').textContent=t.toFixed(1).replace('.',',')+' s';
 $('phV').textContent=b.sys?'Sístole (pulso arterial)':'Diástole (relaxamento)';
 $('actV').textContent=R[best].name+' ('+Math.round(bv*100)+'%)';
 if(document.activeElement!==slider)slider.value=t;
 drawEcg(b);
}
function drawEcg(b){
 const d=fit(ec),W=ec.width,H=ec.height;ex.setTransform(1,0,0,1,0,0);ex.clearRect(0,0,W,H);
 ex.fillStyle='#0d1119';ex.fillRect(0,0,W,H);
 ex.strokeStyle='#1d2632';ex.lineWidth=1;for(let x=0;x<W;x+=24*d){ex.beginPath();ex.moveTo(x,0);ex.lineTo(x,H);ex.stroke()}
 const win=3,per=b.per;ex.strokeStyle='#5fe3a1';ex.lineWidth=2*d;ex.beginPath();
 for(let x=0;x<=W;x+=2){const tt=t-win+(x/W)*win,ph=(((tt/per)%1)+1)%1;const y=H*.72-ecgV(ph)*H*.6;x?ex.lineTo(x,y):ex.moveTo(x,y)}
 ex.stroke();ex.fillStyle='#a9b3c1';ex.font=(12*d)+'px Arial';ex.fillText('ECG ilustrativo',8*d,16*d);
 ex.fillStyle='#5fe3a1';ex.fillRect(W-3*d,0,3*d,H)}
/* Hit test sem transformação de pulso: aceitável (variação <1%) */
function pickT(e){const r=cv.getBoundingClientRect(),d=cv.width/r.width,k=Math.min(cv.width/900,cv.height/610);
 const x=((e.clientX-r.left)*d-(cv.width-900*k)/2)/k,y=((e.clientY-r.top)*d-(cv.height-610*k)/2)/k;
 const c=document.createElement('canvas').getContext('2d');
 for(const key of ['frontal','temporal','parietal','occipital','cerebelo','tronco'])if(c.isPointInPath(paths[key],x,y))return key;return ''}
cv.addEventListener('click',e=>{const k=pickT(e);if(k)select(k)});
cv.addEventListener('pointermove',e=>{const k=pickT(e);if(k!==hover){hover=k;cv.style.cursor=k?'pointer':'default'}});
const bw=$('buttons');
Object.keys(R).forEach(k=>{const b=document.createElement('button');b.type='button';b.dataset.id=k;b.textContent=R[k].name;b.setAttribute('aria-pressed','false');b.onclick=()=>select(k);bw.appendChild(b)});
function select(k){selected=k;
 bw.querySelectorAll('button').forEach(b=>{const a=b.dataset.id===k;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a))});
 const r=R[k],inf=$('info');inf.textContent='';
 const add=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;inf.appendChild(e)};
 add('h3',r.name);add('h4','Função');add('p',r.fn);add('h4','Irrigação sanguínea');add('p',r.blood);add('h4','Se for lesada');add('p',r.lesion);
 const s=SC[sel.value];add('h4','Cenário atual: '+s.name);add('p',s.desc);
 if(!playing)draw()}
function loop(ts){if(!last)last=ts;const dt=Math.min((ts-last)/1000,.05);last=ts;
 if(playing){t=(t+dt*Number(spd.value))%DUR}
 draw();requestAnimationFrame(loop)}
window.addEventListener('resize',draw);
requestAnimationFrame(loop);
})();
