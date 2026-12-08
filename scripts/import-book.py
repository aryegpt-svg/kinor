#!/usr/bin/env python3
"""
Import a chords-over-lyrics songbook PDF (Kumzitz Book 1 layout) into ChordPro files.

  python3 scripts/import-book.py <book.pdf> <out-dir>

Layout this expects (from the book itself):
  - song heading in Times New Roman 25.5pt: "<Title> chords by <Artist>"
  - header lines in Times 13.5pt: "Tuning: ...", "Key: ...", "Capo: ..."
  - chords in Courier New Bold 15pt, lyrics and notes in Courier New 15pt (monospace)
  - footer "Josh Davidovici copyright ©  N" in Sylfaen; contents pages in Sylfaen 14pt

Chords are placed over the lyric character whose horizontal extent contains the
chord's left edge, so placement does not depend on spacing or font substitutions.
Chord symbols are written exactly as printed (guitar shapes). Each file keeps the
book's key and capo lines as meta so the build step can work out concert pitch.
Lines this script cannot classify are kept as {comment} lines, never dropped.
"""
import json, re, sys, unicodedata
from collections import defaultdict
import pdfplumber

sys.path.insert(0, __import__('os').path.dirname(__file__))
import book_fixes  # noqa: E402  hand corrections, checked against the printed pages

CHORD = re.compile(r'^\(?[A-G][#b]?(?:m(?!aj)|maj|min|dim|aug|sus|add|M)?\d{0,2}(?:sus\d|add\d|b\d|#\d)?(?:/[A-G][#b]?)?\*?\)?$')
LABEL = re.compile(r'^\[?\(?(?:optional\)?\s*)?(transposed version in higher key|alternative ending|simplified version|standard version|interlude/intro|second time|higher key|interlude|lower key|version \d|2nd time|1st time|for low|second|ending|chorus|first|intro|outro|1st|2nd|3rd|end)\]?\s*:?\]?\s*', re.I)
INTO = re.compile(r'\binto\s+(?:high|second time)\b', re.I)  # "[C D into high]": chords that lead into the next part
SPLIT_JOINED = re.compile(r'^([A-G][#b]?[^\s-]*)-([A-G][#b]?[^\s-]*)$')
CHAR_W = 9.0  # Courier New 15pt


def is_chord(tok: str) -> bool:
    return bool(CHORD.match(tok))


def font_kind(c):
    f = c['fontname']
    if 'Courier' in f:
        return 'C' if 'Bold' in f else 'L'
    if 'Times' in f and c['size'] > 20:
        return 'T'
    if 'Times' in f:
        return 'H'
    return 'X'  # footer, contents, images


def rows(pdf):
    out = []
    for pi, page in enumerate(pdf.pages):
        lines = defaultdict(list)
        for c in page.chars:
            lines[round(c['top'])].append(c)
        merged = []
        for t in sorted(lines):
            if merged and t - merged[-1][0] <= 2:
                merged[-1][1].extend(lines[t])
            else:
                merged.append([t, list(lines[t])])
        for t, cs in merged:
            cs.sort(key=lambda c: c['x0'])
            text = ''.join(c['text'] for c in cs)
            kinds = [font_kind(c) for c in cs if c['text'].strip()]
            kind = max(sorted(set(kinds)), key=kinds.count) if kinds else 'blank'
            out.append({'page': pi + 1, 'top': t, 'kind': kind, 'text': text.rstrip(), 'chars': cs})
    return out


def tokens_with_x(chars):
    toks, cur = [], None
    for c in chars:
        if c['text'].isspace():
            if cur: toks.append(cur); cur = None
            continue
        if cur is None:
            cur = {'text': '', 'x0': c['x0']}
        cur['text'] += c['text']
    if cur: toks.append(cur)
    return toks


def place(chord_tokens, lyric_chars):
    """Insert [chord] markers into a lyric line by horizontal position."""
    text = ''.join(c['text'] for c in lyric_chars).rstrip()
    lyric_chars = lyric_chars[:len(text)]
    inserts = []  # (index, chord)
    left = lyric_chars[0]['x0'] if lyric_chars else 56.8
    for tok in chord_tokens:
        x = tok['x0'] + 0.5
        idx = None
        for i, c in enumerate(lyric_chars):
            if c['x0'] - 0.5 <= x < c['x1'] + 0.01:
                idx = i
                break
        if idx is None:
            if lyric_chars and x < lyric_chars[0]['x0']:
                idx = 0
            else:
                end = lyric_chars[-1]['x1'] if lyric_chars else left
                pad = max(1, round((x - end) / CHAR_W)) if lyric_chars else round((x - left) / CHAR_W)
                idx = ('end', pad)
        inserts.append((idx, tok['sym']))
    # Build output
    out, pos = '', 0
    inline = sorted([(i, s) for i, s in inserts if not isinstance(i, tuple)], key=lambda p: p[0])
    tail = [(i[1], s) for i, s in inserts if isinstance(i, tuple)]
    for i, s in inline:
        out += text[pos:i] + f'[{s}]'
        pos = i
    out += text[pos:]
    # Chords after the end of the lyric: keep their spacing from the lyric end and from each other.
    prev = len(text)
    for pad, s in tail:
        col = len(text) + pad
        out += ' ' * max(1, col - prev) + f'[{s}]'
        prev = max(col, prev + 1)
    return out


def chord_tokens(chars, notes):
    """Chord symbols with positions from a chord line; words go to notes."""
    toks = tokens_with_x(chars)
    transition = INTO.search(' '.join(t['text'] for t in toks))
    res, words = [], []
    for t in toks:
        raw = t['text'].strip('[]()') if transition else t['text'].strip('[]')
        if not raw:
            continue
        m = SPLIT_JOINED.match(raw)
        if m and is_chord(m.group(1)) and is_chord(m.group(2)):
            res.append({'sym': m.group(1), 'x0': t['x0']})
            res.append({'sym': m.group(2), 'x0': t['x0'] + 0.01})
            continue
        if is_chord(raw):
            sym = raw.replace('*', '')
            res.append({'sym': sym, 'x0': t['x0']})
            if '*' in raw:
                words.append('*')
            continue
        if raw.startswith('(') and is_chord(raw[1:]):
            res.append({'sym': '(' + raw[1:] + ')', 'x0': t['x0']}); words.append('(')
            continue
        if raw.endswith(')') and is_chord(raw[:-1]):
            res.append({'sym': raw[:-1], 'x0': t['x0']}); words.append(')')
            continue
        words.append(raw)
    text = ' '.join(w for w in words if w not in '()*')
    if text:
        text = re.sub(r'^into high$', 'Into the high part', text)
        text = re.sub(r'^into second time$', 'Into the 2nd time', text)
        notes.append(text)
    return res


def chords_only_line(toks, left=56.8):
    out = ''
    for t in toks:
        col = max(len(out) + (1 if out else 0), round((t['x0'] - left) / CHAR_W))
        out += ' ' * (col - len(out)) + f'[{t["sym"]}]'
    return out


def classify_lyric_row(r):
    text = r['text'].strip()
    m = LABEL.match(text)
    rest = text[m.end():] if m else text
    if m and not rest:
        return 'label', m.group(0).strip(' :[]()').strip()
    if INTO.search(rest):
        rest = re.sub(r'[\[\]()]', ' ', INTO.sub(' ', rest))
    toks = rest.split()
    if toks and all(is_chord(t.strip('[]')) or SPLIT_JOINED.match(t) for t in toks):
        return 'chordline', (m.group(0).strip(' :[]').strip() if m else None)
    return 'text', None


def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def main(pdf_path, out_dir):
    import os
    os.makedirs(out_dir, exist_ok=True)
    with pdfplumber.open(pdf_path) as pdf:
        R = rows(pdf)
    # Contents: "Title chords by Artist   page"
    toc = []
    for r in R:
        if r['kind'] == 'X' and r['chars'] and round(r['chars'][0]['size']) == 14 and ' chords by ' in r['text']:
            m = re.match(r'^(.*?)\s+(\d+)\s*$', r['text'].strip())
            toc.append(m.group(1).strip() if m else r['text'].strip())
    # Songs start at each heading (Times 25.5). The first heading is hidden behind the cover image,
    # so song 1 starts with the first header block instead.
    songs, cur = [], None
    i = 0
    while i < len(R):
        r = R[i]
        if r['kind'] == 'T':
            heading = [r['text'].strip()]
            while i + 1 < len(R) and R[i + 1]['kind'] == 'T' and R[i + 1]['page'] == r['page']:
                i += 1
                heading.append(R[i]['text'].strip())
            if cur is not None and not any(x['kind'] != 'blank' for x in cur['rows']) and not cur['headers']:
                # A heading that runs on from the previous page (the first one starts behind the cover image).
                cur['heading'] += ' ' + ' '.join(heading)
                cur['page'] = r['page']
                cur['rows'] = []
            else:
                cur = {'heading': ' '.join(heading), 'page': r['page'], 'headers': [], 'rows': []}
                songs.append(cur)
        elif r['kind'] == 'H' and cur is not None and not cur['rows']:
            cur['headers'].append(re.sub(r'\s+', ' ', r['text'].strip()))
        elif r['kind'] in ('C', 'L', 'blank') and cur is not None:
            cur['rows'].append(r)
        i += 1
    # Fix headings with the contents (the first heading only shows its tail on the page).
    for s, t in zip(songs, toc):
        if ' chords by ' not in s['heading'] or s['heading'].replace(' ’', '’') != t.replace(' ’', '’'):
            s['heading_page'] = s['heading']
            s['heading'] = t
    if len(songs) != len(toc):
        for k, s in enumerate(songs): print(k, s["page"], s["heading"], "|", toc[k] if k < len(toc) else "-")
        raise SystemExit("heading count mismatch")

    index = []
    seen = defaultdict(int)
    for n, s in enumerate(songs, 1):
        title, _, artist = s['heading'].partition(' chords by ')
        title = title.strip(); artist = re.sub(r'\s+', ' ', artist.replace('R ’', 'R’')).strip()
        body, review = build_body(s['rows'])
        key = capo = None
        extra = []
        for h in s['headers']:
            if h.lower().startswith('tuning'):
                continue
            mk = re.match(r'^key:\s*(.+)$', h, re.I)
            mc = re.match(r'^\(?cap[op]:\s*([^)]+)\)?$', h, re.I)
            if mk: key = mk.group(1).strip()
            elif mc: capo = mc.group(1).strip()
            else: extra.append(h)
        base = slugify(title) + '--' + slugify(artist.split('/')[0])
        seen[base] += 1
        fid = base if seen[base] == 1 else f'{base}-{seen[base]}'
        meta = [f'{{title: {title}}}', f'{{artist: {artist}}}', f'{{x_book_page: {s["page"]}}}', f'{{x_book_order: {n}}}']
        if key: meta.append(f'{{key: {key}}}')
        if capo: meta.append(f'{{x_book_capo: {capo}}}')
        for e in extra: meta.append(f'{{x_book_header: {e}}}')
        if fid + '.cho' in book_fixes.DROP:
            continue
        doc = '\n'.join(meta) + '\n\n' + body.strip('\n') + '\n'
        for fix in book_fixes.FIXES.get(fid + '.cho', []):
            old, new = fix[0], fix[1]
            n = doc.count(old)
            if (n < 1) if len(fix) > 2 else (n != 1):
                open(os.path.join(out_dir, fid + '.cho.unfixed'), 'w').write(doc)
                raise SystemExit(f'{fid}.cho: fix expected {"some" if len(fix) > 2 else "one"} match, found {n}: {old[:60]!r}')
            doc = doc.replace(old, new)
        with open(os.path.join(out_dir, fid + '.cho'), 'w') as f:
            f.write(doc)
        index.append({'file': fid + '.cho', 'title': title, 'artist': artist, 'page': s['page'], 'key': key, 'capo': capo, 'extra': extra, 'review': review})
    json.dump(index, open(os.path.join(out_dir, '_import-report.json'), 'w'), indent=1, ensure_ascii=False)
    print(f'{len(index)} songs written to {out_dir}')


def build_body(rows_):
    out, review = [], []
    # Mark paragraph breaks from vertical gaps on the same page.
    items = []
    prev = None
    pending_break = False
    for r in rows_:
        if r['kind'] == 'blank' or not r['text'].strip():
            pending_break = True
            continue
        if prev is not None:
            if r['page'] != prev['page']:
                # A chord line at the foot of a page belongs to the lyric at the top of the next.
                if prev['kind'] != 'C':
                    items.append({'t': 'break'})
            elif pending_break or r['top'] - prev['top'] > 27:
                items.append({'t': 'break'})
        pending_break = False
        items.append({'t': r['kind'], 'r': r})
        prev = r
    i = 0
    in_note = False
    open_label = False  # a label like "(2nd:" whose closing bracket ends the next lyric line
    while i < len(items):
        it = items[i]
        if it['t'] == 'L' and re.match(r'^[A-G][#b]?[\w/]*:$', it['r']['text'].strip()):
            frets, j = [], i + 1
            while j < len(items) and items[j]['t'] == 'L' and re.match(r'^[EADGB]-[0-9XxOo]+$', items[j]['r']['text'].strip()):
                frets.append(items[j]['r']['text'].strip().split('-')[1].upper().replace('O', '0')); j += 1
            if len(frets) == 6:
                name = it['r']['text'].strip()[:-1]
                out.append(f'{{comment: {name} fingering (low E to high E): {" ".join(f.lower() if f == "X" else f for f in frets)}}}')
                review.append(f'p{it["r"]["page"]}: fingering {name} {frets}')
                i = j
                continue
        it = items[i]
        if it['t'] == 'break':
            if out and out[-1] != '':
                out.append('')
            in_note = False
            i += 1; continue
        r = it['r']
        nxt = items[i + 1] if i + 1 < len(items) else None
        if it['t'] == 'C' or (it['t'] == 'L' and not in_note and classify_lyric_row(r)[0] == 'chordline'):
            label = None
            chars = r['chars']
            lm = LABEL.match(r['text'].lstrip())
            if lm and lm.group(0).strip(' :[]()'):
                label = lm.group(0).strip(' :[]()').strip()
                if label:
                    # drop the label characters from the chord row
                    txt = r['text']
                    m = LABEL.match(txt.lstrip())
                    cut = len(txt) - len(txt.lstrip()) + (m.end() if m else 0)
                    chars = chars[cut:]
            notes = []
            toks = chord_tokens(chars, notes)
            if label:
                out.append(f'{{comment: {nice_label(label)}}}')
                open_label = r['text'].lstrip()[:1] in '(['
            if nxt and nxt['t'] == 'L' and classify_lyric_row(nxt['r'])[0] == 'text' and not starts_note(nxt['r']['text']):
                lyr = nxt['r']['chars']
                ltxt = nxt['r']['text']
                lm2 = LABEL.match(ltxt.lstrip())
                if lm2 and ':' in lm2.group(0) and ltxt.lstrip()[lm2.end():].strip():
                    # "2nd: Bimheirah ..." - the label shares the lyric line
                    out.append(f'{{comment: {nice_label(lm2.group(0).strip(" :[]()").strip())}}}')
                    lyr = lyr[len(ltxt) - len(ltxt.lstrip()) + lm2.end():]
                    open_label = ltxt.lstrip()[:1] in '(['
                line = escape_lyric_brackets(place(toks, lyr))
                out.append(balance_parens(line) if open_label else line)
                open_label = False
                i += 2
            else:
                out.append(chords_only_line(toks))
                i += 1
            for nt in notes:
                out.append(f'{{comment: {nt}}}')
                review.append(f'p{r["page"]}: chord-line words: {nt!r} in {r["text"].strip()!r}')
            continue
        # Lyric-font row without chords above
        text = r['text'].strip()
        kind, label = classify_lyric_row(r)
        if kind == 'label':
            out.append(f'{{comment: {nice_label(label)}}}')
            open_label = text[:1] in '(['
            review.append(f'p{r["page"]}: label {text!r}')
        elif in_note or starts_note(text):
            if in_note and out and out[-1].startswith('{comment: ') and out[-1].endswith('}'):
                out[-1] = out[-1][:-1] + ' ' + text + '}'
            else:
                out.append(f'{{comment: {text}}}')
            in_note = True
            review.append(f'p{r["page"]}: note {text!r}')
        elif re.match(r'^\[[^\]]*\]$|^\([^)]*\)$', text):
            out.append(f'{{comment: {text.strip("[]")}}}')
            review.append(f'p{r["page"]}: bracketed {text!r}')
        else:
            line = escape_lyric_brackets(r['text'].rstrip())
            out.append(balance_parens(line) if open_label else line)
            open_label = False
        i += 1
    while out and out[-1] == '':
        out.pop()
    # The book indents some second-time lines; indentation means nothing once chords are inline.
    out = [l if l.startswith('{') else l.strip() for l in out]
    return '\n'.join(out), review


LABELS = {'1st': '1st time', '2nd': '2nd time', '3rd': '3rd time', 'first': '1st time', 'second': '2nd time', 'second time': '2nd time', 'first time': '1st time',
          'end': 'Ending', '(optional)end': 'Ending (optional)', 'optional)end': 'Ending (optional)'}


def nice_label(label):
    l = label.strip().lower()
    return LABELS.get(l, label.strip()[:1].upper() + label.strip()[1:])


NOTE_START = re.compile(r'^(notes?\b|also,|strumming|primary:|recomm|artists:|use the capo|in lower key|harmony is|it pays|i included|\*)', re.I)


def starts_note(text):
    return bool(NOTE_START.match(text.strip()))


def escape_lyric_brackets(line):
    # Book brackets mark optional words or second-time words; in ChordPro brackets are chords.
    out, depth = '', 0
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == '[':
            j = line.find(']', i)
            inner = line[i + 1:j] if j > i else ''
            if j > i and (is_chord(inner) or (inner.startswith('(') and inner.endswith(')'))):
                out += line[i:j + 1]; i = j + 1; continue
            out += '('; i += 1; continue
        if ch == ']':
            out += ')'; i += 1; continue
        out += ch; i += 1
    return out


def balance_parens(line):
    """Drop parentheses left unmatched when a bracketed note was split from its line."""
    keep, stack, in_chord = [True] * len(line), [], False
    for i, ch in enumerate(line):
        if ch == '[': in_chord = True
        elif ch == ']': in_chord = False
        elif in_chord: continue
        elif ch == '(': stack.append(i)
        elif ch == ')':
            if stack: stack.pop()
            else: keep[i] = False
    for i in stack:
        keep[i] = False
    return ''.join(c for c, k in zip(line, keep) if k).rstrip()


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
