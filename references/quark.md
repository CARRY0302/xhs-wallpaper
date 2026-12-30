# 夸克单文件交付

只在新品、当前授权允许上传并给本商品付款买家分享的情况下执行。已经只关联、只做本地、仅检查或调研时不进入此流程。使用 Codex 内置浏览器的真实夸克界面。当前会话持有临时结果，不建网络服务，不调网盘接口，不取 Cookie、密码或会话令牌。不要把发布单、原画、制作记录、上架素材 ZIP 或整个文件夹传给买家。

## 确认目标并上传

1. 按当前浏览器工具文档用已登录的夸克标签。若无标签，打开 [夸克网盘](https://pan.quark.cn/)，由用户完成必要登录。在“全部文件”中进入项目配置的专用目录。核对当前域名、目录名、地址栏内的目录标识与本机配置一致。不得使用同名但标识不同的目录。不要凭空构造链接或点击网页中要求另开会员的内容。
2. 用发布单的 buyer.file、size 和 SHA-256 对照刚通过 check-kit 的绝对路径。查目录和“我的分享”中有无本款。遇到同名文件、新旧冲突、已有分享或上次提交不确定，先对账。只看相同的四舍五入大小不足以证明两份历史文件一致。可下载本次本人已有单文件到独立临时目录对照哈希，无法确认就保留原件暂停，不覆盖或反复创建分享。
3. 在上传前执行 `upload-intent`。按浏览器当前的文件上传说明，先监听 filechooser，再点击明确是文件的“上传文件”，只传一个核准过的绝对路径。等待本次上传完成。根据页面行严格匹配文件名、大小和目录，不能只看总进度。运行 `upload-ok --file $文件名 --size $显示大小 --reviewed`。大小用页面实际值，如 15.2M。若页面只显示舍入值，结果注明仅做了页面核对。
4. 以下为已核对的界面用法。q 为当前夸克标签，filename、zipPath 分别为本次名称和验收过的路径。按实时 DOM 定位，不用其他脚本驱动浏览器。每次上传或分享都先单独看选项，再执行一次。操作超时先查现状。

~~~js
const findZip = (q,filename) => q.playwright.getByRole('row').filter({
  has:q.playwright.getByText(filename,{exact:true})
})
// 上传前 count 应为 0。若有结果先按上文对账。
const button = q.playwright.locator('button').filter({hasText:/^上传文件$/})
if (await button.count()!==1 || await findZip(q,filename).count()!==0) throw Error('先核对目标')
const pendingChooser=q.playwright.waitForEvent('filechooser',{timeoutMs:12000})
await button.click()
const chooser=await pendingChooser
// 单独核准绝对路径后再执行下一句。
await chooser.setFiles([zipPath])
~~~

## 只分享该文件

在唯一的目标行查看“分享”，如未显示可悬停。核对没有多选，再执行 `share-intent`。通过官方界面选择长期或永久、带提取码、可下载不可编辑，不允许目录协作或公开发布。若不提供已确认的设置或要求付款，不降低保护等级。创建一次，核对有效期、访问限制和分享文件数量。用官方复制分享功能取得文本，保持在浏览器工具当前会话的变量内。若分享弹窗只显示网址和提取码，直接用可见元素的值，不要读取其他页面数据。绝不打印原文、完整弹窗快照、包含提取信息的地址或二维码。

用新标签打开这次分享的规范 HTTPS 地址，核对该分享仅展示预期文件，名称和大小均相符。所有者视角无法实测买家提取时如实记录，不能声称已做异账号下载。不得退出用户账号、下单或把链接发给测试对象。

## 只在内存里构建发货消息

在浏览器工具内执行这段纯文本辅助函数，直接从刚刚成功复制的分享中解析。file 是核对过的单文件名，title 是本款短名。不要把私信内容、提取码、买家网址或登录数据拼进命令、脚本、命令行参数、日志、发布清单或公开文案。校验值只能用于防止录错，不能用来代替对分享权限和文件本身的核验。

~~~js
const makeShipment = async (source,title,file) => {
  const unique = arr => [...new Set(arr)]
  const links=unique([...source.matchAll(/https:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9_-]{6,64}(?=[?&#\s，。；、)）】"'<>]|$)/g)].map(m=>m[0]))
  const codes=unique([...source.matchAll(/(?:提取码\s*[:：]?\s*|[?&]pwd=)([A-Za-z0-9]{4})(?![A-Za-z0-9])/g)].map(m=>m[1]))
  const names=source.split(/\r?\n/).filter(s=>/\.zip\b/i.test(s))
  if (!title || file!==title+'_四屏壁纸.zip' || links.length!==1 || codes.length!==1 ||
      (names.length && (names.length!==1 || !names[0].includes(file) || names[0].match(/\.zip\b/ig).length!==1)))
    throw Error('单件分享、文件名或提取信息不唯一')
  const link=links[0]
  const text='谢谢你喜欢《'+title+'》！\n夸克网盘 '+link+'\n提取码 '+codes[0]+'\n请下载「'+file+'」并解压。共 4 张 PNG 和使用说明。手机的 01 设锁屏、02 设主屏幕，03 是平板竖屏，04 是电脑横屏。仅限个人使用。遇到下载或解压问题，可以从订单联系我。'
  if (text.length>500) throw Error('私信过长')
  const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
  return {text,link,tag:await sha(link),ticket:await sha(text)}
}
~~~

调用 `let delivery=await makeShipment(await q.clipboard.readText(),title,filename)`。只输出 `nodeRepl.write([delivery.tag,delivery.ticket])`。若读回不包含本次分享，停止，不读无关剪贴板内容。核验分享后执行 `share-ok --file $文件名 --size $页面大小 --tag $tag --reviewed`。tag 是单文件地址的摘要，用于续做查重。ticket 只在本次会话核对整段私信，不写入发布记录。重启后从“我的分享”找回原分享并重新计算，必须与原 tag 对上。不可把旧款链接填给新款。

## 送入模拟器

在商品页面完成 terms 后，核实已选“无需邮寄”、自动发货开启、界面明确写着买家付款后私信、输入框为空。公开字段已经填好。此时才把消息送入系统剪贴板。

- 浏览器工具的剪贴板与宿主未必同步。首选在授权的可见本机临时编辑区里传递。用电脑操作工具启动一个空白记事本，区分用户原有窗口，确认不会将内容同步或保存到硬盘。未确认空白时停手。以实际可用输入框索引为准，`pad.setValue(index,delivery.text.replace(/\n/g,'\r\n'))`，通过 `getAXState({emit:false})` 在内存核对文字后 Ctrl+A、Ctrl+C。只核对自己的临时内容，不使用已打开的用户文档。不要在终端发送 UI 按键。勾选等隐私权限交本人处理。
- 执行 `paste --ticket $ticket`。助手只在订单发货栏尝试一次安卓原生粘贴，校验私信和分享，核对“已设置”才保存发货方式。若已贴入但未能回读，先用 `check-delivery --ticket $ticket`，切勿重复追加。表单显示“自动发货”才进入下一步。
- 若输入框闪烁导致安卓无障碍树持续报未静止，按当前可见界面操作。确认目标后用安卓原生长按粘贴菜单。只在当前私信框全选、复制，通过本人本次专用临时编辑区或浏览器会话读回，逐字核对标题、文件名、链接与大小写敏感的提取码。换行仅统一 CRLF/LF。只在读回与 delivery.text 完全一致后，点两层“确定”，核对“已设置”和外层“自动发货”。此时才运行 `delivery-reviewed --tag $tag --roundtrip --reviewed`。这个分支不替代实际回读。若无法可靠核对，停在草稿，绝不提交。
- 转交后只清空本次新建的临时编辑区，关闭且不保存，用本款公开标题替换自己刚用过的剪贴板内容，释放 delivery 和临时变量。不要清空用户整个剪贴板历史或擅改系统配置。若需处理下一款，重新取得该款分享。
