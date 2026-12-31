// Valka: the fallen guardian. Empty: she sits with broken wings. Charging: light feathers rebuild them. Full: she breaks the sound barrier. By Yukesh Kumar.
"use strict";
window.VALKA=()=>{
  const C={"val_low":[36,573,516,100.0,89.4,7],"val_chg":[34,567,541,90.0,73.1,7],"val_wing":[32,680,607,60.0,31.9,6],"val_fly":[16,739,691,50.6,18.1,5]},FE=[4,2],PATH=[[2,435.5,106.0],[3,418.1,137.1],[4,413.1,170.4],[5,409.9,214.6],[6,409.8,261.0],[7,408.3,301.9]];           // clip: frames, cell w, cell h, x and y on the 560 x 450 stage, columns
  const Q=1.6,GY=408,MX=280,MY=235,T=Math.PI*2,HOV=9,HN=23,sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u)},pick=a=>a[Math.random()*a.length|0];
  const F={crouch:0,charge:1,leap:2,land:3,land2:4,land3:5,sCrouch:6,sCharge:7,slam:8,slam2:9,slam3:10,rock:11,right:12,left:13,up:14,dive:15};
  let m,f,old,fade,fdur,act,at,lastAct,nextFly,gust,gustT,push,fe,bits,ash,cracks,shake,flash,rubble,grow,cx=0,cy=0,sc=1,shown=0,mx,streaks,done;
  const im=k=>need("val_"+k),rdy=k=>{const i=im(k);return i.complete&&i.naturalWidth>0};
  const want=()=>st.charging&&!st.full?"chg":!st.charging&&st.level!=null&&st.level<.2?"low":"wing";
  function go(k,mix=.3,at0=0){old=m?[m,f]:null;m=k;f=at0;fade=old?0:1;fdur=mix}
  const edge=(x,y)=>sm((1-Math.hypot((x-MX)/300,(y-MY)/250))*3);
  const sx=x=>cx+(x-MX)*sc,sy=y=>cy+(y-MY)*sc;             // stage to screen
  function cell(k,n,al,g=ctx){const i=im(k),c=C["val_"+k];if(!i.complete||!i.naturalWidth||al<=.004)return;n=clamp(n|0,0,c[0]-1);g.globalAlpha=Math.min(1,al);g.drawImage(i,n%c[5]*c[1],(n/c[5]|0)*c[2],c[1],c[2],c[3],c[4],c[1]/Q,c[2]/Q);g.globalAlpha=1}
  const newFe=(p={},any)=>{p.x=any?rnd(0,560):rnd(440,620);p.y=rnd(20,330);p.z=rnd(.45,1.15);p.i=Math.random()<.8?rnd(0,FE[0])|0:FE[0]+(rnd(0,FE[1])|0);p.a=rnd(0,T);p.va=rnd(-1,1);p.q=rnd(0,T);p.vq=rnd(1.2,3);p.s=rnd(0,9);p.vx=p.vy=0;p.o=0;return p};
  function feather(x,y,s,i,a,k,al){const g=im("feather");if(!g.complete||!g.naturalWidth||al<=.01)return;ctx.save();ctx.globalAlpha=Math.min(1,al);ctx.translate(x,y);ctx.rotate(a);ctx.scale(1,Math.abs(k)<.14?.14:k);ctx.drawImage(g,i*72,0,72,72,-s/2,-s/2,s,s);ctx.restore()}

  // ---- cracks. "ground" lies flat on the floor and glows like hot metal; "air" is broken glass hanging in front of her.
  function crack(x,y,R,kind,life){const air=kind==="air",n=air?rnd(6,8)|0:rnd(8,11)|0,B=[0,1,2,3].map(()=>[new Path2D(),new Path2D()]),sq=air?1:.23,a0=rnd(0,T);
    const put=(a,b,r,thin)=>{const p=B[Math.min(3,r/R*4|0)][thin?1:0];p.moveTo(a[0],a[1]*sq);p.lineTo(b[0],b[1]*sq)};
    const run=(p,a,r,L,thin,dep)=>{const turn=rnd(.25,.6);let k=0;while(r<L){const d=R*rnd(.07,.2)*(thin?.75:1),h=a+(k++%2?1:-1)*turn*rnd(.35,1),q=[p[0]+Math.cos(h)*d,p[1]+Math.sin(h)*d];put(p,q,r,thin||r>L*.62);r+=d;p=q;if(dep<2&&Math.random()<.36)run(p,a+(Math.random()<.5?-1:1)*rnd(.55,1.05),r,Math.min(R,r+R*rnd(.14,.42)),true,dep+1)}};   // jagged, forking and uneven, like glass and stone really break
    for(let i=0;i<n;i++)run([0,0],a0+i/n*T+rnd(-.4,.4),0,R*(i%3===0?rnd(.85,1.1):rnd(.35,.7)),false,0);
    const sh=[];if(air)for(let i=0;i<11;i++){const a=rnd(0,T),d=R*rnd(.04,.42),z=R*rnd(.06,.17),c=[Math.cos(a)*d,Math.sin(a)*d],t=rnd(0,T);sh.push([[c[0]+Math.cos(t)*z,c[1]+Math.sin(t)*z],[c[0]+Math.cos(t+2.3)*z*.7,c[1]+Math.sin(t+2.3)*z*.7],[c[0]+Math.cos(t+3.7)*z*1.1,c[1]+Math.sin(t+3.7)*z*1.1],rnd(.12,.42),c])}
    for(const q of B)for(const p of q)p._b=[-1.8*R,-1.8*R*sq,3.6*R,3.6*R*sq];
    cracks.push({x,y,R,air,B,sh,t:0,life})}
  function drawCracks(dt,front){for(const c of cracks){if(c.air!==front)continue;c.t+=dt;const u=Math.min(1,c.t/c.life),g=sm(c.t/(c.air?.12:.4))*4.2,al=(c.air?Math.pow(1-u,1.4):1-sm((u-.35)/.65)),hot=Math.exp(-c.t*(c.air?7:1.1));if(al<=0)continue;
      ctx.save();ctx.translate(c.x,c.y);ctx.globalCompositeOperation="lighter";ctx.lineCap="round";ctx.lineJoin="round";
      if(!c.air){ctx.save();ctx.scale(1,.22);dot(0,0,c.R*1.05,"#ff2f9a",al*(.16+.4*hot));ctx.restore()}
      for(const s of c.sh){ctx.globalAlpha=al*s[3]*Math.min(1,g);ctx.fillStyle="#bfe9ff";const o=c.t*.9,X=s[4][0]*o,Y=s[4][1]*o+c.t*c.t*c.R*.35;ctx.beginPath();ctx.moveTo(s[0][0]+X,s[0][1]+Y);ctx.lineTo(s[1][0]+X,s[1][1]+Y);ctx.lineTo(s[2][0]+X,s[2][1]+Y);ctx.closePath();ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=.6;ctx.stroke()}
      const beat=c.air?1:.8+.2*Math.sin(st.t*6+c.x),w=Math.max(.5,c.R/95);
      for(let b=0;b<4;b++){const r=clamp(g-b,0,1);if(r<=0)continue;for(const[col,k,o]of(c.air?[["#ff4fb0",3.4,.2],["#7fe6ff",1.5,.5],["#ffffff",.6,1]]:[["#ff1f8f",5,.2],["#ff5fb4",2.1,.6],["#ffe3f2",.85,.45+.55*hot]])){ctx.strokeStyle=col;ctx.globalAlpha=al*r*o*beat;ctx.lineWidth=w*k;ctx.stroke(c.B[b][0]);ctx.lineWidth=w*k*.5;ctx.stroke(c.B[b][1])}}
      ctx.restore()}
    if(front)cracks=cracks.filter(c=>c.t<c.life);ctx.globalAlpha=1}
  // glass splinters, dust and stones, all in screen space
  const shards=(x,y,n,v,dx=0)=>{for(let i=0;i<n;i++){const a=rnd(0,T),q=rnd(.2,1)*v;bits.push({k:"g",x,y,vx:Math.cos(a)*q+dx,vy:Math.sin(a)*q-v*.2,t:0,d:rnd(.5,1.2),s:rnd(2,7)*sc*1.6,a:rnd(0,T),va:rnd(-9,9),c:pick(["#ffffff","#8fe9ff","#ff7cc4"])})}};
  const stones=(n,v)=>{for(let i=0;i<n;i++){const a=rnd(-2.75,-.4),q=rnd(.35,1)*v*sc;bits.push({k:"r",x:sx(MX+rnd(-90,90)),y:sy(GY-12),vx:Math.cos(a)*q,vy:Math.sin(a)*q,t:0,d:rnd(.8,1.5),s:rnd(3,10)*sc,a:rnd(0,T),va:rnd(-7,7),h:rnd(-.3,.3)})}for(let i=0;i<9;i++)bits.push({k:"d",x:sx(MX+rnd(-120,120)),y:sy(GY-4),vx:rnd(-95,95)*sc,vy:-rnd(6,34)*sc,t:0,d:rnd(.8,1.7),s:rnd(30,62)*sc})};
  const plumes=(n,x,y,v)=>{for(let i=0;i<n;i++){const a=rnd(0,T),q=rnd(.25,1)*v*sc;bits.push({k:"f",x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-30*sc,t:0,d:rnd(1.1,2.4),s:rnd(18,34)*sc,a,va:rnd(-3,3),i:rnd(0,FE[0]+FE[1])|0,q:rnd(0,T)})}};
  function drawBits(dt){for(const b of bits){b.t+=dt;const u=b.t/b.d;b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=(b.va||0)*dt;const al=u<.1?u/.1:1-sm((u-.45)/.55);
      if(b.k==="r"){b.vy+=620*sc*dt;const fl=sy(GY-2);if(b.y>fl){b.y=fl;b.vy*=-.32;b.vx*=.6;b.va*=.5}ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);ctx.globalAlpha=al;const s=b.s;ctx.fillStyle="#3a3346";ctx.beginPath();ctx.moveTo(-s,-s*.2);ctx.lineTo(-s*.3,-s*(.8+b.h));ctx.lineTo(s*.8,-s*.5);ctx.lineTo(s,s*.4);ctx.lineTo(-s*.2,s*.8);ctx.fill();ctx.fillStyle="#7d6f8c";ctx.beginPath();ctx.moveTo(-s,-s*.2);ctx.lineTo(-s*.3,-s*(.8+b.h));ctx.lineTo(s*.8,-s*.5);ctx.lineTo(0,-s*.05);ctx.fill();ctx.strokeStyle="#ff5fb4";ctx.globalAlpha=al*.7;ctx.lineWidth=Math.max(.5,s*.14);ctx.beginPath();ctx.moveTo(s*.8,-s*.5);ctx.lineTo(s,s*.4);ctx.lineTo(-s*.2,s*.8);ctx.stroke();ctx.restore()}
      else if(b.k==="g"){b.vy+=260*sc*dt;b.vx*=1-dt*1.5;ctx.save();ctx.globalCompositeOperation="lighter";ctx.translate(b.x,b.y);ctx.rotate(b.a);ctx.scale(1,Math.max(.15,Math.abs(Math.cos(b.a*1.7))));ctx.globalAlpha=al*.8;ctx.fillStyle=b.c;ctx.beginPath();ctx.moveTo(-b.s,0);ctx.lineTo(b.s*.2,-b.s*.45);ctx.lineTo(b.s,b.s*.3);ctx.fill();ctx.restore()}
      else if(b.k==="d"){b.vx*=1-dt*2;ctx.save();ctx.translate(b.x,b.y);ctx.scale(1,.42);dot(0,0,b.s*(.6+u*1.3),"#7a4a6e",al*.3);ctx.restore()}
      else if(b.k==="f"){b.vx*=1-dt*1.6;b.vy=b.vy*(1-dt*1.6)+34*sc*dt;b.q+=dt*3;feather(b.x,b.y,b.s,b.i,b.a,Math.cos(b.q),al)}
      else{ctx.globalCompositeOperation="lighter";dot(b.x,b.y,b.s,b.c,al*.8);ctx.globalCompositeOperation="source-over"}}
    bits=bits.filter(b=>b.t<b.d);if(bits.length>150)bits.splice(0,bits.length-150);ctx.globalAlpha=1}

  // ---- one flight across the screen: a stretched light trail, copies of her that fade, and a shock wave in the shape of a V
  function flyer(n,x,y,s,vx,vy,al=1){const sp=Math.hypot(vx,vy),a=Math.atan2(vy,vx),L=Math.min(sp*.16,Math.max(W,H)*.75),c=C.val_fly;
    ctx.save();ctx.globalCompositeOperation="lighter";ctx.translate(x,y);ctx.rotate(a);
    for(const[w,col,o]of[[26,"255,47,154",.22],[11,"255,120,200",.4],[3.2,"255,240,250",.85]]){const g=ctx.createLinearGradient(-L,0,0,0);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},${o*al})`);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-L,0);ctx.quadraticCurveTo(-L*.3,-w*s,0,-w*s*.5);ctx.lineTo(0,w*s*.5);ctx.quadraticCurveTo(-L*.3,w*s,-L,0);ctx.fill()}
    for(const d of[-1,1]){const g=ctx.createLinearGradient(-150*s,0,120*s,0);g.addColorStop(0,"rgba(143,233,255,0)");g.addColorStop(1,`rgba(230,250,255,${.75*al})`);ctx.strokeStyle=g;ctx.lineWidth=Math.max(.7,2.2*s);ctx.beginPath();ctx.moveTo(120*s,0);ctx.quadraticCurveTo(30*s,d*34*s,-170*s,d*118*s);ctx.stroke()}
    ctx.restore();
    const lean=n===F.right?a:n===F.left?a-Math.PI:0;
    for(let k=3;k>=0;k--){ctx.save();ctx.translate(x-vx*.011*k,y-vy*.011*k);ctx.rotate(Math.atan2(Math.sin(lean),Math.cos(lean))*.8);ctx.scale(s,s);ctx.translate(-MID[n][0],-MID[n][1]);if(k)ctx.globalCompositeOperation="lighter";cell("fly",n,al*(k?.2/k:1));ctx.restore()}}
  const MID={12:[332, 241],13:[251, 304],14:[275, 139],15:[285, 193]};
  const boom=(x,y,R)=>{crack(x,y,R,"air",1.5);shards(x,y,14,R*3.2)};
  const hit=(big)=>{crack(sx(MX),sy(GY-4),(big?235:170)*sc,"ground",big?7:4.5);stones(big?20:11,big?430:300);shake=big?1:.55;flash=big?1:.6;push=1.4};
  const once=(k,t)=>{if(at>=t&&!done[k]){done[k]=1;return true}return false};
  function start(k){if(act||m!=="wing"||!rdy("fly"))return;act=k;at=0;done={};lastAct=k}
  // returns true while she is away from her rock or in a drawn action
  function flight(dt){at+=dt;const t=at,dash=act==="dash",hx=sx(MX),hy=sy(MY),s0=sc*1.0,far=sc*.66,inS=(n,al=1,j=0)=>{ctx.save();ctx.translate(sx(MX)+rnd(-j,j),sy(MY)+rnd(-j,j)*.5);ctx.scale(sc,sc);ctx.translate(-MX,-MY);cell("fly",n,al);if(flash>.05){ctx.globalCompositeOperation="lighter";cell("fly",n,flash*.5)}ctx.restore()};
    const rock=()=>inS(F.rock);
    if(t<.95){                                            // she gathers power: the floor splits, then the air around her
      const p=dash?[F.crouch,F.charge]:[F.sCrouch,F.sCharge];if(once("a",.22)){crack(hx,sy(GY-4),150*sc,"ground",5.5);shake=.3}if(once("b",.5)){crack(sx(MX+120),sy(MY-20),62*sc,"air",1.1);shake=.4}if(once("c",.66)){crack(sx(MX-135),sy(MY-60),54*sc,"air",1);crack(sx(MX+40),sy(MY-165),46*sc,"air",.9);shards(hx,sy(MY),8,150*sc)}
      if(Math.random()<dt*26)bits.push({k:"s",x:sx(MX+rnd(-150,150)),y:sy(GY-rnd(0,20)),vx:rnd(-8,8)*sc,vy:-rnd(60,190)*sc,t:0,d:rnd(.4,.9),s:rnd(3,6)*sc*1.5,c:pick(["#ff5fb4","#7fe6ff"])});
      const u=t/.28;if(u<1){ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.translate(-MX,-MY);cell("wing",f,1-sm(u));ctx.restore()}inS(t<.42?p[0]:p[1],t<.28?Math.min(1,sm(u)*1.4):1,t>.42?2.2*sc*(t-.3)*2:0);return}
    if(dash){
      if(once("go",.95)){hit(true);boom(sx(MX-150),sy(MY-40),95*sc);plumes(10,hx,hy,260)}
      if(t<1.04){inS(F.leap);return}
      rock();
      if(t<1.34){const u=(t-1.04)/.2,x=hx+u*u*(W-hx+240*sc)+40*sc*u,v=(W-hx+200*sc)*Math.max(.5,u*2)/.2;if(once("w1",1.15))boom(Math.min(W-26*sc,hx+(W-hx)*.6),hy-30*sc,95*sc);if(u<1.3)flyer(F.right,x,hy-24*sc-u*26*sc,s0,Math.max(v,W*2),-W*.12)}
      else if(t>=1.6&&t<2.1){const u=(t-1.6)/.36,y0=H*.3,y1=H*.2;if(once("w2",1.77)){boom(W*.5,lerp(y0,y1,.5),120*sc);shake=.35}flyer(F.left,lerp(W+190*sc,-260*sc,u),lerp(y0,y1,u),far,-(W+450*sc)/.36,(y1-y0)/.36)}
      else if(t>=2.3&&t<2.62){const u=(t-2.3)/.32,e=1-(1-u)*(1-u),y0=Math.max(40,hy-H*.34),x=lerp(-240*sc,hx-18*sc,e),y=lerp(y0,hy-6*sc,u*u*.6+u*.4);if(once("w3",2.42))boom(hx*.5,lerp(y0,hy,.4),85*sc);flyer(F.right,x,y,lerp(far,s0,u),(hx+240*sc)/.32,(hy-y0)/.32)}
      else if(t>=2.62){if(once("hit",2.62)){hit(true);boom(sx(MX-165),sy(MY-70),85*sc);plumes(12,hx,hy,300)}return -1}
      return}
    if(once("go",.95)){hit(true);plumes(8,hx,hy,240)}
    rock();const top=-150*sc,beam=(y,al)=>{ctx.save();ctx.globalCompositeOperation="lighter";for(const[w,c,o]of[[30,"255,47,154",.25],[12,"255,130,205",.5],[3.4,"255,245,252",.95]]){const g=ctx.createLinearGradient(0,y,0,sy(GY-20));g.addColorStop(0,`rgba(${c},${o*al})`);g.addColorStop(1,`rgba(${c},${o*al*.25})`);ctx.fillStyle=g;ctx.fillRect(hx-w*sc/2*al,y,w*sc*al,sy(GY-20)-y)}ctx.restore()};
    if(t<1.32){const u=(t-.95)/.3,y=lerp(hy,top,u*u);beam(Math.max(0,y+60*sc),clamp(1.25-u*.3,0,1));if(u<1.15)flyer(F.up,hx,y,s0*(1-.25*u),0,-H*2.4);if(once("w1",1.12))boom(hx,Math.max(60*sc,lerp(hy,0,.55)),115*sc)}
    else if(t<2.0){const u=(t-1.32)/.68;beam(0,clamp(1-u*2.4,0,1));const y=Math.max(18,H*.07),a=Math.sin(u*Math.PI),r=(26+34*a)*sc*1.5;ctx.save();ctx.globalCompositeOperation="lighter";dot(hx,y,r,"#ff5fb4",a*.8);for(const[dx,dy,l]of[[1,0,1.5],[0,1,2.3],[.7,.7,.6],[.7,-.7,.6]]){const L=r*l,g=ctx.createLinearGradient(hx-dx*L,y-dy*L,hx+dx*L,y+dy*L);g.addColorStop(0,"rgba(255,160,215,0)");g.addColorStop(.5,`rgba(255,250,253,${a})`);g.addColorStop(1,"rgba(255,160,215,0)");ctx.strokeStyle=g;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(hx-dx*L,y-dy*L);ctx.lineTo(hx+dx*L,y+dy*L);ctx.stroke()}ctx.restore();if(once("w2",1.95))boom(hx,y,90*sc)}
    else if(t<2.24){const u=(t-2)/.24,y=lerp(top,hy+20*sc,u*u*.5+u*.5);if(once("w3",2.1))boom(hx+20*sc,lerp(0,hy,.45),110*sc);flyer(F.dive,hx,y,s0*1.05,0,H*2.6)}
    else{if(once("hit",2.24)){hit(true);boom(sx(MX+175),sy(MY-85),80*sc);boom(sx(MX-175),sy(MY-60),70*sc);plumes(12,hx,hy,320)}return -1}}
  function landing(){const t0=act==="dash"?2.62:2.24,u=at-t0,p=act==="dash"?[F.land,F.land2,F.land3]:[F.slam,F.slam2,F.slam3],j=2.5*sc*shake;at+=0;
    ctx.save();ctx.translate(cx+rnd(-j,j),cy+rnd(-j,j));ctx.scale(sc,sc);ctx.translate(-MX,-MY);
    const S=[[0,act==="dash"?.2:.42],[1,.8],[2,1.25]];let i=u<S[0][1]?0:u<S[1][1]?1:2;const a=i?S[i-1][1]:0,q=clamp((u-a)/.12,0,1);if(i&&q<1)cell("fly",p[i-1],1-sm(q));cell("fly",p[i],i?Math.min(1,sm(q)*1.4):1);
    if(flash>.03){ctx.globalCompositeOperation="lighter";cell("fly",p[i],flash*.6)}ctx.restore();return u>=1.25?p[2]:0}

  function init(){for(const k of["chg","wing","fly","feather"])im(k);m=null;act=null;at=0;old=null;fade=1;fdur=.3;f=0;gust=.3;gustT=rnd(2,5);push=0;fe=Array.from({length:12},()=>newFe({},true));bits=[];cracks=[];streaks=[];shake=flash=0;ash=Array.from({length:16},()=>({x:rnd(0,560),y:rnd(0,400),z:rnd(.4,1.1),s:rnd(0,9)}));nextFly=rnd(7,10);grow=0;shown=0;lastAct="sky";done={}}
  return{init,center:()=>[cx,cy],play(k){if(m==="wing")start(k)},busy:()=>act,
    notify(){m==="wing"?start("dash"):push=1},feed(){push=1},greet(){if(m==="wing"&&!act)start("sky")},
    draw(dt,t){
      if(!fe)init();const sl=!!st.sleepy,lvl=st.full?1:st.level==null?1:st.level,w=want(),[ax,ay]=anc(SZ()*.31);sc=SZ()*.49/300;cx=ax;cy=ay;
      if(!m){if(rdy(w))go(w)}
      else if(!act&&m!==w&&rdy(w)){if(w==="chg"){flash=.8;push=1;go("chg",.45);grow=0}else if(w==="wing"){flash=1;push=1;nextFly=rnd(4.5,6);plumes(14,cx,cy,260);go("wing",.35)}else go("low",1)}
      if(!m)return;shown=Math.min(1,shown+dt*2.2);
      gustT-=dt;if(gustT<0)gustT=rnd(6,11);const gw=gustT<2.4?Math.sin(gustT/2.4*Math.PI):0;push=Math.max(0,push-dt*.55);gust+=((sl?.1:.26)+.1*noise1(t*.7)+gw*(sl?.2:.7)+push*1.1-gust)*Math.min(1,dt*3);
      if(st.tap){if(m==="wing"&&!sl)start(lastAct==="dash"?"sky":"dash");else{push=1;flash=.6}}
      flash=Math.max(0,flash-dt*2.4);shake=Math.max(0,shake-dt*2.2);fade=Math.min(1,fade+dt/fdur);const k=(sl?.55:1)*(.85+.35*clamp(gust,0,1));
      // ---- frames, always in plain order
      if(m==="low")f=(f+dt*13*k)%C.val_low[0];
      else if(m==="chg"){const top=lerp(12,33,clamp((lvl-.1)/.88,0,1));                       // her wings grow as far as the battery has filled, burst into feathers and grow again
        if(f<top)f=Math.min(top,f+dt*(f<9?9:7.5)*k);else{grow+=dt;if(grow>.55){grow=0;const n=4+lvl*12|0;for(let i=0;i<n;i++)bits.push({k:"f",x:sx(MX+rnd(-150,130)),y:sy(rnd(120,240)),vx:-rnd(30,170)*sc,vy:rnd(-90,50)*sc,t:0,d:rnd(1.2,2.4),s:rnd(18,34)*sc,a:rnd(0,T),va:rnd(-3,3),i:rnd(0,FE[0]+FE[1])|0,q:rnd(0,T)});flash=.4;go("chg",.5,9)}}
        if(Math.random()<dt*(3+7*lvl))streaks.push({x:MX+rnd(150,280)*(Math.random()<.5?-1:1),y:rnd(110,390),t:0,d:rnd(.7,1.2),i:rnd(0,FE[0]+FE[1])|0,tx:MX+(Math.random()<.6?-1:1)*rnd(25,80),ty:rnd(135,190),a:rnd(0,T)})}
      else if(!act){f+=dt*(f<HOV?14:13.5)*k;if(f>=HOV+HN)f-=HN;nextFly-=dt;if(!sl&&nextFly<=0&&f>=HOV&&(f<HOV+4||f>HOV+16)){nextFly=rnd(16,28);start(lastAct==="dash"?"sky":"dash")}}
      const j=shake*3*sc;ctx.save();ctx.translate(rnd(-j,j),rnd(-j,j)*.7);
      // ---- behind her
      ctx.save();ctx.translate(sx(MX),sy(GY-2));ctx.scale(1,.2);dot(0,0,250*sc,m==="low"?"#5a4a62":"#d0287e",shown*(m==="low"?.16:.2+.04*Math.sin(t*2)));ctx.restore();
      drawCracks(dt,false);
      const st_=()=>{ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.translate(-MX,-MY)};
      const fx=p=>{const v=(20+gust*130)*p.z;p.vx+=(-v-p.vx)*Math.min(1,dt*2.2);p.vy+=((16+12*Math.sin(t*1.5+p.s*3)-gust*18*Math.sin(t*2.1+p.s))*p.z-p.vy)*Math.min(1,dt*2);p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt*(1+gust);p.q+=p.vq*dt*(1+gust*.6);if(p.x<-30||p.y>GY+6)newFe(p);p.o+=((m==="low"?0:1)-p.o)*Math.min(1,dt*1.2);feather(p.x,p.y,24*p.z,p.i,p.a,Math.cos(p.q),p.o*edge(p.x,p.y)*shown*(p.z<.8?.55:.95)*(sl?.6:1))};
      const N=sl?5:12;st_();for(let i=0;i<N;i++)if(fe[i].z<.8)fx(fe[i]);
      if(m==="low")for(const a of ash){a.y+=dt*(12+10*a.z);a.x-=dt*(6+gust*40)*a.z;if(a.y>GY){a.y=rnd(-10,60);a.x=rnd(60,600)}const e=edge(a.x,a.y);if(e>.02)dot(a.x+Math.sin(t*.9+a.s)*6,a.y,2.6*a.z,a.s>6.5?"#ff6fb5":"#a79bb5",e*.55*shown)}
      ctx.restore();
      // ---- her
      let away=false;if(act){const r=flight(dt);away=true;if(r===-1&&landing()){const b=[F.land3,F.slam3][act==="dash"?0:1];act=null;m="fly";f=b;go("wing",.35,HOV+14);nextFly=rnd(16,28)}}
      if(!act){st_();const nt=sl?.8:1;if(old&&fade<1)cell(old[0],old[1],(1-sm(fade))*shown*nt);cell(m,f,(old&&fade<1?Math.min(1,sm(fade)*1.35):1)*shown*nt);
        const g=(m==="low"?0:.05+.05*Math.sin(t*(m==="chg"?4:2)))+flash*.5;if(g>.02){ctx.save();ctx.globalCompositeOperation="lighter";cell(m,f,g*shown);ctx.restore()}
        // the one feather that falls in front of her when the battery is empty
        if(m==="low"&&PATH.length){const q=f/3,a=PATH[0][0],b=PATH[PATH.length-1][0];if(q>=a&&q<=b+.95){let i=PATH.findIndex(p=>p[0]>q);if(i<0)i=PATH.length-1;const A=PATH[Math.max(0,i-1)],B=PATH[i],u=A===B?1:clamp((q-A[0])/(B[0]-A[0]),0,1),x=lerp(A[1],B[1],u),y=lerp(A[2],B[2],u);dot(x,y,26,"#ff4fa8",.4*shown);feather(x,y,34,0,Math.sin(q*1.7)*.35,1,clamp((q-a)*2,0,1)*clamp((b+.95-q)*2.5,0,1)*shown)}}
        ctx.restore()}
      // ---- charging: feathers of light fly in and lock onto her back
      if(streaks.length){st_();for(const s of streaks){s.t+=dt;const u=clamp(s.t/s.d,0,1),e=u*u,x=lerp(s.x,s.tx,e)+Math.sin(u*Math.PI)*40*(s.x>MX?-1:1)*Math.cos(s.a),y=lerp(s.y,s.ty,e)-Math.sin(u*Math.PI)*34;const al=Math.sin(Math.PI*Math.min(1,u*.9+.08))*edge(x,y)*shown;ctx.globalCompositeOperation="lighter";dot(x,y,16,s.i>=FE[0]?"#4fdcff":"#ff4fa8",al*.45);ctx.globalCompositeOperation="source-over";feather(x,y,26*(1-.35*e),s.i,s.a+u*3,1,al);if(u>=1)dot(s.tx,s.ty,30,"#ff9ad0",.5)}streaks=streaks.filter(s=>s.t<s.d);ctx.restore()}
      drawBits(dt);drawCracks(dt,true);
      if(!act){st_();for(let i=0;i<N;i++)if(fe[i].z>=.8)fx(fe[i]);ctx.restore()}
      ctx.restore();ctx.globalAlpha=1}}};
