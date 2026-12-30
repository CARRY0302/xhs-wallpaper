"""MuMu 15. Local, visible Android controls only. No app/network API or persistent service."""
from pathlib import Path
import re
import json
import subprocess
import time
import xml.etree.ElementTree as ET
from io import BytesIO
from ledger import Stop, require

XHS = 'com.xingin.xhs'
RED = ('登录后', '请先登录', '获取验证码', '安全验证', '请输入验证码', '同意并继续',
       '身份核验','操作过于频繁','访问受限','已阅读并同意','点击确认即代表同意',
       '申请获取','支付保证金','开通行家','签署协议','暂不支持售卖','违规下架')

def center(n):
    l,t,r,b=map(int,re.findall(r'-?\d+',n['bounds']))
    return (l+r)//2,(t+b)//2

def text(n):
    return n.get('text','') or n.get('content-desc','')

def labels(ns):
    return [text(n) for n in ns if text(n)]

def edits(ns):
    return [n for n in ns if n.get('class','').endswith('EditText')]

def one(ns,s):
    options=[n for n in ns if n.get('text')==s] or [n for n in ns if n.get('content-desc')==s]
    require(len(options)==1 and options[0].get('enabled')=='true', '找不到唯一可用的「'+s+'」。核对当前界面。')
    return options[0]

def prevent_prompt(ns):
    require(not any(t in text(n) for n in ns for t in RED),
            '页面出现权限、验证、限制或协议提示，保留进度，交由本人处理。')

def executable(root,name):
    f=Path(root)/name
    require(f.is_absolute() and f.is_file() and not f.is_symlink(),'未定位到现有 MuMu 组件 '+name)
    return str(f)

def run(args,timeout=20):
    try:
        r=subprocess.run(args,capture_output=True,timeout=timeout,
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    except (OSError,subprocess.TimeoutExpired) as err:
        raise Stop('本机工具未响应，先回读当前页面，再决定是否续做。') from err
    require(r.returncode==0,'MuMu 指令未成功，核对模拟器和当前页面，不重复提交。')
    return r.stdout

def inspect_manager(cfg):
    root=cfg['mumu']['directory']
    index=int(cfg['mumu']['index'])
    manager=executable(root,'MuMuManager.exe')
    adb=executable(root,'adb.exe')
    raw=json.loads(run([manager,'info','-v',str(index)]).decode('utf-8-sig'))
    if 'index' not in raw:raw=raw[str(index)]
    require(int(raw['index'])==index,'MuMu 实例不一致。')
    return manager, adb, index, raw

class Device:
    def __init__(self,cfg):
        m,adb,i,row=inspect_manager(cfg)
        self.mgr=[m,'control','-v',str(i),'tool','cmd']
        require(row.get('is_process_started') and row.get('player_state')=='start_finished',
                '先打开指定的 MuMu 实例，等待安卓桌面就绪。')
        port=int(row['adb_port'])
        require(1024<=port<65536 and row.get('adb_host_ip','127.0.0.1')=='127.0.0.1','MuMu 本机端口无效。')
        endpoint='127.0.0.1:'+str(port)
        # Only this instance, never a USB device, other virtual device or remote host.
        devs=run([adb,'devices']).decode('utf-8','replace')
        if endpoint+'\tdevice' not in devs:
            run([m,'adb','-v',str(i),'-c','connect'])
            devs=run([adb,'devices']).decode('utf-8','replace')
        require(endpoint+'\tdevice' in devs,'指定实例本机 ADB 未连接。核对实例，不改调试或安全设置。')
        self.adb=[adb,'-s',endpoint]
        size=self.shell('wm','size')
        match=re.findall(r'(\d+)x(\d+)',size)
        require(match,'无法确认安卓屏幕尺寸。')
        self.w,self.h=map(int,match[-1])

    def shell(self,*args):
        return run(self.adb+['shell']+list(map(str,args))).decode('utf-8','replace').strip()

    def activity(self):
        lines=self.shell('dumpsys','window').splitlines()
        f=next((s for s in lines if 'mCurrentFocus=' in s),'')
        if 'PopupWindow:' in f and any('mFocusedApp=' in s and XHS+'/com.xingin.capa.lib.entrancev2.CapaAlbumActivity' in s for s in lines):
            return 'CapaAlbumActivity.Albums'
        require(XHS+'/' in f,'前台不是指定小红书窗口。先回到目标应用并检查弹窗。')
        return f.split(XHS+'/')[-1].rstrip('}').rsplit('.',1)[-1]

    def on(self,*allowed):
        a=self.activity()
        require(a in allowed,'当前页面不是预期步骤，先检查 '+a+'。')
        return a

    def ui(self):
        a=self.activity()
        raw=run(self.adb+['exec-out','uiautomator','dump','/dev/tty'],timeout=16).decode('utf-8','replace')
        require('<hierarchy' in raw and '</hierarchy>' in raw,'界面未静止，勿重按。先检查当前显示，私密发货栏按回读流程核验。')
        root=ET.fromstring(raw[raw.index('<hierarchy'):raw.rindex('</hierarchy>')+12])
        ns=[n.attrib for n in root.iter('node') if n.attrib.get('package')==XHS]
        require(ns and self.activity()==a,'页面已变化，请重新定位。')
        prevent_prompt(ns)
        return ns

    def tap(self,x,y):
        self.activity()
        require(0<x<self.w and 0<y<self.h,'位置超出屏幕。')
        self.shell('input','tap',int(x),int(y))

    def click(self,n,delay=.64):
        self.tap(*center(n));time.sleep(delay)

    def choose(self,label,ns=None,delay=.64):
        self.click(one(ns if ns is not None else self.ui(),label),delay)

    def back(self,*expected):
        self.on(*expected);self.shell('input','keyevent','KEYCODE_BACK');time.sleep(.75)

    def public(self,value):
        self.activity()
        require(value and not re.search(r'https?:|pan\.quark|提取码|夸克|[<>{}]',value,re.I),
                '公开字段出现交付信息，停止录入。')
        run(self.mgr+['-c','input_text','-t',value])
        time.sleep(.58)

    def fill(self,num,placeholder,value,ns=None):
        ns=self.ui() if ns is None else ns
        fields=edits(ns)
        require(len(fields)>num and fields[num]['text']==placeholder,'输入框已有内容，保留原输入并重新检查。')
        if fields[num]['focused']!='true':
            self.click(fields[num])
            fields=edits(self.ui())
        require(fields[num]['focused']=='true' and fields[num]['text']==placeholder,'未确认编辑框焦点。')
        self.public(value)
        ns=self.ui()
        require(edits(ns)[num]['text'].replace('\r','')==value,'文字未精确写入，请按实况修正。')
        return ns

    def screen(self):
        from PIL import Image
        a=self.activity()
        raw=run(self.adb+['exec-out','screencap','-p'])
        im=Image.open(BytesIO(raw)).convert('RGB')
        require(im.size==(self.w,self.h) and self.activity()==a,'屏幕方向或前台已变。')
        return im

    def import_album(self,release):
        self.activity()
        # File names come from ordinals and the verified kit digest only.
        d='/sdcard/DCIM/'+release.album
        require(re.fullmatch(r'/sdcard/DCIM/WP_[0-9a-f]{12}',d),'目录名异常。')
        files=release.checked_files()
        self.shell('mkdir','-p',d)
        names=[f'wall_{i+1:02}.jpg' for i in range(len(files))]
        old=set(self.shell('ls','-1',d).splitlines())
        require(old.issubset(names),'目标相册混有其他文件，保留现场。')
        for j in reversed(range(len(files))):
            f=files[j];target=d+'/'+names[j]
            if names[j] not in old:
                run(self.adb+['push',str(f),target],timeout=60)
            require(self.shell('sha256sum',target).split()[0]==release.m['pictures'][j]['sha256'],
                    '设备中的 JPEG 不匹配，不覆盖。')
            self.shell('am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file://'+target)
        return {'album':release.album,'count':len(files)}

def grid_order(img,files,kind):
    """Match each live centre-crop thumbnail to one exact local export. Fail on ambiguity."""
    from PIL import Image,ImageOps,ImageChops,ImageStat
    w,h=img.size
    require((w,h)==(1092,1920),'相册布局与校准设备不同，按当前相册缩略图逐张选择。')
    top,height=(144,214) if kind=='product' else (192,365)
    cell=364
    def sample(im):
        # Omit the checkmark, separators and corners.
        return im.crop((14,40,cell-14,height-14)).resize((28,24)).convert('RGB')
    expected=[]
    for file in files:
        with Image.open(file) as f:
            expected.append(sample(ImageOps.fit(f,(cell,height))))
    order=[]
    for k in range(len(files)):
        x=k%3*cell;y=top+(k//3)*height
        observed=sample(img.crop((x,y,x+cell,y+height)))
        scores=sorted((sum(ImageStat.Stat(ImageChops.difference(observed,t)).mean)/3,j+1)
                      for j,t in enumerate(expected))
        require(scores[0][0]<19 and scores[1][0]-scores[0][0]>4,
                '缩略图被遮挡、顺序模糊或界面改版，请按实时画面辨认。')
        order.append(scores[0][1])
    require(sorted(order)==list(range(1,len(files)+1)), '缩略图有重复，不能继续。')
    return order

def album_select(d,r,kind):
    note=kind=='note'
    allowed_order=r.m['noteOrder' if note else 'productOrder']
    require(allowed_order,'旧商品关联不重新上传商品图片。')
    ns=d.ui()
    require(any(text(n)==r.album and center(n)[1]<d.h*.07 for n in ns),'选择器顶部不是本款专用相册。')
    require(not any(('下一步(' in s or re.match(r'^[1-9]/9',s)) for s in labels(ns)),
            '已有已选照片，请先检查当前选图位置。')
    a=d.activity()
    if note: d.on('CapaAlbumActivity')
    require(not any('发布笔记'==s for s in labels(ns)),'当前不是配图选择页。')
    mapping=grid_order(d.screen(),r.checked_files(),kind)
    require(mapping==grid_order(d.screen(),r.checked_files(),kind),'图序尚未稳定。')
    for num in allowed_order:
        k=mapping.index(num)
        d.on(a)
        d.tap(330+(k%3)*365,(220+(k//3)*365) if note else (174+(k//3)*214))
        time.sleep(.25)
    time.sleep(.57)
    now=labels(d.ui())
    size=len(allowed_order)
    require(any(f'下一步({size})' in t or t.startswith(f'{size}/9') for t in now),
            '请核对选中的图片数量和底栏顺序。')
    return {'grid':mapping,'selected':allowed_order,'next':'目视核对底栏图序后继续。'}
