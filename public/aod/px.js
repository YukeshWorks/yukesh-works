// PulseDeck AOD — eight pixel characters drawn live by code. By Yukesh Kumar.
"use strict";
const PX=(()=>{
// ---------- tiny pixel engine ----------
let cut=true,bare=false; // cut: no background, bare: no numbers either (used for exported files)
let PXL=0;const memo={},C=h=>memo[h]??=(255<<24|parseInt(h.slice(5,7),16)<<16|parseInt(h.slice(3,5),16)<<8|parseInt(h.slice(1,3),16))>>>0;
const mix=(a,b,k)=>{k=k<0?0:k>1?1:k;const f=s=>{const p=a>>>s&255,q=b>>>s&255;return(p+(q-p)*k|0)<<s};return(255<<24|f(16)|f(8)|f(0))>>>0};
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16),di=(x,y,k)=>B4[(y&3)<<2|x&3]<k;
const hs=n=>{n=Math.imul(n^n>>>15,0x2c1b3c6d);n=Math.imul(n^n>>>12,0x297a2d39);return((n^n>>>15)>>>0)/4294967296},h2=(a,b)=>hs(Math.imul(a|0,7349)+Math.imul(b|0,91193)+17);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,S=Math.sin,TAU=Math.PI*2,R=Math.random;
const F3={A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'65555',O:'25552',P:'65644',Q:'25563',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',Y:'55222',Z:'71247',0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71122',8:'75757',9:'75717','%':'51245',':':'02020','/':'11244','-':'00700','+':'02720','!':'22202','*':'25200'};
const F5={0:'eJJJJJe',1:'4c4444e',2:'eJ1248O',3:'O2421Je',4:'26aIO22',5:'OGU11Je',6:'68GUJJe',7:'O124888',8:'eJJeJJe',9:'eJJf12c'},V5={e:14,J:17,O:31,G:16,U:30,I:18,a:10,c:12,f:15};
const bits5=d=>[...F5[d]].map(c=>V5[c]??+c);
class G{constructor(cv,w,h){cv.width=w;cv.height=h;this.w=w;this.h=h;this.x=cv.getContext('2d');this.im=this.x.createImageData(w,h);this.b=new Uint32Array(this.im.data.buffer)}
 p(x,y,c){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h)this.b[y*this.w+x]=c}
 g(x,y){return x>=0&&y>=0&&x<this.w&&y<this.h?this.b[(y|0)*this.w+(x|0)]:0}
 r(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.p(x+i,y+j,c)}
 l(x0,y0,x1,y1,c,t=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++){const x=Math.round(x0+(x1-x0)*i/n),y=Math.round(y0+(y1-y0)*i/n);t>1?this.r(x,y,t,t,c):this.p(x,y,c)}}
 d(cx,cy,r,c,k=1){for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)if((x-cx)**2+(y-cy)**2<=r*r+.4&&(k>=1||di(x,y,k)))this.p(x,y,c)}
 glow(cx,cy,r,c,a){for(let y=Math.max(0,cy-r|0);y<=cy+r;y++)for(let x=Math.max(0,cx-r|0);x<=cx+r;x++){const q=1-Math.hypot(x-cx,y-cy)/r;if(q>0&&(!cut||this.g(x,y))){const k=Math.floor(q*a*5+B4[(y&3)<<2|x&3])/5;if(k>0)this.p(x,y,mix(this.g(x,y),c,k))}}}
 o(x,y,c,k){const v=this.g(x,y);if(v)this.p(x,y,mix(v,c,k));else if(k>.45)this.p(x,y,c)}
 t(s,x,y,c,o){if(bare)return;if(cut){let w=-1;for(const ch of String(s))w+=ch===' '?2:4;x|=0;y|=0;this.r(x-1,y-2,w+2,9,C('#14121c'));this.r(x-2,y-1,w+4,7,C('#14121c'));o=0}for(const pass of o?[1,0]:[0]){let X=x;for(const ch of String(s)){const f=F3[ch];if(f)for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(+f[j]>>(2-i)&1){if(pass)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])this.p(X+i+a,y+j+b,o);else this.p(X+i,y+j,c)}X+=ch===' '?2:4}}}
 big(s,x,y,k,c,o){if(bare)return;for(const pass of o?[1,0]:[0]){let X=x;for(const ch of String(s)){if(ch===':'){for(const yy of[2,4])this.r(X-pass,y+yy*k-pass,k+2*pass,k+2*pass,pass?o:c);X+=k*2;continue}bits5(ch).forEach((b,j)=>{for(let i=0;i<5;i++)if(b>>(4-i)&1)this.r(X+i*k-pass,y+j*k-pass,k+2*pass,k+2*pass,pass?o:c)});X+=k*6}}}
 spr(rows,x,y,pal,fl){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const c=pal[r[i]];if(c)this.p(x+(fl?r.length-1-i:i),y+j,c)}})}
 sky(a,b,y0,y1,n=7){if(cut){this.b.fill(0);return}for(let y=y0;y<y1;y++){const q=(y-y0)/(y1-y0)*n;for(let x=0;x<this.w;x++){const k=Math.min(n,Math.floor(q+B4[(y&3)<<2|x&3]))/n;this.b[y*this.w+x]=mix(a,b,k)}}}
 out(){this.x.canvas._v=(this.x.canvas._v||0)+1;this.x.putImageData(this.im,0,0)}}
// ---------- saved state ----------
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
let st={glass:0,gDay:day(),streak:0,last:'',exam:'',from:'',mins:25,wx:'rain'};try{Object.assign(st,JSON.parse(localStorage.getItem('pxw')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('pxw',JSON.stringify(st))}catch(e){}};
const sync=()=>{},dayN=s=>{const[a,b,c]=s.split('-').map(Number);return Math.round(Date.UTC(a,b-1,c)/864e5)};
if(!st.exam){const d=new Date();d.setDate(d.getDate()+12);st.exam=day(d);const f=new Date();f.setDate(f.getDate()-18);st.from=day(f)}
const W={};
// sky colours through the day: [hour, top, bottom, far hills, near hills]
const KEY=[[0,'#070a1f','#1a2350','#141a3e','#0c1029'],[5,'#141845','#5a3a6e','#2b2450','#171638'],[6.3,'#3b4a8c','#ff9a6b','#6b4a78','#33284f'],[8,'#4fa3d9','#ffe0a8','#6c9cb8','#37617a'],[12,'#2f93dd','#bfe8f5','#6fb3c9','#3c7f86'],[16.5,'#3f8fd0','#ffe3a6','#7fa6ae','#456f73'],[18.3,'#51408c','#ff7a4a','#7a3f6b','#3c2350'],[19.6,'#1d1d56','#a8466e','#3a2458','#1d1638'],[21,'#0a0e2c','#262a62','#191e48','#0e1230'],[24,'#070a1f','#1a2350','#141a3e','#0c1029']];
const skyAt=h=>{let i=0;while(i<KEY.length-2&&KEY[i+1][0]<=h)i++;const a=KEY[i],b=KEY[i+1],k=(h-a[0])/(b[0]-a[0]);return[1,2,3,4].map(j=>mix(C(a[j]),C(b[j]),k))};
const dark=h=>h<5.5||h>20?1:h<7?(7-h)/1.5:h>18.4?(h-18.4)/1.6:0;
// a running body: feet follow a real stride path, knees solved between hip and foot
function runner(g,x,y,ph,air,n){const sk=C(n>.5?'#c98f72':'#f0b48c'),hr=C('#2a1a2e'),sh=C('#ff5a4d'),s2=C('#c9343a'),pt=C('#232a4d'),p2=C('#171b36'),shoe=C('#fff6df'),L=5.6;
 const foot=q=>{q-=Math.floor(q);if(air)return q<.5?[5,5.5]:[-7,4.5];if(q<.38){const k=q/.38;return[6.5-13*k,10.2]}const k=(q-.38)/.62;return[-6.5+13*k,10.2-S(k*Math.PI)*(k<.5?6.4:4.6)]};
 const bob=air?0:Math.abs(S(ph*TAU))*1.5,hx=x,hy=y-10.5-bob;
 const leg=(q,c,sc)=>{const[fx,fy0]=foot(q),fy=fy0+bob*.75;let dx=fx,dy=fy,d=Math.min(Math.hypot(dx,dy),L*2-.1);const a=Math.atan2(dy,dx),b=Math.acos(clamp(d/(2*L),-1,1)),kx=hx+Math.cos(a-b)*L,ky=hy+S(a-b)*L,ex=hx+Math.cos(a)*d,ey=hy+S(a)*d;g.l(hx,hy,kx,ky,c,3);g.l(kx,ky,ex,ey,mix(c,sk,.75),2);g.r(Math.round(ex)-1,Math.round(ey)+1,4,2,sc)};
 const sx=hx+3,sy=hy-8,arm=(q,c,s)=>{const w=S(q*TAU)*1.05+(air?.5:0),ex=sx-S(w)*4.2,ey=sy+Math.cos(w)*4.2,hxx=ex+Math.cos(w*.9-.35)*4.4,hyy=ey-S(.55-w*.55)*3.4;g.l(sx,sy+1,ex,ey,c,2);g.l(ex,ey,hxx,hyy,s,2)};
 arm(ph+.5,s2,mix(sk,hr,.3));leg(ph+.5,p2,mix(shoe,hr,.35));
 for(let i=0;i<9;i++)g.r(Math.round(hx-1+i*.42),Math.round(hy-i),4,1,i>5?sh:i<1?pt:sh);g.r(Math.round(hx-1),Math.round(hy-5),2,4,s2);
 leg(ph,pt,shoe);arm(ph,sh,sk);
 const X=Math.round(hx+3),Y=Math.round(hy-15);g.r(X,Y+1,5,5,sk);g.r(X-1,Y-1,6,3,hr);g.r(X-1,Y+1,2,3,hr);g.p(X+5,Y+3,sk);g.p(X+3,Y+3,hr);g.r(X-1,Y+1,6,1,C('#ffd54a'));
 for(let i=1;i<8;i++)g.p(X-1-i,Y+1+Math.round(S(ph*TAU*1-i*.75)*(i*.28)),C(i<6?'#ffd54a':'#d99a22'));
 return[X+5,Y+2]}
let hourO=null;
W.run={w:128,h:60,s:{o:0,ph:0,j:9,nx:150,du:[]},draw(g,t,dt){const s=this.s,d=new Date(),h=hourO??d.getHours()+d.getMinutes()/60+d.getSeconds()/3600,[a,b,f,n]=skyAt(h),dk=clamp(dark(h),0,1),V=46;
 s.o+=dt*V;s.ph+=dt*2.15625;g.sky(a,b,0,44);
 if(!cut&&dk>.15)for(let i=0;i<34;i++){const x=(hs(i*3)*150-s.o*.01)%128,y=hs(i*3+1)*30;if(hs(i+90)<dk&&S(t*(1+hs(i)*2)+i)>-.6)g.p((x+128)%128,y,mix(b,C('#ffffff'),.75))}
 const sunK=(h-6)/12.6;if(!bare&&sunK>-.06&&sunK<1.06){const x=cut?46+sunK*22:10+sunK*108,y=33-S(clamp(sunK,0,1)*Math.PI)*25;g.glow(x,y,17,C('#fff3b8'),.55);g.d(x,y,5,C(h<8||h>17?'#ffd27a':'#fffbe0'))}
 const mk=((h+24-18.6)%24)/11.4;if(!bare&&mk<1.03){const x=cut?46+mk*22:10+mk*108,y=31-S(clamp(mk,0,1)*Math.PI)*23;g.glow(x,y,13,C('#9fb4ff'),.35);g.d(x,y,4.4,C('#eef2ff'));g.d(x+2.4,y-1.4,3.7,cut?0:mix(a,b,.3))}
 if(!cut)for(let i=0;i<4;i++){const x=((i*47-s.o*.05)%190+190)%190-30,y=8+hs(i+7)*13;for(const[q,z,r]of[[0,0,3],[4,-1,4],[9,0,3.4],[13,1,2]])g.d(x+q,y+z,r,mix(b,C(dk>.5?'#2c3468':'#ffffff'),.5))}
 if(!cut)for(let x=0;x<128;x++){const X=x+s.o*.09|0,y=33-Math.abs(((X*1.1)%46)-23)*.42-S(X*.13)*1.6;for(let j=y|0;j<48;j++)g.p(x,j,j-y<2&&(X*1.1)%46<23?mix(f,C('#ffffff'),.18*(1-dk)):f)}
 // town, with windows that light up at night
 const o=s.o*.32;if(!cut)for(let i=Math.floor(o/15)-1;i<(o+140)/15;i++){const x=Math.round(i*15-o),hh=8+hs(i*5)*15|0,ww=9+hs(i*5+1)*5|0;g.r(x,47-hh,ww,hh+2,n);if(hs(i+50)<.35)g.r(x+3,45-hh,1,3,n);for(let wy=0;wy<hh-4;wy+=3)for(let wx=2;wx<ww-2;wx+=3){const lit=hs(i*77+wy*9+wx);if(lit<.62)g.r(x+wx,49-hh+wy,1,2,dk>.25&&lit<.5?C(lit<.38?'#ffc966':'#9fd4ff'):mix(n,b,.16))}}
 const gr=mix(C('#7a5a44'),C('#191a35'),dk),gt=mix(C('#5fa04a'),C('#22355a'),dk);for(let y=48;y<60;y++)for(let x=0;x<128;x++){const X=x+(s.o|0)&63,q=h2(X>>1,y>>1);if(!cut||(y<50+(h2(X,3)*2.6|0)&&x>2&&x<125))g.p(x,y,y<50?(y===48&&X%5===0?mix(gt,C('#ffffff'),.25):gt):mix(gr,q>.8?0xffffffff:0xff000000,q>.8?.1:q<.25?.16:0))}
 // hurdles
 s.nx-=dt*V;if(s.nx<-10)s.nx=150+R()*190;const jx=s.nx-34;if(jx<13&&jx>0&&s.j>1)s.j=0;let up=0;if(s.j<1){s.j+=dt*1.75;up=S(clamp(s.j,0,1)*Math.PI)*13;if(s.j>=1)for(let i=0;i<7;i++)s.du.push([34+R()*6-3,48,-12-R()*22,-6-R()*10,.4])}
 {const x=Math.round(s.nx),c=C(dk>.5?'#c9cff0':'#ffffff'),r=C('#ff5a4d');g.r(x,41,1,8,c);g.r(x+5,41,1,8,c);for(let i=0;i<8;i++)g.r(x-1+i,40,1,3,(i>>1)&1?r:c)}
 if(up<=0&&(s.ph*2%1)<dt*4.4)for(let i=0;i<2;i++)s.du.push([29,47.5,-14-R()*16,-4-R()*8,.35]);
 for(const p of s.du){p[0]+=p[2]*dt;p[1]+=p[3]*dt;p[4]-=dt;g.r(p[0],p[1],p[4]>.2?2:1,p[4]>.2?2:1,mix(gt,C('#fff2d8'),.45))}s.du=s.du.filter(p=>p[4]>0);
 for(let i=-7;i<8;i++)if(di(i&3,0,1-up/22))g.p(34+i,49,mix(gt,0xff000000,.35));
 const[ex,ey]=runner(g,33,48-up,s.ph,up>1.5,dk);if(dk>.5)for(let i=1;i<26;i++)for(let j=-i*.3|0;j<=i*.42;j++)if(di(ex+i|0,ey+j|0,.5*(1-i/26)))g.o(ex+i,ey+j,C('#ffe9a6'),.6);
 const hh=Math.floor(h),mm=Math.floor(h%1*60),tx=`${hh%12||12}:${String(mm).padStart(2,'0')}`;g.big(tx,122-(tx.length*6-4)*2,4,2,C('#ffffff'),mix(a,0xff000000,.55));
 if(bare)return;g.r(6,54,116,3,cut?C('#1b1622'):mix(gr,0xff000000,.5));const k=Math.round(h/24*114);for(let i=0;i<k;i++)g.r(7+i,55,1,1,mix(C('#ff7a59'),C('#ffd54a'),i/114));g.r(6+k,53,2,5,C('#ffffff'));g.t(Math.round(h/24*100)+'%',6,4,C('#ffffff'),mix(a,0xff000000,.55))}};
// ---------- sand clock ----------
W.sand={w:128,h:60,s:{cur:'',set:[],fall:[],pile:new Float32Array(128),q:[],sec:-1,force:0},
 txt(){const d=new Date();return`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}`},
 pour(str,only){const s=this.s,k=3,W0=(str.length*6-4)*k-k+2;let X=Math.round(64-W0/2),i=0;for(const ch of str){const X0=X;X+=ch===':'?k*2:k*6;const ii=i++;if(only&&!only(ii))continue;const pt=[];if(ch===':'){for(const y of[2,4])for(let a=0;a<k*k;a++)pt.push([X0+a%k,10+y*k+(a/k|0)])}else bits5(ch).forEach((b,j)=>{for(let c=0;c<5;c++)if(b>>(4-c)&1)for(let a=0;a<k*k;a++)pt.push([X0+c*k+a%k,10+j*k+(a/k|0)])});
   pt.sort((a,b)=>b[1]-a[1]);pt.forEach(([x,y],n)=>s.q.push({x,ty:y,y:-2-R()*3,v:0,d:.35+(30-y)*.028+R()*.1+ii*.09,i:ii,c:hs(x*131+y*7)}))}},
 draw(g,t,dt){const s=this.s,n=this.txt(),d=new Date();
 if(n!==s.cur||s.force){const old=s.cur,same=n.length===old.length;for(const p of s.set)if(!same||s.force||n[p.i]!==old[p.i])s.fall.push({x:p.x,y:p.ty,v:-R()*14,d:(31-p.ty)*.022+R()*.12,c:p.c,vx:(R()-.5)*10});s.set=s.set.filter(p=>same&&!s.force&&n[p.i]===old[p.i]);s.drain=old?1.2:0;this.pour(n,same&&!s.force&&old?i=>n[i]!==old[i]:null);if(!old){for(let k=0;k<d.getSeconds();k++)for(let z=0;z<9;z++)this.land(64+(R()+R()-1)*7|0)}s.cur=n;s.force=0}
 const top=C('#0d0a16'),bot=C('#2b1320');g.sky(top,bot,0,60,5);
 if(!cut)for(let i=0;i<26;i++){const x=(hs(i)*128+t*(1.2+hs(i+9)*2))%128,y=(hs(i+40)*60+S(t*.5+i)*3);g.p(x,y,mix(g.g(x,y),C('#ff9a5a'),.16))}
 const col=(c,y)=>{const k=clamp(y/58,0,1),b=k<.4?mix(C('#ffe9a8'),C('#ffb347'),k/.4):mix(C('#ffb347'),C('#d8404f'),(k-.4)/.6);return c>.8?mix(b,C('#ffffff'),.4):c<.22?mix(b,C('#5a1838'),.35):b};
 for(const p of s.q){p.d-=dt;if(p.d<0){p.v+=150*dt;p.y+=p.v*dt}}
 s.q=s.q.filter(p=>{if(p.y>=p.ty){s.set.push(p);return false}return true});
 // every second one more pinch of sand leaves the colon
 if(d.getSeconds()!==s.sec){s.sec=d.getSeconds();if(s.sec)for(let i=0;i<9;i++)s.fall.push({x:64+(R()-.5)*2.4,y:26+R()*3,v:0,d:R()*.45,c:R(),vx:(R()-.5)*3})}
 for(const p of s.fall){p.d-=dt;if(p.d<0){p.v+=130*dt;p.y+=p.v*dt;p.x+=p.vx*dt}}
 s.fall=s.fall.filter(p=>{const x=clamp(p.x|0,0,127);if(p.y>=58-s.pile[x]){this.land(x);return false}return true});
 if(s.drain>0&&!s.fall.some(p=>p.y<44)){s.drain-=dt;for(let x=0;x<128;x++)s.pile[x]=Math.max(0,s.pile[x]-dt*26)}
 for(let x=0;x<128;x++)for(let y=0;y<s.pile[x];y++)g.p(x,58-y,col(hs(x*37+y*911),58-y));if(!cut)g.r(0,59,128,1,C('#5a1838'));
 if(cut)for(const p of s.set)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(!g.g(p.x+a,p.ty+b))g.p(p.x+a,p.ty+b,C('#2a0f1c'));
 for(const p of s.set){const sh=S(t*1.6+p.x*.12+p.ty*.2);g.p(p.x,p.ty,sh>.985?C('#ffffff'):col(p.c,p.ty+8))}
 for(const p of s.q)if(p.d<0)g.p(p.x,p.y,col(p.c,p.y+8));for(const p of s.fall)g.p(p.x,p.y,col(p.c,p.y+6));
 const D=['SUN','MON','TUE','WED','THU','FRI','SAT'][d.getDay()]+' '+d.getDate();g.t(D,4,4,C('#e08a5e'))},
 land(x){const p=this.s.pile;for(let i=0;i<40;i++){const l=x>0?p[x-1]:99,r=x<127?p[x+1]:99;if(p[x]>l+.9&&l<=r)x--;else if(p[x]>r+.9)x++;else break}p[clamp(x,0,127)]+=.42},tap(){this.s.force=1}};
// ---------- battery fire ----------
let bat={l:.72,c:false,real:false,cT:false};
W.fire={w:60,h:60,s:{f:new Float32Array(60*62),a:0,sp:[],l:.1},draw(g,t,dt){const s=this.s,X0=9,X1=51,Y0=8,Y1=54,ch=bat.c;s.l+=(bat.l-s.l)*Math.min(1,dt*2);const F=s.f,l=s.l,H=4+l*41;if(cut)g.b.fill(0);else g.r(0,0,60,60,C(ch?'#0a1018':'#120c0b'));
 if(!cut)g.glow(30,44,38,C(ch?'#2f7dff':l<.16?'#8a1010':'#ff5a1c'),.18+l*.3);
 s.a+=dt;while(s.a>1/30){s.a-=1/30;for(let x=X0;x<X1;x++)F[Y1*60+x]=36*(.82+.18*R())*(l<.16?.55+.35*S(t*3):1);for(let y=Y0-6;y<Y1;y++)for(let x=X0;x<X1;x++){const r=R()*3|0,sx=clamp(x+r-1+(S(t*1.7+y*.15)*.8|0),X0,X1-1),e=Math.min(x-X0,X1-1-x),cool=R()*2*36/H*(1+(e<6?(6-e)*.09:0));F[y*60+x]=Math.max(0,F[(y+1)*60+sx]-cool)}}
 const P=ch?['#0a1018','#0d2350','#1450a8','#1f8cf0','#54cfff','#c8f6ff','#ffffff']:['#120c0b','#4a1010','#a82410','#f0561a','#ffa02a','#ffe07a','#fffbe6'];
 for(let y=Y0;y<Y1;y++)for(let x=X0;x<X1;x++){const v=F[y*60+x]/36*6,i=Math.min(6,Math.floor(v+(B4[(y&3)<<2|x&3]-.5)*.8+.3));if(i>0)g.p(x,y,C(P[i]))}
 // the jar
 const e=C(ch?'#8fd0ff':l<.16?'#ff5a4a':'#d9cbb8'),e2=mix(e,0xff000000,.45);g.r(X0-3,Y0-1,2,Y1-Y0+2,e2);g.r(X1+1,Y0-1,2,Y1-Y0+2,e2);g.r(X0-2,Y0-3,X1-X0+4,2,e);g.r(X0-2,Y1+1,X1-X0+4,2,e);g.r(24,Y0-7,12,3,e);g.r(25,Y0-6,10,1,mix(e,0xffffffff,.5));g.r(X0-1,Y0+3,1,16,mix(e,0xffffffff,.4));
 for(let i=0;i<9;i++){const x=X0+2+i*4.6|0;g.r(x,Y1-3+(i%2),5,3,C(['#3a2018','#54301f'][i%2]));if(S(t*4+i*2)>0)g.p(x+2,Y1-2,C(P[4]))}
 if(R()<dt*(4+l*10))s.sp.push([X0+4+R()*(X1-X0-8),Y1-H*.7,R()*6-3,-14-R()*16,.9]);for(const p of s.sp){p[0]+=(p[2]+S(t*6+p[1])*5)*dt;p[1]+=p[3]*dt;p[4]-=dt;if(p[1]>Y0)g.p(p[0],p[1],C(p[4]>.5?P[5]:P[3]))}s.sp=s.sp.filter(p=>p[4]>0);
 const n=String(Math.round(bat.l*100)),w=n.length*12-2;g.big(n,30-w/2|0,24,2,C('#ffffff'),C('#120c0b'));
 if(ch){const k=S(t*5)>-.4;if(k)g.spr(['..#','.##','###','.##','##.','#..'],46,11,{'#':C('#fff27a')})}else if(l<.16&&S(t*6)>0)g.t('LOW',25,42,C('#ffffff'),C('#7a0f0f'))},tap(){}};
// ---------- water tank ----------
const FISH=[['#ff8a3d','#fff0d8'],['#ffd23f','#3a3a5c'],['#ff5c8a','#ffd0dd'],['#7cf2c6','#e9fff7'],['#b58cff','#f0e6ff'],['#ff6b4a','#ffffff'],['#5ad1ff','#fff27a'],['#ffb52e','#fff7c9']];
W.tank={w:60,h:60,s:{l:0,b:[],dr:[],z:0},draw(g,t,dt){const s=this.s,n=st.glass,goal=8,tg=n?10+Math.min(n,goal)/goal*39:3;s.l+=(tg-s.l)*Math.min(1,dt*1.8);s.z=Math.max(0,s.z-dt);
 g.sky(C('#16202a'),C('#1d2f3a'),0,60,4);const Y=x=>57-s.l+S(t*2.2+x*.2)*(.8+s.z*2)+S(t*3.4-x*.33)*(.5+s.z*1.4);
 for(let x=2;x<58;x++){const y0=Y(x);for(let y=y0|0;y<57;y++){const k=(y-y0)/46;let c=mix(C('#3cc6d8'),C('#0b3f78'),Math.floor(k*6+B4[(y&3)<<2|x&3])/6);const ray=((x+y*.55+S(t*.4)*6)%17+17)%17;if(ray<4&&di(x,y,.42*(1-k)))c=mix(c,C('#d8fff4'),.4);if(y-y0<1.2)c=C('#d9fbff');else if(y-y0<2.2)c=C('#7fe3ea');g.p(x,y,c)}}
 for(let x=2;x<58;x++){const h=3+S(x*.21)*1.3+S(x*.5)*.6;for(let y=57-h|0;y<57;y++)g.p(x,y,mix(C('#e8c98a'),C('#9c7446'),h2(x,y)))}
 for(const[bx,hh,c]of[[8,17,'#2fae6a'],[12,11,'#1f8a58'],[48,20,'#2fae6a'],[52,12,'#d0527c'],[44,9,'#d0527c']]){const H=Math.min(hh,s.l*.55);for(let i=0;i<H;i++){const x=bx+S(t*1.5+i*.35+bx)*i*.13;g.p(x,54-i,C(c));if(i%3===1)g.p(x+(i%2?1:-1),54-i,mix(C(c),0xffffffff,.22))}}
 g.r(28,51,7,4,C('#6b5a7c'));g.r(29,49,5,2,C('#8a78a0'));g.r(30,52,2,3,C('#22182f'));
 for(let i=0;i<Math.min(n,8);i++){const sp=.16+hs(i+3)*.14,q=t*sp+hs(i)*9,k=q%2,ph=PXL?t*TAU/PXL+i*1.9:0,fl=PXL?Math.cos(ph)<0:k>1,X=PXL?16+hs(i*7+2)*28+S(ph)*8:8+(fl?2-k:k)*38,big=i===7,room=Math.max(4,s.l-13),yy=54-6-room*((i*.37+.12)%1)+S(t*1.4+i)*1.6,f=FISH[i],a=C(f[0]),b=C(f[1]),dir=fl?-1:1,L=big?5:3.6,w=S(t*(7+i)+i)*1.4;
   for(let x=-L;x<=L;x+=.8){const r=Math.sqrt(Math.max(0,1-(x/L)**2))*(big?3:2.2);for(let y=-r;y<=r;y+=.8)g.p(X+x*dir,yy+y,y<-r*.3?mix(a,0xff000000,.18):i%3===1&&Math.abs(x)<1?b:y>r*.4?mix(a,b,.6):a)}
   for(let j=1;j<4;j++){g.p(X-(L+j)*dir,yy+j*.8+w*j*.3,a);g.p(X-(L+j)*dir,yy-j*.8+w*j*.3,a);g.p(X-(L+j-.5)*dir,yy+w*j*.3,b)}g.p(X+(L-1)*dir,yy-1,C('#0c1020'))}
 if(R()<dt*(1+n*.5))s.b.push([31+R()*2,50,R()*9]);for(const p of s.b){p[1]-=dt*11;const x=p[0]+S(t*3+p[2])*1.6;if(p[1]>Y(x|0)+1)g.p(x,p[1],C('#dffcff'));else p[1]=-9}s.b=s.b.filter(p=>p[1]>0);
 for(const p of s.dr){p[2]+=130*dt;p[1]+=p[2]*dt;if(p[1]>Y(p[0]|0)){s.z=1;p[3]=1}else g.r(p[0],p[1],2,2,C('#8fe9f2'))}s.dr=s.dr.filter(p=>!p[3]);
 const e=C('#cfe8ee');g.r(0,3,1,56,e);g.r(59,3,1,56,e);g.r(0,58,60,2,e);g.r(1,3,1,54,C('#4a6a78'));g.r(58,3,1,54,C('#4a6a78'));for(let y=8;y<22;y++)if(y!==17)g.o(4,y,0xffffffff,.45);
 g.t(n+'/'+goal,n>9?21:24,5,C('#ffffff'),C('#0c2533'));if(n>=goal&&S(t*3)>-.5)g.t('DONE',22,13,C('#fff27a'),C('#0c2533'))},
 tap(){if(st.glass<12){st.glass++;save();for(let i=0;i<14;i++)this.s.dr.push([27+R()*5,-2-i*2.4,20,0])}}};
// ---------- focus miner ----------
let fo={run:false,left:st.mins*60,at:0,done:0};const total=()=>st.mins*60;
W.mine={w:60,h:60,s:{o:0,b:[],q:0,hit:0},draw(g,t,dt){const s=this.s;if(fo.run){const n=Date.now();fo.left-=(n-fo.at)/1000;fo.at=n;if(fo.left<=0){fo.left=0;fo.run=false;fo.done=t}}
 const k=1-fo.left/total(),end=fo.left<=0,o=k*620,gy=41,L=16,Rr=44;s.o=o;
 const layers=['#7a4a32','#5c4350','#3f4468','#2f5a6b','#5a2f58','#6b2f2f'];
 for(let y=0;y<60;y++)for(let x=0;x<60;x++){const Y=Math.floor(y+o),q=Y/6|0,X=Math.floor((x+(q&1)*4)/8),in_=x>=L+(hs(Y)*2|0)&&x<Rr-(hs(Y+500)*2|0)&&y<gy;const li=clamp(Y/118|0,0,5),nx=Math.min(5,li+1),m=((Y%118)/118-.8)*5;let c=mix(C(layers[li]),C(layers[nx]),m>B4[(y&3)<<2|x&3]?1:0);
   if(in_)c=mix(c,0xff0a0608,.78);else{const r=h2(X,q);c=mix(c,r>.5?0xffffffff:0xff000000,Math.abs(r-.5)*.24);if((Y%6===0)||((x+(q&1)*4)%8===0))c=mix(c,0xff000000,.28);
     const ore=h2(X+31,q+77);if(ore<.1&&q>9){const a=(x+(q&1)*4)%8,b=Y%6;if((a>1&&a<6&&b>1&&b<5)&&h2(x,Y)>.3){c=C(['#ffd54a','#6fe8ff','#ff6f91','#8dff9a'][ore*40|0]);if(S(t*3+X+q)>.9)c=0xffffffff}}}
   const slab=y>=gy&&Math.abs(x-31)<21-(y-gy)*.9-hs(Y>>1)*3&&y<59;g.b[y*60+x]=cut&&!slab?0:c}
 if(!cut)for(let y=0;y<gy;y++){const Y=y+o|0;if(Y>8){g.p(L+4,y,C('#8a5a34'));g.p(L+8,y,C('#8a5a34'));if(Y%4===0)g.r(L+4,y,5,1,C('#b57a48'))}}
 if(end){g.glow(34,36,24,C('#ffe07a'),.8);g.r(28,34,13,7,C('#8a4a24'));g.r(28,34,13,2,C('#c97a3a'));g.r(33,34,3,3,C('#ffd54a'));for(let i=0;i<11;i++)g.p(28+i+1,33-(hs(i)*3|0),C(['#ffd54a','#6fe8ff','#ff6f91'][i%3]));for(let i=0;i<8;i++){const a=t*.8+i*TAU/8,r=13+S(t*3+i)*2;g.p(34+Math.cos(a)*r,34+S(a)*r*.7,C('#fff8d0'))}}
 // the miner
 s.q=fo.run?s.q+dt*1.7:0;const p=s.q%1,sw=fo.run?(p<.55?S(p/.55*Math.PI/2):p<.68?1-(p-.55)/.13*1.7:-.7+(p-.68)/.32*.7):0,mx=24,bob=fo.run?0:S(t*1.6)*.5+.5|0,dn=fo.run&&sw<0?1:0,sk=C('#f0b48c'),y=gy;
 g.r(mx,y-4,2,4,C('#2b3a63'));g.r(mx+4,y-4,2,4,C('#22305a'));g.r(mx-1,y-1,3,1,C('#3a2418'));g.r(mx+4,y-1,3,1,C('#3a2418'));g.r(mx-1,y-9+dn+bob,8,6-dn-bob,C('#3f6fd0'));g.r(mx,y-9+dn+bob,1,5-dn,C('#ffd54a'));g.r(mx+5,y-9+dn+bob,1,5-dn,C('#ffd54a'));
 const hy=y-15+dn+bob;g.r(mx+1,hy+2,6,4,sk);g.r(mx+1,hy+4,5,3,C('#c9742e'));g.p(mx+5,hy+3,fo.run||S(t*.9)>-.9?C('#1a1020'):sk);g.r(mx,hy,8,2,C('#ffb52e'));g.r(mx+1,hy-1,5,1,C('#ffd98a'));g.r(mx+7,hy,2,2,C('#fffbe0'));
 if(!end){const a=-1.15*sw+.45,sx=mx+5,sy=y-8+dn,ex=sx+Math.cos(a)*10,ey=sy+S(a)*10;g.l(sx,sy,ex,ey,C('#a8703c'));g.r(sx+Math.cos(a)*3|0,(sy+S(a)*3|0),2,2,sk);const nx=-S(a),ny=Math.cos(a);for(let i=-4;i<=4;i++)g.p(ex+nx*i-Math.cos(a)*Math.abs(i)*.35,ey+ny*i-S(a)*Math.abs(i)*.35,C(Math.abs(i)>2?'#ffffff':'#b9c4d6'))}
 if(fo.run&&p>.66&&s.hit<.5)for(let i=0;i<9;i++)s.b.push([36+R()*4,gy-1,R()*44-16,-26-R()*38,.7,R()]);s.hit=p>.66?1:0;
 for(const b of s.b){b[3]+=150*dt;b[0]+=b[2]*dt;b[1]=Math.min(gy-1,b[1]+b[3]*dt);b[4]-=dt;g.p(b[0],b[1],b[5]>.8?C('#ffe07a'):mix(C(layers[clamp((o+gy)/118|0,0,5)]),0xffffffff,.35))}s.b=s.b.filter(b=>b[4]>0);
 // lamp light: the dark is dithered in from the edges
 const lx=mx+9,ly=hy+1,rr=(end?46:30)+S(t*7)*.7;if(!cut)for(let yy=0;yy<60;yy++)for(let x=0;x<60;x++){const d=Math.hypot(x-lx-5,(yy-ly-4)*1.05)/rr;if(d>.45){const v=Math.min(.93,Math.floor((d-.45)*2.1*5+B4[(yy&3)<<2|x&3])/5*.93);if(v>0)g.b[yy*60+x]=mix(g.b[yy*60+x],0xff120a08,v)}}
 const m=Math.ceil(fo.left),z=`${m/60|0}:${String(m%60).padStart(2,'0')}`;if(end)g.t('DONE!',21,5,C('#fff27a'),C('#0a0608'));else{g.big(z,30-(z.length*6-5)|0,3,2,C('#ffffff'),C('#0a0608'));if(!fo.run)g.t(k>0?'PAUSED':'TAP',k>0?19:25,51,C('#ffd54a'),C('#0a0608'))}},
 tap(){if(fo.left<=0){fo.left=total();return}fo.run=!fo.run;fo.at=Date.now()}};
// ---------- streak tree ----------
let stTry=null;const streak=()=>{const gap=st.last?dayN(day())-dayN(st.last):99;return gap<=1?st.streak:0};
W.tree={w:60,h:60,s:{g:0,p:[],w:0},draw(g,t,dt){const s=this.s,n=stTry??streak(),done=st.last===day();s.g+=((n?.2+.8*Math.min(1,n/30)**.7:0)-s.g)*Math.min(1,dt*1.6);s.w=Math.max(0,s.w-dt);const G0=s.g;
 g.sky(C('#1f2b4a'),C('#f29a86'),0,48,8);g.glow(44,34,20,C('#ffe9b8'),.7);if(!cut)g.d(44,34,6,C('#fff0c4'));if(!cut)for(let x=0;x<60;x++){const y=40-S(x*.09+1)*4-S(x*.21)*1.4;for(let j=y|0;j<50;j++)g.p(x,j,C('#a85f78'))}
 for(let x=0;x<60;x++){const y=48-S(x*.07+.4)*2.4;for(let j=y|0;j<60;j++)if(!cut||Math.abs(x-30)<26&&j<y+10.5*Math.sqrt(Math.max(0,1-((x-30)/27)**2))-hs(x)*1.5)g.p(x,j,cut&&j-y>4+hs(x>>1)*2?C(h2(x>>1,j>>1)>.6?'#6b4636':'#7d5442'):j-y<1.4?C('#8fc46a'):mix(C('#4f8a4e'),C('#23513f'),Math.floor((j-y)/12*4+B4[(j&3)<<2|x&3])/4))}
 for(let i=0;i<22;i++){const x=cut?7+hs(i)*46:hs(i)*60,y=49+hs(i+30)*(cut?2.5:9),w=S(t*1.7+x*.2);g.l(x,y,x+w*1.4,y-3,C(i%3?'#6fae5a':'#a6d67c'));if(i%7===0&&n>3)g.p(x+w*1.4,y-4,C('#fff0a8'))}
 const ends=[],wind=S(t*1.1)*.05+S(t*2.3)*.025;
 const br=(x,y,a,len,d,id)=>{const own=clamp(G0*6.2-d*.95,0,1);if(own<=0)return;const L=len*own,ex=x+Math.cos(a)*L,ey=y+S(a)*L,th=d===0?1+Math.round(G0*3):d===1?1+Math.round(G0*1.3):1;for(let i=0;i<=L;i++){const q=i/Math.max(1,L),X=x+(ex-x)*q,Y=y+(ey-y)*q,w=Math.max(1,Math.round(th*(1-q*.35)));for(let j=0;j<w;j++)g.p(X-w/2+j+.5,Y,C(j<w*.4?'#8a5a4a':j===w-1&&w>1?'#3a2030':'#5c3640'))}
   if(own>.45&&d>1)ends.push([ex,ey,id,own]);if(d<5&&own>.8)for(const[da,k]of d===0?[[-.5,.72],[.42,.78],[-.04,.7]]:[[-.46-hs(id)*.3,.76],[.4+hs(id+9)*.3,.74]])br(ex,ey,a+da+wind*(d+1),len*(k+hs(id*3+da*10|0)*.08),d+1,id*3+(da>0?1:da<-.1?2:0))};
 if(n<=0&&stTry===null||n===0){g.r(29,48,3,2,C('#5c3640'));g.p(30,47,C('#a6d67c'));if(S(t*2)>0)g.p(31,46,C('#a6d67c'))}else br(30,50,-Math.PI/2+wind*.6,8+G0*6,0,1);
 for(const[x,y,id,o]of ends){const r=1+o*(1.2+hs(id)*1.5)*Math.min(1,.45+G0*.7),j=S(t*2+id)*.4,bl=n>=7;for(const[c,ox,oy,k]of bl?[['#c4487a',.6,.8,1],['#ff8fb3',0,0,.82],['#ffd6e2',-.7,-.8,.45]]:[['#3f7d45',.6,.8,1],['#7cc262',0,0,.8],['#c9ec8f',-.6,-.7,.4]])g.d(x+ox+j,y+oy,r*k,C(c))}
 if(n>=7&&ends.length&&R()<dt*(1+G0*4)){const e=ends[R()*ends.length|0];s.p.push([e[0],e[1],R()*9])}for(const p of s.p){p[1]+=dt*7;p[0]+=(S(t*2+p[2])*5-3)*dt;g.p(p[0],p[1],C(S(t*5+p[2])>0?'#ffd6e2':'#ff8fb3'));}s.p=s.p.filter(p=>p[1]<56);
 if(s.w>0){const x=14,y=18;g.r(x,y,8,6,C('#7fc4d8'));g.r(x,y,8,1,C('#d8f6ff'));g.l(x+8,y+4,x+12,y,C('#7fc4d8'));g.l(x-2,y+1,x-2,y+4,C('#4f8ba0'));for(let i=0;i<9;i++){const q=(t*2.2+i/9)%1;g.p(x+13+q*3+i%3,y+q*28,C('#c9f3ff'))}}
 g.big(n,4,4,2,C('#ffffff'),C('#1f2b4a'));g.t(n===1?'DAY':'DAYS',5+String(n).length*12,13,C('#ffffff'),C('#1f2b4a'));if(!done&&stTry===null&&S(t*2.4)>-.3)g.t('TAP TODAY',12,53,C('#ffffff'),C('#23513f'))},
 tap(){if(st.last!==day()){st.streak=streak()+1;st.last=day();save()}this.s.w=2.4}};
// ---------- exam rocket ----------
W.rocket={w:128,h:60,s:{L:0,p:[],sp:[]},draw(g,t,dt){const s=this.s,left=dayN(st.exam)-dayN(day()),span=Math.max(1,dayN(st.exam)-dayN(st.from||day())),k=left<=0?1:clamp(1-left/span,.06,.97);
 if(s.L>0){s.L+=dt;if(s.L>9)s.L=0}const T=s.L,lift=T>1.6?(T-1.6)**2.3*3.1:0,sh=T>.5&&T<4?(R()*2|0):0,cam=Math.min(26,lift*.35);
 g.sky(C('#0b1026'),C(T>1?'#7a3a3a':'#33406e'),0,60,7);if(!cut)for(let i=0;i<46;i++){const x=hs(i)*128,y=hs(i+99)*46+cam*.3;if(S(t*(1+hs(i+5)*2)+i*2)>-.7)g.p(x,y,C(i%5?'#8f9bd0':'#ffffff'))}
 if(!cut){g.d(112,13+cam*.3,7,C('#e8dcc0'));g.d(110,11+cam*.3,1.5,C('#c4b48f'));g.d(114,16+cam*.3,1.8,C('#c4b48f'));g.d(115,11+cam*.3,1,C('#c4b48f'))}
 const gy=52+cam;if(!cut)for(let x=0;x<128;x++){const y=gy-3-Math.abs(S(x*.06))*4-S(x*.17);for(let j=y|0;j<60;j++)g.p(x,j,C('#1a2140'))}if(!cut){g.r(0,gy,128,20,C('#2a2f45'));g.r(0,gy,128,1,C('#565d80'))}else{for(let j=0;j<6;j++)g.r(70+j*2,gy+j,42-j*4,1,C(j?'#3a4060':'#6a7298'))}g.r(74,gy-3,34,3,C('#4a5070'));g.r(74,gy-3,34,1,C('#8a92b8'));
 const bx=91+(sh?R()*2-1:0),by=gy-4;
 // tower
 for(let y=0;y<44;y++){g.p(78,gy-4-y,C('#b8503c'));g.p(74,gy-4-y,C('#7a3430'));if(y%5===0)g.r(74,gy-4-y,5,1,C('#b8503c'));else if(y%5<4)g.p(74+y%5,gy-4-y,C('#7a3430'))}if(T<1.6)for(const y of[12,26])if(k*38>y)g.r(79,gy-4-y,6,1,C('#d9745a'));if(S(t*3)>0)g.r(76,gy-49,2,2,C('#ff4a4a'));
 // rocket, revealed row by row as it gets built
 const RH=38,built=Math.round(RH*(T?1:k)),wd=y=>y<3?5:y<26?5:y<33?5-(y-26)*.45:Math.max(0,2.2-(y-33)*.45),ry=by-lift;
 for(let y=0;y<RH;y++){const w=wd(y),on=y<built;for(let x=-Math.round(w);x<=Math.round(w);x++){const X=Math.round(bx)+x,Y=Math.round(ry-y);if(on){let c=C(x<-w*.4?'#ffffff':x>w*.35?'#8d97b8':'#d5dcef');if(y>25)c=C(x<0?'#ff7a59':'#c9423a');if((y===12||y===13)&&true)c=C(x<w*.3?'#ff7a59':'#c9423a');if(y===6&&x%2)c=C('#4a5478');g.p(X,Y,c)}else if((Math.abs(x)>=Math.round(w)||y===RH-1||y%6===0)&&(x+y+(t*4|0))%3===0)g.p(X,Y,C('#6f86c8'))}}
 if(built>4)for(let i=0;i<9;i++)for(const d of[-1,1])for(let j=0;j<=4-i*.5;j++)g.p(Math.round(bx)+d*(6+j-(d<0?0:0)),Math.round(ry-i+1),C(d<0?'#ff7a59':'#a8342f'));if(built>22){g.d(Math.round(bx),Math.round(ry-19),2.4,C('#39406a'));g.d(Math.round(bx),Math.round(ry-19),1.5,C(S(t*2)>-.8?'#8fe4ff':'#fff27a'))}
 // crane and welders while it is being built
 if(!T&&left>0){const cx=bx+10+S(t*.35)*5,top=gy-47,hook=ry-built-4-Math.abs(S(t*.5))*3;g.r(78,top,34,1,C('#e8b04a'));for(let i=0;i<33;i+=3)g.p(79+i,top+1,C('#9c7030'));g.l(bx+S(t*.35)*3,top,bx+S(t*.35)*3,hook,C('#9aa3c8'));g.r(bx+S(t*.35)*3-3,hook,7,3,C('#d5dcef'));
   for(const[i,d]of[[0,-1],[1,1]]){const wy=Math.round(ry-built*(i?.98:.55)),X=Math.round(bx)+d*8;g.r(X-1,wy,3,1,C('#e8b04a'));g.r(X,wy-3,2,3,C(i?'#ffb52e':'#4fa3d9'));g.r(X,wy-5,2,2,C('#ffd98a'));if(S(t*(2.3+i)+i*2)>0){g.p(X-d*2,wy-2,C('#ffffff'));g.glow(X-d*2,wy-2,6,C('#9fe0ff'),.8*R());if(R()<.5)s.sp.push([X-d*2,wy-2,(R()*20-10),-R()*14,.5])}}}
 for(const p of s.sp){p[3]+=70*dt;p[0]+=p[2]*dt;p[1]+=p[3]*dt;p[4]-=dt;g.p(p[0],p[1],C(p[4]>.25?'#ffffff':'#ffb347'))}s.sp=s.sp.filter(p=>p[4]>0);
 // launch
 if(T>.3){const f=Math.min(1,(T-.3)),n=T>1.4?9:4;for(let i=0;i<n;i++)s.p.push([bx+R()*6-3,Math.min(gy-3,ry+4+R()*3),T<3?(R()-.5)*90:(R()-.5)*14,T<3?-R()*6:20+R()*20,1+R(),R()]);if(T>1.2){for(let y=0;y<15;y++){const w=3.6*(1-y/15)+R()*1.2;for(let x=-w;x<=w;x++)g.p(bx+x,ry+2+y,C(y<4?'#ffffff':y<9?'#ffe07a':'#ff7a2a'))}g.glow(bx,ry+8,30,C('#ff9a4a'),.55*f)}}else if(left<=1&&R()<.4)s.p.push([bx+R()*10-5,gy-4,(R()-.5)*20,-2,1,R()]);
 for(const p of s.p){p[0]+=p[2]*dt;p[1]+=p[3]*dt;p[2]*=1-dt*1.4;p[4]-=dt*.7;const r=1.2+(1.8-p[4])*2.2;if(p[4]>0)g.d(p[0],p[1],r,C(p[5]>.5?'#e8e2e0':'#b3a8b0'),clamp(p[4],0,1)*.95)}s.p=s.p.filter(p=>p[4]>0);if(s.p.length>150)s.p.splice(0,s.p.length-150);
 const d=Math.max(0,left),ink=C('#0b1026');if(T>0&&T<1.6)g.big(3-Math.floor(T/.54)||1,6,8,4,C('#ffd54a'),ink);else if(left<=0){g.t('TODAY!',7,8,C('#ffd54a'),ink);g.t('YOU ARE READY',7,17,C('#ffffff'),ink)}else{g.big(d,6,8,4,C('#ffffff'),ink);g.t(d===1?'DAY LEFT':'DAYS LEFT',7,40,C('#ffd54a'),ink)}
 if(left>0&&!T){const p=Math.round(k*100);g.t('BUILT '+p+'%',7,49,C('#aab4e0'),ink)}},tap(){this.go()},go(){if(!this.s.L)this.s.L=.01}};
// ---------- weather house ----------
const WX={rain:['#2a3a4e','#6f8796',24,1],storm:['#14182c','#454a66',22,1.4],clear:['#2f93dd','#bfe8f5',33,0],cloud:['#6f8ba3','#c9d3d6',27,.9],snow:['#5a6b8c','#c3cde0',-2,.9]};
W.home={w:128,h:60,s:{r:[],fl:0,nx:3,sn:0,bolt:null,ck:0,sm:[]},draw(g,t,dt){const s=this.s,w=st.wx,[a,b,tp0,cl]=WX[w],tp=st.city&&st.temp!=null?st.temp:tp0,wind=w==='storm'?1.5:w==='rain'?.45:.12;s.fl=Math.max(0,s.fl-dt*3.2);const F=s.fl>.65||s.fl>.25&&s.fl<.42;
 g.sky(F?C('#8f9ad8'):C(a),F?C('#e8ecff'):C(b),0,48,7);
 const nt=(h=>h<6||h>=19)(hourO??new Date().getHours());if(w==='clear'&&nt){g.glow(26,17,20,C('#cfdcff'),.45);g.d(26,17,6.5,C('#e8edff'));g.d(24,15,1.4,C('#b9c4e6'));g.d(28,19,1.9,C('#b9c4e6'));for(let i=0;i<9;i++)if(S(t*1.6+i*2.1)>-.5)g.p(42+hs(i*3+1)*52|0,3+hs(i*5+2)*14|0,C(i%3?'#cfdcff':'#fff6c8'))}else if(w==='clear'){g.glow(26,17,24,C('#fff6c0'),.8);for(let i=0;i<12;i++){const q=t*.3+i*TAU/12,r=9+(i%2)*2+S(t*2+i)*.8;g.l(26+Math.cos(q)*r,17+S(q)*r,26+Math.cos(q)*(r+3),17+S(q)*(r+3),C('#ffe07a'))}g.d(26,17,6.5,C('#ffe07a'));g.d(25,16,4.5,C('#fff6c8'));for(let i=0;i<3;i++){const x=(t*9+i*37)%150-10,y=13+i*5+S(t+i)*2,f=S(t*9+i*2)>0?1:0;g.p(x,y,C('#24405a'));g.p(x-1,y-f,C('#24405a'));g.p(x+1,y-f,C('#24405a'));g.p(x-2,y-f+(f?0:1),C('#24405a'));g.p(x+2,y-f+(f?0:1),C('#24405a'))}}
 // hills
 for(let x=0;x<128;x++){const y=cut?99:40-S(x*.045+.6)*6-S(x*.13)*1.5;for(let j=y|0;j<60;j++)g.p(x,j,mix(C(w==='snow'?'#aab8d2':w==='clear'?'#5f9e7a':'#3d5663'),C(a),.15));const y2=49-S(x*.05+2.4)*2.5;for(let j=y2|0;j<60;j++)if(!cut||Math.abs(x-63)<55&&j<y2+10*Math.sqrt(Math.max(0,1-((x-63)/57)**2))-hs(x)*1.6)g.p(x,j,cut&&j-y2>4+hs(x>>1)*2?C(h2(x>>1,j>>1)>.6?'#5f4234':'#74503f'):w==='snow'?mix(C('#ffffff'),C('#c3cfe6'),(j-y2)/9):j-y2<1.3?C(w==='clear'?'#a6d67c':'#5f8a62'):mix(C(w==='clear'?'#5f9e50':'#355a4a'),C('#1c3a33'),Math.floor((j-y2)/11*4+B4[(j&3)<<2|x&3])/4))}
 if(s.bolt&&s.fl>.2)for(let i=1;i<s.bolt.length;i++)g.l(...s.bolt[i-1],...s.bolt[i],C('#ffffff'),i<4?2:1);
 // tree in the wind
 {const bx=26,sw=(S(t*1.5)*.6+S(t*3.7)*.3+ (wind>1?.9:.2))*wind*3;for(let i=0;i<15;i++)g.r(bx+sw*(i/15)**2*.7,52-i,i<6?2:1,1,C('#4a3038'));const T=[[0,0,6],[-5,3,4.4],[5,2.5,4.8],[-2,-5,4.4],[3,-4,4]];for(const[c,ox,oy,k]of w==='snow'?[['#6f86a8',.8,1,1],['#dfe8f7',0,0,.86],['#ffffff',-1,-1.2,.55]]:[['#1d4a40',.8,1.2,1],[w==='clear'?'#4f9a4e':'#2f6a55',0,0,.86],[w==='clear'?'#9ed468':'#4f8f6c',-1.2,-1.4,.5]])for(const[x,y,r]of T)g.d(bx+1+sw+x+ox+S(t*4+x)*wind*.4,33+y+oy,r*k,C(c))}
 // house
 {const x=60,y=36,lit=w!=='clear'||nt;g.r(x,y,30,16,C('#c98a5e'));g.r(x,y,8,16,C('#a86a48'));for(let i=0;i<30;i+=3)g.r(x+i,y,1,16,mix(g.g(x+i,y+5),0xff000000,.14));for(let j=0;j<12;j++)g.r(x-3+j*.55|0,y-j,36-j*1.1|0,1,C(j%3===2?'#6b2f3c':'#96434c'));g.r(x+22,y-15,4,9,C('#7a5a5a'));g.r(x+21,y-16,6,2,C('#9c7a74'));g.r(x+4,y+6,6,10,C('#5a3230'));g.p(x+8,y+11,C('#ffd54a'));
  const wc=lit?C(S(t*7)>.93?'#ffb84a':'#ffd97a'):C('#8fd0ea');for(const X of[14,22]){g.r(x+X-1,y+4,7,7,C('#5a3230'));g.r(x+X,y+5,5,5,wc);g.r(x+X+2,y+5,1,5,C('#5a3230'));g.r(x+X,y+7,5,1,C('#5a3230'))}
  if(lit){g.glow(x+20,y+8,17,C('#ffb84a'),.32);const q=(t*.12)%1,cx=x+15+Math.round(S(t*.3)*.6+.5);g.r(cx,y+8,2,2,C('#2a1a1a'));g.p(cx,y+7,C('#2a1a1a'));g.p(cx+1,y+7,C('#2a1a1a'))}
  if(w==='snow'){s.sn=Math.min(3,s.sn+dt*.12);for(let j=0;j<Math.ceil(s.sn)+1;j++)g.r(x+2+j,y-12-j+1,26-j*2,1,C('#ffffff'));g.r(x-3,y,36,1,C('#ffffff'));for(let i=0;i<9;i++)if(hs(i)>.5)g.r(x-2+i*4,y+1,1,1+hs(i+4)*2,C('#dff2ff'));g.r(x+20,y-17,8,2,C('#ffffff'))}else s.sn=0;
  if(w!=='clear'&&R()<dt*5)s.sm.push([x+24,y-17,0]);for(const p of s.sm){p[2]+=dt;p[1]-=dt*6;p[0]+=dt*(wind*7+S(t+p[2]*3)*2);if(p[2]<2.6)g.d(p[0],p[1],1+p[2]*1.1,C('#d8dce6'),.75*(1-p[2]/2.6))}s.sm=s.sm.filter(p=>p[2]<2.6);
  for(let i=0;i<9;i++){const X=x+(cut?33:36)+i*(cut?3.4:4)|0;if(cut&&i>7)break;g.r(X,47,2,6,C(w==='snow'?'#dbe4f2':'#d9c2a0'));g.r(X-1,49,4,1,C('#b89a78'))}}
 // clouds
 if(cl)for(let i=0;i<8;i++){const x=cut?12+i*11.5+S(t*.4+i)*2.5:((i*23+t*(2+wind*6))%176+176)%176-24,y=cut?4+hs(i+3)*4:3+hs(i+3)*8;if(cut&&i>5)break;for(const[q,z,r]of[[0,2,5],[7,0,7],[15,1,6],[22,3,4]]){g.d(x+q,y+z+1.4,r,mix(C(a),0xff000000,F?0:.22))}for(const[q,z,r]of[[0,2,5],[7,0,7],[15,1,6],[22,3,4]])g.d(x+q-.6,y+z-.6,r*.86,F?C('#ffffff'):mix(C(a),C(b),w==='cloud'||w==='snow'?.8:.42),w==='cloud'?1:.92)}
 // rain, snow
 if(w==='rain'||w==='storm'){const n=w==='storm'?70:44,V=w==='storm'?150:112;for(let i=0;i<n;i++){const v=V*(.8+hs(i)*.4),T=t*v/62+hs(i+7)*9,k=T%1,X=((hs(i*3+(T|0)*71)*150+k*wind*24-12)|0),gyy=50+hs(i+60)*8,Y=k*gyy;if(cut&&(X<8||X>118||k<.2))continue;g.l(X,Y,X+wind*1.4,Y+3,cut?C('#9fd2f2'):mix(g.g(X,Y),C('#d2ecff'),.62));if(k>.93){g.p(X-1,gyy-1,C('#d2ecff'));g.p(X+2,gyy-1,C('#d2ecff'))}}if(!cut)for(const[x,l]of[[40,9],[100,14],[14,7]])for(let i=0;i<l;i++)g.p(x+i,56,mix(C('#9fc4d8'),C(b),.5+.5*S(t*5+i)))}
 if(w==='snow')for(let i=0;i<64;i++){const T=t*(.13+hs(i)*.1)+hs(i+3)*7,k=T%1,X=((hs(i*5+(T|0)*13)*140+S(t*1.2+i)*3)|0)-4;if(cut&&(X<8||X>118||k<.18))continue;g.r(X,k*(cut?52:56),i%7?1:2,i%7?1:2,C(i%3?'#ffffff':'#dfe8f7'))}
 if(w==='storm'){s.nx-=dt;if(s.nx<0){s.nx=2.4+R()*4;s.fl=1;let x=95+R()*26,y=8;s.bolt=[[x|0,y]];while(y<44){x+=R()*10-5;y+=4+R()*5;s.bolt.push([x|0,y|0])}}}
 if(!bare&&st.city&&st.temp!=null){const o=mix(C(a),0xff000000,.6),z=String(Math.abs(tp)),X=121-z.length*12;if(tp<0){g.r(X-7,11,6,4,o);g.r(X-6,12,4,2,C('#ffffff'))}g.big(z,X,6,2,C('#ffffff'),o);g.spr(['.#.','#.#','.#.'],122,5,{'#':C('#ffffff')})}const nm={rain:'RAIN',storm:'STORM',clear:'CLEAR',cloud:'CLOUDY',snow:'SNOW'}[w];if(bare)return;if(!st.city){g.t('SET CITY',92,8,C('#ffd54a'));return}g.t(nm,125-nm.length*4,24,C('#ffffff'),mix(C(a),0xff000000,.5))},
 tap(){const k=Object.keys(WX);st.wx=k[(k.indexOf(st.wx)+1)%k.length];save()}};
if(st.gDay!==day()){st.gDay=day();st.glass=0;save()}
// real weather for the city the person typed (Open-Meteo, no account needed)
const codes=c=>c>=95?'storm':c>=71&&c<=77||c===85||c===86?'snow':c>=51?'rain':c>=2?'cloud':'clear';let wAt=0;
async function weather(force){if(!st.lat||!force&&Date.now()-wAt<18e5)return;wAt=Date.now();try{const r=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${st.lat}&longitude=${st.lon}&current=temperature_2m,weather_code`)).json();st.temp=Math.round(r.current.temperature_2m);st.wx=codes(r.current.weather_code);save()}catch(e){wAt=Date.now()-17e5}}
async function setCity(q){const r=await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(q))).json(),c=r.results&&r.results[0];if(!c)return null;Object.assign(st,{city:c.name,lat:c.latitude,lon:c.longitude,temp:null});save();await weather(true);return c.name}
return{W,G,st,save,day,streak,weather,setCity,bat,fo:()=>fo,mins(v){if(st.mins!==v){st.mins=v;save();fo={run:false,left:v*60,at:0,done:0}}},mode(a,b){cut=a;bare=b},hour(h){hourO=h},loop(v){PXL=v},focus(o){Object.assign(fo,o)},tryStreak(n){stTry=n}}})();
// scenes for the always-on screen: small, no background, crisp whole pixels
function pxScene(key){let w=null,cv=null,cx=0,cy=0;
  return{init(){if(!w){w=PX.W[key];cv=document.createElement("canvas");w.g=new PX.G(cv,w.w,w.h)}},center(){return[cx,cy]},
    draw(dt,t){const wide=w.w>60,q=Math.min(W,H)*(S.size||100)/100*(wide?.66:.36),a=ctx.getTransform().a||1,m=Math.max(1,Math.round(q*a/w.w)),px=q*a<w.w?q/w.w:m/a,ww=w.w*px,hh=w.h*px;
      [cx,cy]=anc(Math.max(ww*.44,hh*.5));cx=clamp(cx,ww/2+6,Math.max(ww/2+6,W-ww/2-6));
      PX.bat.l=st.level??1;PX.bat.c=!!st.charging;if(key==="mine")PX.mins(S.pxMin||25);if(key==="home")PX.weather();
      if(st.tap&&running&&Math.abs(st.tap.x-cx)<ww*.62&&Math.abs(st.tap.y-cy)<hh*.75)w.tap&&w.tap();
      if(PX.st.gDay!==PX.day()){PX.st.gDay=PX.day();PX.st.glass=0;PX.save()}
      w.draw(w.g,t,dt);w.g.out();const s=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=q*a<w.w;ctx.globalAlpha=st.sleepy?.8:1;ctx.drawImage(cv,Math.round((cx-ww/2)*a)/a,Math.round((cy-hh/2)*a)/a,ww,hh);ctx.globalAlpha=1;ctx.imageSmoothingEnabled=s}}}
const PXS=[["px_run","run","🏃","Day runner","Runs through your day. The bar shows how much of today is gone."],["px_sand","sand","⏳","Sand clock","A clock made of falling sand. The pile is your seconds."],["px_fire","fire","🔋","Battery fire","Flame height is your battery. Blue while charging."],["px_tank","tank","🐠","Water tank","Tap for each glass you drink. A new fish moves in every time."],["px_mine","mine","⛏️","Focus miner","Tap to start. He digs while you study and finds treasure at the end."],["px_tree","tree","🌸","Streak tree","Tap once a day when your habit is done and it grows."],["px_rocket","rocket","🚀","Exam rocket","Built a little every day, launches on your exam day."],["px_home","home","🏠","Weather house","Real weather for your city around a tiny house."]];
