// The pen. Scenes draw with it exactly as they draw on a canvas, but it only writes the strokes down.
// At the end of a picture it knows where on the screen something was drawn, so it uses a canvas of just that size,
// with the same pixels at the same place. Black screen around a small creature then costs nothing at all,
// and a picture that is the same as the last one is not drawn again.
"use strict";
class Pen{
  static P=["fillStyle","strokeStyle","lineWidth","lineCap","lineJoin","miterLimit","globalAlpha","globalCompositeOperation","font","textAlign","textBaseline","shadowBlur","shadowColor","shadowOffsetX","shadowOffsetY","imageSmoothingEnabled","imageSmoothingQuality","lineDashOffset","letterSpacing","filter"];
  static D=["#000000","#000000",1,"butt","miter",10,1,"source-over","10px sans-serif","start","alphabetic",0,"rgba(0, 0, 0, 0)",0,0,true,"low",0,"0px","none"];
  constructor(host,screenW,screenH){this.host=host;this.v=Pen.D.slice();this.dash=[];this.m=[1,0,0,1,0,0];this.stack=[];this.clipR=null;
    this.help=document.createElement("canvas").getContext("2d");this.layers=[0,1,2,3].map(i=>{const c=i?host.cloneNode():host;if(i){c.removeAttribute("id");c.style.display="none";host.parentNode.appendChild(c)}const l={c,g:c.getContext("2d",{alpha:!!i}),r:null,q:[],old:[],b:null,win:null,at:0};
      c.addEventListener("contextrestored",()=>{l.old=[]});return l});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)this.fresh()});this.px=0;this.drawn=0;this.sized=0;this.screen(screenW,screenH);this.on=0;this.path=null}
  get canvas(){return this.host}
  fresh(){for(const l of this.layers)l.old=[]}
  refit(){for(const l of this.layers){l.r=null;l.win=null;l.old=[]}}   // another scene: measure again
  screen(w,h){this.W=w;this.H=h;for(const l of this.layers){l.r=null;l.win=null;l.old=[]}}
  // ---- a new picture
  begin(small){if(small!==this.small)this.refit();this.small=small;this.now=performance.now();for(const l of this.layers){l.q.length=0;l.b=[1e9,1e9,-1e9,-1e9]}this.stack.length=0;this.clipR=null;this.on=0;this.tint=[];this.open()}
  open(){const l=this.layers[this.on];this.q=l.q;this.b=l.b;this.q.push(1,...this.m);for(let i=0;i<Pen.P.length;i++)this.q.push(2,i,this.v[i]);this.q.push(3,this.dash)}
  split(){if(this.small&&!this.stack.length&&this.on<3){this.on++;this.open()}}   // what follows may go on a canvas of its own
  wash(col,op="source-over"){this.tint.push([op,col])}   // a tint over everything
  // ---- where things are
  grow(x0,y0,x1,y1){const c=this.clipR;if(c){x0=Math.max(x0,c[0]);y0=Math.max(y0,c[1]);x1=Math.min(x1,c[2]);y1=Math.min(y1,c[3])}
    if(!(x0<x1&&y0<y1)&&!(x0!==x0))return false;if(x1<-2||y1<-2||x0>this.W+2||y0>this.H+2)return false;
    const b=this.b;if(x0!==x0||x1!==x1||y0!==y0||y1!==y1)return true;if(x0<b[0])b[0]=x0;if(y0<b[1])b[1]=y0;if(x1>b[2])b[2]=x1;if(y1>b[3])b[3]=y1;return true}
  box(x,y,w,h,e=0){const[a,b,c,d,E,F]=this.m,X=x+w,Y=y+h,p=a*x,q=a*X,r=c*y,s=c*Y,t=b*x,u=b*X,v=d*y,z=d*Y;
    return[E+Math.min(p,q)+Math.min(r,s)-e,F+Math.min(t,u)+Math.min(v,z)-e,E+Math.max(p,q)+Math.max(r,s)+e,F+Math.max(t,u)+Math.max(v,z)+e]}
  halo(){const v=this.v;return 2+(v[11]>0?v[11]*1.6+Math.max(Math.abs(v[13]),Math.abs(v[14])):0)}
  see(x,y,w,h){if(this.v[6]===0)return false;return this.grow(...this.box(x,y,w,h,this.halo()))}
  pt(x,y){const m=this.m,X=m[0]*x+m[2]*y+m[4],Y=m[1]*x+m[3]*y+m[5],p=this.path;if(X<p[0])p[0]=X;if(Y<p[1])p[1]=Y;if(X>p[2])p[2]=X;if(Y>p[3])p[3]=Y}
  pr(x,y,w,h){this.pt(x,y);this.pt(x+w,y);this.pt(x,y+h);this.pt(x+w,y+h)}
  ink(e){if(this.v[6]===0||!this.path||this.path[0]>this.path[2])return false;const p=this.path;return this.grow(p[0]-e,p[1]-e,p[2]+e,p[3]+e)}
  wide(){const v=this.v,m=this.m;return this.halo()+v[2]/2*Math.max(Math.hypot(m[0],m[1]),Math.hypot(m[2],m[3]))*(v[4]==="miter"?v[5]:1.5)}
  // ---- state
  set(i,x){if(this.v[i]===x)return;this.v[i]=x;this.q.push(2,i,x)}
  save(){this.stack.push([this.v.slice(),this.m,this.clipR,this.dash]);this.q.push(4)}
  restore(){const s=this.stack.pop();if(!s)return;[this.v,this.m,this.clipR,this.dash]=s;this.q.push(5)}
  put(a,b,c,d,e,f){if(a!==a||b!==b||c!==c||d!==d||e!==e||f!==f)return;this.m=[a,b,c,d,e,f];this.q.push(1,a,b,c,d,e,f)}
  setTransform(a,b,c,d,e,f){this.put(a,b,c,d,e,f)}
  transform(a,b,c,d,e,f){const m=this.m;this.put(m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5])}
  translate(x,y){const m=this.m;this.put(m[0],m[1],m[2],m[3],m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5])}
  scale(x,y){const m=this.m;this.put(m[0]*x,m[1]*x,m[2]*y,m[3]*y,m[4],m[5])}
  rotate(r){const c=Math.cos(r),s=Math.sin(r);this.transform(c,s,-s,c,0,0)}
  setLineDash(d){this.dash=d.slice();this.q.push(3,this.dash)}
  getTransform(){return new DOMMatrix(this.m)}
  // ---- paths
  beginPath(){this.path=[1e9,1e9,-1e9,-1e9];this.q.push(10)}
  closePath(){this.q.push(11)}
  moveTo(x,y){this.pt(x,y);this.q.push(12,x,y)}
  lineTo(x,y){this.pt(x,y);this.q.push(13,x,y)}
  quadraticCurveTo(a,b,x,y){this.pt(a,b);this.pt(x,y);this.q.push(14,a,b,x,y)}
  bezierCurveTo(a,b,c,d,x,y){this.pt(a,b);this.pt(c,d);this.pt(x,y);this.q.push(15,a,b,c,d,x,y)}
  arc(x,y,r,a,b,c=false){this.pr(x-r,y-r,r*2,r*2);this.q.push(16,x,y,r,a,b,c)}
  ellipse(x,y,r,s,o,a,b,c=false){const R=Math.max(r,s),X=o?R:r,Y=o?R:s;this.pr(x-X,y-Y,X*2,Y*2);this.q.push(17,x,y,r,s,o,a,b,c)}
  rect(x,y,w,h){this.pr(x,y,w,h);this.q.push(18,x,y,w,h)}
  roundRect(x,y,w,h,r=0){this.pr(x,y,w,h);this.q.push(19,x,y,w,h,r)}
  arcTo(a,b,c,d,r){this.pt(a,b);this.pt(c,d);this.q.push(20,a,b,c,d,r)}
  fill(r="nonzero",u="nonzero"){if(typeof r!=="string"){if(this.ready(r,this.halo()))this.q.push(25,r,u);return}if(this.ink(this.halo()))this.q.push(21,r)}
  // a ready-made Path2D: _b is the box it stays in; without one it may be anywhere
  ready(p,e){const b=p._b;if(this.v[6]===0)return false;return b?this.grow(...this.box(b[0],b[1],b[2],b[3],e)):this.grow(0,0,this.W,this.H)}
  stroke(p){if(p){if(this.ready(p,this.wide()))this.q.push(24,p);return}if(this.ink(this.wide()))this.q.push(22)}
  clip(r="nonzero"){if(typeof r!=="string")throw Error("pen: clip with a Path2D");const p=this.path||[0,0,0,0],c=this.clipR;this.clipR=c?[Math.max(c[0],p[0]-1),Math.max(c[1],p[1]-1),Math.min(c[2],p[2]+1),Math.min(c[3],p[3]+1)]:[p[0]-1,p[1]-1,p[2]+1,p[3]+1];this.q.push(23,r)}
  // ---- things
  fillRect(x,y,w,h){if(this.see(x,y,w,h))this.q.push(30,x,y,w,h)}
  strokeRect(x,y,w,h){const e=this.wide();if(this.v[6]&&this.grow(...this.box(x,y,w,h,e)))this.q.push(31,x,y,w,h)}
  text(k,s,x,y,w){const h=this.help,v=this.v;h.font=v[8];h.letterSpacing=v[18];h.textAlign=v[9];h.textBaseline=v[10];const z=h.measureText(s),e=this.wide();
    if(v[6]&&this.grow(...this.box(x-z.actualBoundingBoxLeft,y-z.actualBoundingBoxAscent,z.actualBoundingBoxLeft+z.actualBoundingBoxRight,z.actualBoundingBoxAscent+z.actualBoundingBoxDescent,e+3)))this.q.push(k,s,x,y,w)}
  fillText(s,x,y,w){this.text(32,s,x,y,w)}
  strokeText(s,x,y,w){this.text(33,s,x,y,w)}
  measureText(s){this.help.font=this.v[8];this.help.letterSpacing=this.v[18];return this.help.measureText(s)}
  createRadialGradient(...a){return this.help.createRadialGradient(...a)}
  createLinearGradient(...a){return this.help.createLinearGradient(...a)}
  createConicGradient(...a){return this.help.createConicGradient(...a)}
  createPattern(...a){return this.help.createPattern(...a)}
  drawImage(i,...a){if(i instanceof HTMLImageElement&&!(i.complete&&i.naturalWidth))return;
    // a drawing made by the page itself may have changed inside since the last picture: _v counts its changes, and without one it always counts as new
    const k=i instanceof HTMLImageElement?0:i._v??++Pen.n,n=a.length;let x=a[0],y=a[1],w,h;if(n>4){x=a[4];y=a[5];w=a[6];h=a[7]}else if(n>2){w=a[2];h=a[3]}else{w=i.naturalWidth||i.width;h=i.naturalHeight||i.height}
    if(this.see(x,y,w,h)){if(n>4)this.q.push(40,i,k,...a);else this.q.push(41,i,k,x,y,w,h)}}
  // ---- put it on the screen
  place(l){const b=l.b,W=this.W,H=this.H,r=l.r;if(!this.small)return r&&r[2]===W&&r[3]===H?r:[0,0,W,H];if(!(b[0]<b[2]))return r;
    const G=64,x0=Math.max(0,Math.floor((b[0]-2)/G)*G),y0=Math.max(0,Math.floor((b[1]-2)/G)*G),x1=Math.min(W,Math.ceil((b[2]+2)/G)*G),y1=Math.min(H,Math.ceil((b[3]+2)/G)*G),
      up=(v,m)=>Math.min(m,Math.max(256,Math.ceil(v/G)*G)),n=[up(x1-x0,W),up(y1-y0,H)],v=l.win;
    if(v){v[0]=Math.max(v[0],n[0]);v[1]=Math.max(v[1],n[1])}else{l.win=n;l.at=this.now}
    let w=r?r[2]:0,h=r?r[3]:0;
    if(n[0]>w||n[1]>h){w=Math.max(w,n[0]);h=Math.max(h,n[1])}
    else if(this.now-l.at>3000){const v=l.win;l.win=null;if(v[0]*v[1]<w*h*.8)[w,h]=v}                     // every 3 seconds: is a smaller one enough?
    if(r&&r[2]===w&&r[3]===h&&x0>=r[0]&&y0>=r[1]&&x1<=r[0]+w&&y1<=r[1]+h)return r;
    const at=(p,q,m,M)=>Math.max(0,Math.min(M-m,Math.round((p+q-m)/2)));return[at(x0,x1,w,W),at(y0,y1,h,H),w,h]}               // it follows a creature that moves about
  area(l){const r=this.place(l);return r?[r[0],r[1],r[0]+r[2],r[1]+r[3]]:[9e9,9e9,9e9,9e9]}
  end(){const L=this.layers,used=[],A=L[0],hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3],deep=this.tint.some(t=>t[0]!=="source-over");
    // The other canvases lie over the first like glass. Light that adds up, or a colour tint, can't be split that way: where they meet, it goes on the first one.
    for(let i=1;i<=this.on;i++){const l=L[i],b=l.b;if(!(b[0]<b[2]))continue;let on=true;
      if(deep||l.q.includes("lighter"))for(let j=0;j<i;j++)if((j===0||used.includes(j))&&(hit(L[j].b,b)||deep&&hit(this.area(L[j]),this.area(l))))on=false;
      if(on){used.push(i);continue}
      const a=A.b;for(const j of[...used,i]){const c=L[j].b;for(const x of L[j].q)A.q.push(x);a[0]=Math.min(a[0],c[0]);a[1]=Math.min(a[1],c[1]);a[2]=Math.max(a[2],c[2]);a[3]=Math.max(a[3],c[3])}used.length=0}
    for(const[op,col]of this.tint)for(const j of[0,...used])L[j].q.push(4,1,1,0,0,1,0,0,...(j&&op!=="source-over"?[2,6,1,2,7,"destination-over",2,0,"#000",30,0,0,this.W,this.H]:[]),2,6,this.v[6],2,7,j&&op==="source-over"?"source-atop":op,2,0,col,30,0,0,this.W,this.H,5);
    for(let i=0;i<4;i++)this.show(L[i],!i||used.includes(i))}
  show(l,on){if(!on){if(!l.off){l.off=true;l.c.style.display="none";l.old=[]}return}
    if(l.off!==false){l.off=false;l.c.style.display="block"}
    const r=this.place(l);if(!r){if(l.old.length||l.r){l.c.style.display="none";l.off=undefined;l.old=[];l.r=null}return}
    const o=l.r,c=l.c;if(!o||o[0]!==r[0]||o[1]!==r[1]||o[2]!==r[2]||o[3]!==r[3]||c.width!==r[2]||c.height!==r[3]){if(c.width!==r[2])c.width=r[2];if(c.height!==r[3])c.height=r[3];
      const X=100/this.W,Y=100/this.H;c.style.left=r[0]*X+"vw";c.style.top=r[1]*Y+"vh";c.style.width=r[2]*X+"vw";c.style.height=r[3]*Y+"vh";l.r=r;l.old=[];this.sized++}
    const q=l.q,p=l.old,n=q.length;if(p.length===n){let i=0;while(i<n&&(q[i]===p[i]||q[i]!==q[i]&&p[i]!==p[i]))i++;if(i===n)return}
    this.play(l,q,r[0],r[1],r[2],r[3]);this.px+=r[2]*r[3];this.drawn++;l.old=q;l.q=p}
  play(l,q,ox,oy,w,h){const g=l.g;g.reset?g.reset():(g.canvas.width=w);if(l===this.layers[0]){g.fillStyle="#000";g.fillRect(0,0,w,h)}const P=Pen.P;
    for(let i=0,n=q.length;i<n;)switch(q[i]){
      case 1:g.setTransform(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5]-ox,q[i+6]-oy);i+=7;break;
      case 2:g[P[q[i+1]]]=q[i+2];i+=3;break;
      case 3:g.setLineDash(q[i+1]);i+=2;break;
      case 4:g.save();i++;break;
      case 5:g.restore();i++;break;
      case 10:g.beginPath();i++;break;
      case 11:g.closePath();i++;break;
      case 12:g.moveTo(q[i+1],q[i+2]);i+=3;break;
      case 13:g.lineTo(q[i+1],q[i+2]);i+=3;break;
      case 14:g.quadraticCurveTo(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 15:g.bezierCurveTo(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5],q[i+6]);i+=7;break;
      case 16:g.arc(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5],q[i+6]);i+=7;break;
      case 17:g.ellipse(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5],q[i+6],q[i+7],q[i+8]);i+=9;break;
      case 18:g.rect(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 19:g.roundRect(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5]);i+=6;break;
      case 20:g.arcTo(q[i+1],q[i+2],q[i+3],q[i+4],q[i+5]);i+=6;break;
      case 21:g.fill(q[i+1]);i+=2;break;
      case 22:g.stroke();i++;break;
      case 24:g.stroke(q[i+1]);i+=2;break;
      case 25:g.fill(q[i+1],q[i+2]);i+=3;break;
      case 23:g.clip(q[i+1]);i+=2;break;
      case 30:g.fillRect(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 31:g.strokeRect(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 32:q[i+4]===undefined?g.fillText(q[i+1],q[i+2],q[i+3]):g.fillText(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 33:q[i+4]===undefined?g.strokeText(q[i+1],q[i+2],q[i+3]):g.strokeText(q[i+1],q[i+2],q[i+3],q[i+4]);i+=5;break;
      case 40:g.drawImage(q[i+1],q[i+3],q[i+4],q[i+5],q[i+6],q[i+7],q[i+8],q[i+9],q[i+10]);i+=11;break;
      case 41:g.drawImage(q[i+1],q[i+3],q[i+4],q[i+5],q[i+6]);i+=7;break;
      default:throw Error("pen "+q[i]+" at "+i)}}
}
Pen.n=1e9;
Pen.P.forEach((k,i)=>Object.defineProperty(Pen.prototype,k,{get(){return this.v[i]},set(x){if(i===6&&!(x>=0&&x<=1))return;if(i===2&&!(x>0&&x<1/0))return;this.set(i,x)}}));
