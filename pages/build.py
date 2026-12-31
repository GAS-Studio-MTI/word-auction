"""Build the Pages dashboard ZIP from a finished web tree, without deploying."""
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "dist/web"
OUT = HERE.parent / "dist" / "audio-only.zip"


def build(archive):
    html = (WEB / "index.html").read_bytes()
    bank_match = re.search(rb'window\.AUCTION_VOICES=AuctionPack\.json\("([^"]+)"\)', html)
    if not bank_match:
        raise ValueError("请先在 auction 目录运行 node build.cjs --web")
    import base64
    bank = json.loads(zlib.decompress(base64.b64decode(bank_match[1]), -15))
    if not bank["web"] or not bank["local"]:
        raise ValueError("缺少网站版录音索引")
    groups = {}
    for filename in sorted(set(bank["local"].values())):
        match = re.fullmatch(r"audio/([a-f0-9]{2})/([a-f0-9]{24})\.mp3", filename)
        if not match or not match[2].startswith(match[1]):
            raise ValueError(filename)
        groups.setdefault(match[1], []).append((match[2], WEB / filename))

    archive.writestr("index.html", html)
    for name in ["app.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"]:
        archive.write(WEB / name, name)
    for asset in sorted((WEB / "art").glob("*.webp")):
        if asset.name.startswith(".") or asset.is_symlink():
            continue
        archive.write(asset, "art/" + asset.name)
    for asset in sorted((WEB / "art/cast").glob("*.webp")):
        if asset.is_symlink() or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*\.webp", asset.name):
            raise ValueError(f"无效的角色图片 {asset.name}")
        archive.write(asset, "art/cast/" + asset.name)
    archive.write(HERE / "worker.mjs", "_worker.js")
    archive.write(HERE / "_routes.json", "_routes.json")

    for group, entries in groups.items():
        offsets = {}
        data = bytearray()
        for name, path in entries:
            clip = path.read_bytes()
            if not clip or not hashlib.sha256(clip).hexdigest().startswith(name):
                raise ValueError(f"录音文件与索引不符 {name}")
            offsets[name] = [len(data), len(clip)]
            data.extend(clip)
        header = json.dumps(offsets, separators=(",", ":")).encode()
        block = struct.pack(">I", len(header)) + header + data
        if len(block) > 1024 ** 2:
            raise ValueError(f"录音分组 {group} 超过 1 MiB，请进一步拆分")
        archive.writestr(f"recordings/{group}.bin", block)

    files = archive.infolist()
    if len(files) > 1000 or max(f.file_size for f in files) > 25 * 1024 ** 2:
        raise ValueError("超过 Pages 拖拽上传限制")
    print(len(bank["local"]), "条录音索引，", len(groups), "组，", len(files), "个文件")


