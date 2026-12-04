"""Переводы интерфейса плагина для FL Studio → plugin/Source/I18nData.h

Берёт тот же словарь, что и у программы (i18n_data.js), и дополнения только для плагина
(plugin/i18n_plugin.tsv: «русский | en | zh | ja | ko | es | pt | fr | de | it | tr | ar», пустые языки → английский).
Какие строки нужны, ищет сам: русские строки в исходниках плагина, в Resources/fxdata.json и названия звуков из patches.js.
Печатает строки, для которых нет перевода.

Запуск:  python tools/gen_plugin_i18n.py
"""
import ast
import glob
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLUG = ROOT / 'plugin'
CYR = re.compile('[А-Яа-яЁё]')
LANGS = ['ru', 'en', 'zh', 'ja', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'tr', 'ar']


def norm(s):
    return re.sub(r'\s+', ' ', s).strip()


def js_rows():
    src = (ROOT / 'i18n_data.js').read_text(encoding='utf-8')
    rows = []
    for m in re.finditer(r'I18N\.add\((\[.*?\])\);', src, re.S):
        rows += ast.literal_eval(m.group(1))   # JS-массив строк читается как литерал Python
    return rows


def tsv_rows():
    f = PLUG / 'i18n_plugin.tsv'
    rows = []
    for line in f.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        cells = [c.strip() for c in line.split(' | ')]
        rows.append(cells + [''] * (12 - len(cells)))
    return rows


def needed():
    keys = set()
    for f in glob.glob(str(PLUG / 'Source' / '*.*')):
        if f.endswith('I18nData.h'):
            continue
        for line in open(f, encoding='utf-8'):
            code = re.sub(r'//.*', '', line)
            for m in re.finditer(r'"((?:[^"\\]|\\.)*)"', code):
                s = m.group(1).replace('\\n', ' ')
                if CYR.search(s):
                    keys.add(norm(s))
    def walk(o):
        if isinstance(o, dict):
            for v in o.values(): walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
        elif isinstance(o, str) and CYR.search(o):
            keys.add(norm(o))
    walk(json.loads((PLUG / 'Resources' / 'fxdata.json').read_text(encoding='utf-8')))
    src = (ROOT / 'patches.js').read_text(encoding='utf-8')
    for p in json.loads(src[src.index('['):src.rindex(']') + 1]):
        keys.add(norm(p['name']))
    return keys


def cstr(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'


def main():
    table = {}
    for r in js_rows() + tsv_rows():   # дополнения плагина важнее общего словаря
        k = norm(r[0])
        if k and any(c for c in r[1:]):
            table[k] = [norm(c) for c in (r + [''] * 12)[:12]]
    need = needed()
    have = sorted(k for k in need if k in table)
    missing = sorted(k for k in need if k not in table)
    out = PLUG / 'Source' / 'I18nData.h'
    with open(out, 'w', encoding='utf-8', newline='\n') as w:
        w.write('// СОЗДАНО tools/gen_plugin_i18n.py — не править руками.\n')
        w.write('// Строка: русский, затем ' + ', '.join(LANGS[1:]) + '; пустой перевод = английский.\n#pragma once\n\n')
        w.write('namespace jl\n{\nstatic const char* const kI18nRows[][12] = {\n')
        for k in have:
            row = table[k]
            w.write('    { ' + ', '.join(cstr(c) for c in [k] + row[1:]) + ' },\n')
        w.write('};\n}\n')
    print('rows', len(have), 'missing', len(missing))
    for k in missing:
        print('  ', k)


if __name__ == '__main__':
    main()
