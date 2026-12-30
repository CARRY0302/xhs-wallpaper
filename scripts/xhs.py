"""Actions for the visible XHS personal-sale UI. No retries of external submits."""
import re
import time
from ledger import require, Stop, norm, digest, history
from mumu import labels, edits, center, one, album_select, text

FORM='XhsReactActivity'
NOTE='CapaPostNotePlatformActivity'
DETAIL='NoteDetailActivity'
PROFILE='IndexActivityV2'

def compact(s):
    return ''.join(s.replace('\u200b','').replace('\ufe0f','').split())

def check_owner(ns,cfg,known=()):
    ls=labels(ns)
    require(cfg['seller'] in ls and '个人售卖' in ls, '不在目标账号的个人主页。请检查当前登录账号。')
    require(any('编辑主页' in v for v in ls) or
            (any('私密' in v for v in ls) and any('公开' in v for v in ls)),
            '需本人账号主页，不使用搜索到的账号。')
    if cfg.get('profileAnchor'):
        anchors=[cfg['profileAnchor']]+[r['name'] for r in known if r.get('step')=='verified']
        require(any(any(a in t for a in anchors) for t in ls),'本人主页未显示本项目已知笔记。查看本人主页并核对账号，不猜测身份。')

def row_ok(row,m,linked=None,sold=0):
    fields=[e.strip() for e in row.split(',')]
    cost=''.join(fields[fields.index('¥')+1:]) if '¥' in fields else ''
    require(row.startswith(m['product']+',') and cost==m['price'], '商品名或价格与发布单不符。')
    require(type(sold)==int and 0<=sold<=m['stock'] and (linked is True or sold==0),'仅在已确认成交后作只读验收。')
    require(re.search(r'可售数量\s*'+str(m['stock']-sold)+r'\s*件',row), '库存与发布单不同，请核实是否已成交或设置有误，禁止重置。')
    if m['mode']=='new':
        require('已设置自动发货' in row,'新商品尚未确认自动发货。')
    blocked=['审核中','待审核','违规','审核未通过','已下架','不可售','不可用']
    if sold!=m['stock']:blocked.append('已售罄')
    require(not any(k in row for k in blocked),
            '商品未可售，不发布笔记。')
    if linked is not None:
        require(('已关联笔记' in row)==linked,'笔记关联状态已变，先查实际发布结果。')
    return True

def rows(ns):
    return [n for n in ns if '可售数量' in n.get('content-desc','') and '¥' in n['content-desc']]

def find_row(ns,m,linked=None,sold=0):
    matches=[n for n in rows(ns) if n['content-desc'].startswith(m['product']+',')]
    require(len(matches)==1,'未找到唯一匹配商品，切勿自动再建。')
    row_ok(matches[0]['content-desc'],m,linked,sold=sold)
    return matches[0]

def row_action(ns,m):
    n=find_row(ns,m,False)
    box=list(map(int,re.findall(r'-?\d+',n['bounds'])))
    candidates=[t for t in ns if t['text']=='发笔记' and box[1]<center(t)[1]<box[3]]
    require(len(candidates)==1,'请核对目标商品旁的发笔记按钮。')
    return candidates[0]

def account_sales(d,r):
    d.on(PROFILE)
    ns=d.ui();check_owner(ns,r.cfg,history(r.project))
    require(not any(r.m['name'] in v for v in labels(ns)),'当前主页已有同名笔记，停止新建。')
    d.choose('个人售卖',ns,1.1)
    ns=d.ui()
    require(r.cfg['seller'] in labels(ns) and '个人售卖' in labels(ns),'个人售卖账号不符。')
    d.choose('我发布的',ns,.9)
    return d.ui()

def no_product(d,r,ns):
    # Search the product list to its visible end; old listings are never edited.
    seen=set()
    for _ in range(40):
        one(ns,'我发布的');one(ns,'技能服务/商品')
        ls=labels(ns)
        for n in ns:
            for v in (n.get('content-desc',''),n.get('text','')):
                name=v.split(',')[0].split('，')[0]
                require(norm(r.m['product']) not in norm(v) and
                        not (norm(name)==norm(r.m['title']) or norm(name).startswith(norm(r.m['title'])+'|')),
                        '列表含同名商品，即便审核中或已售罄也不能再次创建。')
        if any('到底了' in v or '暂无商品' in v for v in ls):
            return ns
        start=tuple(t['content-desc'] for t in rows(ns))
        require(start and start not in seen,'尚未确认商品列表已查完，请核对可见列表。')
        seen.add(start)
        d.shell('input','swipe',d.w//2,int(d.h*.79),d.w//2,int(d.h*.34),540)
        time.sleep(.8);ns=d.ui()
    raise Stop('未完成商品查重，按实际列表继续检查。')

def start(d,r):
    r.expect('local')
    ns=account_sales(d,r)
    if r.m['mode']=='new':
        no_product(d,r,ns)
    else:
        find_row(ns,r.m,False)
    r.move('checked')
    if r.m['mode']=='link-only':r.move('listed')
    return r.summary()

def approval_page(d,r):
    r.expect('shared')
    ns=d.ui()
    one(ns,'我发布的')
    ns=no_product(d,r,ns)
    d.choose('创建商品/服务',ns,.88)

def listing_fields(d,r):
    r.expect('shared')
    d.on(FORM)
    ns=d.ui();one(ns,'创建商品/服务描述');one(ns,'0/20')
    require(len(edits(ns))==2,'商品表单输入项变化。')
    ns=d.fill(0,'',r.m['product'],ns)
    hint=edits(ns)[1]['text']
    require(hint.startswith('填写准确'),'商品介绍不为空，不覆盖。')
    ns=d.fill(1,hint,r.m['description'],ns)
    require(edits(ns)[0]['text']==r.m['product'],'商品名已改变。')
    if '完成' in labels(ns):d.choose('完成',ns)

def album_start(d,r,kind):
    if kind=='product':
        r.expect('shared');d.on(FORM)
        ns=d.ui();one(ns,'创建商品/服务描述')
        require(edits(ns)[0]['text']==r.m['product'] and edits(ns)[1]['text']==r.m['description'],'商品名称或描述不符。')
        d.choose('0/9',ns)
        d.choose('从手机相册选择',delay=1)
    else:
        r.expect('listed');ns=d.ui();one(ns,'我发布的')
        d.click(row_action(ns,r.m),.9)
        if d.activity()!='CapaAlbumActivity':
            ns=d.ui()
            require(any('将自动添加对应商品' in v for v in labels(ns)),'未确认笔记自动关联提示。')
            d.choose('去发布',ns,1.2)
        d.on('CapaAlbumActivity')
    ns=d.ui()
    if r.album not in labels(ns):
        # The notes picker has both an album dropdown and a media-type tab named 全部.
        choices=[n for n in ns if text(n)=='全部' and n.get('enabled')=='true' and
                 0<center(n)[1]<d.h*.07]
        require(choices and len({center(n) for n in choices})==1,'未定位到唯一的顶部相册下拉。')
        d.click(choices[0],.8)
        d.choose(r.album,delay=.9)
    return album_select(d,r,kind)

def album_next(d,r,kind):
    r.expect('shared' if kind=='product' else 'listed')
    ns=d.ui();one(ns,r.album)
    count=len(r.m['productOrder' if kind=='product' else 'noteOrder'])
    require(count>0 and any(('下一步('+str(count)+')') in t or t.startswith(f'{count}/9') for t in labels(ns)),
            '选图数量不符或相册不符，不继续。')
    next_node=next((n for n in ns if n['text'] in ['下一步',f'下一步({count})']),None)
    require(next_node is not None,'下一步按钮未找到。')
    d.click(next_node,1.3)
    d.on('ImageEditingActivity' if kind=='product' else 'ImageEditActivity3')
    d.choose('下一步',delay=1.6)

def listing_check(ns,m,ready=True):
    one(ns,'创建商品/服务描述')
    f=edits(ns)
    require(len(f)==2 and [e['text'].replace('\r','') for e in f]==[m['product'],m['description']],
            '请核对商品名称和完整简介。')
    one(ns,'6/9')
    require(not any(re.search('上传失败|上传中|重新上传|审核失败|提取码|https?:|pan[.]quark',v,re.I) for v in labels(ns)),
            '图片未上传完成或公开内容含交付信息。')
    if ready:
        one(ns,'￥'+m['price']);one(ns,'自动发货')
        require(any(compact(s)==str(m['stock'])+'件' for s in labels(ns)),'可售数量不符。')
        one(ns,'确认')

def listing_terms(d,r):
    r.expect('shared')
    d.on(FORM)
    m=r.m;ns=d.ui();listing_check(ns,m,False)
    if '输入金额' in labels(ns):
        d.choose('输入金额',ns)
        ns=d.ui();one(ns,'定价')
        e=edits(ns)[-1]
        require(e['focused']=='true' and e['text']=='请输入','请先确认定价字段空白且有焦点。')
        require(re.fullmatch(r'\d{1,5}\.\d{2}',m['price']),'金额格式不符。')
        d.shell('input','text',m['price']);time.sleep(.45)
        ns=d.ui()
        require(edits(ns)[-1]['text']==m['price'],'价格写入不一致，停止。')
        d.choose('确定',ns);ns=d.ui()
    one(ns,'￥'+m['price'])
    if '请选择' in labels(ns):
        d.choose('请选择',ns)
        ns=d.ui();one(ns,'不限数量');e=edits(ns)[-1]
        require(e['focused']=='true' and e['text']=='1','初始库存不同，不能覆盖或启用无限库存。')
        d.shell('input','keyevent','KEYCODE_MOVE_END','KEYCODE_DEL')
        d.shell('input','text',str(int(m['stock'])));time.sleep(.44)
        ns=d.ui()
        require(edits(ns)[-1]['text']==str(m['stock']),'库存写入不一致。')
        d.choose('确定',ns);ns=d.ui()
    require(any(compact(t)==str(m['stock'])+'件' for t in labels(ns)),'库存回读不匹配。')
    d.choose('包邮',ns)
    d.choose('无需邮寄')
    ns=d.ui();one(ns,'自动发货')
    d.choose('去设置',ns,.92)
    return {'next':'确认付款后私信输入框为空，公开区域无买家链接。'}

def fingerprint(s):
    return digest(s.encode('utf-8'))

def receipt_text(m,url,code):
    return (f"谢谢你喜欢《{m['title']}》！\n夸克网盘 {url}\n提取码 {code}\n"
            f"请下载「{m['buyer']['file']}」并解压。共 4 张 PNG 和使用说明。"
            "手机的 01 设锁屏、02 设主屏幕，03 是平板竖屏，04 是电脑横屏。仅限个人使用。"
            "遇到下载或解压问题，可以从订单联系我。")

def verify_delivery(m,raw,tag,ticket):
    value=raw.replace('\r','')
    urls=re.findall(r'https://pan\.quark\.cn/s/[A-Za-z0-9_-]{6,64}',value)
    pins=re.findall(r'提取码 ([a-zA-Z0-9]{4})(?=\n)',value)
    require(len(urls)==len(pins)==1 and len(value)<=500 and
            value==receipt_text(m,urls[0],pins[0]) and fingerprint(urls[0])==tag and fingerprint(value)==ticket,
            '私信内容与本款已核对的分享不一致。不可保存，重新从原分享读取。')

def delivery_panel(ns,m):
    ls=labels(ns)
    require(any('买家付款后' in t and '私信' in t for t in ls) and '设置自动发货' in ls and
            '请填写发货内容' in ls and len(edits(ns))>=1,
            '未确认买家付款后私信字段。')
    if len(edits(ns))>1:
        require(edits(ns)[0]['text']==m['product'],'商品不符，不粘贴。')
    return edits(ns)[-1]

def paste(d,r,ticket):
    r.expect('shared');d.on(FORM)
    require(re.fullmatch('[0-9a-f]{64}',ticket or ''),'缺少本次内存交接校验值。')
    e=delivery_panel(d.ui(),r.m)
    require(e['text'] in ('','可输入资料链接、提取码等'),'私信已有内容，不追加。')
    if e['focused']!='true':
        d.click(e);e=delivery_panel(d.ui(),r.m)
    require(e['focused']=='true' and e['text'] in ('','可输入资料链接、提取码等'),'付款后私信焦点异常。')
    d.shell('input','keyevent','KEYCODE_PASTE');time.sleep(.6)
    return delivery_ok(d,r,ticket)

def delivery_ok(d,r,ticket):
    r.expect('shared');d.on(FORM)
    ns=d.ui()
    e=delivery_panel(ns,r.m)
    verify_delivery(r.m,e['text'],r.verified_share(),ticket)
    d.choose('确定',ns,.87)
    ns=d.ui()
    require('已设置' in labels(ns) and '无需邮寄' in labels(ns),'未读到发货方式已设置。')
    d.choose('确定',ns,.75)
    listing_check(d.ui(),r.m)
    r.move('delivery-checked')
    return {'status':'已逐字核对私信，已设置自动发货，尚未提交商品'}

def submit_product(d,r):
    r.expect('delivery-checked')
    d.on(FORM)
    ns=d.ui();listing_check(ns,r.m)
    button=one(ns,'确认')
    r.move('submitting')
    d.click(button,1.0)
    return {'status':'已发出一次商品提交操作，请在我发布的核对，勿重复。'}

def check_sale(d,r):
    r.expect('submitting','listed','checked')
    ns=d.ui();one(ns,'我发布的')
    find_row(ns,r.m,False)
    if r.step!='listed':r.move('listed')
    return {'status':'目标商品可售，尚未发笔记'}

def note_check(ns,m):
    f=edits(ns)
    require(len(f)==2 and f[0]['text']==m['name'] and f[1]['text'].replace('\r','')==m['body'],
            '笔记标题或正文不一致。')
    top=min(int(re.findall(r'\d+',f[0]['bounds'])[1]),900)
    nums=[s['text'] for s in ns if s['text'].isdigit() and center(s)[1]<top]
    require(sorted(nums)==list(map(str,m['noteOrder'])),'笔记配图序号或数量不符。')
    for key in ('公开可见','已添加个人售卖','笔记内容声明','发布笔记'):
        one(ns,key)
    require(not any(re.search(r'上传失败|上传中|正在上传|定时发布|提取码|https?://|pan\.quark',v,re.I) for v in labels(ns)),
            '存在未完成上传、定时或私密信息。')

def note_fill(d,r):
    r.expect('listed');d.on(NOTE)
    ns=d.ui()
    one(ns,'已添加个人售卖')
    ns=d.fill(0,'添加标题',r.m['name'],ns)
    ns=d.fill(1,'添加正文或发语音',r.m['body'],ns)
    note_check(ns,r.m)
    d.choose('笔记内容声明',ns,.85)
    d.choose('含 AI 合成内容',delay=.88)
    d.on(NOTE)
    d.choose('笔记内容声明',delay=.92)
    ns=d.ui();one(ns,'含 AI 合成内容')
    return {'next':'检查勾选位置，须为含 AI 合成内容，同时检查全部缩略图顺序。'}

def inspect_link(d,r):
    r.expect('listed')
    d.on('XhsReactTranslucentActivity')
    ns=d.ui();one(ns,'含 AI 合成内容')
    # Leave this sheet without changing any other selection.
    d.tap(d.w//2,d.h//3);time.sleep(.68)
    d.on(NOTE);ns=d.ui();note_check(ns,r.m)
    d.choose('已添加个人售卖',ns,.8)
    ns=d.ui();one(ns,'1件个人售卖商品')
    d.choose('个人售卖',ns,1)
    ns=d.ui();find_row(ns,r.m)
    return {'next':'检查唯一红色勾选与底部预览均为本款。','product':r.m['product'],'price':r.m['price'],'stock':r.m['stock']}

def confirm_link(d,r):
    r.expect('listed')
    ns=d.ui();find_row(ns,r.m)
    d.choose('确认添加',ns,.91)
    ns=d.ui();one(ns,'1件个人售卖商品')
    d.tap(d.w//2,int(d.h*.6));time.sleep(.75)
    d.on(NOTE)
    note_check(d.ui(),r.m)
    r.move('note-checked')
    return {'status':'已确认一件关联商品，待核对最终页面。'}

def submit_note(d,r):
    r.expect('note-checked');d.on(NOTE)
    ns=d.ui();note_check(ns,r.m)
    button=one(ns,'发布笔记')
    r.move('publishing')
    d.click(button,1.35)
    return {'status':'已发出一次笔记提交操作，请刷新后验收，勿重复。'}

def check_linked(d,r,sold=0):
    r.expect('publishing','published')
    ns=d.ui();one(ns,'我发布的')
    d.shell('input','swipe',d.w//2,int(d.h*.24),d.w//2,int(d.h*.82),460)
    time.sleep(1.25);ns=d.ui();one(ns,'我发布的')
    find_row(ns,r.m,True,sold=sold)
    if r.step=='publishing':r.move('published',sold=sold)
    return {'status':'商品已关联，继续打开本人公开笔记，核对正文和商品卡。','observedStock':r.m['stock']-sold}

def check_header(ns,m,cfg):
    ls=labels(ns)
    require(cfg['seller'] in ls and m['name'] in ls,'公开笔记标题或作者不符。请打开本人刚发布的原笔记。')
    count=len(m['noteOrder'])
    require(any(s=='1/'+str(count) or ('共'+str(count)+'张') in compact(s) for s in ls),
            '请停在笔记首图，核实平台显示的图片数。')

def inspect_note(d,r):
    r.expect('published','inspected')
    if d.activity()==PROFILE:
        ns=d.ui()
        needle='笔记,'+r.m['name']+',来自'+r.cfg['seller']
        rows=[n for n in ns if needle in n['content-desc']]
        require(len(rows)==1,'请刷新本人主页，定位正确标题。不要重复发布。')
        d.click(rows[0],1.15)
    d.on(DETAIL)
    check_header(d.ui(),r.m,r.cfg)
    if r.step=='published':r.move('inspected')
    d.shell('input','swipe',d.w//2,int(d.h*.86),d.w//2,int(d.h*.18),510)
    time.sleep(.95)
    d.on(DETAIL)
    check_public(d.ui(),r.m,r.cfg,header_verified=True)
    return {'checked':r.m['name'],'product':r.m['product'],'next':'核对商品卡后复制当前公开笔记的官方链接。'}

def check_public(ns,m,cfg,header_verified=False):
    if not header_verified:
        check_header(ns,m,cfg)
    ls=labels(ns)
    for s in (cfg['seller'],m['product'],'¥'+m['price'],'公开可见'):
        require(s in ls,'笔记详情缺少账号、关联商品、价格或公开可见证明。')
    require(any('含ai生成内容' in compact(t).lower() or '含ai合成内容' in compact(t).lower() for t in ls),
            '未读到生成内容声明，请检查笔记，勿重新发布。')
    require(any(compact(m['body'])==compact(s) for s in ls),'实际笔记正文不一致。')
    require(not any(re.match(r'^[¥￥]\d+(?:\.\d+)?$',t) and t!='¥'+m['price'] for t in ls),
            '出现其他商品价格，请检查商品卡。')
    require(not any('审核中' in t or '违规' in t or '仅自己可见' in t for t in ls),'笔记尚未确认公开。')

def receipt(d,r,url):
    r.expect('inspected');d.on(DETAIL)
    check_public(d.ui(),r.m,r.cfg,header_verified=True)
    r.move('verified',url=url)
    return r.summary()
