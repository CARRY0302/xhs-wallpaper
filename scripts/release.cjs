'use strict';
const {fs,path,sharp,hash,check,read,putFile,dir,cleanDir,folders,safe}=require('./runtime.cjs');
const {openJob}=require('./job.cjs');
const {verify}=require('./package.cjs');
const {display}=require('./boards.cjs');

const len=t=>Array.from(t).length;
const delivery='仅供个人设备使用，可为自己的设备裁切，请勿转售、公开分发或商用。';
function publicText(t,max,field,multi=false) {
  check(typeof t==='string'&&t===t.trim()&&len(t)>0&&len(t)<=max,field+' 长度或首尾空格不合适，先改文稿。');
  const v=t.normalize('NFKC').replace(/[\u200b-\u200f\uFEFF]/gu,'');
  check(!/[\u0000-\u0009\u000b-\u001f\u007f\uFFFD\u202a-\u202e]/u.test(v)&&(multi||!v.includes('\n')),field+' 包含控制字符');
  check(!/https?:|www\.|pan\s*\.\s*quark|xhslink|链接|提取[码碼]|取件码|密码|夸克|微信|网盘|待填写|待补充|【待|<[^>]+>|\{\{|(?:^|[^a-z])a[ .·-]*i(?:gc)?(?![a-z])|人工智能生成/i.test(v),
    field+' 含交付信息、外链、占位或额外标识，不可发布。');
  return t;
}
const load=f=>JSON.parse(read(f).toString('utf8').replace(/^\uFEFF/,''));
function chooseProduct(c) {
  if(c.sale?.product)return publicText(c.sale.product,20,'商品短名');
  const stem=c.title+'｜';
  for(const s of [c.motif+'四屏壁纸4张','四屏静态壁纸4张','四屏壁纸4张'])
    if((stem+s).length<=20)return publicText(stem+s,20,'商品短名');
  throw Error('请为该套设置不超过 20 字的 sale.product。');
}
function coverPlan(c,series) {
  const extra=c.sale||{};
  const lead=publicText(extra.coverLead||c.headlines.find(s=>len(s)<=14)||c.title+'',14,'笔记封面');
  const times=extra.times||['07:06','07:06'];
  check(Array.isArray(times)&&times.length===2&&times.every(t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)),'sale.times 需要两个 24 小时制时间');
  const weekday=publicText(extra.weekday||'星期五',13,'封面模拟日期');
  if(extra.tabletDay)publicText(extra.tabletDay,13,'平板模拟日期');
  const light=extra.light??(series[0].upperLight&&series[1].upperLight);
  check(typeof light==='boolean','sale.light 请用布尔值');
  return {lead,light,times,weekday};
}
function makeCopy(c,series) {
  const extra=c.sale||{};
  const name=publicText(extra.noteTitle||c.headlines.find(t=>t.length<=20),20,'笔记标题');
  const product=chooseProduct(c);
  check(product.includes(c.title),'商品名需要包含系列名，方便核对。');
  check(product.length<=20&&name.length<=20,'请按小红书实际计数精简标题和商品名');
  const intro=publicText(extra.intro||c.paragraphs[0],360,'商品简介');
  const advice=extra.advice?publicText(extra.advice,105,'适配提示'):'';
  const usage=publicText(c.usage,160,'使用说明');
  const productText=[intro,'','一套 4 张静态 PNG，附使用说明。',
    '手机锁屏、桌面各 1440 × 3200，平板竖屏 1536 × 2048，电脑横屏 3840 × 2160。',
    '3 幅原画由人工智能生成，经'+(series.some(s=>s.upscale)?'裁切和放大':'裁切')+'适配，屏幕显示用 sRGB，72 dpi。上屏示意中的设备、时间和图标不含在壁纸中。无实物、无动态文件，不含定制。',
    ...advice?[advice]:[],usage].join('\n');
  check(productText.length<=500,'请精简 sale.intro 或 sale.advice，商品说明按 500 字预留。');
  const paras=extra.noteParagraphs||c.paragraphs;
  check(Array.isArray(paras)&&paras.length>=2&&paras.length<=6,'笔记需要 2–6 段');
  const tags=[...new Set(c.tags)];
  check(tags.length>=3,'请提供至少三个不同话题。');
  const body=publicText([...paras.map(t=>publicText(t,360,'正文')),
    '一套 4 张静态 PNG，含手机锁屏、手机桌面、平板竖屏和电脑横屏。图中为上屏示意，具体尺寸见末图。',
    tags.map(s=>'#'+s).join(' ')].join('\n\n'),1000,'笔记正文',true);
  check(body.length<=1000,'正文过长，请压缩字数。');
  return {product,name,body,description:productText};
}
function oldCopy(root) {
  const d=path.join(root,folders.post);cleanDir(d);
  const raw=read(path.join(d,'商品详情与笔记.md')).toString('utf8').replaceAll('\r','');
  const section=raw.split('## 笔记标题备选')[1]?.split('## 笔记正文');
  const name=section?.[0]?.match(/^\s*1[.、]\s*(.+)$/m)?.[1]?.trim();
  const body=section?.[1]?.split(/\n---|\n## /)[0]?.trim();
  const title=raw.match(/^#\s+(.+?)(?:\s*·|\s*｜)/u)?.[1]?.trim();
  return {name:publicText(name,20,'旧稿标题'),body:publicText(body,1000,'旧稿正文',true),title:publicText(title,12,'系列名')};
}
function options(args) {
  const opts={};
  for(let j=0;j<args.length;j+=2){
    const k=args[j],v=args[j+1];
    check(['--price','--stock','--link-only'].includes(k)&&v&&!Object.hasOwn(opts,k),'使用 --price 4.99 --stock 10，或 --link-only 现有商品全名 --price 价格 --stock 现有库存。');
    opts[k]=v;
  }
  if(opts['--link-only'])check(opts['--price']&&opts['--stock'],'只关联旧商品时，先按平台回读的价格、可售数量准备。');
  const price=opts['--price']||'4.99',stock=opts['--stock']||'10';
  check(/^(?:0|[1-9]\d{0,4})\.\d\d$/.test(price)&&Number(price)>0&&/^[1-9]\d{0,6}$/.test(stock),'金额保留两位小数，库存为正整数。');
  return {price,stock:Number(stock),existing:opts['--link-only']||null};
}
function localOnly(root,old) {
  const logs=path.join(path.dirname(root),'壁纸发布记录');
  if(!fs.existsSync(logs))return;
  cleanDir(logs);
  const past=path.join(logs,'历史发布.json'), rows=fs.existsSync(past)?load(past):[];
  for(const f of fs.readdirSync(logs)){
    if(!/^[0-9a-f]{64}$/.test(f))continue;
    cleanDir(path.join(logs,f));
    const first=path.join(logs,f,'0000.json');
    if(fs.existsSync(first))rows.push(load(first));
  }
  const key=s=>String(s).normalize('NFKC').replace(/\s/g,'').toLowerCase();
  check(!rows.some(r=>key(r.work)===key(path.basename(root))||
    ['title','theme','product','name'].some(k=>key(r[k])===key(old[k]))||
    (old.buyer&&old.buyer.sha256===r.buyerHash)),'已有发布记录，禁止改写发布单，先按原批次恢复。');
}
async function releaseKit(location,args=[],checkOnly=false) {
  check(location,'需要本次已定稿的作品目录');
  const root=path.resolve(location);cleanDir(root);
  const kitDir=path.join(root,'05_发布');
  const manifest=path.join(kitDir,'发布单.json');
  if(fs.existsSync(kitDir))cleanDir(kitDir);
  const prev=fs.existsSync(manifest)?load(manifest):null;
  const revise=args[0]==='--revise-local';
  if(revise){
    check(prev&&!checkOnly&&args.includes('--price')&&args.includes('--stock'),'只允许显式修订未发布的单据，需提供价格及库存。');
    args=args.slice(1);
    await releaseKit(root,[],true);
    localOnly(root,prev);
  }
  if(checkOnly)check(prev,'请先制作发布单。');
  if(!args.length&&prev)args=['--price',prev.price,'--stock',String(prev.stock),...prev.mode==='link-only'?['--link-only',prev.product]:[]];
  const {price,stock,existing}=options(args);
  const mode=existing?'link-only':'new';
  const from=path.join(root,folders.preview);cleanDir(from);
  const receipt=path.join(root,folders.record,'验收清单.json');
  let title,theme,copy,buyer=null,reviewId=null,previews=[],cover,lead,proofCover=null;
  if(fs.existsSync(receipt)){
    const job=openJob(root),c=job.cfg, v=await verify(job);
    const meta=load(path.join(job.proof,v.revision,'校样记录.json'));
    reviewId=meta.job;title=c.title;theme=c.theme;
    const series=meta.compositions.map((t,i)=>{
      const exp=[['lock',1440,3200],['home',1440,3200],['tablet',1536,2048],['wide',3840,2160]][i];
      check(exp&&t.key===exp[0]&&t.w===exp[1]&&t.h===exp[2]&&t.title===c.names[i]&&t.file===('0'+(i+1)+'_'+t.name+'_'+t.title+'_'+t.w+'x'+t.h+'.png')&&
        path.basename(t.file)===t.file&&Object.hasOwn(meta.files,t.file),'壁纸与校样不一致');
      const data=read(path.join(root,folders.wall,t.file));check(hash(data)===meta.files[t.file],'成品校验不一致');
      return {...t,data};
    });
    check(series.length===4,'须有四张独立的壁纸');
    for(const t of [title,c.motif,c.seal,...c.names,...c.phoneLines.flat(),c.desktopLine])publicText(t,40,'上屏图文字');
    copy=makeCopy(c,series);
    const coverInfo=coverPlan(c,series);lead=coverInfo.lead;
    cover=await display(c,series,coverInfo);
    if(c.sale){
      const proofDir=path.join(job.proof,v.revision);
      proofCover=read(path.join(proofDir,'笔记双屏首图.jpg'));
      check(JSON.stringify(load(path.join(proofDir,'待发布文案.json')))===JSON.stringify(copy),
        '商品或笔记文案与已审校样不一致。');
    }
    previews=Object.keys(meta.files).filter(n=>n.endsWith('.jpg')).sort();
    if(!existing){
      check(c.usage===delivery,'本流程的买家包须采用个人使用条款，其他授权范围单独处理。');
      const file=path.basename(v.zips[0]),bytes=read(v.zips[0]);
      check(file===safe(title)+'_四屏壁纸.zip','请核对买家文件');
      buyer={file,size:bytes.length,sha256:hash(bytes)};
    }
  }else{
    check(existing&&!fs.existsSync(path.join(root,folders.record,'制作单.json')),'新商品需要 finish 和 verify 通过。旧版只可明确选择 --link-only。');
    copy=oldCopy(root);title=theme=copy.title;
    previews=fs.readdirSync(from).filter(n=>/^\d\d_.*\.jpg$/u.test(n)).sort();
    lead=title;
  }
  check(previews.length===6&&previews.every((n,i)=>n.startsWith('0'+(i+1)+'_')&&path.basename(n)===n),'需定稿的 6 张上屏图');
  if(existing){
    publicText(existing,20,'已建商品名');
    check(existing.includes(title),'旧商品和作品名应相符，核对商品全名。');
    copy={product:existing,name:copy.name,body:copy.body};
  }
  const pics=previews.map((n,i)=>({name:n,data:read(path.join(from,n))}));
  const images=cover?[{name:'01_锁屏和桌面对照.jpg',data:cover},
    ...[1,2,3,4,0,5].map((k,i)=>({name:'0'+(i+2)+pics[k].name.slice(2),data:pics[k].data}))]:pics;
  const hashes=new Set();
  for(const t of images){
    const m=await sharp(t.data,{failOn:'warning'}).metadata();
    check(m.format==='jpeg'&&m.width===1440&&m.height===1920&&!m.hasAlpha,'展示图尺寸或格式不符，需 1440 × 1920 JPEG。');
    check(!m.exif&&!/GPSLatitude|GPSLongitude|pan\.quark\.cn|提取码/i.test(m.xmp?.toString('utf8')||''),'展示图含位置或交付信息，请重新制版。');
    check(m.xmp?.toString('utf8').includes('AI 生成图像'),'缺少生成来源元数据。');
    t.sha256=hash(t.data);
    check(!hashes.has(t.sha256),'重复展示图');hashes.add(t.sha256);
    await sharp(t.data,{failOn:'warning'}).raw().toBuffer();
  }
  const data={schema:'xhs-wallpaper/release-1',mode,title,theme,price,stock,...copy,lead,reviewId,buyer,
    pictures:images.map(({name,sha256})=>({name,sha256})),
    productOrder:existing?[]:[6,2,3,4,5,7],noteOrder:images.map((_,i)=>i+1),
    declaration:'含 AI 合成内容',usage:existing?null:delivery};
  const bytes=Buffer.from(JSON.stringify(data,null,2)+'\n');
  const id=hash(bytes);
  if(!checkOnly)dir(root,'05_发布');cleanDir(kitDir);
  const album=path.join(kitDir,'笔记配图');
  if(!checkOnly)dir(kitDir,'笔记配图');cleanDir(album);
  if(prev&&!revise)check(read(manifest).equals(bytes),'发布单与本次版本不一致，请先对账，勿覆盖或重复发布。');
  for(const t of images){
    const file=path.join(album,t.name);
    if(!checkOnly)putFile(file,t.data);
    check(hash(read(file))===t.sha256,'配图内容已改变。');
  }
  check(fs.readdirSync(album).length===images.length,'配图目录有其他文件，不能整目录上传。');
  const proofFile=path.join(kitDir,'首图校样.jpg');
  const proofJpeg=await sharp(images[0].data).resize(570,760).jpeg({quality:94}).toBuffer();
  if(proofCover)check(proofCover.equals(proofJpeg),'双屏封面与已审校样不一致。');
  if(!checkOnly){
    putFile(proofFile,proofJpeg);
    if(revise&&!read(manifest).equals(bytes)){
      const old=read(manifest);
      check(old.equals(Buffer.from(JSON.stringify(prev,null,2)+'\n')),'单据在操作过程中已变化。');
      localOnly(root,prev);
      putFile(path.join(dir(kitDir,'旧单'),hash(old)+'.json'),old);
      const staged=path.join(kitDir,id+'.tmp');
      putFile(staged,bytes);
      fs.renameSync(staged,manifest);
    }
    putFile(manifest,bytes);
  }
  check(read(manifest).equals(bytes)&&read(proofFile).equals(proofJpeg),'请重新核对发布单和封面。');
  return {status:'本地校验通过',mode,id,manifest,album,cover:path.join(album,images[0].name),
    buyer:buyer?path.join(root,buyer.file):null,price,stock,product:copy.product,note:copy.name,productOrder:data.productOrder,noteOrder:data.noteOrder};
}
module.exports={releaseKit,makeCopy,coverPlan,publicText,options};
