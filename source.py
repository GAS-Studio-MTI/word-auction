"""Package only the files explicitly listed in the release inventory."""
from pathlib import Path
import hashlib, os, re, zipfile
ROOT=Path(__file__).resolve().parent
DEST=ROOT/'dist'/'source.zip'

def inventory():
    """Keep a concrete inventory for archive audits, including wardrobe additions."""
    manifest=ROOT/'source-files.txt'
    original=manifest.read_text(encoding='utf8').splitlines()
    entries=[name for name in original if not name.startswith('art/cast/')]
    folder=ROOT/'art/cast'
    if folder.resolve()!=folder:
        raise ValueError('Invalid cast folder')
    portraits=[]
    for asset in sorted(folder.glob('*.webp')):
        if asset.name.startswith('.'):
            continue
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*\.webp',asset.name) or asset.is_symlink() or not asset.is_file():
            raise ValueError('Invalid cast file: '+asset.name)
        portraits.append(asset.relative_to(ROOT).as_posix())
    start=entries.index('art/cheer.webp')
    entries[start:start]=portraits
    if entries!=original:
        tmp=manifest.with_suffix(f'.{os.getpid()}.tmp')
        try:
            with tmp.open('x',encoding='utf8') as f:
                f.write('\n'.join(entries)+'\n')
            tmp.replace(manifest)
        finally:
            tmp.unlink(missing_ok=True)
    return entries

def files():
    for name in inventory():
        path=ROOT/name
        if (not name or not path.is_file() or Path(name).is_absolute() or '..' in Path(name).parts
            or path.resolve()!=path or not re.fullmatch(r'[\w./-]+',name)
            or re.search(r'(?i)(?:^|/)(?:node_modules|dist|deploy|\.git)/|\.(?:p12|jks|pass|keystore|env|key|pem|xlsx|apk|zip)$',name)):
            raise ValueError('Invalid source file: '+name)
        yield path,name

def package():
    DEST.parent.mkdir(exist_ok=True)
    tmp=DEST.with_suffix(f'.{os.getpid()}.tmp')
    try:
        with zipfile.ZipFile(tmp,'x') as z:
            for path,name in files():
                entry=zipfile.ZipInfo('word-auction/'+name,(2026,12,29,0,0,0))
                entry.external_attr=0o100644 << 16
                entry.create_system=3
                z.writestr(entry,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
        with zipfile.ZipFile(tmp) as z:
            assert z.testzip() is None
            assert len(z.namelist())==len(set(z.namelist()))
            assert len([s for s in z.namelist() if s.endswith('.mp3')])==188
            assert all('word-auction/'+n in z.namelist() for n in ['source.py','source-files.txt','LICENSE','README.md','NOTICE.md',*[f'voices/books-{i:02d}.bin' for i in range(14)],'books/cards.tsv','books/extract.py','books/build.py','books/审核报告.md'])
        tmp.replace(DEST)
        print(DEST.name,DEST.stat().st_size,hashlib.sha256(DEST.read_bytes()).hexdigest())
    finally:
        tmp.unlink(missing_ok=True)
if __name__=='__main__': package()
