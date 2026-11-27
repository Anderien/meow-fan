# -*- coding: utf-8 -*-
"""清理 cat-*.png 里没抠干净的纸块残留。
思路：纸块是贴着图片透明边缘的大块"米白平坦色"连通域；猫毛虽颜色接近，
但被深棕描边包住、不接触透明区。找到该连通域后洪泛清除 + 边缘羽化清理。
用法：python fix_cat_alpha4.py preview [files...] | fix [files...]
"""
import sys, os, glob
from PIL import Image
from collections import deque

SRC = os.path.join(os.path.dirname(__file__), "..", "assets", "cats")
OUT = os.path.join(os.path.dirname(__file__), "mask_preview4")

def blockish(c):
    r, g, b, a = c
    return a > 200 and min(r, g, b) >= 222 and (max(r, g, b) - min(r, g, b)) <= 24

def components(px, w, h):
    seen = bytearray(w * h)
    comps = []
    for sy in range(h):
        for sx in range(w):
            si = sy * w + sx
            if seen[si] or not blockish(px[si]):
                continue
            comp = []
            q = deque([(sx, sy)])
            seen[si] = 1
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not seen[ni] and blockish(px[ni]):
                            seen[ni] = 1
                            q.append((nx, ny))
            comps.append(comp)
    return comps

def touches_transparent(comp, px, w, h):
    n = 0
    for x, y in comp:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and px[ny * w + nx][3] < 10:
                n += 1
    return n

def find_block(px, w, h):
    """从透明背景向内洪泛吞掉纸块：可进 = blockish 或与 blockish 均色差 ≤TOL。
    猫有完整深棕描边，洪泛到描边就停，猫毛安全。返回 (清除集, 说明)。"""
    TOL = 20
    seeds = []
    vals = []
    for y in range(h):
        for x in range(w):
            c = px[y * w + x]
            if c[3] < 10:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if px[ni][3] >= 10:
                            seeds.append(ni)
            elif blockish(c):
                vals.append(c)
    if not vals or not seeds:
        return set(), "no seeds/blockish"
    avg = [sum(v[i] for v in vals) // len(vals) for i in range(3)]
    out = set()
    q = deque(seeds)
    while q:
        i = q.popleft()
        x, y = i % w, i // w
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if not (0 <= nx < w and 0 <= ny < h):
                continue
            ni = ny * w + nx
            if ni in out:
                continue
            c = px[ni]
            if c[3] < 10:
                continue
            if blockish(c) or all(abs(c[k] - avg[k]) <= TOL for k in range(3)):
                out.add(ni)
                q.append(ni)
    return out, "avg=%s" % (avg,)

def flood_block(px, w, h, seeds):
    """从种子洪泛：吸收一切 blockish 或与种子均色差 ≤TOL 的像素。"""
    avg = [sum(px[y * w + x][i] for x, y in seeds[:500]) // min(len(seeds), 500) for i in range(4)]
    TOL = 20
    out = set(seeds)
    q = deque(seeds)
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if not (0 <= nx < w and 0 <= ny < h):
                continue
            ni = ny * w + nx
            if ni in out:
                continue
            c = px[ni]
            if c[3] == 0:
                continue
            near = blockish(c) or all(abs(c[i] - avg[i]) <= TOL for i in range(3))
            if near:
                out.add(ni)
                q.append((nx, ny))
    return out

def fringe_clear(px, w, h, cleared):
    """清掉抗锯齿残留边：挨着已清像素、色平坦且偏亮的一圈。下标为平铺 int。"""
    out = set()
    for i in cleared:
        x, y = i % w, i // w
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            nx, ny = x + dx, y + dy
            if not (0 <= nx < w and 0 <= ny < h):
                continue
            ni = ny * w + nx
            if ni in cleared or ni in out:
                continue
            r, g, b, a = px[ni]
            if a > 0 and min(r, g, b) >= 200 and (max(r, g, b) - min(r, g, b)) <= 30:
                out.add(ni)
    return out

def process(path, mode):
    if os.path.exists(path + ".bak.png"):
        return "SKIP %s: already fixed (.bak.png exists, delete it to re-run)" % os.path.basename(path)
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = list(im.getdata())  # 平铺的 (r,g,b,a) 列表，下标 = y*w+x
    block, why = find_block(px, w, h)
    if not block:
        return "SKIP %s: %s" % (os.path.basename(path), why)
    cleared = block | fringe_clear(px, w, h, block)
    # 底带残渣：比纸块深的斑驳米色，从已清区多轮侵蚀吃掉整条带。
    # 猫爪描边核心 alpha=255 且色深，不会被啃。
    for _ in range(8):
        extra = set()
        for i in cleared:
            x, y = i % w, i // w
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < w and 0 <= ny < h):
                    continue
                ni = ny * w + nx
                if ni in cleared or ni in extra:
                    continue
                r, g, b, a = px[ni]
                if 0 < a < 252 and min(r, g, b) >= 140 and (max(r, g, b) - min(r, g, b)) <= 60:
                    extra.add(ni)
        if not extra:
            break
        cleared |= extra
    # 最后一道：清孤立小渣（连通域 ≤30px 且全为半透明）。描边 AA 连着实心笔画，不受影响。
    remain = [i for i in range(w * h) if px[i][3] > 0 and i not in cleared]
    seen2 = set()
    for s in remain:
        if s in seen2:
            continue
        comp = []
        q = deque([s])
        seen2.add(s)
        solid = False
        while q and len(comp) <= 30:
            i = q.popleft()
            comp.append(i)
            if px[i][3] > 250:
                solid = True
            x, y = i % w, i // w
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                ni = ny * w + nx
                if 0 <= nx < w and 0 <= ny < h and ni not in seen2 and px[ni][3] > 0 and ni not in cleared:
                    seen2.add(ni)
                    q.append(ni)
        if not solid and len(comp) <= 30:
            cleared |= set(comp)
    if mode == "preview":
        ov = im.copy()
        opx = ov.load()
        for i in cleared:
            r, g, b, a = px[i]
            opx[i % w, i // w] = (255, 0, 0, 160 if a else 0)
        return ov, "OK %s: %d px (%s)" % (os.path.basename(path), len(cleared), why)
    bak = path + ".bak.png"
    if not os.path.exists(bak):
        im.save(bak)
    for i in cleared:
        px[i] = (0, 0, 0, 0)
    im.putdata(px)
    im.save(path)
    return "FIXED %s: cleared %d px (backup %s)" % (os.path.basename(path), len(cleared), os.path.basename(bak))

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "preview"
    pats = sys.argv[2:] or [os.path.join(SRC, "cat-*.png")]
    files = sorted(f for p in pats for f in glob.glob(p) if not f.endswith(".bak.png"))
    os.makedirs(OUT, exist_ok=True)
    previews = []
    for f in files:
        r = process(f, mode)
        if mode == "preview" and isinstance(r, tuple):
            previews.append(r[0])
            print(r[1])
        else:
            print(r)
    if mode == "preview" and previews:
        cols, rows = 6, 3
        cw, ch = previews[0].size
        sheet = Image.new("RGBA", (cols * cw, ((len(previews) + cols - 1) // cols) * ch), (40, 40, 40, 255))
        for i, p in enumerate(previews):
            sheet.paste(p, ((i % cols) * cw, (i // cols) * ch))
        sheet.save(os.path.join(OUT, "sheet.png"))
        print("sheet ->", os.path.join(OUT, "sheet.png"))

if __name__ == "__main__":
    main()
