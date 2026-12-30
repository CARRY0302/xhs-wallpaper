'use strict';
const {fs,path,sharp,JSZip,hash,check,safe,read,putFile,putJson,dir,cleanDir,reserve,folders,roles}=require('./runtime.cjs');
const {validate,sources}=require('./job.cjs');
const {renderWallpapers,proofSheets}=require('./artwork.cjs');
const {display}=require('./boards.cjs');
const {writeCopy}=require('./copy.cjs');

function signature(job,inputs){
  return hash(JSON.stringify([job.cfg,roles.map(r=>inputs[r].row)]));
}
function projectFile(job,group,name) {
  check(Object.hasOwn(folders,group)&&path.basename(name)===name&&!name.includes('..')&&name,'文件名不合法');
  const base=path.join(job.root,folders[group]);cleanDir(base);
  return path.join(base,name);
}
const textItem=(group,file,text)=>({group,file,data:Buffer.from(text)});
const mapHashes=items=>Object.fromEntries(items.map(t=>[t.file,hash(t.data)]));
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
async function compose(job,inputs) {
  const c=job.cfg;
  const series=await renderWallpapers(c,inputs);
  const preview=await display(c,series);
  const {usage,draft,record}=writeCopy(c,series,inputs);
  const items=[
    ...series.map(t=>({group:'wall',file:t.file,data:t.data})),
    textItem('wall','使用说明.txt',usage),
    ...preview.map(t=>({group:'preview',...t})),
    textItem('post','商品详情与笔记.md',draft),
    textItem('record','生成记录.md',record)
  ];
  return {series,preview,items};
}
function revisions(job) {
  return fs.readdirSync(job.proof).filter(n=>/^R\d{3}$/.test(n)).sort();
}
function latest(job) {
  const name=revisions(job).at(-1);
  check(name,'还没有校样。请先运行 proof。');
  const folder=path.join(job.proof,name);cleanDir(folder);
  const meta=JSON.parse(read(path.join(folder,'校样记录.json')).toString('utf8'));
  for(const [f,h] of Object.entries(meta.sheets)){
    check(path.basename(f)===f&&hash(read(path.join(folder,f)))===h,'校样已改变，请重新 proof。');
  }
  return {folder,meta};
}
async function proof(job){
  validate(job.cfg);
  check(!fs.existsSync(path.join(job.record,'验收清单.json')),'该批已完成。使用 verify 复核，或用 init 创建新版。');
  const inputs=await sources(job);
  const {series,preview,items}=await compose(job,inputs);
  const sheets=await proofSheets(series,preview);
  if(job.cfg.sale){
    const {coverPlan,makeCopy}=require('./release.cjs');
    const board=await display(job.cfg,series,coverPlan(job.cfg,series));
    sheets['笔记双屏首图.jpg']=await sharp(board).resize(570,760).jpeg({quality:94}).toBuffer();
    sheets['待发布文案.json']=Buffer.from(JSON.stringify(makeCopy(job.cfg,series),null,2));
  }
  for(let i=0;i<preview.length;i++)sheets['版面'+(i+1)+'.png']=await sharp(preview[i].data).resize(600,800).png().toBuffer();
  sheets['文案预览.md']=items.find(e=>e.group==='post').data;
  const warnings=series.flatMap(t=>t.warnings.map(w=>t.name+' · '+w));
  const n=Number(revisions(job).at(-1)?.slice(1)||0)+1;
  check(n<=999,'请重新创建批次。');
  const folder=path.join(job.proof,'R'+String(n).padStart(3,'0'));fs.mkdirSync(folder);
  for(const [f,data] of Object.entries(sheets))putFile(path.join(folder,f),data);
  putJson(path.join(folder,'校样记录.json'),{
    job:signature(job,inputs),files:mapHashes(items),
    sheets:Object.fromEntries(Object.entries(sheets).map(([f,b])=>[f,hash(b)])),
    compositions:series.map(({data,...rest})=>rest),warnings
  });
  return {folder,warnings,view:['六图与手机裁切.jpg','九种比例.jpg','局部原尺寸.png','文案预览.md',...(job.cfg.sale?['笔记双屏首图.jpg','待发布文案.json']:[])],next:'由 Codex 查看图文校样，必要时改制作单重跑 proof，合格后 finish。'};
}

async function checkItem(it){
  const {file,data}=it;
  if(/\.(png|jpg)$/i.test(file)){
    const m=await sharp(data).metadata();
    const [w,h]=it.group==='wall'?file.match(/_(\d+)x(\d+)\.png$/).slice(1).map(Number):[1440,1920];
    check(m.width===w&&m.height===h&&m.space==='srgb'&&!m.hasAlpha,'尺寸、色彩或透明度不符 '+file);
    check(m.format===(it.group==='wall'?'png':'jpeg'),'编码不符 '+file);
    if(it.group==='wall')check(m.density===72,'PNG 分辨率标注不符 '+file);
    check(m.xmp?.toString('utf8').includes('AI 生成图像'),'缺少 AI 来源元数据 '+file);
    const {info,data:pixels}=await sharp(data,{failOn:'warning'}).raw().toBuffer({resolveWithObject:true});
    check(pixels.length===w*h*info.channels,'解码失败 '+file);
  } else {
    const s=data.toString('utf8');
    check(s.trim()&&!s.includes('\uFFFD')&&Buffer.from(s).equals(data),'文字编码不符 '+file);
  }
}
function recipe(job,items){
  const label=safe(job.cfg.title);
  return [
    {name:label+'_四屏壁纸.zip',list:items.filter(t=>t.group==='wall')},
    {name:label+'_上架素材.zip',list:items.filter(t=>['preview','post'].includes(t.group))}
  ];
}
async function checkZip(bytes,list){
  const archive=await JSZip.loadAsync(bytes,{checkCRC32:true});
  check(same(Object.keys(archive.files).sort(),list.map(t=>t.file).sort()),'压缩包清单不匹配');
  for(const t of list){
    const entry=archive.file(t.file);
    check(entry&&!entry.dir&&(!entry.unsafeOriginalName||entry.unsafeOriginalName===t.file),'压缩路径异常 '+t.file);
    const data=await entry.async('nodebuffer');
    check(data.equals(t.data),'压缩内容与制版不同 '+t.file);
  }
}
async function archive(spec,job){
  const output=path.join(job.root,spec.name);
  if(!fs.existsSync(output)){
    const zip=new JSZip();
    for(const t of spec.list)zip.file(t.file,t.data,{createFolders:false});
    const bytes=await zip.generateAsync({type:'nodebuffer',compression:'STORE',platform:'DOS'});
    await checkZip(bytes,spec.list);
    putFile(output,bytes);
  }
  const bytes=read(output);
  await checkZip(bytes,spec.list);
  return {name:spec.name,count:spec.list.length,size:bytes.length,hash:hash(bytes)};
}
const reportName='交付验收.md';
const receiptName='验收清单.json';
function manifestItems(job,meta){
  return Object.keys(meta.files).map(file=>{
    const group=file.endsWith('.png')||file==='使用说明.txt'?'wall':file.endsWith('.jpg')?'preview':file==='商品详情与笔记.md'?'post':'record';
    const data=read(projectFile(job,group,file));
    check(hash(data)===meta.files[file],'文件已改变 '+file);
    return {file,group,data};
  });
}
async function verify(job){
  validate(job.cfg);
  const inputs=await sources(job);
  const receipt=JSON.parse(read(path.join(job.record,receiptName)).toString('utf8'));
  const {folder,meta}=latest(job);
  check(signature(job,inputs)===meta.job&&receipt.job===meta.job&&receipt.revision===path.basename(folder)&&same(receipt.files,meta.files),'制作单、原画或校样版本不一致');
  const items=manifestItems(job,meta);
  for(const t of items)await checkItem(t);
  const specs=recipe(job,items);
  check(specs[0].list.length===5&&specs[1].list.length===7&&items.length===13,'交付文件数量不正确');
  for(const [i,s] of specs.entries()){
    const bytes=read(path.join(job.root,s.name));
    check(hash(bytes)===receipt.zips[i].hash&&s.name===receipt.zips[i].name,'压缩包与验收清单不一致 '+s.name);
    await checkZip(bytes,s.list);
  }
  check(hash(read(path.join(job.record,reportName)))===receipt.report,'验收说明已改变');
  return {status:'通过',root:job.root,cover:projectFile(job,'preview','01_四屏同款_封面.jpg'),draft:projectFile(job,'post','商品详情与笔记.md'),
    zips:specs.map(s=>path.join(job.root,s.name)),review:receipt.review,revision:receipt.revision};
}
async function finish(job,review) {
  if(fs.existsSync(path.join(job.record,receiptName)))return verify(job);
  check(typeof review==='string'&&review.trim()&&!/[\r\n]/u.test(review),'finish 后附一条实际看过最新校样所得的复核结论。');
  validate(job.cfg);
  const inputs=await sources(job);
  const {folder,meta}=latest(job);
  check(signature(job,inputs)===meta.job,'制作单或原画已变更。先重新 proof 并检查新版。');
  const {items}=await compose(job,inputs);
  check(same(mapHashes(items),meta.files),'重制结果与校样不一致，请检查输入与字体并重新 proof。');
  for(const t of items)await checkItem(t);
  for(const group of Object.keys(folders))dir(job.root,folders[group]);
  // Strict allow lists; never archive a directory or include local notes in the customer ZIP.
  for(const t of items)putFile(projectFile(job,t.group,t.file),t.data);
  const zips=[];
  for(const spec of recipe(job,items))zips.push(await archive(spec,job));
  const revision=path.basename(folder);
  const report=[
    '# '+job.cfg.title+' · 交付验收','',
    '## 本地检查','',
    '4 张 PNG、6 张上屏展示与规格 JPG、使用说明及上架草稿。已逐文件解码，检查 sRGB、像素和 AI 生成说明，并核对压缩包 CRC 及解压后每个文件的内容。','',
    ...zips.map(z=>'- '+z.name+'　'+z.count+' 项　'+(z.size/1048576).toFixed(2)+' MiB　SHA-256 '+z.hash),
    '','## 校样 '+revision,'',review,'',
    ...meta.warnings.map(s=>'- 取景提醒　'+s),
    '','[展示图](./校样/'+revision+'/六图与手机裁切.jpg) · [比例](./校样/'+revision+'/九种比例.jpg) · [100% 局部](./校样/'+revision+'/局部原尺寸.png)','',
    '这里只验证了本地文件与模拟展示，未做设备实测、账号操作、上架或订单交付。',''
  ].join('\n');
  putFile(path.join(job.record,reportName),report);
  putJson(path.join(job.record,receiptName),{job:meta.job,revision,review,files:meta.files,zips,report:hash(report)});
  return verify(job);
}
module.exports={proof,finish,verify};

