// Ember Bat and Storm Bat: hang from the camera hole, fly around, sleep in a nest in the corner. By Yukesh Kumar.
"use strict";
window.BATS=()=>{
  const M={"ember_low":[36,276,513,130.0,12.5,7],"ember_chg":[34,579,521,29.4,11.2,7],"ember_fly":[11,592,492,22.5,47.5,6],"ember_act":[12,608,442,26.2,90.6,6],"storm_low":[36,442,533,80.6,12.5,7],"storm_chg":[34,614,515,16.9,12.5,6],"storm_fly":[9,622,505,7.5,31.2,6],"storm_act":[12,614,404,9.4,70.0,6]},Q=1.6,T=Math.PI*2,sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u)},pick=a=>a[Math.random()*a.length|0],HX=210,HY=14,BX=228,BY=196;       // feet and body centre on the 440 x 400 stage
  function bat(k){
    const E=k==="ember",COL=E?"#ff8a2a":"#38d8ff",HI=E?"#ffe2a0":"#d8fbff",SPARK=E?["#ff7a1f","#ffb347","#ffd98a"]:["#46d9ff","#9beaff","#ffffff"];
    let mode,mt,stay,f,x,y,vx,vy,dir,turn,tx,ty,wait,sw,sv,old,fade,parts,bolts,act,ax0,ay0,ax1,ay1,grow,gA,flash,seen,shown,nextAct,cx=0,cy=0,plan,peek=0,rain,want=0,ghost=0;
    const im=n=>need(k+"_"+n),rdy=n=>{const i=im(n);return i.complete&&i.naturalWidth>0};
    const sc=()=>SZ()*.42/350,camY=()=>(running?NY()+(S.holeR||11):24)-3,nestW=()=>SZ()*.27;
    const nest=()=>{const w=nestW(),p=/^[tmb][lr]$/.test(S.nestAt||"")?S.nestAt:/^[tb][lr]$/.test(S.pos)?S.pos:"br",m=w*.62+8;return[p[1]==="l"?m:W-m,p[0]==="t"?m+44:p[0]==="m"?H*.5:H-m-30]};
    function init(){for(const n of["low","fly","chg"])im(n);mode=null;mt=0;f=0;x=NX();y=camY();vx=vy=0;dir=turn=1;tx=x;ty=y;wait=0;sw=.25;sv=0;old=null;fade=1;parts=[];bolts=[];act=null;grow=0;gA=0;flash=0;shown=0;nextAct=rnd(8,14);plan="nest";peek=0;rain=[]}
    function cell(n,i,al,g=ctx){const s=im(n),c=M[k+"_"+n];if(!s.complete||!s.naturalWidth||al<=.004)return;i=clamp(i|0,0,c[0]-1);g.globalAlpha=Math.min(1,al);g.drawImage(s,i%c[5]*c[1],(i/c[5]|0)*c[2],c[1],c[2],c[3],c[4],c[1]/Q,c[2]/Q);g.globalAlpha=1}
    const go=(n,i=0)=>{if(gA)old=[gA,f];gA=n;f=i;fade=old?0:1};
    const spark=(px,py,n,v,o={})=>{for(let i=0;i<n;i++){const a=rnd(0,T),q=rnd(.2,1)*v;parts.push(Object.assign({x:px,y:py,vx:Math.cos(a)*q,vy:Math.sin(a)*q,t:0,d:rnd(.5,1.3),r:rnd(1.2,2.8),c:pick(SPARK),g:E?-26:10},o))}};
    const mist=(px,py,n=1)=>{for(let i=0;i<n;i++)parts.push({m:1,x:px+rnd(-14,14),y:py+rnd(-10,10),vx:rnd(-9,9),vy:rnd(-8,4),t:0,d:rnd(1.4,2.8),r:rnd(14,40),c:E?"#7a3c1c":"#2f6f9e",g:0})};
    function strike(x0,y0,x1,y1,w=2.2,d=.42){const n=14,p=[[x0,y0]],L=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/L,ny=(x1-x0)/L,br=[];for(let i=1;i<n;i++){const u=i/n,o=rnd(-1,1)*L*.055;p.push([lerp(x0,x1,u)+nx*o,lerp(y0,y1,u)+ny*o]);if(Math.random()<.4){const a=Math.atan2(y1-y0,x1-x0)+rnd(-1,1)*.9,q=[p[i]];let e=p[i];for(let j=0;j<3;j++){e=[e[0]+Math.cos(a+rnd(-.5,.5))*L*.05,e[1]+Math.sin(a+rnd(-.5,.5))*L*.05];q.push(e)}br.push(q)}}p.push([x1,y1]);bolts.push({p,br,w,t:0,d})}
    const nearTop=()=>[NX()+rnd(-.36,.36)*W,H*rnd(.12,.3)];
    const newTarget=()=>{const w=Math.min(W*.5,SZ()*.62),near=S.pos==="w"||S.pos==="c"?1:.75;tx=clamp(W/2+rnd(-1,1)*W*.38*near,w*.35,W-w*.35);ty=clamp(H*(Math.random()<.5?rnd(.12,.34):rnd(.45,.78)),60,H-80);wait=rnd(2.2,4.4)};
    function leave(){if(mode==="nest"){const n=nest();x=n[0];y=n[1];vx=(W/2-x)*.9;vy=-SZ()*.5;mode="fly";mt=0;stay=rnd(11,18);newTarget();go("fly");spark(x,y,10,70);peek=0}else if(mode==="hang"){mode="wake";mt=0;go("chg")}}
    const special=()=>{if(mode==="nest"||mode==="hang")return leave();if(mode!=="fly"||!rdy("act"))return;mode="act";mt=0;go("act");ax0=x;ay0=y;const s=SZ()*.2;
      if(E){let n=0;do{ax1=rnd(s,W-s);ay1=rnd(H*.14,H*.8)}while(Math.hypot(ax1-ax0,ay1-ay0)<Math.min(W,H)*.45&&n++<20);if(Math.abs(ax1-ax0)>30)act={d:dir}}
      else{dir=x<W/2?1:-1;ax1=dir>0?W-s:s;ay1=clamp(y+rnd(-.14,.14)*H,H*.12,H*.8)}act={hit:0}};
    return{init,center:()=>[cx,cy],play:special,to(m){plan=m;stay=0},notify(){mode==="fly"?special():leave()},feed(){flash=1},greet(){leave()},
      draw(dt,t){
        if(!parts)init();im("act");const sl=!!st.sleepy,chg=st.charging&&!st.full,low=!st.charging&&st.level!=null&&st.level<.2,rest=sl||low||chg,s=sc(),z=SZ(),nw=nestW(),N=nest(),lvl=st.level==null?1:st.level;
        if(!rdy("low")||!rdy("fly"))return;if(!mode){mode="hang";stay=rnd(7,11);go(chg&&rdy("chg")?"chg":"low");shown=0}
        shown=Math.min(1,shown+dt*2);mt+=dt;fade=Math.min(1,fade+dt/.28);flash=Math.max(0,flash-dt*2.4);
        if(st.tap){if(mode==="fly")special();else if(mode==="nest"||mode==="hang"&&!rest)leave();else{sv+=2.6;flash=.7;spark(NX(),camY()+z*.2,8,80)}}
        const hole=[NX(),camY()];
        // ---- the nest in the corner
        const home=mode==="nest";peek+=((home&&mt>.35?1:0)-peek)*Math.min(1,dt*4);
        const NO=S.nest===false;if(!NO){ctx.save();ctx.translate(N[0],N[1]);const sq=home&&mt<.5?Math.sin(mt*20)*.06*(1-mt*2):0;PD_HOME.draw(ctx,"nest",nw,{pal:k,eyes:peek,look:Math.sin(t*.7)*(Math.sin(t*.23)>0?1:.2),t,glow:shown*(home?.75+.15*Math.sin(t*2):.32),squash:sq,sleep:home&&mt>9&&Math.sin(t*.5)>.2,dpr:DPR});ctx.restore();ctx.split&&ctx.split()}else{if(plan==="nest")plan="hang";if(mode==="nest")leave()}
        // ---- what it does next
        if(rest&&mode==="nest")leave();
        if(rest&&mode==="fly"&&plan!=="hang"){plan="hang";stay=Math.min(stay,1.2)}
        if(mode==="hang"){if(chg){if(gA!=="chg"&&rdy("chg")){go("chg");flash=1;grow=0}}else if(gA==="chg"){go("low")}stay-=dt;if(!rest&&stay<=0)leave()}
        else if(mode==="wake"&&f>=24){mode="fly";mt=0;stay=rnd(11,18);x=hole[0];y=hole[1]+s*165;vx=rnd(-1,1)*z*.4;vy=z*.5;dir=vx<0?-1:1;newTarget();wait=1;plan=plan==="nest"?"hang":"nest";go("fly");nextAct=rnd(5,9)}
        else if(mode==="nest"){stay-=dt;if(stay<=0)leave()}
        // ---- frames, always in plain order
        const was=f;
        if(mode==="hang"&&gA==="low")f=(f+dt*(sl?8:12))%M[k+"_low"][0];
        else if(mode==="hang"){const top=lerp(5,24,clamp((lvl-.05)/.9,0,1));if(f<top)f=Math.min(top,f+dt*11);else{grow+=dt;if(top<24?grow>1.1:(f=f+dt*9)>=33){grow=0;flash=.35;go("chg",top<24?0:21)}}}       // the light climbs into the wings as far as the battery has filled
        else if(mode==="wake")f+=dt*20;
        else if(mode==="act")f+=dt*9.5;
        else f=(f+dt*(13+clamp(-vy/z,-.3,1)*6))%M[k+"_fly"][0];
        // ---- moving
        let bx=x,by=y,rot=0,hidden=false,scale=1;
        if(mode==="fly"){
          stay-=dt;wait-=dt;if(st.touch){tx=st.touch.x;ty=st.touch.y;wait=1}else if(stay<=0){if(plan==="hang"){tx=hole[0];ty=hole[1]+s*150}else{tx=N[0];ty=N[1]-nw*.05}}else if(wait<0)newTarget();
          const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1,sp=z*(stay<=0?.95:.62)*Math.min(1,d/(z*.22)+.12);vx+=(dx/d*sp-vx)*Math.min(1,dt*2.1);vy+=(dy/d*sp+Math.sin(t*1.9)*z*.07-vy)*Math.min(1,dt*2.1);x+=vx*dt;y+=vy*dt;if(Math.abs(vx)>z*.1&&Math.sign(vx)!==dir){want+=dt;if(want>.12){dir=Math.sign(vx);want=0}}else want=0;
          const n=M[k+"_fly"][0];by=y-Math.sin((f/n)*T-(E?2.4:1.6))*z*.022;rot=clamp(vy/z*.55,-.42,.42)*dir;
          if(stay<=0&&d<z*.09){if(plan==="hang"){mode="hang";mt=0;stay=rnd(14,24);sw=clamp(vx/z,-.5,.5)*.8;sv=0;go("low")}else{mode="nest";mt=0;stay=rnd(12,22);gA=null;old=null;plan="hang";spark(N[0],N[1],8,60)}}
          else if(stay<=0&&plan==="nest"&&d<z*.3)scale=clamp(d/(z*.3),.25,1);
          if(mode==="fly"&&stay>3&&!st.touch){nextAct-=dt;if(nextAct<=0){nextAct=rnd(9,16);special()}}
          if(Math.random()<dt*(E?26:0))parts.push({x:bx-dir*rnd(.05,.2)*z,y:by+rnd(-.12,.1)*z,vx:-vx*.1+rnd(-14,14),vy:rnd(-18,10),t:0,d:rnd(.5,1.3),r:rnd(1.1,2.5),c:pick(SPARK),g:-22});
          if(!E){if(Math.random()<dt*12)mist(bx-dir*z*.14,by);if(Math.random()<dt*1.3){const a=rnd(0,T);strike(bx-dir*z*.06,by-z*.03,bx-dir*z*.06+Math.cos(a)*z*.2,by+Math.sin(a)*z*.16,1,.2);flash=Math.max(flash,.25)}if(Math.abs(vx)<z*.5&&Math.random()<dt*22)rain.push({x:bx+rnd(-.17,.17)*z,y:by+z*.1,l:rnd(6,11),t:0})}}
        else if(mode==="act"){const F=f;
          if(E){const u=sm((F-3.2)/3);x=lerp(ax0,ax1,u);y=lerp(ay0,ay1,u)-Math.sin(u*Math.PI)*z*.12;if(F>2.6&&F<6.6)for(let i=0;i<3;i++)parts.push({x:x+rnd(-.12,.12)*z,y:y+rnd(-.1,.1)*z,vx:rnd(-30,30),vy:rnd(-34,18),t:0,d:rnd(.7,1.7),r:rnd(1.2,3.2),c:pick([...SPARK,"#8a4a2a"]),g:14});if(was<6.6&&F>=6.6){flash=.9;spark(x,y,26,190);}}
          else{const u=clamp((F-3.2)/2,0,1);x=lerp(ax0,ax1,u*u*(2-u));y=lerp(ay0,ay1,u);if(!act.hit&&u>.35){act.hit=1;strike(ax0,ay0,ax1,ay1,2.8,.5);strike(ax0,ay0,ax1,ay1+rnd(-20,20),1.2,.38);flash=1;notchGlow=1.2;notchCol="#7fe9ff"}if(u>0&&u<1)mist(x-dir*z*.1,y,2);if(was<6.6&&F>=6.6){spark(x,y,16,150);dir=-dir}}
          bx=x;by=y;if(f>=M[k+"_act"][0]-1){mode="fly";mt=0;vx=dir*z*.3;vy=0;stay=Math.max(stay,4);newTarget();go("fly",E?0:0)}}
        if(dir!==turn){turn=dir;ghost=1}ghost=Math.max(0,ghost-dt/.13);
        // ---- behind it
        for(const p of parts)if(p.m){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const u=p.t/p.d;dot(p.x,p.y,p.r*(1+u)*z/392,p.c,Math.sin(Math.PI*Math.min(1,u))*.06*shown)}
        if(rain.length){ctx.strokeStyle="#8fd8f5";ctx.lineCap="round";ctx.lineWidth=1;for(const r of rain){r.t+=dt;r.y+=dt*z*.75;ctx.globalAlpha=.5*Math.max(0,1-r.t/.8);ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-1,r.y+r.l);ctx.stroke()}rain=rain.filter(r=>r.t<.8);ctx.globalAlpha=1}
        // ---- the bat
        const al=shown*(sl?.75:1);
        if(mode==="hang"||mode==="wake"){sv+=(-sw*7-sv*.7)*dt;sw+=sv*dt;const a=sw+.05*Math.sin(t*1.5)+.02*Math.sin(t*3.3),R=z*.2;cx=hole[0]+Math.sin(-a)*R;cy=hole[1]+R*1.1;
          dot(cx,cy,z*(.2+(chg?.08:0)),COL,al*((chg?.12+.05*Math.sin(t*3):.05)+flash*.2));
          ctx.save();ctx.translate(hole[0],hole[1]);ctx.rotate(a);const b=1+.012*Math.sin(t*1.7);ctx.scale(s*b,s/b);ctx.translate(-HX,-HY);if(old&&fade<1&&/low|chg/.test(old[0]))cell(old[0],old[1],(1-sm(fade))*al);cell(gA,f,(fade<1?sm(fade)*1.3:1)*al);if(flash>.03||chg){ctx.globalCompositeOperation="lighter";cell(gA,f,(flash*.5+(chg?.1+.08*Math.sin(t*3.4):0))*al)}ctx.restore();
          if(E&&Math.random()<dt*(chg?14:2.2))parts.push({x:cx+rnd(-.12,.12)*z,y:cy+rnd(0,.16)*z,vx:rnd(-8,8),vy:rnd(4,16),t:0,d:rnd(1,2.2),r:rnd(1,2.1),c:chg?pick(SPARK):pick(["#a05a30","#ff9a4a"]),g:chg?-34:10});if(!E&&Math.random()<dt*3)mist(cx,cy+z*.08);
          if(!E&&chg&&Math.random()<dt*(.8+lvl*2)){const q=rnd(-1,1);strike(cx+q*z*.06,cy,cx+q*z*rnd(.14,.24),cy+rnd(-.1,.14)*z,1,.18)}}
        else if(mode!=="nest"){cx=bx;cy=by;dot(bx,by,z*.24,COL,al*(.07+flash*.22));if(ghost>0){ctx.save();ctx.translate(bx,by);ctx.rotate(-rot);ctx.scale(-dir*s*scale,s*scale);ctx.translate(-BX,-BY);cell(gA,f,ghost*al);ctx.restore()}ctx.save();ctx.translate(bx,by);ctx.rotate(rot);ctx.scale(dir*s*scale,s*scale);ctx.translate(-BX,-BY);if(old&&fade<1&&/fly|act/.test(old[0]))cell(old[0],old[1],(1-sm(fade))*al);cell(gA,f,al*(1-ghost*.6)*(fade<1&&!(old&&/low|chg/.test(old[0]))?Math.min(1,sm(fade)*1.4):1));if(flash>.03){ctx.globalCompositeOperation="lighter";cell(gA,f,flash*.55*al)}ctx.restore()}
        else{cx=N[0];cy=N[1]}
        // ---- in front: sparks and lightning
        ctx.save();ctx.globalCompositeOperation="lighter";for(const p of parts){if(p.m)continue;p.t+=dt;p.vy+=p.g*dt;p.x+=(p.vx+Math.sin(t*3+p.r*9)*8)*dt;p.y+=p.vy*dt;const u=p.t/p.d,a=(u<.15?u/.15:1-(u-.15)/.85)*shown;if(a<=0)continue;dot(p.x,p.y,p.r*3.2,p.c,a*.6);dot(p.x,p.y,p.r*.9,HI,a)}
        for(const b of bolts){b.t+=dt;const a=Math.max(0,1-b.t/b.d)*(b.t*30%3<.7?.55:1);ctx.lineCap=ctx.lineJoin="round";for(const[c,w,o]of[["#1a9fd0",6,.22],["#46e4ff",2.4,.65],["#ffffff",1,1]]){ctx.strokeStyle=c;ctx.globalAlpha=a*o;ctx.lineWidth=b.w*w*.8;ctx.beginPath();b.p.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();ctx.lineWidth*=.5;for(const q of b.br){ctx.beginPath();q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()}}}
        ctx.restore();ctx.globalAlpha=1;bolts=bolts.filter(b=>b.t<b.d);parts=parts.filter(p=>p.t<p.d);if(parts.length>170)parts.splice(0,parts.length-170)}}}
  return{ember:bat("ember"),storm:bat("storm")}};
