#!/usr/bin/env python3
"""Per-run Codex helper. Default commands are local. No timers, private API or unattended retries."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import sys
import re

sys.dont_write_bytecode=True
from ledger import (Release, Stop, require, settings, history, lookup, plain,
                    safe_output, release_check, HISTORY, RESET)
from mumu import Device, inspect_manager, album_select, labels
import xhs

LOCAL = ('lookup','status','preflight','doctor')
WEB = ('upload-intent','upload-ok','share-intent','share-ok')
MOBILE = ('inspect','start','import','new-form','product-copy','product-pictures',
          'product-pick','product-next','terms','paste','check-delivery','delivery-reviewed',
          'submit-product','listed','note-pictures','note-pick','note-next','note-copy',
          'inspect-card','confirm-card','publish-note','linked','inspect-note','receipt','absent')
VISUAL={'start','product-next','note-next','inspect-card','confirm-card','submit-product',
        'publish-note','delivery-reviewed','absent','receipt','upload-ok','share-ok'}

@contextmanager
def lock(project):
    """Short process lock for overlapping local actors; the stage marker survives an interruption."""
    path=plain(project/HISTORY);path.mkdir(exist_ok=True)
    with plain(path/'.session.lock').open('a+b') as f:
        if f.tell()==0:f.write(b'0');f.flush()
        f.seek(0)
        if os.name=='nt':
            import msvcrt
            msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
        yield

def bind_cloud(r,a):
    require(r.m['mode']=='new','仅关联，不操作夸克。')
    key={'upload-intent':'uploading','upload-ok':'uploaded','share-intent':'sharing','share-ok':'shared'}[a.action]
    buyer=r.m['buyer']
    if key in ('uploaded','shared'):
        require(a.file==buyer['file'],'夸克所选单文件与买家 ZIP 文件名不符。')
        require(a.size and re.fullmatch(r'[\d.]+(?:B|KB|K|M|MB|MiB)?',a.size),'请输入页面显示的单文件大小，如 15.2M。')
        unit=re.sub(r'[\d.]','',a.size)
        s=re.sub(r'[^\d.]','',a.size)
        scale={'':1,'B':1,'K':1024,'KB':1024,'M':1048576,'MB':1048576,'MiB':1048576}[unit]
        margin=.5*10**(-len(s.partition('.')[2])) if scale>1 else 0
        require(abs(float(s)-buyer['size']/scale)<=margin+1e-7,'夸克所选单文件大小不符。')
    if key=='shared':
        require(a.tag and re.fullmatch('[a-f0-9]{64}',a.tag),'需提供浏览器核对后的单文件链接校验值。')
        for f in r.base.glob('*/[0-9][0-9][0-9][0-9].json'):
            if f.parent!=r.log:
                require(json.loads(plain(f).read_text(encoding='utf-8')).get('shareTag')!=a.tag,'另一批已使用相同分享，勿串款。')
    r.move(key,share_tag=a.tag)
    return {'step':r.step,'onlyFile':str(r.work/buyer['file']),'bytes':buyer['size'],
            'fingerprint':buyer['sha256'],'folder':r.cfg['quarkFolder']}

def run_mobile(r,a,d):
    cmd=a.action
    if cmd=='inspect':
        activity=d.activity()
        ns=d.ui()
        visible=[s for s in labels(ns) if len(s)<80 and not re.search(
            r'https?:|quark|提取|密码|验证码|私信|电话|账号|小红书号|分享至|[0-9]{8,}',s,re.I)]
        allowed={'我发布的','技能服务/商品','个人售卖','已设置自动发货','已关联笔记','自动发货','无需邮寄',
             '公开可见','笔记内容声明','发布笔记','已添加个人售卖','确认添加','从手机相册选择',
             '创建商品/服务描述','创建商品/服务','去创建','发布成功','含 AI 合成内容','编辑主页','审核中',
             r.m['name'],r.m['product'],r.cfg['seller'],r.album}
        return {'screen':activity,'labels':[s for s in visible if s in allowed],
                'device':[d.w,d.h],'step':r.step}
    if cmd=='start':return xhs.start(d,r)
    if cmd=='import':
        r.expect('checked','uploaded','shared','listed')
        return d.import_album(r)
    if cmd=='new-form':return xhs.approval_page(d,r)
    if cmd=='product-copy':return xhs.listing_fields(d,r)
    if cmd in ('product-pictures','note-pictures','product-pick','note-pick','product-next','note-next'):
        kind,op=cmd.split('-')
        r.expect('listed' if kind=='note' else 'shared')
        fn={'pictures':xhs.album_start,'pick':album_select,'next':xhs.album_next}[op]
        return fn(d,r,kind)
    if cmd=='terms':return xhs.listing_terms(d,r)
    if cmd=='paste':return xhs.paste(d,r,a.ticket)
    if cmd=='check-delivery':return xhs.delivery_ok(d,r,a.ticket)
    if cmd=='delivery-reviewed':
        # Used only when the Android text tree stays busy. Review the actual private draft
        # in the app and compare the full clipboard round-trip in the browser session.
        r.expect('shared')
        require(a.tag==r.verified_share() and a.roundtrip, '未核对实际私信回读，不允许继续。')
        d.on(xhs.FORM);xhs.listing_check(d.ui(),r.m)
        r.move('delivery-checked')
    elif cmd=='submit-product':return xhs.submit_product(d,r)
    elif cmd=='listed':return xhs.check_sale(d,r)
    elif cmd=='note-copy':return xhs.note_fill(d,r)
    elif cmd=='inspect-card':return xhs.inspect_link(d,r)
    elif cmd=='confirm-card':return xhs.confirm_link(d,r)
    elif cmd=='publish-note':return xhs.submit_note(d,r)
    elif cmd=='linked':
        require(not a.sold or a.reviewed, '先按本款实际记录核对成交份数。')
        return xhs.check_linked(d,r,a.sold)
    elif cmd=='inspect-note':return xhs.inspect_note(d,r)
    elif cmd=='receipt':return xhs.receipt(d,r,a.url)
    elif cmd=='absent':
        r.expect(*RESET)
        require(a.stage==r.step and a.no_result,'只能在回读确认未产生结果后续做。')
        if r.step in ('submitting','delivery-checked'):
            xhs.no_product(d,r,d.ui())
        elif r.step in ('publishing','note-checked'):
            ns=d.ui();xhs.one(ns,'我发布的');xhs.find_row(ns,r.m,False)
        r.move(RESET[r.step],absent=True)
    else: raise Stop('未实现此动作。')
    return r.summary()

def main(a):
    path=plain(Path(a.path)).resolve()
    if a.action=='lookup':
        require(a.theme,'请输入本次主题。')
        return {'matches':lookup(path,a.theme)}
    if a.action=='doctor':
        cfg=settings(path)
        _,_,idx,row=inspect_manager(cfg)
        return {'project':str(path),'seller':cfg['seller'],'price':cfg['price'],'stock':cfg['stock'],
                'index':idx,'device':row.get('player_state'),'history':len(history(path)),'externalWrites':False}
    if a.action in ('status','preflight'):
        r=Release(path)
        if a.action=='preflight':
            require(release_check(path)['id']==r.id,'成品发生变化。')
            r.checked_files()
        return r.summary()
    require(a.execute,'本次未执行。外部动作只在授权项目中由 Codex 明确传入 --execute。')
    if a.action in VISUAL:
        require(a.reviewed,'需先由 Codex 对照实时界面完成对应目视复核。')
    require(Path.cwd().resolve() in (path.parent,path),'线上动作必须从目标项目或该作品目录运行。')
    settings(path.parent)
    with lock(path.parent):
        r=Release(path,live=True,terms=a.terms,edition=(a.action=='start' and a.edition))
        if r.m['mode']=='link-only':
            require(a.link_only and a.action not in WEB and a.action not in
                    ('new-form','product-copy','product-pictures','product-pick','product-next','terms','paste',
                     'check-delivery','delivery-reviewed','submit-product'),
                    '旧商品仅关联模式需 --link-only，不改变商品或发货设置。')
        else:
            require(not a.link_only,'模式不符。')
        if a.action in WEB:
            return bind_cloud(r,a)
        return run_mobile(r,a,Device(r.cfg)) or {'step':r.step,'action':a.action,'result':'已操作，接着回读界面。'}

if __name__=='__main__':
    if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
    p=argparse.ArgumentParser(description='小红书四屏壁纸，按当前前台界面分步执行。')
    p.add_argument('action',choices=LOCAL+WEB+MOBILE)
    p.add_argument('path',help='lookup 和 doctor 传项目目录，其余传作品目录')
    p.add_argument('--sold',type=int,default=0,help='仅对已核对的成交数量做发布后只读验收')
    for k in ('execute','reviewed','link-only','roundtrip','no-result','edition'):
        p.add_argument('--'+k,action='store_true')
    for k in ('theme','file','size','tag','ticket','url','stage','terms'):
        p.add_argument('--'+k)
    try:
        result=main(p.parse_args())
        print(safe_output(result))
    except Stop as e:
        print('暂停：'+str(e),file=sys.stderr);sys.exit(2)
    except Exception as e:
        print('暂停：'+type(e).__name__+'。检查路径、设备、页面及 status，提交状态未知时先查平台。',file=sys.stderr)
        sys.exit(3)
