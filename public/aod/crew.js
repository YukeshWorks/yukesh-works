// Jellyfish, Mecha core, Paw trail, Pulse moods and Hex moods: creatures with many moves. By Yukesh Kumar.
"use strict";
window.CREW=()=>{
  const T=Math.PI*2,sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u)},bell=u=>Math.sin(Math.PI*clamp(u,0,1)),pick=a=>a[Math.random()*a.length|0];

  // ------------------------------------------------ JELLYFISH: the neon one from the YukeshWorks site, 12 drawings in plain order
  const jelly=(()=>{
    const CW=360,CH=280;let J=[],bits=[],rings=[],jet=0;
    const mk=(k,x,y)=>({k,x,y,vx:0,vy:0,f:Math.random()*12,dir:1,turn:1,tx:x,ty:y,wait:0});
    function init(){const[a,b]=anc(SZ()*.2);J=[mk(1,a,b),mk(.42,a-SZ()*.12,b+SZ()*.1)];bits=[];rings=[]}
    function one(j,dt,t,s,lead){
      const w=s*j.k,sl=st.sleepy?.45:1,chg=S.charge&&st.charging;
      j.f=(j.f+dt*(jet>0?17:9.5)*sl)%12;const ph=j.f,push=ph>1.5&&ph<5?1:0;                 // the bell squeezes on drawings 3 to 5: that is when it swims
      let tx,ty;if(lead){j.wait-=dt;const[ax,ay]=anc(s*.62),R=S.pos==="w"?W*.36:s*(.32+roam()*.35);if(st.touch){tx=st.touch.x;ty=st.touch.y}else{if(j.wait<0){const a=rnd(0,T);j.gx=ax+Math.cos(a)*R;j.gy=ay+Math.sin(a)*R*.7;j.wait=rnd(4,8)}tx=j.gx;ty=j.gy}}
      else{const l=J[0];tx=l.x-l.dir*s*.5;ty=l.y+s*.3+Math.sin(t*.7)*s*.06}
      const dx=tx-j.x,dy=ty-j.y,d=Math.hypot(dx,dy)||1,a=push*(jet>0&&lead?3.4:1)*s*.62*Math.min(1,d/(s*.25))*sl;
      j.vx+=dx/d*a*dt;j.vy+=(dy/d*a+Math.sin(t*.8+j.k*9)*s*.012)*dt;j.vx*=1-dt*.9;j.vy*=1-dt*.9;j.x=clamp(j.x+j.vx*dt,w*.5,W-w*.5);j.y=clamp(j.y+j.vy*dt,w*.42,H-w*.42);
      if(Math.abs(j.vx)>s*.045&&Math.sign(j.vx)!==j.dir){j.wt=(j.wt||0)+dt;if(j.wt>.5){j.dir=Math.sign(j.vx);j.wt=0;j.gh=1}}else j.wt=0;j.turn=j.dir;j.gh=Math.max(0,(j.gh||0)-dt/.35);
      const im=need("sky_jelly");if(!im.complete||!im.naturalWidth)return;
      const h=w*CH/CW,i=j.f|0,q=j.f-i,tilt=clamp(j.vy/s*.9,-.35,.35)*j.dir,cell=(n,al)=>{ctx.globalAlpha=al;ctx.drawImage(im,n%4*CW,(n/4|0)*CH,CW,CH,-w/2,-h/2,w,h)};
      dot(j.x+w*.12*j.turn,j.y-h*.12,w*.75,"#c04dff",.13+(chg?.1:0)+.04*Math.sin(t*2));
      if(j.gh>0){ctx.save();ctx.translate(j.x,j.y);ctx.scale(-j.dir,1);cell(i,j.gh);ctx.restore()}ctx.save();ctx.translate(j.x,j.y);ctx.rotate(tilt);ctx.scale(j.dir,1);
      const al=(st.sleepy?.75:1)*(1-.7*j.gh);cell(i,al);if(q>.55)cell((i+1)%12,(q-.55)/.45*al);
      ctx.globalCompositeOperation="lighter";const p=chg?.28+.24*Math.sin(t*4+j.k*4):jet>0?.35*jet:Math.max(0,.16*Math.sin(t*1.3+j.k*5));if(p>0)cell(i,p);ctx.restore();ctx.globalAlpha=1}
    return{init,center:()=>J[0]?[J[0].x,J[0].y]:anc(SZ()*.2),notify(){jet=1},feed(){jet=1},draw(dt,t){const s=SZ()*.46;if(!J.length)init();
      if(st.tap){jet=1;rings.push({x:J[0].x,y:J[0].y,t:0})}if(st.picked>5.9)jet=1;jet=Math.max(0,jet-dt*.7);
      if(bits.length<16&&Math.random()<dt*5)bits.push({x:J[0].x+rnd(-s,s),y:J[0].y+rnd(-s*.5,s*.8),l:0,d:rnd(3,6),r:rnd(1,2.4),c:pick(["#5ff0ff","#ff4fd8","#a98bff"])});
      for(const b of bits){b.l+=dt;b.y-=dt*s*.035;b.x+=Math.sin(t+b.d*9)*dt*3;dot(b.x,b.y,b.r*3,b.c,.75*bell(b.l/b.d))}bits=bits.filter(b=>b.l<b.d);
      for(const r of rings){r.t+=dt*1.1;ctx.strokeStyle=`rgba(120,235,255,${.6*(1-r.t)})`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(r.x,r.y,s*.2+r.t*s*.7,(s*.2+r.t*s*.7)*.8,0,0,T);ctx.stroke()}rings=rings.filter(r=>r.t<1);
      if(J[1])one(J[1],dt,t,s,false);one(J[0],dt,t,s,true)}}})();

  // ------------------------------------------------ MECHA CORE: seven moves, one after another
  const mecha=(()=>{
    const DUR={scan:3.4,unfold:3,overdrive:3,shock:1.7,reboot:3.6,orbit:3.4,lock:2.4},P=[["p0",-1,-1],["p1",1,-1],["p2",-1,1],["p3",1,1]];
    let mv=null,mt=0,next=3,last="",sp=0,r=[0,0,0],sparks=[],waves=[],blink=2,taps=0,tapT=0;
    const go=k=>{mv=k;mt=0;last=k;if(k==="shock")waves.push({t:-.35})};
    return{moves:Object.keys(DUR),play:go,init(){mv="reboot";mt=0;sparks=[];waves=[]},center(){return anc(SZ()*.26)},notify(){go("shock")},feed(){go("overdrive")},draw(dt,t){
      const s=SZ()*.21,[cx,cy]=anc(s*1.35),chg=S.charge&&st.charging,sl=!!st.sleepy;
      if(st.tap){taps=t-tapT<.5?taps+1:1;tapT=t;go(taps>1?"overdrive":"shock")}else if(st.picked>5.9&&mv!=="scan")go("scan");
      if(mv){mt+=dt;if(mt>=DUR[mv]){mv=null;next=chg?rnd(.8,2):rnd(1.2,3)}}else if(!sl){next-=dt;if(next<=0)go(pick(Object.keys(DUR).filter(k=>k!==last&&(k!=="reboot"||Math.random()<.5))))}
      const u=mv?mt/DUR[mv]:0,e=bell(u),is=k=>mv===k?1:0;
      let open=(chg?.5+.12*Math.sin(t*2):.06*Math.sin(t*1.6))+is("unfold")*sm(e*1.6)*1.5+is("shock")*(u<.2?-.22*sm(u/.2):.5*Math.exp(-(u-.2)*6))+is("overdrive")*.25*e-is("lock")*.3*sm(e*2);
      const plate=is("orbit")*sm(u)*T+is("lock")*sm(u)*T/4+is("unfold")*sm(e*1.4)*.4,want=(chg?1.9:1)*(sl?.3:1)*(1+is("overdrive")*7*e)*(1-is("lock")*sm(e*2));
      sp+=(want-sp)*Math.min(1,dt*6);[.25,-.5,.9].forEach((v,i)=>r[i]+=v*sp*dt);
      const off=i=>is("reboot")?u<.3?sm(u/.3):1-sm((u-.36-i*.09)/.13):0,eyeOn=mv==="reboot"?(u<.12||u>.86?1:0):1;          // reboot: comes apart, then snaps back piece by piece
      [["r0",1.62],["r1",1.26],["r2",1]].forEach(([k,z],i)=>{const o=off(4-i);spr("mecha_"+k,cx,cy,s*z*(1+open*(.2-.05*i)+o*.35),r[i],1-o*.75)});
      const beat=.5+.5*Math.sin(t*(mv==="overdrive"?14:chg?5:2.4)),gl=.2+Math.max(0,open)*.22+is("overdrive")*.35*e;
      dot(cx,cy,s*(.75+beat*.2+Math.max(0,open)*.35),"#2be3c4",gl*(1-off(0)*.8));spr("mecha_core",cx,cy,s*.76*(1+beat*.04-off(0)*.12),mv==="lock"?-sm(u)*T/4:0,1-off(0)*.45);
      const d=s*(.53+Math.max(-.2,open)*.3);P.forEach(([k,ix,iy],i)=>{const o=off(i),a=plate,X=(ix*Math.cos(a)-iy*Math.sin(a))*(d+o*s*.75),Y=(ix*Math.sin(a)+iy*Math.cos(a))*(d+o*s*.75);spr("mecha_"+k,cx+X,cy+Y,s*.65,a+o*(i%2?1.6:-1.6),1-o*.35);
        if(mv==="reboot"&&u>.4){const at=.36+i*.09+.13;if(u>at&&u-dt/DUR.reboot<=at)for(let q=0;q<7;q++)sparks.push({x:cx+X,y:cy+Y,vx:rnd(-90,90),vy:rnd(-110,40),a:1})}});
      blink-=dt;let m="eye";if(blink<0){if(blink<-.14)blink=rnd(2.5,6);m="c"}if(sl||st.full&&chg)m="c";else if((chg||mv==="shock")&&m!=="c")m="n";
      const look=mv==="scan"?Math.sin(u*T*1.5)*bell(u*1.02):st.touch?clamp((st.touch.x-cx)/W*2,-1,1):.25*Math.sin(t*.5),E=m==="eye"?["eyeL","eyeR",.115]:m==="n"?["nL","nR",.063]:["cL","cR",.053],lx=look*s*.06;
      if(mv==="scan"){const q=bell(u),a=Math.PI/2-look*.75,L=s*1.55;ctx.save();ctx.globalCompositeOperation="lighter";const g=ctx.createRadialGradient(cx,cy,s*.1,cx,cy,L);g.addColorStop(0,`rgba(43,227,196,${.4*q})`);g.addColorStop(1,"rgba(43,227,196,0)");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,L,a-.24,a+.24);ctx.fill();ctx.restore()}
      if(eyeOn){spr("mecha_"+E[0],cx-s*.135+lx,cy-s*.02,s*E[2]);spr("mecha_"+E[1],cx+s*.135+lx,cy-s*.02,s*E[2])}
      for(const w of waves){w.t+=dt;if(w.t>0){const k=w.t/1.1;ctx.strokeStyle=`rgba(95,255,225,${Math.max(0,.85*(1-k)**1.5)})`;ctx.lineWidth=Math.max(.5,5*(1-k));ctx.beginPath();ctx.arc(cx,cy,s*(.5+k*1.6),0,T);ctx.stroke()}}waves=waves.filter(w=>w.t<1.1);
      if(Math.random()<dt*(mv==="overdrive"?26:chg?6:1)){const a=rnd(0,T);for(let i=0;i<4;i++)sparks.push({x:cx+Math.cos(a)*s*.72,y:cy+Math.sin(a)*s*.72,vx:Math.cos(a+1.2)*rnd(30,130),vy:Math.sin(a+1.2)*rnd(30,130),a:1})}
      for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=70*dt;p.a-=dt*1.7;dot(p.x,p.y,3.2,"#bffcf2",Math.max(0,p.a))}sparks=sparks.filter(p=>p.a>0)}}})();

  // ------------------------------------------------ PAW TRAIL: an invisible cat hunting a moth of light. You see its steps, its pounce and, when it sits, its eyes.
  const paws=(()=>{
    const COL=["#5ff0ff","#7c9bff","#c17bff","#ff6fd0","#5fffc4"],SP={};let P=[],dust=[],x,y,a,side=1,n=0,step=0,mode="walk",mt=0,moth,eye=0,lookX=0,hue=0;
    function sprite(c){if(SP[c])return SP[c];const N=128,cv=document.createElement("canvas");cv.width=cv.height=N;const g=cv.getContext("2d");
      const shape=()=>{g.beginPath();g.moveTo(64,62);g.bezierCurveTo(82,60,100,82,96,97);g.bezierCurveTo(93,109,78,107,64,103);g.bezierCurveTo(50,107,35,109,32,97);g.bezierCurveTo(28,82,46,60,64,62);g.fill();for(const[X,Y,rx,ry,r]of[[29,60,10,14,-.45],[50,37,10.5,15.5,-.13],[78,37,10.5,15.5,.13],[99,60,10,14,.45]]){g.beginPath();g.ellipse(X,Y,rx,ry,r,0,T);g.fill()}};
      g.shadowColor=c;g.shadowBlur=16;g.fillStyle=c;shape();g.shadowBlur=0;const G=g.createLinearGradient(0,20,0,110);G.addColorStop(0,"rgba(255,255,255,.95)");G.addColorStop(.55,c);G.addColorStop(1,c);g.fillStyle=G;g.save();g.translate(64,66);g.scale(.88,.88);g.translate(-64,-66);shape();g.restore();cv._v=1;return SP[c]=cv}
    const put=(px,py,ang,big=1)=>{P.push({x:px,y:py,a:ang,t:0,c:COL[(hue|0)%COL.length],b:big});hue+=.34;for(let i=0;i<3;i++)dust.push({x:px+rnd(-6,6),y:py+rnd(-6,6),vx:rnd(-14,14),vy:rnd(-22,-4),l:1,c:COL[(hue|0)%COL.length]})};
    function init(){const[p,q]=anc(SZ()*.3);x=p;y=q;a=-Math.PI/2;P=[];dust=[];mode="walk";mt=0;moth={x:p,y:q-SZ()*.2,t:0};eye=0}
    return{init,center:()=>[x,y],notify(){mode="chase";mt=0},draw(dt,t){if(!moth)init();const z=SZ()*.12,[ax,ay]=anc(z*3.1),R=S.pos==="w"?Math.max(W,H):z*(S.pos==="c"?3.4:2.6),L=Math.max(z*.6,ax-R),Q=Math.min(W-z*.6,ax+R),U=Math.max(z*1.9,ay-R),D=Math.min(H-z*.6,ay+R),sl=!!st.sleepy;
      // the moth
      let gx=ax+noise1(t*.35)*R*1.5,gy=ay+noise1(t*.31,7)*R*1.5;if(st.touch){gx=st.touch.x;gy=st.touch.y}if(mode==="sit"){gx=x+Math.cos(t*1.1)*z*1.5;gy=y-z*1.7+Math.sin(t*2.1)*z*.4}
      const fast=moth.t>0?5:1.6;moth.t-=dt;moth.x+=(clamp(gx,L,Q)-moth.x)*Math.min(1,dt*fast);moth.y+=(clamp(gy,U,D)-moth.y)*Math.min(1,dt*fast);
      if(!sl){const f=Math.abs(Math.sin(t*15)),mz=z*.2;dot(moth.x,moth.y,mz*2.4,"#ffe9a8",.45);ctx.save();ctx.translate(moth.x,moth.y);ctx.rotate(Math.sin(t*1.7)*.4);ctx.fillStyle="#fff2c4";for(const d of[-1,1]){ctx.save();ctx.scale(d*(.25+.75*f),1);ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(mz*.5,-mz*1.1,mz*1.5,-mz*.8,mz*1.1,-mz*.05);ctx.bezierCurveTo(mz*1.2,mz*.6,mz*.4,mz*.7,0,0);ctx.fill();ctx.restore()}ctx.restore()}
      // the cat
      mt+=dt;const dx=moth.x-x,dy=moth.y-y,d=Math.hypot(dx,dy);if(st.tap&&mode!=="chase"){mode="chase";mt=0}
      if(sl&&mode!=="sit"){mode="sit";mt=0;put(x-z*.3,y,-Math.PI/2);put(x+z*.3,y,-Math.PI/2)}
      if(mode==="walk"||mode==="chase"){step-=dt;const run=mode==="chase";if(step<=0){step=run?.13:.36;let w=Math.atan2(dy,dx);if(x<L)w=0;else if(x>Q)w=Math.PI;if(y<U)w=Math.PI/2;else if(y>D)w=-Math.PI/2;let k=w-a;k=Math.atan2(Math.sin(k),Math.cos(k));a+=clamp(k,-.6,.6);const st_=z*(run?.72:.52);x+=Math.cos(a)*st_;y+=Math.sin(a)*st_;side=-side;put(x-Math.sin(a)*side*z*.27,y+Math.cos(a)*side*z*.27,a);n++}
        if(mode==="walk"&&mt>4.5){mode=Math.random()<.55?"chase":"sit";mt=0;if(mode==="sit"){put(x-z*.3,y,-Math.PI/2);put(x+z*.3,y,-Math.PI/2)}}
        if(run&&(d<z*.9||mt>3)){mode="crouch";mt=0}}
      else if(mode==="crouch"&&mt>.55){const k=Math.atan2(dy,dx);x+=Math.cos(k)*Math.min(d,z*2.2);y+=Math.sin(k)*Math.min(d,z*2.2);x=clamp(x,L,Q);y=clamp(y,U,D);a=k;for(const[i,j]of[[.35,.3],[.35,-.3],[-.35,.3],[-.35,-.3]])put(x+Math.cos(k)*i*z-Math.sin(k)*j*z,y+Math.sin(k)*i*z+Math.cos(k)*j*z,k,1.15);for(let i=0;i<16;i++)dust.push({x,y,vx:rnd(-90,90),vy:rnd(-90,60),l:1,c:pick(COL)});moth.t=1.2;mode=Math.random()<.5?"sit":"walk";mt=0}
      else if(mode==="sit"&&mt>(sl?1e9:4.2)){mode="walk";mt=0}
      eye+=clamp((mode==="sit"||mode==="crouch"?1:0)-eye,-dt*2.5,dt*2.5);
      for(const p of P){p.t+=dt;const life=sl?14:7.5,k=p.t/life,pop=p.t<.18?1.35-.35*sm(p.t/.18):1,al=Math.min(1,p.t/.05)*(k<.55?1:1-sm((k-.55)/.45)),w=z*.62*pop*p.b;if(p.t<.5){ctx.strokeStyle=p.c;ctx.globalAlpha=.5*(1-p.t/.5);ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,z*(.25+p.t*.9),0,T);ctx.stroke()}ctx.save();ctx.globalAlpha=Math.max(0,al);ctx.translate(p.x,p.y);ctx.rotate(p.a+Math.PI/2);ctx.drawImage(sprite(p.c),-w/2,-w/2,w,w);ctx.restore();p.k=k}P=P.filter(p=>p.k<1);ctx.globalAlpha=1;
      for(const p of dust){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.l-=dt*1.3;dot(p.x,p.y,2.8,p.c,Math.max(0,p.l)*.8)}dust=dust.filter(p=>p.l>0);
      if(eye>.02){lookX+=(clamp((moth.x-x)/(z*2),-1,1)-lookX)*dt*5;const by=y-z*(mode==="crouch"?.75:1.05),o=sl?.14+.06*Math.sin(t*.8):(t%3.7<.13?.08:1),c="#8dffd6";for(const s_ of[-1,1]){const X=x+s_*z*.27;ctx.save();ctx.globalAlpha=eye;dot(X,by,z*.34,c,.35);ctx.translate(X,by);ctx.rotate(s_*.12);ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(0,0,z*.155,Math.max(z*.02,z*.15*o),0,0,T);ctx.fill();if(o>.5){ctx.fillStyle="#03110c";ctx.beginPath();ctx.ellipse(lookX*z*.05,0,z*.035,z*.12,0,0,T);ctx.fill()}ctx.restore()}
        // ears and tail, only a hint of an outline
        ctx.save();ctx.globalAlpha=eye*.55;ctx.strokeStyle=c;ctx.lineWidth=1.4;ctx.lineCap="round";ctx.lineJoin="round";for(const s_ of[-1,1]){ctx.beginPath();ctx.moveTo(x+s_*z*.14,by-z*.3);ctx.lineTo(x+s_*(z*.4+(t%4<.2?z*.05:0)),by-z*.62);ctx.lineTo(x+s_*z*.5,by-z*.2);ctx.stroke()}ctx.beginPath();const tw=Math.sin(t*2.2);ctx.moveTo(x+z*.45,y-z*.05);ctx.bezierCurveTo(x+z*1.05,y,x+z*(1.1+.15*tw),y-z*.6,x+z*(.85+.3*tw),y-z*.95);ctx.stroke();ctx.restore()}}}})();

  // ------------------------------------------------ PULSE MOODS / HEX MOODS: every mood sheet in one creature. Frames always play in plain order.
  function moods(hex){
    const A=hex?{calm:["hexidle",20],rise:["hextaunt",20],angry:["hexangry",12],wake:["hexwake",20],back:["hexreturn",20],crawl:["hexcrawl",12],fight:["fight",20]}:{calm:["pulse",20],happy:["pulsehappy",12],tired:["pulsetired",12],back:["pulseback",12],fight:["fight",20]};
    let m,f=0,left=1,old=null,fade=1,next=6,x,y,oy=0,taps=[],fightAt=45,cry=0;
    const ready=k=>{const i=need("w_"+A[k][0]);return i.complete&&i.naturalWidth>0};
    const go=(k,n=1)=>{if(m&&!ready(k))return;if(m){old=[m,f|0]}m=k;f=0;left=n;fade=0;oy=0};
    const cell=(k,i,al,s)=>{const key=A[k][0],[,w,h]=WCL[key],im=need("w_"+key);if(!im.complete||!im.naturalWidth||al<=0)return;const z=s/220;ctx.globalAlpha=al;ctx.drawImage(im,i%5*w,(i/5|0)*h,w,h,-w*z/2,s*.48-h*z,w*z,h*z)};
    return{moves:Object.keys(A),play:go,init(){for(const q in A)need("w_"+A[q][0]);m=null;go(hex?"wake":"back",hex?1:2);next=rnd(5,9);fightAt=st.t+rnd(40,70)},center(){return[x,y]},notify(){go(hex?"rise":"happy")},feed(){go(hex?"back":"happy",2)},greet(){go("back",hex?1:2)},draw(dt,t){
      const s=SZ()*.5,chg=S.charge&&st.charging,low=!chg&&st.level!=null&&st.level<.2;[x,y]=anc(s*.5);if(!m)go("calm");
      if(st.tap){taps=taps.filter(v=>t-v<3);taps.push(t);if(taps.length>=4){taps=[];go(hex?"angry":"fight",hex?2:1)}else go(hex?"rise":"happy",hex?1:2)}
      else if(st.picked>5.9&&m!=="back")go("back",hex?1:2);
      f+=dt*(A[m][1]===20?13:11)*(st.sleepy?.6:1);
      if(f>=A[m][1]){f-=A[m][1];if(--left<=0&&(m==="calm"||ready("calm"))){if(m!=="calm")go("calm",1);else{left=1;if(!hex&&(low||st.sleepy))go("tired",1)}next=Math.min(next,6)}}
      if(m==="calm"&&!st.sleepy){next-=dt;if(next<=0){next=rnd(5,11);if(t>fightAt){fightAt=t+rnd(60,110);go("fight",2)}else if(low&&!hex)go("tired",3);else go(pick(hex?["rise","angry","crawl","crawl","back"]:chg?["happy","happy","back"]:["happy","back","tired"]),hex?pick([1,1,2]):2)}}
      fade=Math.min(1,fade+dt/.16);const u=m==="crawl"?(f/12+(left<2?.5:0)):0;if(m==="crawl")oy=Math.sin(u*Math.PI)*s*.12;
      dot(x,y,s*.62,hex?"#9b5cff":"#2be3a8",(chg?.15:.07)+.04*Math.sin(t*2.4));
      ctx.save();ctx.translate(x,y+oy);const b=1+.012*Math.sin(t*2.4);ctx.scale(b,b);if(old&&fade<1)cell(old[0],old[1],1-fade,s);cell(m,Math.min(A[m][1]-1,f|0),old&&fade<1?fade:1,s);ctx.restore();ctx.globalAlpha=1}}}
  return{jelly,mecha,paws,m_pulse:moods(false),m_hex:moods(true)}};
