'use strict';
(() => {
const $=id=>document.getElementById(id), cvs=$('art'), scene=$('scene'), ctx=cvs.getContext('2d',{alpha:true});
const film=document.createElement('canvas'), fc=film.getContext('2d',{alpha:true});
const reflection=document.createElement('canvas'), rc=reflection.getContext('2d',{alpha:true});
const PI=Math.PI, TAU=PI*2, finish=24.4, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches, handheld=matchMedia('(max-width:600px)').matches;
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x)), lerp=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}, smoother=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)}, phase=(a,b,t)=>smoother((t-a)/(b-a));
let seed=78284136; const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296), rnd=(a,b)=>lerp(a,b,rand()), pick=a=>a[Math.floor(rand()*a.length)];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], mul=(v,s)=>[v[0]*s,v[1]*s,v[2]*s], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=v=>mul(v,1/(Math.hypot(...v)||1));
const basis=d=>{const z=unit(d),x=unit(cross([0,1,0],z)),y=cross(z,x);return {x,y,z}};
const local=(b,p)=>add(add(mul(b.x,p[0]),mul(b.y,p[1])),mul(b.z,p[2]));
const bez=(a,b,c,t)=>{const v=1-t;return [v*v*a[0]+2*v*t*b[0]+t*t*c[0],v*v*a[1]+2*v*t*b[1]+t*t*c[1],v*v*a[2]+2*v*t*b[2]+t*t*c[2]]};
// The multilingual phrases are rendered as actual glyphs, not image textures from a photograph.
const messages=window.LILY_PHRASES;
const words=messages.map(([,phrase])=>phrase);
const palette=['#fff2e3','#ffe2e8','#ffb5d0','#ff78a8','#ed4d83','#c9326c','#7c204a','#f9c2dc','#fff2af','#e5b35a','#96c99a','#68a97e','#3e805a','#315c42','#c4dcae'];
// Lazy per-phrase glyph cache keeps the text art lightweight on mobile.
const sprites=palette.map(()=>new Map());
function spriteFor(color,index){
 const cache=sprites[color]; if(cache.has(index))return cache.get(index);
 const word=words[index],c=document.createElement('canvas'),g=c.getContext('2d');
 const font='500 28px Georgia, "Noto Serif", "Noto Sans", serif';
 g.font=font;const m=Math.ceil(g.measureText(word).width);c.width=Math.max(24,m+8);c.height=39;
 g.font=font;g.textBaseline='middle';g.textAlign='center';g.direction=/[\u0590-\u08ff]/.test(word)?'rtl':'ltr';
 g.fillStyle=palette[color];g.fillText(word,c.width/2,19.5);cache.set(index,c);return c;
}
const small=handheld?.67:1, N=n=>Math.round(n*small);
const root=[.04,-2.11,-.12];
const flowers=[
 {id:0,head:[-.03,.72,.40],axis:[.07,.28,1],size:1.24,az:.11,start:0,rise:0,open:6.0,theme:0,initial:[.02,-1.20,.12],ctrl:[-.12,-.66,.1]},
 {id:1,head:[-1.30,.09,-.15],axis:[-.75,.22,.80],size:.77,az:.42,start:4.9,rise:5.2,open:10.0,theme:1,initial:[-.16,-1.53,-.06],ctrl:[-.93,-.86,-.19]},
 {id:2,head:[1.23,-.36,.0],axis:[.62,.19,.88],size:.86,az:.77,start:5.3,rise:5.8,open:10.45,theme:2,initial:[.15,-1.54,-.06],ctrl:[.89,-1.02,-.04]}
];
for(const f of flowers){f.b=basis(f.axis);f.budBasis=basis(f.id===0?[.04,.96,.28]:[f.head[0]*.24,.94,.22]);}
const points=[],motes=[];
function put(f,p,closed,kind,color,size,t,petal=0,alpha=1,angle=0,meta=null){
 const q=rand(),a=rnd(0,TAU),r=rnd(.75,3.5),fly=[Math.cos(a)*r,Math.sin(a)*r*.9,rnd(-1.7,2.2)];
 points.push({f,p,closed,kind,color,size,t,petal,alpha,a,q,angle,word:points.length%words.length,fly,meta});
}
// Independent lily anatomy: six pointed tepals, alternating whorls with flared tips.
function petalPos(L,az,t,v,layer,ripple){
 const r=L*(.035+1.04*t);
 const width=L*(layer?.31:.255)*Math.pow(Math.sin(PI*t),.72)*(1+.08*Math.sin(7*t+ripple));
 const across=v*width;
 const roll=L*(.38*t+.39*t*t-.98*Math.pow(t,3.6));
 const trough=L*(.10*Math.sin(PI*t)*v*v-.055*Math.exp(-v*v*7)*Math.sin(PI*t));
 const edge=L*.046*Math.sin(20*t+ripple+v*.9)*Math.pow(Math.abs(v),3)*Math.sin(PI*t);
 const theta=az+.12*Math.sin(PI*t)+.10*t*t;
 return [r*Math.cos(theta)-across*Math.sin(theta),r*Math.sin(theta)+across*Math.cos(theta),roll+trough+edge];
}
function createFlower(f){
 const L=f.size,b=f.b;
 // a closed bud is made of the very same words that will unfurl into petals.
 for(let k=0;k<6;k++){
   const whorl=k%2,az=f.az+k*TAU/6,ripple=rnd(0,TAU);
   const count=N(f.id===0?1280:770);
   for(let i=0;i<count;i++){
      const t=rnd(.025,.995),v=rnd(-1,1),av=Math.abs(v),pos=petalPos(L,az,t,v,whorl,ripple);
      // closed tepal surface is compact and elongated, tapered at the bud tip
      const budR=L*(.025+.19*Math.pow(Math.sin(PI*t),.78))*(1-.25*t);const budX=budR*Math.cos(az+v*.68),budY=budR*Math.sin(az+v*.68);
      const closed=[budX,budY,L*(.03+.82*t)];
      let c; const darkSpot=rand()<.055+(.045*(1-av));
      if(t<.19&&av<.45&&rand()<.75)c=pick([8,2,1,14]);
      else if(av>.90||t>.94)c=pick([0,1,2,7]);
      else if(darkSpot)c=pick([5,6,6]);
      else if(av<.09&&t>.26)c=pick([4,5,6]);
      else if(f.theme===1)c=pick([2,3,4,4,5,1,7]);
      else if(f.theme===2)c=pick([1,2,3,3,4,5,7]);
      else c=pick([1,2,3,3,4,4,5,7]);
      put(f,local(b,pos),local(f.budBasis,closed),'petal',c,rnd(.018,.034)*L,t, k,rnd(.73,1),az+PI*.5+rnd(-.09,.09));
   }
   // Fine luminous text on the edge emphasizes the profile.
   for(let i=0;i<N(95);i++){
      const t=rnd(.08,.98),v=(rand()<.5?-1:1)*rnd(.91,1.01),p=petalPos(L,az,t,v,whorl,ripple);
      const r=L*(.025+.19*Math.pow(Math.sin(PI*t),.78))*(1-.25*t),a=az+v*.68;const bud=[r*Math.cos(a),r*Math.sin(a),L*(.03+.82*t)];
      put(f,local(b,p),local(f.budBasis,bud),'edge',pick([0,1,2,7]),rnd(.013,.022)*L,t,k,rnd(.55,.95),az);
   }
 }
 for(let k=0;k<7;k++){
   const a=f.az+k*TAU/6,central=k===6,r=central?.04:rnd(.20,.31),height=central?.75:rnd(.55,.66);
   for(let i=0;i<N(90);i++){
     const t=rand(),p=[L*r*t*t*Math.cos(a)+rnd(-.009,.009),L*r*t*t*Math.sin(a)+rnd(-.009,.009),L*(.04+height*t)+rnd(-.009,.009)];
     const bud=[p[0]*.11,p[1]*.11,p[2]*.65];put(f,local(b,p),local(f.budBasis,bud),'stamen',pick([8,14,8,0]),rnd(.013,.019)*L,t,6,.93);
   }
   for(let i=0;i<N(85);i++){
     const u=rnd(-1,1),r0=Math.sqrt(1-u*u),phi=rnd(0,TAU),vv=r*L;
     const p=[(vv+u*.085*L)*Math.cos(a)+Math.cos(phi)*r0*.028*L,(vv+u*.085*L)*Math.sin(a)+Math.sin(phi)*r0*.028*L,L*(.04+height)+rnd(-.014,.014)];
     put(f,local(b,p),local(f.budBasis,[p[0]*.1,p[1]*.1,p[2]*.65]),'stamen',pick([8,9,9,9]),rnd(.015,.026)*L,1,6,.94);
   }
 }
}
function createStem(f){
 for(let i=0;i<N(1050);i++){const t=rand(),a=rnd(0,TAU),radius=lerp(.028,.014,t),off=[Math.cos(a)*radius,0,Math.sin(a)*radius];put(f,off,off,'stem',pick([10,11,11,12,13]),rnd(.012,.022),t,0,rnd(.7,.96))}
}
const leafDefs=[
 {f:0,t:.30,dir:[-.92,.46,.17],length:1.01,when:4.15},
 {f:0,t:.47,dir:[.88,.53,.19],length:.91,when:4.8},
 {f:0,t:.70,dir:[-.76,.53,.10],length:.74,when:5.05},
 {f:1,t:.55,dir:[-.94,.44,-.04],length:.65,when:8.05},
 {f:2,t:.39,dir:[.90,.52,.04],length:.85,when:8.35},
 {f:2,t:.72,dir:[.9,.60,.20],length:.62,when:9.05}
];
// The close-up travels across a real leaf. Its surface is typeset in
// contiguous rows along the botanical axis, like veins made from sentences.
// Only the geometry determines where each sentence appears in the frame.
const readingLeaf=leafDefs[1],readingF=flowers[readingLeaf.f];
function leafSurface(l,t,v){
 const d=unit(l.dir),side=unit(cross(d,[0,0,1])),up=cross(side,d),L=l.length;
 const w=L*.14*Math.pow(Math.sin(PI*t),.7);
 return add(add(mul(d,t*L),mul(side,w*v)),mul(up,.11*t*t+.11*w*v*v));
}
for(const definition of leafDefs){
 const f=flowers[definition.f],d=unit(definition.dir);
 if(definition===readingLeaf){
   const nearLanguages=['ru','ko','pt','hi','de','it','en','ur','zh','ar','ja','es','fr'];
   const chosen=nearLanguages.map(lang=>messages.findIndex(m=>m[0]===lang));
   const L=definition.length,ht=.025,rows=13;
   for(let row=0;row<rows;row++){
     const v=(row-(rows-1)/2)*.144;
     // Each phrase occupies its actual typographic width along the leaf.
     // The English entry is one of thirteen adjacent sentences; no overlay.
     const centralWord=chosen[row];
     // English and Arabic occupy nearby but distinct rows, with Urdu and
     // Chinese between them. Arabic is a little farther along the leaf.
     const mid=row===9?.572:.50+(row%2===0?-.014:.026);
     function insert(index,t){
       const p=leafSurface(definition,t,v);
       const focal=(row===6||row===9)&&t===mid,opacity=rnd(.90,1);
       put(f,p,p,'leaf',focal?14:row%4===0?14:row%3===0?11:10,.020,t,0,focal?1:opacity,0,definition);
       const q=points.at(-1);q.word=index;q.physicalHeight=ht;q.tangent=d;q.reading=true;
     }
     const halfWidth=i=>ht*(spriteFor(10,i).width/spriteFor(10,i).height)/(2*L);
     insert(centralWord,mid);
     const half=halfWidth(centralWord),minT=.07+.12*Math.abs(v),maxT=.95-.10*Math.abs(v);
     for(const direction of [-1,1]){
       let edge=mid+direction*(half+.013);
       for(let j=0;j<5;j++){
         const index=(row*19+j*29+(direction===1?57:113))%words.length,hw=halfWidth(index),center=edge+direction*hw;
         if(center-hw<minT||center+hw>maxT)break;
         insert(index,center);edge=center+direction*(hw+.013);
       }
     }
   }
   // Very fine text at the pointed ends and rim completes the leaf silhouette,
   // leaving the contiguous rows relatively clear in the macro shot.
   for(let i=0;i<N(280);i++){
     const t=rand(),v=(rand()<.5?-1:1)*rnd(.85,1);
     if(t>.19&&t<.81&&rand()<.7)continue;
     const p=leafSurface(definition,t,v);
     put(f,p,p,'leaf',pick([10,11,12,13]),rnd(.009,.013),t,0,.65,0,definition);
   }
 }else{
   for(let i=0;i<N(460);i++){
     const t=rand(),v=rnd(-1,1),p=leafSurface(definition,t,v);
     put(f,p,p,'leaf',Math.abs(v)<.12?14:pick([10,11,11,12,13]),rnd(.013,.023),t,0,rnd(.6,.95),Math.atan2(d[1],d[0]),definition);
   }
 }
}
for(const f of flowers){createStem(f);createFlower(f)}
for(let i=0;i<110;i++)motes.push({x:rnd(-4.0,4.0),y:rnd(-3.9,4.0),z:rnd(-2.2,2.4),r:rnd(.4,1.55),phase:rnd(0,TAU),speed:rnd(.12,.5),a:rnd(.13,.65)});
let W=1,H=1,DPR=1,start=0,last=0,elapsed=0,finishFlag=false;
let yaw=0,pitch=0,zoom=1,tyaw=0,tpitch=0,tzoom=1,holding=false,pointers=new Map(),pinch=0;
function resize(){
 W=Math.max(1,scene.clientWidth);H=Math.max(1,scene.clientHeight);DPR=Math.min(devicePixelRatio||1,handheld?1.4:1.6);
 for(const c of [cvs,film,reflection]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR)}
 for(const g of [ctx,fc,rc])g.setTransform(DPR,0,0,DPR,0,0);
}
new ResizeObserver(resize).observe(scene);resize();
function setView(y,p,z){tyaw=clamp(y,-PI,PI);tpitch=clamp(p,-.62,.62);tzoom=clamp(z,.7,2.75)}
cvs.addEventListener('pointerdown',e=>{if(!finishFlag)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});cvs.setPointerCapture(e.pointerId);holding=true;pinch=0});
cvs.addEventListener('pointermove',e=>{let prior=pointers.get(e.pointerId);if(!prior)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){setView(tyaw+(e.clientX-prior.x)*.008,tpitch+(e.clientY-prior.y)*.008,tzoom)}else{const a=[...pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pinch>0)setView(tyaw,tpitch,tzoom*d/pinch);pinch=d}});
function release(e){pointers.delete(e.pointerId);pinch=0;holding=pointers.size>0}
for(const event of ['pointerup','pointercancel','lostpointercapture'])cvs.addEventListener(event,release);
cvs.addEventListener('wheel',e=>{if(!finishFlag)return;e.preventDefault();setView(tyaw,tpitch,tzoom*Math.exp(-e.deltaY*.001));},{passive:false});
cvs.addEventListener('keydown',e=>{if(e.key===' '||e.key==='r'||e.key==='R'){e.preventDefault();replay();return}if(!finishFlag)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){e.preventDefault();setView(tyaw+(e.key==='ArrowRight'?.13:e.key==='ArrowLeft'?-.13:0),tpitch+(e.key==='ArrowUp'?.11:e.key==='ArrowDown'?-.11:0),tzoom*(e.key==='+'?1.12:e.key==='-'?.89:1));}});
function replay(){start=performance.now();elapsed=0;scene.classList.remove('finished');finishFlag=false;setView(0,0,1);yaw=0;pitch=0;zoom=1;}
$('replay').onclick=replay;$('reset').onclick=()=>setView(0,0,1);
function motion(f,t){
 const rise=f.id===0?phase(2.5,6.2,t):phase(f.rise,f.rise+4.1,t),branch=phase(f.start+.45,f.start+2,t);
 const pos=[lerp(f.initial[0],f.head[0],rise),lerp(f.initial[1],f.head[1],rise),lerp(f.initial[2],f.head[2],rise)];
 const b=[lerp(root[0],f.ctrl[0],branch),lerp(root[1]+.32,f.ctrl[1],branch),lerp(root[2],f.ctrl[2],branch)];
 return {pos,b,rise,assemble:phase(f.start+.18,f.start+2.9,t)};
}
const order=[0,3,1,4,2,5];
function pose(t,dt){
 const m=flowers.map(f=>motion(f,t));
 const open=phase(5.35,9.9,t),push=phase(9.4,11.85,t),leave=phase(13.85,16.6,t),pull=phase(16.65,23.3,t);
 const base=Math.min(W/4.75,H/5.38),initialZoom=handheld?3.8:3.2,bloomZoom=handheld?1.65:1.8;
 const bloomScale=base*lerp(initialZoom,bloomZoom,open);
 // The camera independently approaches geometry, rather than enlarging a
 // screen-space phrase. It tracks along the leaf and onward to the flower.
 // Glide into the leaf, slow down along the two readable sentences, then
 // continue the original pull-through to the petals. No freeze or title.
 const leafProgress=.23+.23*phase(10.8,11.85,t)+.115*phase(11.85,13.95,t)+.19*phase(13.95,15.2,t);
 const leafBase=bez(root,m[0].b,m[0].pos,readingLeaf.t);
 const leafPoint=add(leafBase,leafSurface(readingLeaf,leafProgress,-.025+.12*phase(11.7,14.2,t)));
 const bloomPoint=add(m[0].pos,[0,lerp(.38,.10,open),lerp(.14,.03,open)]);
 const petalPoint=add(m[0].pos,local(flowers[0].b,petalPos(flowers[0].size,flowers[0].az+4*TAU/6,.48,-.12,0,0)));
 let target=bloomPoint.map((v,i)=>lerp(v,leafPoint[i],push));
 target=target.map((v,i)=>lerp(v,petalPoint[i],leave));
 target=target.map((v,i)=>lerp(v,[0,-.05,0][i],pull));
 const macroScale=Math.min(W/.325,H/.37,1800),petalScale=Math.min(W/.7,H/.82,1050);
 let scale=lerp(bloomScale,macroScale,push);
 scale=lerp(scale,petalScale,leave);
 scale=lerp(scale,base,pull);
 const emphasis=push*(1-leave),petalMacro=leave*(1-pull);
 const autoYaw=lerp(lerp(-.34,.32,phase(.7,9.3,t)),.09,push)*(1-leave)+(-.35)*leave;
 const finalYaw=autoYaw*(1-pull)+.20*pull;
 yaw+=(tyaw-yaw)*Math.min(1,dt*8);pitch+=(tpitch-pitch)*Math.min(1,dt*8);zoom+=(tzoom-zoom)*Math.min(1,dt*8);
 const theta=finalYaw+yaw+(reduced?0:phase(23.3,26,t)*Math.sin(t*.28)*.13);
 const tilt=lerp(lerp(.13,.27,open),.06,push)*(1-leave)+.22*leave;
 const cy=Math.cos(theta),sy=Math.sin(theta),cx=Math.cos(lerp(tilt,.075,pull)+pitch),sx=Math.sin(lerp(tilt,.075,pull)+pitch);
 const d=unit(readingLeaf.dir),dx=d[0]*cy+d[2]*sy,dz=-d[0]*sy+d[2]*cy,dy=d[1]*cx-dz*sx;
 // Roll gently with the leaf so its typesetting comes into focus horizontally.
 const roll=-Math.atan2(-dy,dx)*emphasis,cr=Math.cos(roll),sr=Math.sin(roll);
 scale*=zoom;
 const centerX=W/2,centerY=lerp(H*.49,H*.435,pull);
 function project(x,y,z){
  x-=target[0];y-=target[1];z-=target[2];
  const xx=x*cy+z*sy,zz=-x*sy+z*cy,yy=y*cx-zz*sx,depth=y*sx+zz*cx,k=8.8/(8.8-depth);
  const X=xx*cr+yy*sr,Y=xx*sr-yy*cr;
  return [centerX+X*scale*k,centerY+Y*scale*k,depth,k];
 }
 return {m,pull,scale,project,emphasis,petalMacro};
}
function render(t,dt){
 const camera=pose(t,dt),{m,pull,scale,project,emphasis,petalMacro}=camera;
 ctx.clearRect(0,0,W,H);fc.clearRect(0,0,W,H);
 // Pinpoint ambient dust on an otherwise near-black background.
 for(const star of motes){
   const p=project(star.x+.09*Math.sin(t*star.speed+star.phase),star.y+.17*Math.sin(t*star.speed+star.phase*.33),star.z);
   if(p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue;
   ctx.fillStyle=star.phase>3?'#ffe6c8':'#cf91b2';ctx.globalAlpha=star.a*(.40+.30*Math.sin(t*1.1+star.phase))*(1-.8*emphasis);ctx.beginPath();ctx.arc(p[0],p[1],star.r*clamp(p[3],.6,1.1),0,TAU);ctx.fill();
 }
 ctx.globalAlpha=1;
 let bins=Array.from({length:70},()=>[]);
 for(const q of points){
   let f=q.f,d=m[f.id],p=q.p,a=q.alpha,x,y,z;
   if(q.kind==='petal'||q.kind==='edge'||q.kind==='stamen'){
      if(t<f.start)continue;
      const engage=phase(f.start+.16+q.q*.55,f.start+2.8+q.q*.35,t);
      let opening;
      if(q.kind==='stamen')opening=phase(f.open+1.0,f.open+3.3,t);
      else {
       const seq=order[q.petal],pstart=f.open+seq*.49,plen=f.id===0?2.15:1.72;
       // Bases turn first, then the tips follow through the unfolding curve.
       opening=phase(pstart+q.t*.42,pstart+plen+q.t*.32,t);
      }
      const bx=lerp(q.closed[0],q.p[0],opening),by=lerp(q.closed[1],q.p[1],opening),bz=lerp(q.closed[2],q.p[2],opening);
      const flyScale=(1-engage);
      x=d.pos[0]+bx+q.fly[0]*flyScale;
      y=d.pos[1]+by+q.fly[1]*flyScale;
      z=d.pos[2]+bz+q.fly[2]*flyScale;
      a*=phase(f.start+.05+q.q*.68,f.start+.95+q.q*.53,t)*(.32+.68*engage);
      // Stay softly alive when the bloom settles.
      if(!reduced){const sw=.010*Math.sin(t*.73+q.a*.7+q.t*4)*(opening*.8+.2);x+=sw;y+=sw*.48}
      if(q.kind==='stamen'&&opening<.08)a*=opening;
   }else if(q.kind==='stem'){
      const need=f.id===0?phase(1.5,3.8,t):phase(f.start+.35,f.start+1.55,t);
      const grow=phase(f.id===0?2.45:f.rise,f.id===0?6.2:f.rise+4,t);
      if(need<.01)continue;
      const b=bez(root,d.b,d.pos,q.t);
      x=b[0]+p[0];y=b[1];z=b[2]+p[2];a*=need*(.7+.3*grow);
   }else {
      const leaf=q.meta,g=phase(leaf.when,leaf.when+1.8,t);if(g<.02)continue;
      const base=bez(root,d.b,d.pos,leaf.t);x=base[0]+p[0]*g;y=base[1]+p[1]*g;z=base[2]+p[2]*g;a*=g;
   }
   if(a<.015)continue;
   const v=project(x,y,z),px=v[0],py=v[1],depth=v[2],k=v[3];
   // Focus follows the moving camera through the leaf and petal surfaces.
   // Out-of-focus text remains faintly visible as a distant layer.
   if(emphasis>.001&&!q.reading){
     const depthFade=1/(1+Math.pow(Math.abs(depth)/.105,2.0)*5);
     a*=lerp(1,.08+.36*depthFade,emphasis);
   } else if(petalMacro>.001){
     a*=lerp(1,.20+.80/(1+Math.pow(Math.abs(depth)/.30,2)),petalMacro*.7);
   }
   if(a<.012)continue;
   const sprite=spriteFor(q.color,q.word),aspect=sprite.width/sprite.height;
   const free=q.kind==='petal'||q.kind==='edge'?1-phase(q.f.start+.2+q.q*.55,q.f.start+2.8+q.q*.35,t):0;
   // A consistent world-space letter size: the camera, not a title effect,
   // makes a sentence legible. Free particles have varied physical depths.
   const ht=q.physicalHeight?Math.max(.55,q.physicalHeight*scale*k):Math.max(.55,q.size*scale*k*.48)*(1+free*.7);
   const width=ht*aspect;
   if(px<-width*.68||px>W+width*.68||py<-width*.68||py>H+width*.68)continue;
   let rot=q.angle*.24*(1-free*.75);
   if(q.tangent){
     const e=project(x+q.tangent[0]*.03,y+q.tangent[1]*.03,z+q.tangent[2]*.03);
     rot=Math.atan2(e[1]-py,e[0]-px);
     if(rot>PI/2)rot-=PI;if(rot< -PI/2)rot+=PI;
   }
   const b=clamp(Math.floor((depth+3.5)*9),0,bins.length-1);
   bins[b].push([q,px,py,k,a,depth,sprite,width,ht,rot]);
 }
 for(const bin of bins)for(const item of bin){
    const [q,x,y,k,a,depth,sprite,width,ht,rot]=item;
    fc.globalAlpha=a*(reduced?1:.90+.10*Math.sin(t*.6+q.a));
    fc.save();fc.translate(x,y);fc.rotate(rot);fc.drawImage(sprite,-width/2,-ht/2,width,ht);fc.restore();
 }
 fc.globalAlpha=1;
 // A quiet glossy reflection comes into frame as the camera pulls away.
 const floor=project(root[0],root[1]-.03,root[2])[1];
 if(pull>.015&&floor<H){
   rc.clearRect(0,0,W,H);rc.save();rc.beginPath();rc.rect(0,floor,W,H-floor);rc.clip();
   rc.globalAlpha=pull*.25;rc.translate(0,2*floor+5);rc.scale(1,-1);rc.drawImage(film,0,0,W,H);rc.restore();
   rc.globalCompositeOperation='destination-in';const fade=rc.createLinearGradient(0,floor,0,Math.min(H,floor+H*.20));fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');rc.fillStyle=fade;rc.fillRect(0,floor,W,H-floor);rc.globalCompositeOperation='source-over';
   ctx.drawImage(reflection,0,0,W,H);
   const gl=ctx.createRadialGradient(W/2,floor,0,W/2,floor,W*.39);gl.addColorStop(0,'#e8a6c513');gl.addColorStop(.35,'#71465d09');gl.addColorStop(1,'#00000000');ctx.fillStyle=gl;ctx.fillRect(0,floor-1,W,2);
 }
 ctx.drawImage(film,0,0,W,H);
 // A few floating, softly glowing grains, deliberately no text overlays.
 ctx.globalAlpha=1;
 for(let i=0;i<24;i++){const z=motes[i],p=project(z.x*.64,z.y*.63+.10*Math.sin(t*.5+z.phase),z.z+.4);if(p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue;const k=z.r*2.2,gr=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],k*3.1);gr.addColorStop(0,'#ffe9d5dd');gr.addColorStop(.2,'#ff9fcd62');gr.addColorStop(1,'#ff9fcd00');ctx.globalAlpha=phase(6,12,t)*(1-.92*emphasis)*(.24+.24*Math.sin(t*1.2+z.phase));ctx.fillStyle=gr;ctx.fillRect(p[0]-k*3.1,p[1]-k*3.1,k*6.2,k*6.2)}
 ctx.globalAlpha=1;
}
function loop(now){
 if(!start)start=now;
 const t=reduced?finish+1:Math.max(0,(now-start)/1000);
 if(!last||now-last>=32){
  const dt=Math.min(.11,(now-last)/1000||.033);last=now;elapsed=t;
  render(t,dt);$('progress').firstElementChild.style.width=clamp(t/finish)*100+'%';
  if(t>=finish&&!finishFlag){finishFlag=true;scene.classList.add('finished')}
 }
 requestAnimationFrame(loop);
}
window.__lilyMetrics=()=>({pointCount:points.length,phraseCount:messages.length,uniquePhrasesUsed:new Set(points.map(p=>p.word)).size,animationSeconds:finish,elapsed,finished:finishFlag,viewport:[W,H]});
requestAnimationFrame(loop);
})();
