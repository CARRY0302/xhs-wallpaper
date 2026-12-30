# 小红书四屏壁纸 · xhs-wallpaper

给 Codex 一个主题，制作一组手机、平板和电脑静态壁纸，同时得到商品展示图、笔记文案和可以交付给买家的压缩包。生图使用 Codex 内置工具，制版和打包在本机完成，无需配置生图 API 密钥。

[上屏效果](#上屏效果) · [快速开始](#快速开始) · [交付规格](#一套包含什么) · [授权说明](#授权说明) · [许可全文](LICENSE)

**个人可以免费学习、使用和修改这个技能，也可以出售自己制作的壁纸。** 技能本身不得倒卖或打包成付费课程、商业服务。下方示例图仅供查看效果。

## 上屏效果

每张图里有四个画面。后方是电脑横屏，前排从左到右是平板竖屏、手机锁屏和手机主屏。点开图片可以查看较大的预览。

<p align="center">
  <a href="docs/previews/golden-koi.jpg"><img src="docs/previews/golden-koi.jpg" width="32%" alt="一池金光 · 金色锦鲤在深蓝水面转身，手机、平板和电脑四屏预览"></a>
  <a href="docs/previews/three-lambs.jpg"><img src="docs/previews/three-lambs.jpg" width="32%" alt="三羊开泰 · 粉色云朵上的三只小羊从熟睡到醒来，四屏预览"></a>
  <a href="docs/previews/sunlit-summit.jpg"><img src="docs/previews/sunlit-summit.jpg" width="32%" alt="日照金山 · 晨光越过山脊，雪峰由蓝转金，四屏预览"></a>
</p>

<p align="center">
  <a href="docs/previews/midnight-tangerines.jpg"><img src="docs/previews/midnight-tangerines.jpg" width="32%" alt="零点橘灯 · 雪夜小店檐下的橘子灯从一盏亮到一排，四屏预览"></a>
  <a href="docs/previews/january-leaf.jpg"><img src="docs/previews/january-leaf.jpg" width="32%" alt="一月新芽 · 陶杯里的嫩叶从蜷曲到舒展，四屏预览"></a>
  <a href="docs/previews/midnight-fireworks.jpg"><img src="docs/previews/midnight-fireworks.jpg" width="32%" alt="零点花火 · 跨江大桥上空的烟花从升空到绽放，四屏预览"></a>
</p>

<details>
<summary><strong>展开看锁屏与主屏的变化</strong> · 零点橘灯 / 一月新芽</summary>

把两张静态图分别设为锁屏和主屏。解锁时，檐下的一盏橘灯变成了一整排，杯子里的卷叶也舒展成了心形。

<p align="center">
  <a href="docs/previews/midnight-tangerines-pair.jpg"><img src="docs/previews/midnight-tangerines-pair.jpg" width="48%" alt="零点橘灯的双屏笔记封面 · 左边亮一盏灯，右边五盏全亮"></a>
  <a href="docs/previews/january-leaf-pair.jpg"><img src="docs/previews/january-leaf-pair.jpg" width="48%" alt="一月新芽的双屏笔记封面 · 左边是卷叶，右边是心形叶片"></a>
</p>

</details>

这里只展示带设备外框的模拟效果图。仓库不包含原画、可直接设置的壁纸或买家压缩包。

## 授权说明

本项目采用自定义许可。下表是使用摘要，具体范围以 [《个人使用与壁纸销售许可》1.0](LICENSE) 为准。

| 使用场景 | 授权范围 |
| --- | --- |
| 个人学习、安装、使用和修改技能 | ✅ 允许，免费 |
| 个人用原版或修改版制作并出售自己的壁纸，用自制展示图和文案推广 | ✅ 允许，不收销售分成 |
| 倒卖技能，或将其改名、拆分、修改后打包出售 | ❌ 不允许 |
| 把技能打包进付费课程、付费会员资源，或封装成收费生成器、订阅服务 | ❌ 不允许 |
| 擅自搬运、裁切或改制仓库示例图，用于宣传、分发或出售 | ❌ 不允许 |

**卖家和买家的权限不同。** 个人创作者可以出售自己制作的壁纸。示例配置中的 `"license": "personal"` 对应[买家使用说明](scripts/job.cjs)，只约束买家使用收到的壁纸。默认仅供个人设备使用，可为自己的设备裁切，请勿转售、公开分发或商用。

以企业或其他组织名义使用技能，或有超出许可范围的需求，请另行取得授权。GitHub 平台内的查看和 Fork 等操作遵循 [GitHub 服务条款](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users)。

## 快速开始

> 第一次使用建议只做本地成品。安装技能不会替你登录、开店或授权发布。店铺配置、网盘分享和发布记录均留在使用者自己的项目里。

在 PowerShell 里把仓库克隆到技能目录，目标目录应当为空或尚未创建。

```powershell
$base = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
$skill = Join-Path $base 'skills/xhs-wallpaper'
git clone https://github.com/CARRY0302/xhs-wallpaper.git $skill
node (Join-Path $skill 'scripts/wallpaper.cjs') doctor
```

也可以[下载源码 ZIP](https://github.com/CARRY0302/xhs-wallpaper/archive/refs/heads/main.zip)，解压后把包含 `SKILL.md` 的那层文件夹命名为 `xhs-wallpaper`，放进同一个技能目录。

在独立的作品目录里打开 Codex 新会话，输入下面这句话。

```text
用 $xhs-wallpaper 做一套「雪落松窗」，只做本地成品和上架素材，不上传、不发布。
```

生成会使用当前账号的内置生图额度。命令行脚本负责取景、制版、校验和打包，生图和视觉复核由 Codex 负责。

## 一套包含什么

| 内容 | 交付规格 |
| --- | --- |
| 手机锁屏、手机主屏 | 两张 1440 × 3200 PNG，分别设置后呈现前后变化 |
| 平板竖屏 | 一张 1536 × 2048 PNG，从本组原画重新取景 |
| 电脑横屏 | 一张 3840 × 2160 PNG，给桌面图标留出位置 |
| 商品和笔记 | 六张展示图、一张双屏对照首图、商品说明、标题、正文和话题 |
| 打包与记录 | 买家 ZIP、上架素材 ZIP、原画、提示词、校样和验收记录分别存放 |

通常用三幅原画制作四张壁纸。表中尺寸是成品尺寸，原画像素、放大处理和同源取景会记录在制作资料里。预览中的时钟、设备边框和应用图标不会印到交付图上。

## 运行环境

- **本地制版**需要 Node.js、中文字体、`sharp`、`@napi-rs/canvas` 和 `jszip`。脚本优先使用本机 Codex 桌面运行时中的组件。运行 `doctor` 可检查依赖和字体。
- **发布预检**需要 Python 3。**可选的上架流程**还需要 Pillow、已登录的夸克网盘、Windows 上已有的 MuMu 模拟器和有个人售卖权限的小红书账号。相册识别以 1092 × 1920 的安卓画面为基准，其他布局需按实际界面核对。
- 本地验证环境为 Node.js 24、Python 3.14、sharp 0.35.6、@napi-rs/canvas 0.1.100 和 JSZip 3.10.1。

## 可选的上架流程

使用者先明确账号、售价、库存、个人使用范围、网盘分享方式和是否公开发帖。只有在获得相应授权并核对本机配置后，才继续操作平台。项目中的示例价格与库存不构成任何人的发布授权。

1. 核对历史记录和已发布商品，避免重复上传或发帖。
2. 只分享本款买家 ZIP，在付款后自动私信中填写交付信息。网盘链接和提取码不进入公开图片、笔记或日志。
3. 确认商品可售后，从该商品发布关联笔记，核对唯一商品卡、公开状态和生成内容声明。
4. 回读公开笔记与商品详情。若平台页面变化、登录过期或状态不明，保留进度，先确认上一次操作的结果。

在单独的作品项目根目录管理本机的 `壁纸店铺.json`。以下模板默认关闭。使用者应填写自己的实际目录、卖家昵称、本人已有公开笔记标题、夸克目录标识和 MuMu 安装位置。当前版本校验固定的默认价格、库存和分享策略，单次改价或改库存见发布流程。

```json
{
  "schema": "wallpaper-store/1",
  "enabled": false,
  "workspace": "D:/WallpaperStudio",
  "seller": "本人小红书昵称",
  "profileAnchor": "本人主页可见的已发布笔记标题",
  "price": "4.99",
  "stock": 10,
  "license": "personal",
  "share": "permanent-with-code",
  "quarkFolder": "小红书壁纸交付",
  "quarkFolderId": "使用者自己的目录标识",
  "mumu": {
    "directory": "D:/MuMu/nx_main",
    "index": 0
  }
}
```

部分版本的小红书会同时返回付款私信和底层运费输入框。遇到发货内容不匹配时，先核对当前私信框和整段回读结果，避免重复粘贴。只在明确显示“无需邮寄”和自动发货“已设置”后继续。配置验证无法代替实际买家付款收件测试。

## 文档

[技能入口](SKILL.md) · [制作单和命令](references/production.md) · [发布与中断恢复](references/publishing.md) · [夸克交付](references/quark.md) · [其他发布入口](references/channels.md)
