#!/usr/bin/env node
'use strict';
const {fs,path,sharp,fonts,JSZip,check,canvas}=require('./runtime.cjs');
const {init,openJob,prompts,add}=require('./job.cjs');
const {proof,finish,verify}=require('./package.cjs');

async function run([command,target,...args]) {
  if(command==='doctor'){
    const ctx=canvas.createCanvas(240,80).getContext('2d');
    ctx.font='36px "'+fonts.sans+'"';
    check(ctx.measureText('壁纸').width>40,'缺少可用的中文字体');
    check(typeof sharp().withXmp==='function','本地 sharp 缺少 XMP 支持。');
    return {node:process.version,sharp:sharp.versions.sharp,zip:JSZip.version,fonts,local:true};
  }
  if(command==='init')return init(target,args[0]);
  if(command==='kit'||command==='check-kit')return require('./release.cjs').releaseKit(target,args,command==='check-kit');
  if(!['prompts','add','proof','finish','verify'].includes(command))throw Error('操作为 doctor / init 主题 [父目录] / prompts 项目 / add 项目 lock|home|wide 源图片 [--existing] / proof 项目 / finish 项目 复核说明 / verify 项目 / kit 项目 [--price 4.99 --stock 10] [--link-only 原商品全名] / check-kit 项目');
  const job=openJob(target);
  if(command==='prompts')return prompts(job.cfg);
  if(command==='verify')return verify(job);
  if(command==='finish')return finish(job,args[0]);
  check(!fs.existsSync(path.join(job.record,'验收清单.json')),'已交付的目录只做 verify。改变内容时请另建版本。');
  if(command==='add')return add(job,...args);
  return proof(job);
}
run(process.argv.slice(2)).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{
  console.error('未完成：'+e.message);
  if(process.env.WALLPAPER_DEBUG==='1')console.error(e.stack);
  process.exitCode=1;
});

