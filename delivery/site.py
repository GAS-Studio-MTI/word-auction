"""Build the direct-play Pages upload in a local staging file. No account required."""
import hashlib
import json
import os
import re
import runpy
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / "pages"
DEST = ROOT / "dist" / "pages.zip"
ROUTES = json.loads((PAGES / "_routes.json").read_text())
META = b'<meta name="robots" content="noindex, nofollow, noarchive">'
HEADERS = "/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n"
HEADERS += "/\n  Cache-Control: no-cache\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/books/*\n  Cache-Control: public, max-age=31536000, immutable\n"
NOT_FOUND = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>单词拍卖行</title><a href="/">返回单词拍卖行</a></html>'
CHECK = r"""
// Only audio, source downloads and a small status check run through Pages Functions.
// Check the shell, JS, a book shard and a real clip through the same handler
// as the game. Never forward request headers, cookies, query or referrer.
async function check(request,env){
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-Auction-Build','X-Auction-Build':'mobile-1','Cache-Control':'no-store','X-Robots-Tag':'noindex'};
  if(request.method!=='GET')return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
  const head=path=>new Request(new URL(path,request.url),{method:'HEAD'});
  const available=async(path,type)=>{
    const asset=await env.ASSETS.fetch(head(path));
    return asset.status===200 && type.test(asset.headers.get('Content-Type')||'')
      && asset.headers.get('Content-Length')!=='0';
  };
  const gameReady=async()=> (await Promise.all([
    available('/',/^text\/html/i),
    available('/@@SCRIPT@@',/^(application|text)\/(java|ecma)script/i),
    available('/@@BOOK@@',/^application\/json/i)
  ])).every(Boolean);
  const audioReady=async()=>{
    const clip=await audio.fetch(head('/@@SAMPLE@@'),env);
    return clip.status===200 && clip.headers.get('Content-Type')==='audio/mpeg'
      && Number(clip.headers.get('Content-Length'))>0;
  };
  const [game,sound]=await Promise.all([gameReady().catch(()=>false),audioReady().catch(()=>false)]);
  const ok=game&&sound;
  return Response.json({ok,version:'2.1.0',edition:'open',game,audio:sound},{status:ok?200:503,headers});
}
// Stream the original source ZIP from static chunks. The game does not
// request any of them at startup or during play.
async function sourceDownload(req,env){
  if(!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const headers={'Content-Type':'application/zip','Content-Disposition':'attachment; filename="word-auction-source.zip"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(req.method==='HEAD') return new Response(null,{headers});
  const parts=@@PARTS@@;
  const pair=new TransformStream();
  const write=async()=>{
    try{
      for(const name of parts){
        const asset=await env.ASSETS.fetch(new Request(new URL(name,req.url)));
        if(!asset.ok || !asset.body || (asset.headers.get('Content-Type')||'').includes('text/html')) throw Error('Missing archive segment');
        await asset.body.pipeTo(pair.writable,{preventClose:true});
      }
      await pair.writable.close();
    }catch(e){await pair.writable.abort(e)}
  };
  write();
  return new Response(pair.readable,{headers});
}
export default {
  async fetch(request,env){
    if(new URL(request.url).pathname==='/source.zip')return sourceDownload(request,env);
    if(new URL(request.url).pathname==='/api/health')return check(request,env);
    return audio.fetch(request,env);
  }
};
"""


def index(html):
    assert html.count(b'<meta charset="utf-8">') == 1
    assert b"/api/activate" not in html and b"auction_licenses" not in html
    return html.replace(b'<meta charset="utf-8">', b'<meta charset="utf-8">\n' + META)


def worker(stage):
    sample = (stage / 'sample.txt').read_text()
    assert re.fullmatch(r"audio/[a-f0-9]{16}/[0-9]+\.mp3", sample)
    old = (PAGES / "worker.mjs").read_text(encoding="utf8")
    assert old.count("export default {") == old.count(".exec(url.pathname)") == 1
    source = old.replace(".exec(url.pathname)", ".exec(expandClip(url.pathname))")
    script, = (stage / 'assets').glob('game-*.js')
    book = next((stage / 'books').glob('b0-2-*.json'))
    parts = ["/source/"+p.name for p in sorted((stage/"source").glob("*.bin"))]
    check = CHECK.replace("@@PARTS@@",json.dumps(parts)).replace("@@SAMPLE@@", sample).replace("@@SCRIPT@@", "assets/" + script.name).replace("@@BOOK@@", "books/" + book.name)
    return ((stage / 'lookup.js').read_text(encoding='utf8') +
            source.replace("export default {", "const audio={") + check)


class DirectPages:
    """Keep the original grouping and all asset verification in pages/build.py."""
    def __init__(self, target, stage):
        self.stage = stage
        self.archive = target

    def write(self, path, name):
        if name == "_worker.js":
            self.archive.writestr(name, worker(self.stage))
        elif name == "_routes.json":
            self.archive.writestr(name, json.dumps(ROUTES))
        else:
            assert name in ("app.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png") or re.fullmatch(r"art/(?:[a-z-]+|cast/[a-z0-9][a-z0-9_-]*)\.webp", name)
            self.archive.write(path, name)

    def writestr(self, name, data):
        if name == "index.html":
            data = index((self.stage / 'index.html').read_bytes())
        else:
            assert re.fullmatch(r"recordings/[a-f0-9]{2}\.bin", name)
        self.archive.writestr(name, data)

    def infolist(self):
        return self.archive.infolist()


def build():
    subprocess.run(["python3", str(ROOT / "source.py")], check=True)
    with TemporaryDirectory(prefix="auction-mobile-") as work:
        stage = Path(work)
        subprocess.run(["node", str(ROOT / "delivery/mobile-build.cjs"), str(stage)], check=True)
        (stage/"source").mkdir()
        with (ROOT/"dist/source.zip").open("rb") as source:
            number=0
            while True:
                block=source.read(16*1024**2)
                if not block: break
                name=f"{number:03}-"+hashlib.sha256(block).hexdigest()[:16]+".bin"
                (stage/"source"/name).write_bytes(block)
                number+=1
        bundle_site(stage)


def bundle_site(stage):
    DEST.parent.mkdir(parents=True, exist_ok=True)
    temp = DEST.with_suffix(f".{os.getpid()}.tmp")
    try:
        with ZipFile(temp, "x", compression=ZIP_DEFLATED, compresslevel=6) as bundle:
            bundle.writestr("_headers", HEADERS)
            bundle.writestr("404.html", NOT_FOUND)
            for folder in ('assets', 'books', 'source'):
                for asset in sorted((stage / folder).iterdir()):
                    bundle.write(asset, asset.relative_to(stage).as_posix())
            runpy.run_path(str(PAGES / 'build.py'))['build'](DirectPages(bundle, stage))
        with ZipFile(temp) as bundle:
            assert bundle.testzip() is None
            h=hashlib.sha256()
            for name in sorted(k for k in bundle.namelist() if k.startswith('source/')):
                h.update(bundle.read(name))
            assert h.digest()==hashlib.sha256((ROOT/'dist/source.zip').read_bytes()).digest()
            assert len(set(bundle.namelist())) == len(bundle.namelist()) <= 1000
            cast = {f.relative_to(ROOT).as_posix(): f for f in (ROOT/'art/cast').glob('*.webp') if not f.name.startswith('.')}
            assert set(cast) == {name for name in bundle.namelist() if name.startswith('art/cast/')}, '请重新运行 node build.cjs --web'
            assert all(bundle.read(name) == f.read_bytes() for name, f in cast.items()), '角色图片已更新，请重新运行 node build.cjs --web'
            assert max(entry.file_size for entry in bundle.infolist()) < 25 * 1024**2
            assert bundle.read("index.html") == index((stage / "index.html").read_bytes())
            assert sum(name.startswith("assets/") for name in bundle.namelist()) == 1
            assert sum(name.startswith("books/") for name in bundle.namelist()) == len(list((stage / "books").glob("*.json"))) > 0
            assert bundle.read("_worker.js") == worker(stage).encode()
            assert json.loads(bundle.read("_routes.json")) == ROUTES
            assert sum(name.startswith("recordings/") for name in bundle.namelist()) == 256
            assert all(name not in bundle.namelist() for name in ("gate.bin","game.bin","init.sql"))
        temp.replace(DEST)
        print(DEST, DEST.stat().st_size, hashlib.sha256(DEST.read_bytes()).hexdigest())
    finally:
        temp.unlink(missing_ok=True)


if __name__ == "__main__":
    build()
