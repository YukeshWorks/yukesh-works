// Reads the words in pictures, on this device. Nothing is uploaded. English first; Tamil and Hindi are tried when English does not fit.
const DIR=new URL('../vendor/ocr/',import.meta.url).href;
const jobs={};let chain=Promise.resolve();
async function worker(langs){
  if(!jobs[langs])jobs[langs]=(async()=>{
    const m=await import(DIR+'tesseract.esm.min.js'),T=m.default||m;
    return T.createWorker(langs.split('+'),1,{workerPath:DIR+'worker.min.js',corePath:DIR.slice(0,-1),langPath:DIR.slice(0,-1),workerBlobURL:false,gzip:true});
  })().catch(e=>{delete jobs[langs];throw e});
  return jobs[langs];
}
async function run(langs,c){
  const {data}=await (await worker(langs)).recognize(c,{},{blocks:true,text:false}),lines=[],min=langs==='eng'?45:15;let sum=0,n=0;
  for(const b of data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines){
    const w=l.words.filter(x=>x.confidence>=min&&/[\p{L}\p{N}]/u.test(x.text));
    if(!w.length)continue;
    const t=w.map(x=>x.text).join(' ').replace(/\u200c/g,'').trim();if((t.match(/[\p{L}\p{N}]/gu)||[]).length<2)continue;
    lines.push(t);for(const x of w){sum+=x.confidence*x.text.length;n+=x.text.length}
  }
  return {lines,sure:n?sum/n:0,n};
}
/** Words in a canvas, one line of text per line. '' when there are none. */
export function readCanvas(c){
  const job=chain.then(async()=>{
    if(c.width<24||c.height<12)return '';
    let r=await run('eng',c);
    if(r.sure<78){const o=await run('tam+hin',c);if(/[\u0900-\u097f\u0b80-\u0bff]{2}/.test(o.lines.join(' '))&&(o.sure>r.sure+4||o.n>r.n*1.5))r=o}
    return r.lines.join('\n');
  });
  chain=job.catch(()=>{});return job;
}
/** Draws a picture at a size that suits reading: small ones larger, huge ones smaller, see-through parts white. */
export function toCanvas(src,w,h){
  const long=Math.max(w,h),k=long>2600?2600/long:long<1100?Math.min(3,1100/long):1,c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(src,0,0,c.width,c.height);return c;
}
/** Words in a picture file (JPG, PNG, WebP, GIF, BMP…). Throws when the browser cannot show the picture. */
export async function readImage(blob){
  let b;try{b=await createImageBitmap(blob)}catch(e){throw new Error('this picture could not be opened')}
  try{if(Math.min(b.width,b.height)<16)return '';return await readCanvas(toCanvas(b,b.width,b.height))}finally{b.close()}
}
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
/** Where the pictures sit on a PDF page, in page units. */
async function pictures(page,vp){
  const O=pdfjsLib.OPS,{fnArray:f,argsArray:a}=await page.getOperatorList(),out=[],st=[];let m=vp.transform;
  for(let i=0;i<f.length;i++){
    const op=f[i];
    if(op===O.save)st.push(m);else if(op===O.restore)m=st.pop()||m;else if(op===O.transform)m=mul(m,a[i]);
    else if(op===O.paintFormXObjectBegin){st.push(m);if(a[i]&&a[i][0])m=mul(m,a[i][0])}else if(op===O.paintFormXObjectEnd)m=st.pop()||m;
    else if(op===O.paintImageXObject||op===O.paintInlineImageXObject||op===O.paintImageMaskXObject){
      const xs=[m[4],m[4]+m[0],m[4]+m[2],m[4]+m[0]+m[2]],ys=[m[5],m[5]+m[1],m[5]+m[3],m[5]+m[1]+m[3]];
      const x=Math.max(0,Math.min(...xs)),y=Math.max(0,Math.min(...ys)),w=Math.min(vp.width,Math.max(...xs))-x,h=Math.min(vp.height,Math.max(...ys))-y;
      if(w>40&&h>14&&w*h>vp.width*vp.height*.008)out.push({x,y,w,h,id:op===O.paintImageXObject?String(a[i][0])+Math.round(w)+'x'+Math.round(h):''});
    }
  }
  return out;
}
/** Words in the pictures of one PDF page. text = the words the page already has; seen = pictures read on earlier pages (logos). */
export async function readPdfPage(page,text,seen){
  const vp=page.getViewport({scale:1}),scan=text.replace(/\s/g,'').length<12;
  let boxes=await pictures(page,vp);
  if(scan){if(!boxes.length&&!(await page.getOperatorList()).fnArray.length)return '';boxes=[{x:0,y:0,w:vp.width,h:vp.height,id:''}]}
  else{
    boxes=boxes.filter(b=>!b.id||!seen.has(b.id));if(!boxes.length)return '';
    if(boxes.length>6){const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));boxes=[{x,y,w:Math.max(...boxes.map(b=>b.x+b.w))-x,h:Math.max(...boxes.map(b=>b.y+b.h))-y,id:''}]}   // sliced pictures: read as one
  }
  const k=Math.min(3.2,2600/Math.max(vp.width,vp.height)),v=page.getViewport({scale:k}),c=document.createElement('canvas');
  c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);await page.render({canvasContext:c.getContext('2d',{willReadFrequently:true}),viewport:v}).promise;
  const have=new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])),out=[];
  for(const b of boxes){
    if(b.id)seen.add(b.id);
    const p=document.createElement('canvas');p.width=Math.max(1,Math.round(b.w*k));p.height=Math.max(1,Math.round(b.h*k));p.getContext('2d').drawImage(c,-b.x*k,-b.y*k);
    for(const l of (await readCanvas(p)).split('\n')){
      const w=l.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];if(w.length&&(scan||w.filter(x=>have.has(x)).length<w.length*.7))out.push(l);   // typed words lying over a picture are already in the page
    }
    p.width=p.height=0;
  }
  c.width=c.height=0;return out.join('\n');
}
