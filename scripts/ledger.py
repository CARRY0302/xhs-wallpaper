"""Local records for a user-initiated wallpaper release. No credentials or buyer links."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
import unicodedata

STEPS = {
    "new": ["local", "checked", "uploading", "uploaded", "sharing", "shared", "delivery-checked",
            "submitting", "listed", "note-checked", "publishing", "published", "inspected", "verified"],
    "link-only": ["local", "checked", "listed", "note-checked", "publishing", "published", "inspected", "verified"],
}
WORK = "05_发布"
CONFIG = "壁纸店铺.json"
HISTORY = "壁纸发布记录"
CLI = Path(__file__).with_name("wallpaper.cjs")
URL = re.compile(r"https?://(?:xhslink\.com/[a-zA-Z0-9_/-]+|www\.xiaohongshu\.com/explore/[a-zA-Z0-9]+)$")
INTENTS = {"uploading", "sharing", "submitting", "publishing"}
RESET = {"uploading":"checked","sharing":"uploaded","submitting":"shared","delivery-checked":"shared",
         "publishing":"listed","note-checked":"listed"}

class Stop(Exception):
    pass

def require(test, message):
    if not test:
        raise Stop(message)

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def plain(f):
    require(not f.is_symlink() and not (hasattr(f,"is_junction") and f.is_junction()),
            "不使用链接或目录联接。")
    return f

def read_json(f):
    return json.loads(plain(f).read_text(encoding="utf-8-sig"))

def norm(s):
    return "".join(unicodedata.normalize("NFKC",s).casefold().split())

def history(project):
    d = plain(project / HISTORY)
    if not d.exists():
        return []
    rows = []
    initial = d / "历史发布.json"
    if initial.exists():
        rows.extend(read_json(initial))
    for f in d.glob("*/[0-9][0-9][0-9][0-9].json"):
        plain(f.parent)
        event = read_json(f)
        if f.stem=="0000" and event.get("step") == "checked":
            last = read_json(sorted(f.parent.glob("[0-9][0-9][0-9][0-9].json"))[-1])
            rows.append({**event, "step":last["step"], "url":last.get("url")})
    return rows

def lookup(project, theme):
    require(theme.strip(), "需要明确的主题")
    hits = []
    for r in history(project):
        if norm(theme) in (norm(r["theme"]),norm(r["title"])):
            hits.append({k:r.get(k) for k in ("step","work","product","name","url")})
    # Find unfinished or local-only runs before spending any generation quota.
    for d in project.iterdir():
        if not d.is_dir() or d.is_symlink() or (hasattr(d,"is_junction") and d.is_junction()):
            continue
        kit=plain(d/WORK)/"发布单.json"
        f=kit if kit.is_file() else plain(d/"04_创作记录")/"制作单.json"
        if not f.is_file():
            if norm(d.name)==norm(theme) and (d/"03_上架草稿"/"商品详情与笔记.md").is_file() and not any(r["work"]==d.name for r in hits):
                hits.append({"work":d.name,"step":"legacy"})
            continue
        cfg=read_json(f)
        if norm(theme) in (norm(cfg.get("theme","")),norm(cfg.get("title",""))) and not any(r["work"]==d.name for r in hits):
            hits.append({"work":d.name,"step":"local" if f==kit or (d/"04_创作记录"/"验收清单.json").exists() else "incomplete"})
    return hits

def matches(a,b):
    return (bool(a.get("buyerHash")) and a["buyerHash"]==b.get("buyerHash")) or any(
        norm(a[k])==norm(b[k]) for k in ("product","name","title","theme") if a.get(k) and b.get(k))

def safe_output(row):
    raw=json.dumps(row,ensure_ascii=False,indent=2)
    require(not re.search(r"pan\.quark\.cn|提取码\s*[：: ]*\w{4}|(?:password|token|cookie)\s*[=:]",raw,re.I),
            "回执含不应落盘的信息。")
    return raw+"\n"

def release_check(work):
    p = subprocess.run(["node",str(CLI),"check-kit",str(work)],capture_output=True,timeout=120)
    require(p.returncode==0, "发布包校验失败。运行 node wallpaper.cjs check-kit 作品目录排查。")
    return json.loads(p.stdout.decode("utf-8"))

def settings(project):
    config=read_json(project/CONFIG)
    require(config.get("schema")=="wallpaper-store/1" and config.get("enabled") is True
            and Path(config["workspace"]).resolve()==project, "当前项目未启用已确认的店铺。")
    require(config.get("price")=="4.99" and config.get("stock")==10 and
            config.get("license")=="personal" and config.get("seller") and
            config.get("quarkFolder")=="小红书壁纸交付" and config.get("share")=="permanent-with-code",
            "店铺范围与默认授权不符，先核对原始用户要求。")
    return config

class Release:
    def __init__(self, work, live=False, terms=None, edition=False):
        self.work=plain(Path(work)).resolve()
        self.project=self.work.parent
        self.kit=plain(self.work/WORK)
        path=plain(self.kit/"发布单.json")
        data=path.read_bytes()
        self.id=digest(data)
        self.m=json.loads(data)
        m=self.m
        require(m["schema"]=="xhs-wallpaper/release-1" and m["mode"] in STEPS, "发布单格式不符。")
        self.steps=STEPS[m["mode"]]
        self.album="WP_"+self.id[:12]
        self.base=plain(self.project/HISTORY)
        self.log=plain(self.base/self.id)
        self.cfg=None
        if live:
            self.cfg=settings(self.project)
            require(release_check(self.work)["id"]==self.id,"发布单发生变动，请复查。")
            if m["mode"]=="new":
                defaults=(m["price"],m["stock"])==(self.cfg["price"],self.cfg["stock"])
                require(defaults or terms==f"{m['price']}/{m['stock']}", "价格或库存不在默认授权内。")
        self.records=[]
        if self.log.is_dir():
            for j,f in enumerate(sorted(self.log.glob("[0-9][0-9][0-9][0-9].json"))):
                e=read_json(f)
                require(e["id"]==self.id and f.stem==f"{j:04d}" and e["step"] in self.steps,
                        "发布记录不完整，先核对现有商品和笔记。")
                before=self.records[-1]['step'] if self.records else 'local'
                valid=(e.get('reconciled')=='confirmed-absent' and RESET.get(before)==e['step']) or (
                    before!='verified' and self.steps.index(e['step'])==self.steps.index(before)+1)
                require(valid,'状态顺序异常，先核对线上结果。')
                self.records.append(e)
        self.step=self.records[-1]["step"] if self.records else "local"
        self.key={k:m[k] for k in ("theme","title","product","name","price","stock","mode")}
        self.key.update(work=self.work.name,buyerHash=(m["buyer"] or {}).get("sha256"))
        self.edition=bool(edition or (self.records and self.records[0].get('distinctEdition')))
        self.collisions=[]
        for r in history(self.project):
            if r.get('id')==self.id or not matches(self.key,r):
                continue
            if (self.edition and m['mode']=='new' and r.get('step')=='verified' and
                r.get('buyerHash') and self.key['buyerHash']!=r['buyerHash'] and
                all(norm(self.key[k])!=norm(r[k]) for k in ('work','title','product','name'))):
                continue
            self.collisions.append(r)
        if live:
            require(not self.collisions, "同主题、商品、笔记或买家包已登记。运行 status 核对原批次，不自动重复操作。")
            if self.records:
                require(self.records[0].get("seller")==self.cfg["seller"] and self.records[0].get("work")==self.work.name,
                        "记录属于另一账号或目录。")
        self.live=live

    def summary(self):
        return dict(id=self.id, **self.key, album=self.album, step=self.step,
            uncertain=self.step in INTENTS, url=self.records[-1].get("url") if self.records else None,
            next=None if self.step=="verified" or self.collisions else self.steps[self.steps.index(self.step)+1],
            existing=[{k:r.get(k) for k in ("work","step","name","url")} for r in self.collisions])

    def expect(self,*stages):
        require(self.step in stages, "当前进度为 "+self.step+"，请按 status 继续，禁止重复提交。")

    def move(self,target,*,url=None,share_tag=None,absent=False,sold=0):
        require(self.live and not self.collisions, "本地模式不写发布进度。")
        if absent:
            require(RESET.get(self.step)==target and target in self.steps,
                    "只允许在确认平台没有产生结果后撤回待核对标记。")
        else:
            require(self.step!="verified" and self.steps[self.steps.index(self.step)+1]==target,
                    "发布状态不能跳步或回退。")
        row=dict(id=self.id,step=target,time=time.strftime("%Y-%m-%dT%H:%M:%S%z"))
        if not self.records:
            row.update(self.key,seller=self.cfg["seller"])
            if self.edition:row["distinctEdition"]=True
        if absent:
            row["reconciled"]="confirmed-absent"
        if sold:
            require(target=="published" and type(sold)==int and 0<sold<=self.m["stock"], "已成交数量无效。")
            row['observedStock']=self.m['stock']-sold
        if target=="verified":
            require(URL.fullmatch(url or "") is not None, "只记录本篇小红书公开链接。")
            require(not any(r.get("url")==url for r in history(self.project)),"此笔记已被其他批次登记。")
            row["url"]=url
        if target=="shared" and not absent:
            require(re.fullmatch(r"[0-9a-f]{64}",share_tag or ""), "需提供当前单文件链接的校验值。")
            row["shareTag"]=share_tag
        self.base.mkdir(exist_ok=True)
        self.log.mkdir(exist_ok=True)
        # Immutable markers precede each external submit. A retry must first reconcile the platform.
        dst=self.log/f"{len(self.records):04d}.json"
        raw=safe_output(row)
        with dst.open("x",encoding="utf-8") as f:
            f.write(raw);f.flush();os.fsync(f.fileno())
        self.records.append(row)
        self.step=target

    def verified_share(self):
        tags=[e['shareTag'] for e in self.records if 'shareTag' in e]
        require(bool(tags), "尚无核对过的分享。")
        return tags[-1]

    def checked_files(self):
        folder=plain(self.kit/"笔记配图")
        files=[]
        for p in self.m["pictures"]:
            name=p["name"]
            require(Path(name).name==name and name.lower().endswith(".jpg"),"只允许本批展示 JPEG。")
            f=plain(folder/name)
            require(digest(f.read_bytes())==p["sha256"],"展示图与发布单不符。")
            files.append(f)
        require(len(files)==len(set(files))==len(self.m["noteOrder"]) and len(files) in [6,7], "配图有重复或缺失。")
        return files
