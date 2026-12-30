'use strict';
const {sharp,canvas,fonts,hash,check}=require('./runtime.cjs');
const specs = [
  ['lock','手机锁屏','9:20',1440,3200,[9/16,9/19.5,9/20,9/21]],
  ['home','手机桌面','9:20',1440,3200,[9/16,9/19.5,9/20,9/21]],
  ['tablet','平板竖屏','3:4',1536,2048,[3/4,4/3]],
  ['wide','电脑横屏','16:9',3840,2160,[16/10,16/9,21/9]]
];
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function xmp(title,desc) {
  return '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>'+
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'+
    '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">'+
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">'+esc(title)+'</rdf:li></rdf:Alt></dc:title>'+
    '<dc:description><rdf:Alt><rdf:li xml:lang="x-default">AI 生成图像 · '+esc(desc)+'</rdf:li></rdf:Alt></dc:description>'+
    '<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType>'+
    '</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
}
// Compute the center-fill region shared by all preview ratios. Move the crop
// inside the original; never squeeze it. Explicit anchors control the free travel.
function crop(c,key,source,w,h,ratios) {
  const W=source.width,H=source.height, ratio=w/h;
  const width=Math.min(W,Math.round(H*ratio)),height=Math.min(H,Math.round(W/ratio));
  const subject=c.subjects?.[source.role], anchor=c.anchors?.[key];
  const marginX=(1-Math.min(1,...ratios.map(r=>r/ratio)))/2;
  const marginY=(1-Math.min(1,...ratios.map(r=>ratio/r)))/2;
  function placement(original,size,axis,margin) {
    const travel=original-size;
    if(anchor||!subject)return Math.round(travel*(anchor?.[axis]??0.5));
    const start=subject[axis]*original, end=subject[axis+2]*original;
    const target=axis===0?(key==='wide'?.63:.50):({lock:.62,home:.64,tablet:.55,wide:.53})[key];
    const ideal=(start+end)/2-size*target;
    const pad=(margin+.028)*size;
    const lower=Math.max(0,end-size+pad), upper=Math.min(travel,start-pad);
    return Math.round(lower<=upper?clamp(ideal,lower,upper):clamp((start+end-size)/2,0,travel));
  }
  const left=placement(W,width,0,marginX), top=placement(H,height,1,marginY);
  const box=subject?[(subject[0]*W-left)/width,(subject[1]*H-top)/height,(subject[2]*W-left)/width,(subject[3]*H-top)/height]:null;
  const focus=c.detail?.[key]||(box?[(box[0]+box[2])/2,(box[1]+box[3])/2]:[key==='wide'?.63:.5,.58]);
  const warnings=[];
  if(box){
    check(Math.min(box[0],box[1],1-box[2],1-box[3])>=-.002,key+' 的主体框被成品裁断。改取景、平板来源或换合适的原画。');
    const labels=['9:16','9:19.5','9:20','9:21','3:4','4:3','16:10','16:9','21:9'];
    for (const r of ratios){
      const label=labels.find(s=>{const [a,b]=s.split(':').map(Number);return a/b===r})||r.toFixed(3);
      const mx=(1-Math.min(1,r/ratio))/2, my=(1-Math.min(1,ratio/r))/2;
      const sides=[box[0]-mx,box[1]-my,1-mx-box[2],1-my-box[3]];
      const spare=Math.min(...sides);
      if(spare<.02)warnings.push((key==='tablet'&&label==='4:3'?'横转 ':'')+label+' 居中填充时，主体'+['左侧','上沿','右侧','下沿'][sides.indexOf(spare)]+(spare<0?'可能被裁。':'留白较小。'));
    }
    if(['lock','tablet'].includes(key)&&box[1]<.26)warnings.push('检查时间与主体是否重叠');
    if(key==='home'&&(box[1]<.32||box[3]>.84))warnings.push('检查图标区与底部 Dock');
    if(key==='wide'&&box[0]<.16)warnings.push('检查左侧文件图标的留白');
  }
  if(Math.max(w/width,h/height)>2.8)warnings.push('放大幅度超过 2.8 倍，请检查细节和实际可用规格');
  return {frame:{left,top,width,height},focus,warnings};
}
async function renderWallpapers(c,inputs) {
  const series=[];
  for(const [i,[key,name,ratio,w,h,ratios]] of specs.entries()){
    const {row,bytes}=inputs[key==='tablet'?c.tablet:key];
    const {frame,focus,warnings}=crop(c,key,row,w,h,ratios);
    const title=c.names[i], file='0'+(i+1)+'_'+name+'_'+title+'_'+w+'x'+h+'.png';
    const upscale=frame.width<w||frame.height<h;
    const desc='原画 '+row.width+'×'+row.height+'，按比例取景'+(upscale?'并放大':'')+'至 '+w+'×'+h+' px，静态壁纸。';
    const data=await sharp(bytes).autoOrient().extract(frame)
      .resize(w,h,{fit:'cover',kernel:sharp.kernel.lanczos3}).removeAlpha().toColourspace('srgb')
      .withMetadata({density:72}).withXmp(xmp(c.title+' · '+title,desc))
      .png({compressionLevel:6,adaptiveFiltering:true}).toBuffer();
    const stats=await sharp(data).resize(64,64,{fit:'fill'}).removeAlpha().raw().toBuffer();
    function bright(first,last){
      let v=0;
      for(let j=first*64*3;j<last*64*3;j+=3)v+=stats[j]*.2126+stats[j+1]*.7152+stats[j+2]*.0722;
      return v/(64*(last-first))>142;
    }
    series.push({key,id:i+1,name,title,ratio,w,h,file,source:row.role,sourceWidth:row.width,sourceHeight:row.height,
      frame,focus,upscale,warnings,upperLight:bright(3,20),lowerLight:bright(53,63),data});
  }
  check(new Set(series.map(t=>hash(t.data))).size===4,'四个版本重复，请检查。');
  return series;
}
async function proofSheets(series,previews) {
  const canvas1=canvas.createCanvas(1540,1450), g=canvas1.getContext('2d');
  g.fillStyle='#f1ecdf';g.fillRect(0,0,1540,1450);
  g.textAlign='center';g.font='28px "'+fonts.sans+'"';g.fillStyle='#172532';
  g.fillText('居中填充裁切检查　/　9 种布局',770,46);
  const frames=[
    [0,9,16,175,393,570],[0,9,19.5,477,393,570],[0,9,21,746,393,570],
    [1,9,20,1015,393,570],[2,3,4,1339,393,470],
    [3,16,10,389,945,425],[3,16,9,1140,945,390],[3,21,9,398,1319,190],[2,4,3,1160,1319,190]
  ];
  const detail=canvas.createCanvas(1060,868), d=detail.getContext('2d');
  d.fillStyle='#f1ecdf';d.fillRect(0,0,1060,868);
  d.textAlign='center';d.font='22px "'+fonts.sans+'"';d.fillStyle='#172532';
  for(const [ix,t] of series.entries()){
    const img=await canvas.loadImage(t.data);
    for(const [,wi,hi,cx,cy,h] of frames.filter(f=>f[0]===ix)){
      const w=h*wi/hi,s=Math.min(img.width/wi,img.height/hi),rw=s*wi,rh=s*hi;
      g.drawImage(img,(img.width-rw)/2,(img.height-rh)/2,rw,rh,cx-w/2,cy-h/2,w,h);
      g.font='23px "'+fonts.sans+'"';
      const label=ix===2&&wi>hi?'平板横转':t.name;
      g.fillText(label+'  '+wi+':'+hi,cx,cy-h/2-17);
    }
    const x=clamp(Math.round(t.focus[0]*t.w)-255,0,t.w-510);
    const y=clamp(Math.round(t.focus[1]*t.h)-190,0,t.h-380);
    const dx=10+(ix%2)*525,dy=46+Math.floor(ix/2)*432;
    d.fillText(t.name+'    /    100% 细节',dx+255,dy-13);
    d.drawImage(img,x,y,510,380,dx,dy,510,380);
  }
  const grid=canvas.createCanvas(1472,984),ctx=grid.getContext('2d');
  ctx.fillStyle='#928e85';ctx.fillRect(0,0,1472,984);
  for(const [i,p] of previews.entries()){
    const img=await canvas.loadImage(p.data);
    ctx.drawImage(img,8+(i%4)*366,8+Math.floor(i/4)*488,358,477);
  }
  const extras=[[series[0],9,16],[series[1],9,21]];
  for(const [i,[t,w,h]] of extras.entries()){
    const img=await canvas.loadImage(t.data), side=477*w/h,zoom=Math.min(img.width/w,img.height/h);
    const x=8+(i+2)*366;
    ctx.fillStyle='#f1ecdf';ctx.fillRect(x,496,358,477);
    ctx.drawImage(img,(img.width-w*zoom)/2,(img.height-h*zoom)/2,w*zoom,h*zoom,x+(358-side)/2,496,side,477);
  }
  return {'九种比例.jpg':canvas1.toBuffer('image/jpeg',96),'局部原尺寸.png':detail.toBuffer('image/png'),'六图与手机裁切.jpg':grid.toBuffer('image/jpeg',96)};
}
module.exports={renderWallpapers,proofSheets,xmp,crop,specs};

