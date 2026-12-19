# -*- coding: utf-8 -*-
"""端末に しまう 量（offline.appcache の一覧の合計）が 上限（21MB＝きいて まる と 同じ）以下か。絵は 1枚 200KB 以下か。
写し元＝ちえの もり tools/size_check.py（v15＝こえ を 足した ときから）。"""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIMIT = 21 * 1048576
IMG_LIMIT = 200 * 1024


def main():
    man = io.open(os.path.join(ROOT, 'offline.appcache'), encoding='utf-8').read().split('\n')
    files = []
    sec = ''
    for l in man:
        l = l.strip()
        if l.endswith(':'):
            sec = l
            continue
        if sec == 'CACHE:' and l and not l.startswith('#') and l != './':
            files.append(l)
    total = 0
    big = []
    imgmax = 0
    nvoice = 0
    for f in files:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p):
            print('✕ 一覧にあるのに無い: ' + f)
            print('SIZE=FAIL')
            return 1
        b = os.path.getsize(p)
        total += b
        if f.startswith('a/'):
            nvoice += 1
        if f.startswith('img/'):
            imgmax = max(imgmax, b)
            if b > IMG_LIMIT:
                big.append('%s %dKB' % (f, b // 1024))
    print('しまう量 %.1f MB（%d ファイル・うち こえ %d・上限 %.0f MB）・絵の最大 %dKB' % (total / 1048576.0, len(files), nvoice, LIMIT / 1048576.0, imgmax // 1024))
    for b in big:
        print('✕ 200KB をこえる絵: ' + b)
    ok = total <= LIMIT and not big
    print('SIZE=%s' % ('PASS' if ok else 'FAIL'))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
