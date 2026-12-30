'use strict';
const {roles,roleNames}=require('./runtime.cjs');

function writeCopy(c,series,inputs) {
  const listed=t=>t.w+' × '+t.h;
  const origin=t=>t.sourceWidth+' × '+t.sourceHeight;
  const operation=t=>t.upscale?'取景后放大':'按比例适配';
  const base=series.find(t=>t.key===c.tablet);
  const pair='平板「'+series[2].title+'」与'+base.name+'「'+base.title+'」采用同一幅原画，分别取景。';
  const disclosure='3 幅原画'+(series.some(t=>t.upscale)?'经裁切、放大':'经裁切排版')+'适配为 4 张静态 PNG。'+pair;
  const note=c.paragraphs.join('\n\n')+'\n\n'+disclosure+'展示图是模拟上屏效果，实际显示范围随设备而异。';
  const table=series.map(t=>'| '+[t.title,t.name,t.ratio,listed(t),origin(t),operation(t)].join(' | ')+' |').join('\n');
  const usage=[
    c.title+'  ·  四屏静态壁纸','',
    disclosure,'',
    ...series.map(t=>'0'+t.id+'    '+t.title+'    '+t.name+'    '+t.ratio+'    '+listed(t)+' px'),
    '','请解压后使用 PNG 原文件。商品预览上的设备外框、模拟时钟和图标不会出现在壁纸文件里。','',
    '手机　分别设置锁屏和主屏幕，先预览时钟与图标的位置，按需调整缩放。',
    '平板　以竖屏为主，横转可能进一步裁切。需要横屏时可尝试电脑款。',
    '电脑　可用“填充”预览，画面被裁时可改为“适应”，屏幕边缘可能留空。','',
    '图像来源与尺寸','',
    ...series.map(t=>t.name+'　AI 原画 '+origin(t)+' px，'+operation(t)+'。'),
    '文件内含 AI 来源说明，未额外加可见署名水印。','',
    '使用范围',c.usage,''
  ].join('\r\n');
  const draft=[
    '# '+c.title+' · 小红书上架草稿','',
    '## 商品名称','',c.title+'｜'+c.motif+'静态壁纸 4 张 · 手机锁屏与桌面、平板、电脑','',
    '## 详情与购买说明','',c.paragraphs[0],'',disclosure,'',
    '| 款名 | 用途 | 比例 | 交付像素 | 原画像素 | 处理 |','|---|---|---|---|---|---|',table,'',
    '- 数字文件，含 4 张 sRGB PNG 和 1 份使用说明，分辨率标注为 72 dpi。',
    '- 尺寸为交付文件像素，放大版另列原画尺寸。未额外加可见署名水印。',
    '- 上屏效果为模拟，时钟、图标和机身仅用于展示。不同屏幕及系统缩放会改变显示范围，特殊尺寸需自行适配。',
    '- 本套为静态图，不含动态壁纸、源工程或定制服务。',
    '- '+c.usage,'',
    '## 笔记标题备选','',...c.headlines.map((s,i)=>(i+1)+'. '+s),'',
    '## 笔记正文','',note,'',c.tags.map(t=>'#'+t).join(' '),'',
    '---','','## 只供卖家核对','',
    '- 展示图按 01 至 06 排列。补充真实使用体验，确认模拟图与实拍的区别。发布时使用平台 AI 标识。',
    '- 结合当前账号资格、使用授权与平台规则确认是否可售，核对价格、可下载期限、使用期限、改图范围与售后安排。',
    '- 交付只用四屏壁纸压缩包。配置平台支持的交付方式后，独立验证下载权限和文件内容。此草稿不代表已上架或已开通发货。',''
  ].join('\n');
  const record=[
    '# '+c.title+'｜生成记录','','原始主题　'+c.theme,'','## 原画和适配','',disclosure,'',
    '| 款名 | 用途 | 比例 | 交付像素 | 原画像素 | 处理 |','|---|---|---|---|---|---|',table,'',
    '原画按原字节留存。适配文件使用 sRGB、Lanczos3 等比重采样，另写入 AI 来源说明。以下取景范围按自动转正后的源图左上角 x、y、宽度、高度记录，边界按成品比例微调。','',
    ...series.map(t=>'- '+t.name+'　'+inputs[t.source].row.file+'　'+[t.frame.left,t.frame.top,t.frame.width,t.frame.height].join(', ')),
    '','## 创作依据','',
    ...roles.flatMap(r=>{
      const entry=inputs[r].row;
      const relation=r==='lock'?'新建构图':r==='home'?'参考锁屏原画':'参考锁屏和桌面原画';
      return ['### '+roleNames[r]+' · '+entry.file,'',entry.existing?'本批复用已有作品。':'Codex 内置生图 · '+relation,'',entry.prompt,'','SHA-256　'+entry.hash,''];
    })
  ].join('\n');
  return {usage,draft,record};
}
module.exports={writeCopy};

