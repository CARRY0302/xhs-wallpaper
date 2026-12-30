'use strict';
const {fs,path,sharp,check,read,json,hash,putFile,putJson,dir,cleanDir,reserve,safe,folders,roles,roleNames,palette}=require('./runtime.cjs');
const schema='xhs-wallpaper/1';
const length=s=>Array.from(s).length;
function line(s,key,max=400){
  check(typeof s==='string'&&s.trim()&&length(s)<=max&&!/[\u0000-\u001f\ufffd]/u.test(s),key+' 需要 1 至 '+max+' 个有效字符。');
  return s.trim();
}
function init(theme,parent) {
  const clean=line(theme,'主题',240);
  const base=path.resolve(parent||process.cwd());
  fs.mkdirSync(base,{recursive:true});
  const root=reserve(base,safe(clean));
  const record=dir(root,folders.record);
  const plan=path.join(record,'制作单.json');
  const concise=length(clean)<=10&&!/[<>:"/\\|?*]/.test(clean)?clean:'';
  putJson(plan,{
    schema, theme:clean, title:concise, motif:'', seal:'', palette:'ink',
    art:'', scenes:['','',''], names:['','','',''],
    phoneLines:[['',''],['','']], desktopLine:'',
    headlines:['','',''], paragraphs:['','',''], tags:[],
    subjects:{lock:null,home:null,wide:null}, anchors:{}, detail:{}, tablet:'home', usage:'仅供个人设备使用，可为自己的设备裁切，请勿转售、公开分发或商用。'
  });
  dir(record,'原画');dir(record,'校样');
  return {root,plan,step:'由 Codex 写入主题设计，再运行 prompts。无需用户填表。'};
}
function openJob(location) {
  check(location,'缺少本次目录');
  const root=path.resolve(location);cleanDir(root);
  const record=path.join(root,folders.record),art=path.join(record,'原画'),proof=path.join(record,'校样');
  for(const d of [record,art,proof])cleanDir(d);
  const plan=path.join(record,'制作单.json');
  const cfg=JSON.parse(read(plan).toString('utf8').replace(/^\uFEFF/,''));
  check(cfg.schema===schema,'找不到匹配的制作单。请传入 init 返回的作品目录。');
  line(cfg.theme,'主题',240);
  return {root,record,art,proof,plan,cfg};
}
function strings(arr,key,n,max) {
  check(Array.isArray(arr)&&arr.length===n,key+' 需要 '+n+' 项');
  arr.forEach((s,i)=>line(s,key+'['+i+']',max));
}
function prompts(c) {
  line(c.art,'art',1400);strings(c.scenes,'scenes',3,700);
  const common='为同一套静态壁纸制作一张独立、满版、精细的原画。只画作品本身，不做产品样机或拼图。不要叠加文字、数字、签名、标志、印章、边框、钟表、界面或应用图标。用原生可用的高细节输出。'+c.art.trim().replace(/[。！.!]+$/u,'');
  return {
    lock:common+'。锁屏竖幅，宽高比 9:20，上方约三分之一保持低纹理、方便显示时间。让主要轮廓位于画面中下方，四周留出适度裁切空间。'+c.scenes[0],
    home:common+'。参考第一张原画的材质、色调和主体身份，另创一张更安静的 9:16 竖幅。上部留给图标，底部 15% 低干扰。核心放在中部偏下，考虑还要裁成 9:20 手机与 3:4 平板。用构图变化与锁屏呼应。'+c.scenes[1],
    wide:common+'。参考前两张的同一世界、主题和光线，重新创作一张真正的 16:9 横幅。左侧约三分之一克制、低干扰，右半幅展开主体，底边留出任务栏空间。考虑 16:10 和超宽屏的居中裁切。'+c.scenes[2]
  };
}
function validate(c) {
  line(c.title,'title',12);line(c.motif,'motif',10);
  check(!/[<>:"/\\|?*]/.test(c.title),'封面短名请避开文件名保留符号，theme 可保留原题。');
  check(Object.hasOwn(palette,c.palette),'palette 可选 '+Object.keys(palette).join('、'));
  check(typeof c.seal==='string'&&/^\p{Script=Han}{2}$/u.test(c.seal),'seal 请用两个汉字。');
  strings(c.names,'names',4,4);
  check(new Set(c.names).size===4&&c.names.every(s=>/^[\p{Script=Han}a-zA-Z0-9]+$/u.test(s)),'四个分名应各不相同，用简短汉字或字母数字。');
  check(Array.isArray(c.phoneLines)&&c.phoneLines.length===2,'phoneLines 对应锁屏、桌面两组。');
  for (const lines of c.phoneLines) strings(lines,'phoneLines',2,13);
  line(c.desktopLine,'desktopLine',27);line(c.usage,'usage',160);
  strings(c.headlines,'headlines',3,28);
  check(new Set(c.headlines).size===3,'请从不同角度给出三个标题。');
  check(Array.isArray(c.paragraphs)&&c.paragraphs.length>=2&&c.paragraphs.length<=5,'正文需要 2 至 5 段。');
  c.paragraphs.forEach(s=>line(s,'paragraphs',360));
  check(Array.isArray(c.tags)&&c.tags.length>=3&&c.tags.length<=10&&c.tags.every(t=>typeof t==='string'&&/^[\p{L}0-9_]{1,20}$/u.test(t)),'tags 请用 3 至 10 个话题名，不加井号。');
  check(['home','lock','wide'].includes(c.tablet),'tablet 只选 lock、home、wide。');
  for(const t of [c.title,c.motif,c.seal,...c.names,...c.phoneLines.flat(),c.desktopLine,...c.headlines,...c.paragraphs,...c.tags]){
    check(!/(?:^|[^a-z])a[ .·-]*i(?:gc)?(?![a-z])|人工智能生成/i.test(t.normalize('NFKC')),'展示图和公开文案不额外标注生成方式，请调整相关字样。');
  }
  for(const maps of ['subjects','anchors','detail']){
    const obj=c[maps]||{};
    check(typeof obj==='object'&&!Array.isArray(obj),'坐标字段必须是对象。');
    for(const [key,p] of Object.entries(obj)){
      const isBox=maps==='subjects';
      check((isBox?roles:['lock','home','tablet','wide']).includes(key),'未识别的坐标键 '+key);
      if(p==null)continue;
      check(Array.isArray(p)&&p.length===(isBox?4:2)&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&(!isBox||(p[0]<p[2]&&p[1]<p[3])),maps+'.'+key+' 应使用 0 到 1 的相对坐标，框按左上右下填写。');
    }
  }
  return c;
}
async function inspect(buffer,role){
  const meta=await sharp(buffer,{limitInputPixels:72000000,failOn:'warning'}).metadata();
  check(['png','jpeg','webp'].includes(meta.format)&&(meta.pages||1)===1,'需要单张 PNG、JPEG 或 WebP 原画。');
  const w=meta.autoOrient?.width||meta.width, h=meta.autoOrient?.height||meta.height;
  check(w>=480&&h>=480,'源图太小，请核对是否误存了缩略图。');
  check(role==='wide'?w>h:h>w,'请检查 '+roleNames[role]+' 的横竖方向。');
  const stats=await sharp(buffer).autoOrient().resize(192,192).png().toBuffer();
  const st=await sharp(stats).stats();
  check(st.isOpaque,'原画含透明区，请使用不透明原画。');
  check(st.channels.slice(0,3).some(x=>x.stdev>1),'文件似乎是纯色，未接收。');
  return {width:w,height:h,ext:meta.format==='jpeg'?'jpg':meta.format,hash:hash(buffer)};
}
function current(job,role){
  const names=fs.readdirSync(job.art).filter(s=>new RegExp('^'+role+'-[0-9]{3}[.]json$').test(s)).sort();
  if(!names.length)return null;
  const file=path.join(job.art,names.at(-1));
  const row=JSON.parse(read(file).toString('utf8'));
  check(row.role===role&&typeof row.file==='string'&&/^(lock|home|wide)-[0-9]{3}\.(png|jpg|webp)$/.test(row.file)&&row.file.split('.')[0]===names.at(-1).slice(0,-5),'原画记录无效 '+role);
  return {row,bytes:read(path.join(job.art,row.file))};
}
async function add(job,role,source,mode){
  check(roles.includes(role),'插槽为 lock、home 或 wide。');
  check(source&&(!mode||mode==='--existing'),'add 需要原文件路径，可选 --existing 表示复用现有 AI 原画。');
  const bytes=read(path.resolve(source));
  const info=await inspect(bytes,role);
  const prev=current(job,role);
  if(prev?.row.hash===info.hash&&hash(prev.bytes)===info.hash)return prev.row;
  for(const r of roles.filter(k=>k!==role)){
    check(current(job,r)?.row.hash!==info.hash,'另一插槽已使用同一张原画。');
  }
  const prompt=mode?'复用现有 AI 原画，本批未重新生成。':prompts(job.cfg)[role];
  let id=prev?Number(prev.row.file.match(/-(\d{3})\./)[1])+1:1;
  const fileList=fs.readdirSync(job.art);
  while(fileList.some(n=>n.startsWith(role+'-'+String(id).padStart(3,'0')+'.')))id++;
  check(id<1000,'请新建批次。');
  const stem=role+'-'+String(id).padStart(3,'0');
  const row={role,file:stem+'.'+info.ext,...info,prompt,existing:!!mode};
  putFile(path.join(job.art,row.file),bytes);
  putJson(path.join(job.art,stem+'.json'),row);
  return row;
}
async function sources(job){
  const inputs={};
  for(const role of roles){
    const data=current(job,role);
    check(data,'尚未导入 '+roleNames[role]+' 原画。');
    const meta=await inspect(data.bytes,role);
    for(const k of ['hash','width','height','ext'])check(meta[k]===data.row[k],'原画校验不一致 '+role);
    inputs[role]=data;
  }
  check(new Set(roles.map(k=>inputs[k].row.hash)).size===3,'需要三张各不相同的原画。');
  return inputs;
}
module.exports={init,openJob,prompts,validate,add,sources};

