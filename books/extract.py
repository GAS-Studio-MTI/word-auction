#!/usr/bin/env python3
"""Rebuild the offline Word Auction books from the four original, read-only workbooks."""
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile
import argparse
import csv
import json
import re
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "workbooks"
SHEETS = (("四六级", "四级"), ("四六级", "六级"), ("专四", "专四"), ("专八", "专八"), ("雅思", "雅思"))


def source_rows(source=SOURCE):
    """Read only the lexical sheets and resolve shared strings, including rich text."""
    strings = []
    for label, name in SHEETS:
        path = source / (label + "单词表.xlsx")
        with ZipFile(path) as z:
            if name != "六级":
                with z.open("xl/sharedStrings.xml") as raw:
                    strings = ["".join(t.text or "" for t in node.iterfind(".//{*}t"))
                               for node in ET.parse(raw).getroot()]
            workbook = ET.fromstring(z.read("xl/workbook.xml"))
            names = [s.attrib["name"] for s in workbook.findall(".//{*}sheet")]
            sheet_id = names.index(name) + 1
            rows = []
            with z.open(f"xl/worksheets/sheet{sheet_id}.xml") as raw:
                for _, row in ET.iterparse(raw):
                    if not row.tag.endswith("}row"):
                        continue
                    values = [""] * 10
                    for c in row:
                        col = ord(c.get("r")[0]) - ord("A")
                        if col >= len(values):
                            continue
                        v = c.findtext("{*}v", "")
                        if c.get("t") == "s":
                            v = strings[int(v)]
                        elif c.get("t") == "inlineStr":
                            v = "".join(t.text or "" for t in c.iterfind(".//{*}t"))
                        values[col] = v.strip()
                    rows.append(values)
                    row.clear()
            assert rows[0][:5] == ["序号", "单词", "美式音标", "英式音标", "中文释义"]
            yield name, rows[1:]


# Explicit repairs are matched by book and exact original spelling, not row position.
# An empty replacement spelling keeps the original source word.
FIXES = {
    ("*", "zinc"): ("", "n. 锌\nv. 给……镀锌"),
    ("*", "marmalade"): ("", "n. 柑橘果酱"),
    ("*", "clog"): ("", "v. 阻塞，堵住\nn. 木屐"),
    ("*", "entitle"): ("", "v. 使有权；给……命名"),
    ("*", "television"): ("", "n. 电视，电视机"),
    ("*", "accordion"): ("", "n. 手风琴\nadj. 可折叠的"),
    ("*", "acupuncture"): ("", "n. 针灸，针刺疗法"),
    ("*", "guideline"): ("", "n. 指导方针，准则"),
    ("雅思", "denomination"): ("", "n. 面额；名称；宗派"),
    ("雅思", "formality"): ("", "n. 正式手续；礼节"),
    ("专八", "playoff"): ("", "n. 季后赛；附加赛"),
    ("专八", "heartbreaking"): ("", "adj. 令人心碎的"),
    ("专八", "horseplay"): ("", "n. 嬉闹，打闹"),
    ("专八", "beeper"): ("", "n. 寻呼机；蜂鸣器"),
    ("专八", "highchair"): ("", "n. 儿童高脚椅"),
    ("*", "amongst"): ("", "prep. 在……之中"),
    ("*", "I"): ("", "pron. 我（主格）"),
    ("*", "me"): ("", "pron. 我（宾格）"),
    ("*", "amenable"): ("", "adj. 愿意接受的；顺从的"),
    ("*", "telecommunications"): ("", "n. 电信，远程通信"),
    ("*", "chemical"): ("", "adj. 化学的\nn. 化学制品"),
    ("专四", "seize"): ("", "v. 抓住；夺取；（机器等）卡住"),
    ("专八", "prophetic"): ("", "adj. 预言的，先知的"),
    ("雅思", "ecliptic"): ("", "n. 黄道"),
    ("雅思", "intersection"): ("", "n. 交叉点；十字路口"),
    ("雅思", "junction"): ("", "n. 连接处，交汇点"),
    ("雅思", "deflate"): ("", "v. 放气；使泄气；降低重要性"),
    ("雅思", "characterize"): ("", "v. 描述……的特征；是……的特征"),
    ("雅思", "scandal"): ("", "n. 丑闻；可耻的行为"),
    ("雅思", "homestay"): ("", "n. 寄宿家庭；家庭寄宿"),
    ("雅思", "accumulate"): ("", "v. 积累，积聚"),
    ("*", "fiance"): ("", "n. 未婚夫"),
    ("*", "Persian"): ("", "adj. 波斯的；波斯人的\nn. 波斯语；波斯人"),
    ("*", "lb"): ("", "abbr. 磅（重量单位）"),
    ("*", "barometre"): ("barometer", "n. 气压计；晴雨表"),
    ("*", "barometer"): ("", "n. 气压计；晴雨表"),
    ("*", "kiosk"): ("", "n. 售货亭；自助服务终端"),
    ("*", "abandon"): ("", "v. 放弃，抛弃\nn. 放任，纵情"),
    ("*", "heroin"): ("", "n. 海洛因"),
    ("*", "anybody"): ("", "pron. 任何人\nn. 重要人物"),
    ("*", "internship"): ("", "n. 实习；实习期"),
    ("*", "ram"): ("", "n. 公羊；撞锤\nv. 撞击；塞进"),
    ("*", "pop"): ("", "n. 流行音乐；砰的一声\nv. 突然出现；爆裂"),
    ("*", "can"): ("", "aux. 能够，可以\nn. 罐头，金属罐\nv. 把……装罐"),
    ("*", "do"): ("", "v. 做，干\naux. 用于构成疑问句、否定句或表示强调"),
    ("*", "have"): ("", "v. 有，拥有；吃\naux. 用于构成完成时"),
    ("*", "may"): ("", "aux. 可能；可以"),
    ("*", "might"): ("", "aux. 可能，也许\nn. 力量，威力"),
    ("*", "must"): ("", "aux. 必须；一定"),
    ("*", "ought"): ("", "aux. 应当，应该"),
    ("*", "could"): ("", "aux. 能够，可以；可能"),
    ("*", "connexion"): ("", "n. 联系；连接（connection 的变体）"),
    ("四级", "a"): ("", "art. 一（个）；每一（个）"),
    ("四级", "acre"): ("", "n. 英亩"),
    ("四级", "accident"): ("", "n. 意外，事故"),
    ("四级", "be"): ("", "v. 是；存在\naux. 用于构成进行时或被动语态"),
    ("四级", "cycle"): ("", "n. 循环，周期；自行车\nv. 骑自行车"),
    ("四级", "dare"): ("", "v. 敢于；胆敢"),
    ("四级", "damn"): ("", "int. 该死，见鬼\nadv. 非常，很\nadj. 该死的"),
    ("四级", "in"): ("", "prep. 在……里面；在……期间\nadv. 进入，在里面"),
    ("四级", "need"): ("", "v. 需要\nn. 需要，需求"),
    ("四级", "okay"): ("", "int. 行，好的"),
    ("四级", "reservior"): ("reservoir", "n. 水库，蓄水池"),
    ("四级", "reservoir"): ("", "n. 储备，积蓄；水库，蓄水池"),
    ("四级", "restrict"): ("", "v. 限制，约束"),
    ("四级", "spite"): ("", "n. 恶意，怨恨\nv. 故意刁难"),
    ("四级", "textile"): ("", "n. 纺织品；纺织业\nadj. 纺织的"),
    ("六级", "dictate"): ("", "v. 口述；命令，规定\nn. 命令，规定"),
    ("六级", "misled"): ("", "v. 误导（mislead 的过去式和过去分词）"),
    ("六级", "protest"): ("", "n. 抗议，反对\nv. 抗议，反对"),
    ("专四", "secureness"): ("", "n. 安全，稳固"),
    ("专八", "a"): ("", "art. 一（个）；每一（个）\nn. 字母 A"),
    ("专八", "ad"): ("", "n. 广告"),
    ("专八", "aids"): ("AIDS", "abbr. 艾滋病"),
    ("专八", "am"): ("", "v. 是（be 的第一人称单数现在式）"),
    ("专八", "an"): ("", "art. 一（用于元音音素前）"),
    ("专八", "anonymity"): ("", "n. 匿名；无名"),
    ("专八", "backformation"): ("back-formation", "n. 逆构词法；逆构词"),
    ("专八", "cando"): ("condo", "n. 产权公寓"),
    ("专八", "frontbench"): ("", "n. 议会前排议席"),
    ("专八", "he"): ("", "pron. 他（主格）"),
    ("专八", "knowhow"): ("know-how", "n. 专门知识，诀窍"),
    ("专八", "malice"): ("", "n. 恶意，怨恨"),
    ("专八", "nothing"): ("", "pron. 没有东西；无事\nadv. 毫不，决不"),
    ("专八", "on"): ("", "prep. 在……上面；关于\nadv. 继续，向前"),
    ("专八", "polychronic"): ("", "adj. 同时处理多项事务的"),
    ("专八", "scrutiny"): ("", "n. 仔细审查；监视"),
    ("专八", "seals"): ("", "n. 海豹；封条（seal 的复数）"),
    ("专八", "sober"): ("", "adj. 清醒的；冷静的，严肃的\nv. 使清醒"),
    ("专八", "somebody"): ("", "pron. 某人，有人\nn. 大人物"),
    ("专八", "to"): ("", "prep. 向，往；到，至"),
    ("专八", "treeline"): ("", "n. 林木线（树木生长的海拔或纬度上限）"),
    ("雅思", "accountable"): ("", "adj. 负有责任的；应作解释的"),
    ("雅思", "amidst"): ("", "prep. 在……之中"),
    ("雅思", "as"): ("", "prep. 作为；如同\nconj. 当……时；随着；由于"),
    ("雅思", "aupair"): ("au pair", "n. 互惠生（以照料孩子等换取食宿）"),
    ("雅思", "be"): ("be at odds with", "phr. 与……不和；与……有分歧"),
    ("雅思", "chiche"): ("cliché", "n. 陈词滥调"),
    ("雅思", "go"): ("go without", "phr. 在没有……的情况下将就"),
    ("雅思", "groa"): ("groan", "n. 呻吟声；嘎吱声"),
    ("雅思", "henceforth"): ("", "adv. 从今以后"),
    ("雅思", "in"): ("", "prep. 在……之中；用……方式"),
    ("雅思", "naught"): ("", "n. 零；无"),
    ("雅思", "out"): ("out of line", "phr. 不一致；不合规矩"),
    ("雅思", "oxide"): ("", "n. 氧化物"),
    ("雅思", "pardon"): ("", "int. 请再说一遍\nv. 赦免，原谅\nn. 赦免"),
    ("雅思", "relinguish"): ("relinquish", "v. 放弃；交出"),
    ("雅思", "set"): ("", "v. 放置，设置；（日、月）落下\nn. 一套，一组"),
    ("雅思", "snap"): ("", "v. 咔嚓折断；厉声说话\nadj. 突然的"),
    ("雅思", "stem"): ("", "n. 茎，干；词干\nv. 起源于；阻止"),
    ("雅思", "whilst"): ("", "conj. 当……时；虽然"),
}

HAN = re.compile(r"[一-鿿]")
POS = re.compile(r"^((?:[a-z]+\./)*[a-z]+\.)\s*(.*)")
CLEAN_ASIDE = re.compile(r"（[^（）]*）|\([^()]*\)|〔[^〔〕]*〕")
TAG = re.compile(r"\[[^][]*\]|【[^】]*】|<[^>]*>")
WHITESPACE = re.compile(r"\s+")


def compact(s):
    return WHITESPACE.sub(" ", s).strip()


def short_sense(text):
    """Remove contextual notes from an option, but keep useful grammar cues."""
    if text in ("一（个）", "一（用于元音音素前）", "我（主格）", "我（宾格）"):
        return text
    text = CLEAN_ASIDE.sub("", text).strip("“” “‘’\"、。，；：！!～")
    return text.replace("……", "…")


def senses(definition, word):
    lines = []
    for raw in definition.splitlines():
        raw = re.sub(r"(?<=[一-鿿）)])\s*(?:vt|vi|n|v|adj|adv)(?:&(?:vi|v))?\.?(?=[一-鿿])", "；", raw)
        raw = re.sub(r"\s*=[a-z A-Z]+.*", "", raw)
        raw = re.sub(r"[，,]\s*", "，", raw)
        raw = re.sub(r"([；;])\s*", "；", raw)
        raw = re.sub(r"[.]{2,}", "…", raw)
        raw = re.sub(r"\s+(?:v|n|vt|vi|adj|adv)\.$", "", raw)
        raw = re.sub("〈[^〉]*〉", "", raw)
        raw = compact(TAG.sub("", raw)).lstrip(":：")
        raw = re.sub(r"\s*([、，；])\s*", r"\1", raw)
        raw = re.sub(r"(?<=[一-鿿]) +(?=[一-鿿])", "，", raw)
        if not HAN.search(raw):
            continue
        match = POS.match(raw)
        if match:
            pos, definition = match.groups()
        else:
            pos, definition = ("phr." if " " in word else "n."), raw
        pos = "/".join(dict.fromkeys(pos.split("/")))
        pos = re.sub(r"v\./v[ti]\.|vt\./vi\.|vi\./vt\.", "v.", pos)
        definition = re.sub(r"^(?:&?vt|vi|aux|n|v)\.?(?=[一-鿿])", "", definition)
        definition = compact(definition).strip("；，。\" ")
        if "人名" in definition and re.search(r"^\([A-Za-z.' ]+\)人名", definition):
            continue
        if not HAN.search(definition):
            continue
        line = pos + " " + definition
        if not any(line.replace("；", "，") == prior.replace("；", "，") for prior in lines):
            lines.append(line)
    if not lines:
        raise ValueError((word, definition))
    options = []
    for line in lines:
        pos, body = line.split(" ", 1)
        for clause in body.split("；"):
            candidate = short_sense(clause)
            if len(candidate) > 8 or candidate.count("，") > 1:
                chunks = [s for s in candidate.split("，") if s]
                if chunks:
                    candidate = "，".join(chunks[:2]) if len("，".join(chunks[:2])) <= 7 else chunks[0]
            if HAN.search(candidate) and not re.search(r"[a-z]{2}|[〔【\[\]{}〕】？?]", candidate):
                options.append((pos, candidate))
    compact_options = [(p, c) for p, c in options if len(c) <= 12]
    if not compact_options:
        raise ValueError(("missing short meaning", word, lines))
    pos, meaning = compact_options[0]
    # Retain complete senses rather than truncating descriptions mid-word.
    full = ""
    for line in lines:
        if len(full) + len(line) + 3 <= 96:
            full += (" / " if full else "") + line
        else:
            for part in line.split("；"):
                if len(full) + len(part) + 3 > 96:
                    break
                full += ("；" if full else "") + part
    return pos, meaning, full or f"{pos} {meaning}"


def ipa_for(text):
    # Display one reading, preserving the source's transcription convention.
    text = re.split(r"[;；]", text, maxsplit=1)[0]
    text = re.sub(r"\((?:for |also|canadian).*?\)", "", text)
    return compact(text).strip("/ ")


def example_for(word, examples):
    eligible = []
    for line in examples.splitlines():
        line = re.sub(r"^\d+\.\s*", "", line).strip()
        line = compact(re.sub(r"\(=.+?\)", "", line))
        line = re.sub(r"\s+([.,!?])", r"\1", line)
        if not 8 <= len(line) <= 88 or not re.search(r"[.!?]['’”\"]?$", line):
            continue
        if HAN.search(line) or re.search(r"[<>_]|http|www\.|\.{3}|…|[\[\]{}]|[\x00-\x1f]", line):
            continue
        if not re.match(r"^[‘“‘\"'($]*[A-Z0-9]", line):
            continue
        if not re.search(r"(?<![a-z])" + re.escape(word) + r"(?:s|es|ed|d|ing)?(?![a-z])", line, re.I):
            continue
        eligible.append(line)
    return min(eligible, key=len, default="")


def rows_for(source=SOURCE):
    books, repairs = [], []
    ipa_bank, example_bank = {}, {}
    for name, rows in source_rows(source):
        cards = []
        for idx, row in enumerate(rows):
            serial, original, us, uk, raw, _, ex, _, families, aliases = row
            assert serial == str(idx + 1), (name, idx, serial)
            word = compact(original)
            fix = FIXES.get((name, word), FIXES.get(("*", word)))
            if fix:
                corrected, definition = fix
                word = corrected or word
                if word != original or definition != raw:
                    repairs.append((name, idx + 2, original, raw, word, definition))
            else:
                definition = raw
            pos, meaning, full = senses(definition, word)
            ipa = ipa_for(us or uk) if word.casefold() == original.casefold() else ""
            ex = example_for(word, ex)
            related = set(re.findall(r"[a-z]{2,}", (families + " " + aliases).lower()))
            key = word.casefold()
            if ipa:
                ipa_bank.setdefault(key, ipa)
            if ex:
                example_bank.setdefault((key, meaning), ex)
            cards.append(dict(word=word, meaning=meaning, pos=pos, full=full, ipa=ipa, example=ex,
                              related=related, no_source_ipa=not (us or uk), no_source_ex=not row[6]))
        books.append((name, cards))
    for name, cards in books:
        for c in cards:
            key = c["word"].casefold()
            c["ipa"] = c["ipa"] or ipa_bank.get(key, "")
            c["example"] = c["example"] or example_bank.get((key, c["meaning"]), "")
    return books, repairs


def add_choices(books):
    """Preselect two same-book candidates, filtering overlap in all five books."""
    import random
    rnd = random.Random(20261227)
    meanings, related = defaultdict(set), defaultdict(set)
    for _, cards in books:
        for c in cards:
            w = c["word"].casefold()
            c["key"] = w
            c["group"] = c["pos"].split("/")[0].replace("vt.", "v.").replace("vi.", "v.")
            related[w].update(c["related"])
            meanings[w].update(set(HAN.findall(c["full"] + c["meaning"])) - set("的着了地得使很从被将或是为在与一种有用"))
    def safe(a, b):
        x, y = a["key"], b["key"]
        if x == y or x in related[y] or y in related[x]:
            return False
        if min(len(x), len(y)) >= 3 and (x in y or y in x):
            return False
        if len(x) >= 5 and len(y) >= 5 and x[:4] == y[:4]:
            return False
        if a["meaning"] in b["full"] or b["meaning"] in a["full"]:
            return False
        return a["meaning"] != b["meaning"] and meanings[x].isdisjoint(meanings[y])
    for name, cards in books:
        groups, initials = defaultdict(list), defaultdict(list)
        for i, c in enumerate(cards):
            groups[c["group"]].append(i)
            initials[c["group"], c["key"][0]].append(i)
        all_ids = list(range(len(cards)))
        for c in cards:
            w, group = c["key"], c["group"]
            picks = []
            for pool, limit in ((initials[group, w[0]], 16), (groups[group], 30), (all_ids, 100)):
                if len(picks) == 2:
                    break
                pool = rnd.sample(pool, min(limit, len(pool)))
                def distance(i):
                    other = cards[i]
                    return abs(len(w)-len(other["key"])) + abs(len(c["meaning"])-len(other["meaning"]))
                for i in sorted(pool, key=distance):
                    if safe(c, cards[i]) and all(safe(cards[j], cards[i]) for j in picks):
                        picks.append(i)
                        if len(picks) == 2:
                            break
            assert len(picks) == 2, (name, w)
            c["picks"] = picks


def encode(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":"))
            .replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def pack(books):
    # Keep rows as text until the book is opened. Split only the selected row and its two distractors.
    blocks, meta = [], []
    for i, (name, cards) in enumerate(books):
        lines = []
        for c in cards:
            full = c["full"] if c["full"] != c["pos"] + " " + c["meaning"] else ""
            row = [c["word"], c["meaning"], c["pos"], c["ipa"], full, c["example"], *map(str, c["picks"])]
            assert all("|" not in s and "\n" not in s for s in row), row
            lines.append("|".join(row))
        blocks.append(encode("\n".join(lines)))
        meta.append(dict(id=i, name=name, count=len(cards)))
    code = """/* Generated by books/extract.py from the five supplied word lists. */
(function(root){
'use strict';
const all=METADATA;
const payload=[
DATA
];
const cache=[];
function row(b,i){
  if(!Number.isInteger(b)||!Number.isInteger(i)||!all[b]||i<0||i>=all[b].count)return null;
  if(!cache[b])cache[b]=payload[b].split('\\n');
  return cache[b][i].split('|');
}
function brief(b,i){
  const fields=row(b,i);
  if(!fields)return null;
  const [word,meaning,pos,,full]=fields;
  return {word,meaning,pos,full:full||pos+' '+meaning};
}
function item(b,i){
  const fields=row(b,i);
  if(!fields)return null;
  const [word,meaning,pos,ipa,full,example,a,z]=fields;
  const first=row(b,+a),second=row(b,+z);
  return {book:b,idx:i,level:4+b,word,meaning,pos,ipa,full:full||pos+' '+meaning,
    wrong:[first[1],second[1]],foils:[first[0],second[0]],example,note:''};
}
root.AuctionBooks={all,brief,item};
})(window);
"""
    return code.replace("METADATA", encode(meta)).replace("\nDATA\n", "\n" + ",\n".join(blocks) + "\n")


def audit(books, repairs):
    def cell(text):
        return text.replace("|", "／").replace("\n", " / ").replace("<", "〈").replace(">", "〉")

    report = [
        "# 单词拍卖行词书转换记录", "",
        "原始工作簿只读。词书编号、条目索引均从 0 开始，索引加 2 对应 Excel 行号。"
        "词书顺序与源行顺序固定，四级和六级分别来自同一文件的两张工作表。", "",
        "| 词书 | 原表条目 | 导入条目 | 原表缺两种音标 | 游戏缺音标 | 原表无例句 | 游戏有短例句 | 人工调整行 |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"
    ]
    total = Counter()
    for name, cards in books:
        amounts = (len(cards), len(cards), sum(c["no_source_ipa"] for c in cards),
                   sum(not c["ipa"] for c in cards), sum(c["no_source_ex"] for c in cards),
                   sum(bool(c["example"]) for c in cards), sum(row[0] == name for row in repairs))
        for i, amount in enumerate(amounts):
            total[i] += amount
        report.append(f"| {name} | " + " | ".join(map(str, amounts)) + " |")
    report += [
        "| 合计 | " + " | ".join(map(str, total.values())) + " |", "",
        "## 核查结果", "",
        "- 五张表的序号全部连续，没有空单词行。专四和专八的 fiance 缺少中文义，已补为“未婚夫”。雅思的 ecliptic 只有学科标签，已补为“黄道”。",
        "- 四级 reservior、雅思 groa 分别还原为 reservoir 和 groan。相邻两行保留不同义项或词性，每书仍保留原有条目数。",
        "- 雅思的 be at odds with、go without、out of line 从拆开的释义中还原为完整短语。原表 in 的释义夹有 favour，与另一个独立词条 in favour of 重复，保留 in 并补常用义。",
        "- 短释义从清理后的主要义项选择，最长 12 个字符。展开释义合并原表的多行词性，去掉学科标签、拼音残片等内容，最长 96 个字符。多义词的例句可能展示另一个义项。",
        "- 音标优先美音，其次英音，只保留一种读法。缺失时优先从其他表的同拼写记录回填。例句选取含词头或常见屈折变化、长度不超过 88 个字符的英文短句，同拼写、同短义可共享例句。", 
        "- 三选一干扰项来自同一本书，优先词性、首字母和长度相近的词。排除同拼写、共同词根或近义词栏互指、释义重合和主要实义字重叠的组合。逐项检验中英文选项的文字唯一性。该过滤不能替代对每种语境的人工辨义。", "",
        "## 游戏中留空的音标", "",
    ]
    for name, cards in books:
        gaps = [f"{i + 2} {c['word']}" for i, c in enumerate(cards) if not c["ipa"]]
        if gaps:
            report += [f"### {name}", "", "、".join(gaps), ""]
    report += [
        "## 人工调整明细", "",
        "此表列出缺义补全、拼写和词性纠正、主要义项调整。标点、空白、重复标签清理和短释义提取由转换脚本统一完成。", "",
        "| 词书 | Excel 行 | 原词 | 原表释义 | 游戏词条 | 校订词义 |",
        "| --- | ---: | --- | --- | --- | --- |",
    ]
    for row in repairs:
        report.append("| " + " | ".join(cell(str(v)) for v in row) + " |")
    return "\n".join(report) + "\n"


COLUMNS = ('word', 'meaning', 'pos', 'ipa', 'full', 'example')


def export_cards(books):
    """Keep corrected game text and exact same-book choices, without document metadata."""
    with (HERE / 'cards.tsv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f, delimiter='\t', lineterminator='\n')
        writer.writerow(['book', 'idx', *COLUMNS, 'foil1', 'foil2'])
        for b, (_, cards) in enumerate(books):
            for i, c in enumerate(cards):
                writer.writerow([b, i, *(c[k] for k in COLUMNS), *c['picks']])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=SOURCE, help="directory with the four xlsx files")
    args = parser.parse_args()
    books, repairs = rows_for(args.source)
    add_choices(books)
    js = pack(books)
    export_cards(books)
    report = audit(books, repairs)
    (HERE.parent / "books.js").write_text(js, encoding="utf-8")
    (HERE / "审核报告.md").write_text(report, encoding="utf-8")
    print("\n".join(report.splitlines()[4:12]))
    print(f"books.js {len(js.encode('utf-8')):,} bytes")


if __name__ == "__main__":
    main()
