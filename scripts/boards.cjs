'use strict';
const {canvas:library,fonts,palette,sharp}=require('./runtime.cjs');
const {xmp}=require('./artwork.cjs');
const {createCanvas,Path2D,loadImage}=library;
const {song,fang,kai,sans,latin,latin2}=fonts;
const W=1200,H=1600,zoom=1.2;
function mix(hex,value,alpha) {
  const rgb=hex.slice(1).match(/../g).map(d=>Math.round(parseInt(d,16)*(1-alpha)+value*alpha));
  return 'rgb('+rgb.join(',')+')';
}
async function display(c,series,cover=null) {
 const [ink,bronze,pale,verm]=palette[c.palette],mist='#fbf5e8',stone='#38444b';
 const stamps=Array.from(c.seal);
 const imgs=await Promise.all(series.map(t=>loadImage(t.data)));
 let g,canvas;
 const PI=Math.PI;
 function paint(x,y,w,h,fill,r=0,stroke=null,sw=1){
  g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.lineWidth=sw;g.strokeStyle=stroke;g.stroke()}
 }
 function oval(x,y,rx,ry,fill,rot=0,stroke=null,sw=1){
  g.beginPath();g.ellipse(x,y,rx,ry,rot,0,PI*2);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=sw;g.strokeStyle=stroke;g.stroke()}
 }
 function stroke(x,y,xx,yy,c,w=1){g.beginPath();g.lineWidth=w;g.strokeStyle=c;g.moveTo(x,y);g.lineTo(xx,yy);g.stroke()}
 function pathp(d,c,s=null,w=1){
  const p=new Path2D(d);if(c){g.fillStyle=c;g.fill(p)} if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke(p)}
 }
 function lin(x,y,x2,y2,a){const b=g.createLinearGradient(x,y,x2,y2);a.forEach(([o,c])=>b.addColorStop(o,c));return b}
 function grad(x,y,r,a){const b=g.createRadialGradient(x,y,0,x,y,r);a.forEach(([o,c])=>b.addColorStop(o,c));return b}
 function txt(t,x,y,sz,font=sans,color=ink,align='left',track=0,style='normal',strong=0){
  if(/(?:^|[^a-z])a[ .·-]*i(?:gc)?(?![a-z])|人工智能生成/i.test(t.normalize('NFKC')))throw Error('展示画面不使用生成方式标签，请换成主题文字。');
  g.save();g.fillStyle=color;g.strokeStyle=color;g.lineJoin='round';g.lineWidth=strong||1;g.font=style+' '+sz+'px "'+font+'", "Microsoft YaHei"';
  g.textBaseline='middle';g.textAlign='left';
  let len=g.measureText(t).width;
  if(track){len=Array.from(t).reduce((a,b)=>a+g.measureText(b).width,0)+track*(Array.from(t).length-1)}
  let px=x-(align==='center'?len/2:align==='right'?len:0);
  if(track){for(const c of t){g.fillText(c,px,y);if(strong)g.strokeText(c,px,y);px+=g.measureText(c).width+track}}
  else{g.fillText(t,px,y);if(strong)g.strokeText(t,px,y)}
  g.restore();return len
 }
 function stamp(x,y,k=1){g.save();g.translate(x,y);g.rotate(-.045);g.scale(k,k);
  paint(0,0,43,81,verm,5);paint(3,3,37,75,null,3,'#f8cfaa',1.3);
  txt(stamps[0],21,24,34,kai,'#ffe6c2','center',0,'normal',.6);
  txt(stamps[1],21,59,34,kai,'#ffe6c2','center',0,'normal',.6);
  g.restore()}
 function seed(v){return ()=>{v=(v*1664525+1013904223)>>>0;return v/4294967296}}
 function paper(dark=false,num=1){
  const a=seed(2125+num);
  const gr=lin(0,0,W,H, dark?[[0,mix(ink,0,.27)],[.38,mix(ink,255,.08)],[.72,ink],[1,mix(ink,0,.38)]]:[[0,'#d8ceba'],[.35,'#f8f3e8'],[.68,'#eee7d9'],[1,'#d1c5b3']]);
  paint(0,0,W,H,gr);
  paint(0,0,W,H,grad(450,525,983,[[0,dark?'#879da40d':'#fffefa58'],[1,'#ffffff00']]));
  const shadow=createCanvas(600,800),p=shadow.getContext('2d');
  function leaf(cx,cy,ang,l,w,opacity){p.save();p.translate(cx,cy);p.rotate(ang);
   p.fillStyle='rgba(0,0,0,'+opacity+')';p.beginPath();p.moveTo(0,0);
   p.bezierCurveTo(l*.27,-w*1.2,l*.60,-w*.94,l,0);p.bezierCurveTo(l*.57,-w*.22,l*.28,w,0,0);p.fill();p.restore()}
  function spray(x,y,rot,s){
   p.save();p.translate(x,y);p.rotate(rot);p.scale(s,s);p.beginPath();p.moveTo(-48,-9);p.quadraticCurveTo(92,18,227,134);p.strokeStyle='rgba(0,0,0,0.53)';p.lineWidth=3;p.stroke();
   for(let i=0;i<6;i++){let xx=20+i*35+a()*16,yy=.002*xx*xx+.15*xx;
    for(let k=-1;k<2;k++){leaf(xx,yy,.2+i*.12+k*(.58+.38*a()),80+a()*90,10+a()*14,.44+.4*a())}
   } p.restore()
  }
  if(num%2){spray(640,-28,1.99,.99);spray(-45,786,-.98,1.01)}
  else{spray(-55,-23,.29,1.10);spray(692,619,1.68,1.05)}
  g.save();g.globalAlpha=dark ? .20 : .205;g.filter='blur(17px)';g.drawImage(shadow,-25,-25,1250,1650);g.restore();
  g.save();g.globalAlpha=dark ? .10 : .115;g.filter='blur(34px)';
  g.beginPath();g.moveTo(0,-120);g.lineTo(420,-120);g.lineTo(-60,880);g.lineTo(-60,-80);g.fillStyle='#141019';g.fill();g.restore();
  const data=g.getImageData(0,0,canvas.width,canvas.height),d=data.data;
  for(let i=0;i<d.length;i+=4){let u=(a()+a()+a()-1.5)*(dark?4.6:6.5);d[i]+=u;d[i+1]+=u;d[i+2]+=u}
  g.putImageData(data,0,0)
 }
 function begin(dark=false,num=1){
  canvas=createCanvas(W*zoom,H*zoom);g=canvas.getContext('2d');g.scale(zoom,zoom);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.lineJoin='round';g.lineCap='round';paper(dark,num)
 }
 function shade(x,y,w,h,r,dx,dy,blur,color){
  g.save();g.shadowColor=color;g.shadowBlur=blur*zoom;g.shadowOffsetX=dx*zoom;g.shadowOffsetY=dy*zoom;
  paint(x,y,w,h,'#10161b',r);g.restore()
 }
 function metal(w,h){
  return lin(0,0,w,h*.58,[[0,'#525960'],[.05,'#edf1ef'],[.12,'#75736a'],[.22,'#cabfad'],[.32,'#737575'],[.48,'#e2ddd2'],[.63,'#696766'],[.74,'#b0aaa4'],[.80,'#646861'],[.95,'#b7b0a5'],[1,'#353637']])
 }
 function glass(x,y,w,h,r){
  g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
  paint(x,y,w,h,lin(x,y,x+w*.99,y+h*.61,[[0,'#ffffff0d'],[.34,'#ffffff02'],[.35,'#ffffff00'],[.96,'#e6edff01'],[1,'#ffffff05']]));
  g.restore()
 }
 function status(w,clock=false,light=false){
  const mist=light?'#122130':'#fffaf0';
  const k=w/400;
  g.save();g.scale(k,k);
  if(clock)txt(cover?.times[1]||c.sale?.times?.[1]||'7:06',39,23,14,latin2,mist,'center',.1,'bold');
  for(let z=0;z<4;z++)paint(301+z*4.5,28-(4+z*2.5),3,4+z*2.5,mist,1);
  for(const a of [5,9]){g.beginPath();g.arc(331,28,a,-2.34,-.8);g.lineWidth=2;g.strokeStyle=mist;g.stroke()}
  oval(331,27,1.5,1.5,mist);paint(347,18,23,10,null,2.7,mist,1.25);paint(349,20,18,6,mist,1);paint(371.5,21,1.3,4,mist,.65);g.restore()
 }
 function glyph(k,x,y,size,mist='#fffaf0'){
  g.save();g.translate(x,y);g.scale(size/32,size/32);g.strokeStyle=mist;g.lineWidth=1.65;
  const s=d=>pathp(d,null,mist,1.8),f=d=>pathp(d,mist);
  switch(k){
  case 0:oval(0,0,12.5,12.5,null,0,mist,1.7);s('M0 -8V0L6 3');break;
  case 1:paint(-12,-10,24,21,null,4,mist,1.7);s('M-7 -13V-7 M7 -13V-7 M-11 -4H11');txt('1',0,3,12,latin2,mist,'center',0,'bold');break;
  case 2:s('M-12 2a7 7 0 0 1 5 -7a8 8 0 0 1 15 2a6 6 0 0 1 0 12h-14a7 7 0 0 1 -6 -7Z');s('M-12 -8A5 5 0 0 1 -5 -12');break;
  case 3:paint(-10,-13,20,26,null,3,mist,1.7);s('M-6 -6H6 M-6 0H6 M-6 6H2');break;
  case 4:s('M-11 -9L-4 -13L4 -9L11 -13V9L4 13L-4 9L-11 13Z M-4 -13V9 M4 -9V13');break;
  case 5:s('M-12 -9L12 -9L12 10L-12 10Z M-12 7L-5 0L0 5L4 1L12 9');oval(5,-4,2,2,mist);break;
  case 6:s('M-7 7V-9L9 -13V5 M-7 -5L9 -9');oval(-10,8,4.6,3.3,mist,-.4);oval(6,6,4.6,3.3,mist,-.4);break;
  case 7:oval(0,0,12,12,null,0,mist,1.65);s('M6 -7L2 2L-7 7L-2 -2Z');break;
  case 8:f('M-10 -12Q-6 -15 -4 -10L-2 -5Q-2 -3 -6 -1Q-3 5 2 6Q4 2 7 3L12 6Q14 8 10 12Q1 16 -10 2Q-16 -7 -10 -12Z');break;
  case 9:s('M-12 -1A12 10 0 1 1 -2 9L-9 12L-8 7Q-12 4 -12 -1Z');break;
  case 10:s('M-13 -10H13V10H-13Z M-13 -10L0 1L13 -10');break;
  case 11:s('M-12 -7H-7L-4 -11H4L7 -7H12Q14 -7 14 -4V8Q14 10 12 10H-12Q-14 10 -14 8V-4Q-14 -7 -12 -7Z');oval(0,1,5,5,null,0,mist,1.7);break;
  case 12:s('M-5 -12H5V-3L8 2V4H-8V2L-5 -3Z M-6 7L-9 13 M0 7V14 M6 7L9 13');break;
  case 13:paint(-11,-13,22,26,null,4,mist,1.6);s('M-9 -4H9 M-5 1H-1 M-3 -1V3 M3 1H7 M-5 6L-1 10 M-1 6L-5 10 M3 7H7 M3 10H7');break;
  }g.restore()
 }
 function lockUI(sw,sh,tablet=false){
  const info=series[tablet?2:0],face=info.upperLight?'#102030':'#fbf7ee',bottom=info.lowerLight?'#0c2338':'#fbf7ee';
  let sc=sw/400;g.save();g.scale(sc,sc);const h=sh/sc;
  if(tablet){sc=0.63;g.save();g.translate(200,0);g.scale(sc,sc);g.translate(-200,0)}
  txt((tablet?c.sale?.tabletDay:null)||cover?.weekday||c.sale?.weekday||'星期五',200,100,17,sans,face,'center',1);
  txt(cover?.times[0]||c.sale?.times?.[tablet&&c.tablet==='home'?1:0]||'07:06',200,166,92,latin2,face,'center',-3,'normal',1.3);
  if(tablet)g.restore();
  else{
   for(const [xx,ic] of [[52,12],[348,11]]){oval(xx,h-67,23,23,'#c6d8e525',0,'#c6d8e540',.7);glyph(ic,xx,h-67,22,bottom)}
   paint(137,h-13,126,4,bottom,2)
  }
  g.restore()
 }
 function homeUI(sw,sh){
  const bright=series[1].upperLight, fg=bright?'#122032':'#faf9ee', dock=series[1].lowerLight?'#0c2030':'#fff9ef';
  let sc=sw/400;g.save();g.scale(sc,sc);const h=sh/sc;
  const items=['时钟','日历','天气','备忘录','地图','相册','音乐','指南针'];
  for(let i=0;i<8;i++){
   const x=59+94*(i%4),y=108+107*Math.floor(i/4);
   paint(x-31,y-31,62,62,lin(x-20,y-30,x+38,y+40,[[0,'#e3edf542'],[1,'#92aab01d']]),15,'#faf8ee57',.9);glyph(i,x,y,35,fg);
   txt(items[i],x,y+46,12.4,sans,fg,'center',.2)
  }
  paint(13,h-122,374,93,'#c7deee21',36,'#efece32e',.8);
  for(let i=0;i<4;i++){
   const x=64+90*i,y=h-75;
   paint(x-29,y-29,58,58,'#a9bdc22c',15,'#fffaf238',.9);glyph(i+8,x,y,32,dock)
  }
  oval(194,h-145,3,3,'#f9f6e8ec');oval(206,h-145,3,3,'#f9f6e857');paint(137,h-12,126,4,dock,2);
  g.restore()
 }
 function device(idx,cx,cy,w,angle=0,cast=1,ui=true){
  const pad=w*(idx===2 ? .034 : .037),sw=w-pad*2,sh=sw*series[idx].h/series[idx].w,h=sh+pad*2;
  const radius=w*(idx===2 ? .065 : .156),r=radius-pad;
  g.save();g.translate(cx,cy);g.rotate(angle*PI/180);g.translate(-w/2,-h/2);
  if(cast){shade(1,1,w-2,h-2,radius,12*cast,25*cast,33*cast,'#100f17a1');shade(1,1,w-2,h-2,radius,4*cast,7*cast,9*cast,'#100e0f6a')}
  if(idx!==2){
   for(const [x,y,hh] of [[-.008,.19,.04],[-.008,.27,.075],[-.008,.365,.075],[.985,.295,.12]])paint(w*x,h*y,w*.022,h*hh,metal(w,h),w*.008,'#20252a',.6)
  }
  paint(0,0,w,h,metal(w,h),radius,'#343942',w*.0034);
  paint(w*.009,w*.009,w*.982,h-w*.018,'#070b0e',radius-w*.008,'#161a1c',w*.003);
  paint(pad-1,pad-1,sw+2,sh+2,'#071825',r+.6);
  g.save();g.translate(pad,pad);g.beginPath();g.roundRect(0,0,sw,sh,r);g.clip();g.drawImage(imgs[idx],0,0,sw,sh);
  if(ui){
   if(idx!==2){status(sw,idx===1,series[idx].upperLight);const sc=sw/400;paint(sw*.36,8*sc,sw*.28,31*sc,'#020306',16*sc);oval(sw*.597,23.5*sc,4*sc,4*sc,'#0a101f')}
   if(idx===1)homeUI(sw,sh);else lockUI(sw,sh,idx===2)
  }
  g.restore();glass(pad,pad,sw,sh,r);g.restore()
 }
 function monitor(cx,y,w,cast=1,ui=true){
  const pad=w*.018,sw=w-2*pad,sh=sw*9/16,h=sh+2*pad;
  g.save();g.translate(cx-w/2,y);
  const foot=h*.212;
  if(cast)oval(w*.54,h+foot+1,w*.24,w*.014,'#15141931');
  paint(w*.433,h-12,w*.134,foot+10,lin(0,h,0,h+foot,[[0,'#525a64'],[.2,'#a09f9e'],[.8,'#c5c4c1'],[1,'#999794']]),3);
  const d='M'+w*.433+' '+(h+foot-18)+' L'+w*.567+' '+(h+foot-18)+' L'+w*.633+' '+(h+foot+3)+' L'+w*.367+' '+(h+foot+3)+' Z';
  pathp(d,lin(0,h+foot-15,0,h+foot+4,[[0,'#b1b0ae'],[1,'#eeeee9']]));
  paint(w*.367,h+foot+3,w*.266,w*.007,'#8b8d8d',3);
  if(cast)shade(5,5,w-10,h-10,w*.014,10*cast,20*cast,29*cast,'#080d1745');
  paint(0,0,w,h,metal(w,h),w*.019,'#555658',.8);
  paint(w*.0025,w*.0025,w*.995,h-w*.005,'#080a0b',w*.016);
  g.save();g.translate(pad,pad);g.drawImage(imgs[3],0,0,sw,sh);
  if(ui){
   const k=sw/1000;g.save();g.scale(k,k);const gray=series[3].upperLight?'#0c223b':'#d0e6ff';paint(0,536,1000,26,'#071320ad');
   for(let i=0;i<3;i++){let x=26,y=28+63*i;paint(x-12,y-10,12,5,gray,1);paint(x-12,y-7,24,16,series[3].upperLight?'#335c75':'#80add1',1.5);
    txt(['照片','文档','项目'][i],x,y+19,8,sans,gray,'center')}
   for(let n=0;n<6;n++){const x=412+n*34;paint(x,541,16,16,'#e0e6eb1f',3);glyph([3,5,7,0,10,6][n],x+8,549,12)}
   txt(c.sale?.times?.[1]||'07:06',980,549,10,latin2,'#f6f5ed','right');g.restore()
  }
  g.restore();glass(pad,pad,sw,sh,1);g.restore()
 }

 // Fit by measured glyph advances so short and long series names share the same layout.
 function fit(t,x,y,size,font,color,width,track=0,align='left',bold=0){
   g.font='normal '+size+'px "'+font+'", "'+sans+'"';
   const unit=Array.from(t), raw=unit.reduce((v,s)=>v+g.measureText(s).width,0)+track*(unit.length-1);
   const scale=Math.min(1,width/Math.max(1,raw));
   return txt(t,x,y,scale*size,font,color,align,track*scale,'normal',bold*scale);
 }
 function header(page,dark=false){
   const main=dark?mist:ink,gold=dark?pale:bronze;
   const width=fit(c.title,82,86,36,song,main,705,6,'left',.7);
   stamp(103+width,66,.52);
   if(page===0)txt('套 装 说 明',1117,86,25,sans,bronze,'right',1);
   else txt('0'+page+'    /    04',1117,86,25,latin,gold,'right',1);
   stroke(83,140,1117,140,dark?'#e0bc8159':'#7a643951',1);
 }
 function foot(dark=false,notice='上屏效果示意'){
   txt(notice,600,1545,21,sans,dark?'#d5cebf':'#544d45','center',2);
 }
 function caption(x,y,idx,dark){
   const t=series[idx],main=dark?mist:ink,detail=dark?'#f0e5d2':'#3b4751',gold=dark?pale:bronze;
   const width=fit(t.title,x,y,126,song,main,281,13,'left',2.3);
   stamp(x+width+27,y-44,1.05);
   txt(t.name,x+4,y+135,38,sans,main,'left',6);
   txt(t.w+' × '+t.h+' px',x+4,y+198,29,latin,gold,'left',1.4);
   stroke(x+7,y+270,x+64,y+270,gold,2);
   c.phoneLines[idx].forEach((s,i)=>fit(s,x+5,y+345+i*53,31,fang,detail,340,1,'left',.7));
 }
 function hero(){
   begin(false,1);
   const width=fit(c.title,553,152,151,song,ink,925,29,'center',3.4);
   stamp(553+width/2+40,99,1.26);
   fit(c.motif+'壁纸    /    手机 · 平板 · 电脑',600,280,31,sans,'#524836',1030,3,'center');
   monitor(600,356,1056,.77,false);
   device(2,318,1121,465,0,.9);
   device(0,706,1138,270,0,.84);
   device(1,996,1138,270,0,.8);
   txt('四张一套   ·   静态壁纸',600,1490,32,sans,ink,'center',4);
   foot();
 }
 function phonePlate(idx){
   const dark=idx===1;
   begin(dark,idx+3);header(idx+1,dark);
   if(idx===0){device(0,803,826,584,5.3,1.65);caption(87,598,0,false);}
   else{device(1,386,826,585,-5.4,1.65);caption(758,598,1,true);}
   foot(dark);
 }
 function subheading(idx,dark){
   const main=dark?mist:ink,gold=dark?pale:bronze,t=series[idx];
   fit(t.title,80,267,111,song,main,620,9,'left',1.7);
   txt(t.name,1118,242,38,sans,main,'right',5);
   txt(t.w+' × '+t.h+' px',1118,306,29,latin,gold,'right',1.2);
 }
 function tabletPlate(){
   begin(false,5);header(3);subheading(2,false);
   device(2,600,934,819,-4.8,1.5);
   foot();
 }
 function desktopPlate(){
   begin(true,6);header(4,true);subheading(3,true);
   monitor(600,494,1100,.9,true);
   fit(c.desktopLine,600,1413,36,fang,mist,1000,3,'center',.5);
   foot(true);
 }
 function specifications(){
   begin(false,7);header(0);
   txt('四张静态壁纸',79,262,88,song,ink,'left',6,'normal',1.7);
   txt('PNG',1117,267,45,latin,bronze,'right',5);
   for(const [i,t] of series.entries()){
     const y=451+i*172, w=[59,59,91,166][i],h=w*t.h/t.w;
     g.save();g.beginPath();g.roundRect(170-w*.5,y-h*.5,w,h,6);g.clip();
     g.drawImage(imgs[i],170-w/2,y-h/2,w,h);g.restore();
     fit(t.title,302,y,46,song,ink,161,4,'left',1.1);
     txt(t.name,502,y,33,sans,ink,'left',2);
     txt(t.w+' × '+t.h+' px',1112,y,34,latin,ink,'right',1);
     stroke(85,y+85,1115,y+85,'#745e3e52');
   }
   txt('使用前请留意',84,1158,38,sans,ink,'left',2);
   const info=[
     '3 幅原画，'+(series.some(t=>t.upscale)?'经裁切、放大':'经裁切排版')+'适配成 4 张壁纸。',
     '文件不含模拟的设备外框、时钟或图标。','不同机型的实际显示范围可能有差异。','静态 PNG，使用范围详见随附说明。'
   ];
   info.forEach((s,i)=>{oval(91,1244+60*i,3.8,3.8,bronze);fit(s,116,1244+60*i,30,sans,stone,986,1);});
   foot(false,'尺寸为交付文件像素');
 }
 // The seventh board is a note cover, never a new wallpaper or a ZIP entry.
 if(cover){
   const light=cover.light,face=light?ink:mist,accent=light?bronze:pale;
   const paperBase=light?mix(ink,255,.93):mix(ink,0,.50);
   canvas=createCanvas(W*zoom,H*zoom);g=canvas.getContext('2d');g.scale(zoom,zoom);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
   g.lineJoin='round';g.lineCap='round';
   paint(0,0,W,H,lin(0,0,0,H,[[0,paperBase],[.52,mix(ink,255,light?.69:.21)],[1,paperBase]]));
   g.save();g.globalAlpha=light?.23:.44;g.filter='blur(62px)';
   g.drawImage(imgs[3],-1050,-100,3300,1856);
   g.restore();
   paint(0,0,W,H,lin(0,0,0,H,[[0,paperBase],[.27,light?'#ffffff00':'#00000000'],[.72,light?'#ffffff00':'#00000000'],[1,paperBase]]));
   const l=fit(c.title+'    /    锁屏与主屏幕',600,77,29,sans,accent,770,4.2,'center');
   stroke(600-l/2-112,77,600-l/2-24,77,accent,1.5);
   stroke(600+l/2+24,77,600+l/2+112,77,accent,1.5);
   fit(cover.lead,600,191,104,light?kai:song,face,1060,5,'center',1.8);
   device(0,323,831,500,-1.8,1.03,true);
   device(1,877,831,500,1.8,1.03,true);
   for(let i=0;i<2;i++)fit((i?'桌面':'锁屏')+'  ·  '+series[i].title,
     i?877:323,1440,39,song,face,465,3,'center',.8);
   txt('两张静态图分别设置   ·   上屏效果示意',600,1540,25,sans,accent,'center',2);
   const data=await sharp(canvas.toBuffer('image/png'))
     .withXmp(xmp(c.title+' · 锁屏与主屏幕','两张静态壁纸的模拟上屏效果。'))
     .jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer();
   return data;
 }
 const labels=['01_四屏同款_封面',...series.map((t,i)=>'0'+(i+2)+'_'+t.title+'_'+t.name),'06_文件规格与使用说明'];
 const previews=[];
 const draw=[hero,()=>phonePlate(0),()=>phonePlate(1),tabletPlate,desktopPlate,specifications];
 for(let i=0;i<draw.length;i++){
   draw[i]();
   const composite=sharp(canvas.toBuffer('image/png'));
   const file=labels[i]+'.jpg';
   const data=await composite.withXmp(xmp(c.title+' · '+labels[i],'壁纸上屏示意与规格，非实机拍摄。'))
     .jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer();
   previews.push({file,data});
 }
 return previews;
}
module.exports={display};

