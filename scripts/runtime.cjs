'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createRequire } = require('node:module');
const crypto = require('node:crypto');

// Use the local Codex runtime first. Never install, fetch, or read credentials.
const cache = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node');
const bundled = createRequire(path.join(cache,'package.json'));
function local(id) {
  for (const req of [bundled, require]) {
    try { return req(id); } catch(e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  throw Error('缺少本机组件 '+id+'。先检查 Codex 桌面运行时或本机 NODE_PATH，不要联网下载或改用 API。');
}
const sharp = local('sharp'), canvas = local('@napi-rs/canvas'), JSZip = local('jszip');
const families = new Set(canvas.GlobalFonts.families.map(e=>e.family));
function font(...opts) { return opts.find(n=>families.has(n)); }
const sans = font('Microsoft YaHei','Noto Sans SC','PingFang SC','Noto Sans CJK SC','SimHei');
if(!sans) throw Error('需要可显示中文的系统字体，例如微软雅黑或 Noto Sans SC。');
const fonts = {
  sans, song:font('SimSun','Songti SC','Noto Serif CJK SC')||sans,
  kai:font('KaiTi','Kaiti SC','STKaiti')||sans,
  fang:font('FangSong','STFangsong','SimSun')||sans,
  latin:font('Georgia','Times New Roman')||sans, latin2:font('Segoe UI','Arial')||sans
};
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function check(ok, why) { if (!ok) throw Error(why); }
function json(file) {
  try { return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')); }
  catch(e){ throw Error('请检查 JSON 文件 '+file+'。'+e.message); }
}
function safe(s) {
  let a = Array.from(s.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/gu,'_')
    .replace(/^[. ]+|[. ]+$/gu,'').replace(/\s+/gu,' ')).slice(0,36).join('').replace(/[. ]+$/gu,'');
  if(!a) a='壁纸';
  if(/^(con|nul|prn|aux|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(a)) a='主题_'+a;
  return a;
}
function cleanDir(d) {
  const s=fs.lstatSync(d);
  check(s.isDirectory()&&!s.isSymbolicLink(),'目录不是普通文件夹或遇到重定向 '+d);
}
function dir(base,leaf) {
  check(leaf===path.basename(leaf)&&leaf!=='.'&&leaf!=='..','目录名无效');
  const target=path.join(base,leaf);
  try { fs.mkdirSync(target); } catch(e){ if(e.code!=='EEXIST') throw e; }
  cleanDir(target);
  return target;
}
function reserve(base,name) {
  for(let n=1;n<=999;n++) {
    const p=path.join(base,n===1?name:name+'-v'+String(n).padStart(2,'0'));
    try {fs.mkdirSync(p);return p;} catch(e){if(e.code!=='EEXIST')throw e;}
  }
  throw Error('同名批次过多，请换作品短名。');
}
const plainFile = f => {
  const s=fs.lstatSync(f);
  check(s.isFile()&&!s.isSymbolicLink(),'只读取本机普通文件 '+f);
  return f;
};
const read = f => fs.readFileSync(plainFile(f));
function putFile(file,data) {
  const bytes=Buffer.isBuffer(data)?data:Buffer.from(data);
  if(fs.existsSync(file)){
    check(read(file).equals(bytes),'已有不同内容的文件，保留原件，另开批次。'+file);
  } else fs.writeFileSync(file,bytes,{flag:'wx'});
}
function putJson(file,data){putFile(file,JSON.stringify(data,null,2)+'\n');}
const folders={wall:'01_四屏壁纸',preview:'02_上屏预览',post:'03_上架草稿',record:'04_创作记录'};
const roleNames={lock:'锁屏',home:'桌面',wide:'横屏'};
const roles=Object.keys(roleNames);
const palette={
  ink:['#09243b','#97632b','#ddb77d','#ac3524'],
  pine:['#11342f','#88552e','#e7c38c','#ac452c'],
  plum:['#3c2234','#83503c','#edc294','#a43235'],
  mist:['#253345','#64574b','#c9d9ee','#914835'],
  earth:['#402b24','#79522e','#f2c18b','#ad4628'],
  violet:['#2a2340','#835775','#f6cae5','#925469']
};
module.exports={fs,path,sharp,JSZip,canvas,fonts,hash,check,safe,json,read,putFile,putJson,dir,cleanDir,reserve,folders,roles,roleNames,palette};

