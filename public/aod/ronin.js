// Ronin-0: the last robot samurai. His story follows the battery: empty, charging, full. By Yukesh Kumar.
"use strict";
window.RONIN=()=>{
  // clip: frames, cell w, cell h, x and y on the stage, columns. All frames play in plain order.
  const C={"low":[36,496,460,86.9,78.8,7],"chg":[36,526,473,72.5,65.6,7],"rise":[45,594,543,73.1,15.0,6]},FPS={low:19,chg:24,rise:11};
  const Q=1.6,RISE=34,SWAY=10,GY=343,T=Math.PI*2,sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  let m,f,old,fade,gust,push,gustT,nextAct,ph,wake,petals,rain,spl,bits,arcs,nextArc,strike,flash,wisps,cx=0,cy=0,shown=0;
  const im=k=>need("ronin2_"+(k==="stand"?"rise":k)),rdy=k=>{const i=im(k);return i.complete&&i.naturalWidth>0};
  const want=()=>st.charging&&!st.full?"chg":!st.charging&&st.level!=null&&st.level<.2?"low":"stand";
  function go(k,mix=.22){if(m===k&&k!=="stand")return;old=m?[m,f]:null;m=k;f=0;fade=old?0:1;fade0=mix}
  let fade0=.22;
  // light and weather fade out softly towards the edges, so there is never a box around him
  const edge=(x,y)=>sm((1-Math.hypot((x-255)/290,(y-205)/235))*3.2);
  const newPetal=(p={},any)=>{p.x=any?rnd(-20,530):rnd(430,560);p.y=rnd(-10,300);p.z=rnd(.45,1.25);p.i=Math.random()*8|0;p.a=rnd(0,T);p.va=rnd(-1.6,1.6);p.q=rnd(0,T);p.vq=rnd(1.6,4.2);p.s=rnd(0,9);p.vx=p.vy=0;p.g=0;return p};
  const newDrop=(p={})=>{p.x=rnd(20,560);p.y=rnd(-60,300);p.v=rnd(420,620);p.e=GY+rnd(-7,9);p.l=rnd(9,18);return p};
  function bolt(g,x0,y0,x1,y1,r,w,al){const pts=[[x0,y0]],n=9;for(let i=1;i<n;i++){const u=i/n;pts.push([x0+(x1-x0)*u+rnd(-r,r),y0+(y1-y0)*u+rnd(-r,r)*(Math.abs(y1-y0)<30?.45:.5)])}pts.push([x1,y1]);
    g.lineJoin="round";g.lineCap="round";for(const[c,q,o]of[["#12d8e6",w*4,.22],["#4df3ff",w*1.7,.6],["#f2ffff",w*.7,1]]){g.globalAlpha=al*o;g.strokeStyle=c;g.lineWidth=q;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()}g.globalAlpha=1}
  const burst=(x,y,n,c,v=150)=>{for(let i=0;i<n;i++){const a=rnd(0,T),q=rnd(v*.2,v);bits.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q*.7-20,t:0,d:rnd(.4,1.1),c,k:1})}};
  function init(){for(const k in C)im(k);m=null;f=0;old=null;fade=1;ph=0;wake=0;gust=.3;push=0;gustT=rnd(2,5);nextAct=rnd(7,11);petals=Array.from({length:18},()=>newPetal({},true));rain=Array.from({length:22},()=>newDrop());spl=[];bits=[];arcs=[];nextArc=.4;strike=0;flash=0;wisps=Array.from({length:6},(_,i)=>({x:rnd(60,460),s:i*2.1,w:rnd(60,110)}));shown=0}
  function clip(k,n,al,g){if(k==="stand")k="rise";const i=im(k),c=C[k];if(!i.complete||!i.naturalWidth||al<=0)return;n=clamp(n|0,0,c[0]-1);g.globalAlpha=al;g.drawImage(i,n%c[5]*c[1],(n/c[5]|0)*c[2],c[1],c[2],c[3],c[4],c[1]/Q,c[2]/Q);g.globalAlpha=1}
  function petal(p,al){const i=im("petal");if(!i.complete||!i.naturalWidth)return;const s=19*p.z,k=Math.cos(p.q);ctx.save();ctx.globalAlpha=al*(p.z<.8?.55:1);ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.scale(1,Math.abs(k)<.12?.12:k);ctx.drawImage(i,p.i*48,0,48,48,-s/2,-s/2,s,s);ctx.restore()}
  const awaken=()=>{if(m==="stand"){wake=1;push=1.1;nextAct=rnd(13,22)}else push=1};       // no attack: the light runs down his sword and the wind answers
  return{init,center:()=>[cx,cy],play:go,notify:awaken,feed(){push=1},greet(){if(m==="stand")go("rise")},
    draw(dt,t){
      if(!petals)init();const sl=!!st.sleepy,lvl=st.full?1:st.level==null?1:st.level,w=want(),sc=SZ()*.54/300,[ax,ay]=anc(SZ()*.33);cx=ax;cy=ay;
      // ---- the story
      if(!m){if(rdy(w))go(w==="stand"&&rdy("rise")?"rise":w)}
      else if(w==="chg"&&m!=="chg"&&rdy("chg")){strike=.5;flash=1;push=1;go("chg",.3)}
      else if(w==="low"&&m!=="low"&&rdy("low"))go("low",1.1);
      else if(w==="stand"&&(m==="chg"||m==="low")&&rdy("rise"))go("rise",.25);
      if(!m)return;shown=Math.min(1,shown+dt*2.2);
      // ---- wind: calm, then a gust. It drives the scarf, the petals, the rain and the mist together.
      gustT-=dt;if(gustT<0)gustT=rnd(6,11);const gw=gustT<2.4?Math.sin(gustT/2.4*Math.PI):0;push=Math.max(0,push-dt*.55);
      gust+=((sl?.12:.3)+.12*noise1(t*.7)+gw*(sl?.25:.75)+push*1.1-gust)*Math.min(1,dt*3);
      if(st.tap){awaken();if(m==="chg"){flash=1;strike=.3}}wake=Math.max(0,wake-dt/1.5);
      // ---- frames
      const was=f;fade=Math.min(1,fade+dt/fade0);
      if(m==="stand"){ph+=dt*(sl?1.1:1.7)*(.8+.9*clamp(gust,0,1.3));f=RISE+(.5-.5*Math.cos(ph))*SWAY+.5;nextAct-=dt;if(nextAct<=0&&!sl)awaken()}      // two-handed guard: he holds still, the scarf keeps swaying
      else{f+=dt*FPS[m]*(m==="rise"?1:(sl?.55:1)*(.8+.45*clamp(gust,0,1)));
        if(m==="rise"){if(was<12&&f>=12){push=1.2;for(const p of petals)p.g=1}if(f>=RISE-1){old=null;m="stand";fade=1;ph=Math.PI;wake=1;push=1;nextAct=rnd(13,22)}}else f%=C[m][0]}
      flash=Math.max(0,flash-dt*2.2);strike=Math.max(0,strike-dt);
      const kneel=m==="low"||m==="chg",chest=kneel?[277,211]:[297,106],power=m==="low"?.12:m==="chg"?.35+.65*lvl:1;
      ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.translate(-255,-205);ctx.globalAlpha=1;
      // ---- behind him: mist, far petals, the glow of his core
      for(const q of wisps){q.x-=dt*(8+gust*46);if(q.x<-10){q.x=530;q.w=rnd(60,110)}const e=edge(q.x,GY-20);ctx.save();ctx.translate(q.x,GY-3+Math.sin(t*.5+q.s)*3);ctx.scale(1,.2);dot(0,0,q.w,m==="low"?"#5b6474":"#1d9fb0",shown*e*(.1+.13*power));ctx.restore()}
      if(m==="chg"||flash>.05)dot(chest[0],chest[1],80,"#18cfe0",shown*((m==="chg"?.07+.04*Math.sin(t*4.2):0)+flash*.22));
      const step=p=>{const live=m!=="low"?1:.0,v=(26+gust*150)*p.z;p.g=Math.max(0,p.g-dt*.8);p.vx+=(-v*(1+p.g*2)-p.vx)*Math.min(1,dt*2.4);p.vy+=((14+10*Math.sin(t*1.7+p.s*3)-gust*20*Math.sin(t*2.3+p.s))*p.z-p.vy)*Math.min(1,dt*2);p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt*(1+gust*1.6);p.q+=p.vq*dt*(1+gust);if(p.x<-40||p.y>GY+14)newPetal(p);p.o=(p.o||0)+((live)-(p.o||0))*Math.min(1,dt*1.2);return p.o*edge(p.x,p.y)*shown*(m==="chg"?clamp(lvl*1.2,.25,1):1)*(sl?.6:1)};
      const N=sl?9:18;for(let i=0;i<N;i++){const p=petals[i];p.al=step(p);if(p.z<.8&&p.al>.02)petal(p,p.al)}
      // ---- power crawling in over the ground, then up into his chest
      if(m==="chg"){nextArc-=dt;if(nextArc<0){nextArc=rnd(.16,.6)/(.5+lvl);const s=Math.random()<.6?-1:1;arcs.push({x0:255+s*rnd(170,235),x1:255+s*rnd(40,90),t:0,d:rnd(.12,.24)})}
        if(Math.random()<dt*(7+16*lvl)){const a=rnd(0,Math.PI);bits.push({x:255+Math.cos(a)*rnd(120,210),y:GY-rnd(0,90),t:0,d:rnd(.9,1.6),c:Math.random()<.8?"#46eeff":"#ff5fae",k:2,s:rnd(-1,1)})}}
      ctx.save();ctx.globalCompositeOperation="lighter";
      for(const a of arcs){a.t+=dt;bolt(ctx,a.x0,GY+2,a.x1,GY-1,7,1.5,(1-a.t/a.d)*edge(a.x0,GY-40)+.15)}arcs=arcs.filter(a=>a.t<a.d);
      if(strike>0&&(strike*22|0)%3)bolt(ctx,chest[0]+rnd(-50,50),-6,chest[0],chest[1],17,2.4,clamp(strike*3,0,1));
      ctx.restore();
      // ---- him
      const night=sl?.8:1;
      if(old&&fade<1)clip(old[0],old[1],(1-sm(fade))*shown*night,ctx);clip(m,f,(old&&fade<1?Math.min(1,sm(fade)*1.35):1)*shown*night,ctx);
      const glowA=m==="chg"?.1+.1*Math.sin(t*4.2)+.1*lvl:m==="stand"?.05+.05*Math.sin(t*2):0;
      if(glowA+flash>.02){ctx.save();ctx.globalCompositeOperation="lighter";clip(m,f,clamp(glowA+flash*.55,0,.8)*shown,ctx);ctx.restore()}
      // ---- the sword answers: a line of light runs from his hands to the tip
      if(wake>0&&m==="stand"){const u=1-wake,e=sm(u*1.25),x=lerp(338,442,e),y=lerp(197,319,e),al=Math.sin(Math.PI*clamp(u*1.05,0,1));ctx.save();ctx.globalCompositeOperation="lighter";const g=ctx.createLinearGradient(338,197,x,y);g.addColorStop(0,"rgba(70,238,255,0)");g.addColorStop(1,`rgba(225,255,255,${al})`);ctx.strokeStyle=g;ctx.lineCap="round";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(338,197);ctx.lineTo(x,y);ctx.stroke();dot(x,y,34,"#46eeff",al*.9);dot(x,y,9,"#ffffff",al);ctx.restore();if(Math.random()<dt*40)bits.push({x,y,vx:rnd(-20,60),vy:rnd(-50,20),t:0,d:rnd(.4,.9),c:"#7ffaff",k:1})}
      // ---- empty: rain, and sparks from the broken arm
      if(m==="low"||rain.a>.02){rain.a=(rain.a||0)+((m==="low"?1:0)-(rain.a||0))*Math.min(1,dt*1.5);ctx.lineCap="round";ctx.strokeStyle="#9fb4cf";ctx.lineWidth=1.1;const sx=-.16-gust*.3;
        for(const r of rain){r.y+=r.v*dt;r.x+=r.v*sx*dt;if(r.y>r.e){if(r.x>20&&r.x<490)spl.push({x:r.x,y:r.e,t:0});newDrop(r);r.y=rnd(-70,-10)}const e=edge(r.x,r.y);if(e>.02){ctx.globalAlpha=.42*e*rain.a;ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-r.l*sx,r.y-r.l);ctx.stroke()}}
        if(m==="low"&&Math.random()<dt*5)bits.push({x:190+rnd(-4,4),y:252,vx:rnd(-34,14)-gust*30,vy:rnd(-46,4),t:0,d:rnd(.5,1.1),c:"#ff9a3d",k:3})}
      for(const s of spl){s.t+=dt*3.4;const e=edge(s.x,s.y-40)*(rain.a||0);for(const d of[-1,1]){ctx.globalAlpha=Math.max(0,.6*(1-s.t))*e;ctx.strokeStyle="#b9cbe2";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+d*s.t*3,s.y-Math.sin(s.t*Math.PI)*4);ctx.lineTo(s.x+d*(s.t*5+1.5),s.y-Math.sin(s.t*Math.PI)*6);ctx.stroke()}}spl=spl.filter(s=>s.t<1);ctx.globalAlpha=1;
      // ---- threads of light torn from the ends of the scarf when the wind is strong
      if(m!=="low"&&Math.random()<dt*(.5+gust*7)*(sl?.3:1))bits.push({x:rnd(70,170),y:kneel?rnd(120,200):rnd(95,210),vx:-rnd(20,110)*(1+gust),vy:rnd(-34,26),t:0,d:rnd(.5,1.9),c:"#ff3f8e",k:4});
      ctx.save();ctx.globalCompositeOperation="lighter";
      for(const b of bits){b.t+=dt;const u=b.t/b.d;if(b.k===2){const q=sm(u),x=lerp(b.x,chest[0],q)+Math.sin(u*6+b.s*9)*16*(1-q),y=lerp(b.y,chest[1],q);b.vx=(x-(b.px??x))/Math.max(dt,.001);b.vy=(y-(b.py??y))/Math.max(dt,.001);b.px=x;b.py=y}else{b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.k===3)b.vy+=190*dt;if(b.k===4)b.vy+=Math.sin(t*7+b.d*30)*60*dt;if(b.k===3&&b.y>GY){b.y=GY;b.vy*=-.3}}
        const x=b.k===2?b.px:b.x,y=b.k===2?b.py:b.y,a=Math.sin(Math.PI*Math.min(1,u*.85+.15))*edge(x,y)*shown;if(a<=.01)continue;dot(x,y,b.k===2?6:5,b.c,a*.75);if(b.k===4){dot(x,y,1.7,"#ffc2dc",a);continue}ctx.globalAlpha=a;ctx.strokeStyle=b.k===3?"#ffd9a0":b.k===4?"#ff86b8":"#d8ffff";ctx.lineWidth=b.k===4?1.5:1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-clamp(b.vx*.045,-14,14),y-clamp(b.vy*.045,-14,14));ctx.stroke()}
      bits=bits.filter(b=>b.t<b.d);if(bits.length>110)bits.splice(0,bits.length-110);ctx.restore();ctx.globalAlpha=1;
      // ---- in front: near petals
      for(let i=0;i<N;i++){const p=petals[i];if(p.z>=.8&&p.al>.02)petal(p,p.al)}
      ctx.restore();ctx.globalAlpha=1}}};
