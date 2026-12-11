"""Сборка настольной программы Jazz Lesson для Windows и macOS (Catalina 10.15 и новее).

Используется Electron 32.3.3 — последняя версия, которая ещё поддерживает macOS 10.15.
Готовые архивы Electron лежат в desktop/cache (скачаны с github.com/electron/electron,
контрольные суммы сверяются с SHASUMS256.txt того же релиза).

Mac-архив собирается без распаковки: записи zip копируются как есть, поэтому
символические ссылки внутри фреймворков сохраняются (иначе программа на Mac не запустится).

Две программы из одних веб-файлов:
  lesson — «Jazz Lesson», тренажёр с уроками (index.html)
  synth  — «Jazz Synth», отдельный синтезатор без уроков (synth.html)

Запуск:  python desktop/build.py                       — тренажёр, Windows и Mac
         python desktop/build.py win|mac               — только одну платформу
         python desktop/build.py synth mac             — синтезатор для Mac
         python desktop/build.py synth win --test      — синтезатор для Windows + самопроверка
"""
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DESK = ROOT / 'desktop'
CACHE = DESK / 'cache'
DIST = ROOT / 'dist'
VER = '32.3.3'
PRODUCTS = {
    'lesson': dict(app='Jazz Lesson', slug='JazzLesson', bundle='com.jazzlesson.app', entry='index.html', name='jazz-lesson',
                   version=json.loads((DESK / 'package.json').read_text(encoding='utf-8'))['version'],
                   about='джазовая импровизация на MIDI-клавиатуре',
                   web=['index.html', 'style.css', 'app.js', 'i18n.js', 'i18n_data.js', 'lessons.js', 'lessons_en.js', 'patches.js', 'monkeys.js', 'img/monkeys/*.jpg']),
    'synth': dict(app='Jazz Synth', slug='JazzSynth', bundle='com.jazzlesson.synth', entry='synth.html', name='jazz-synth',
                  version='1.5.2',
                  about='синтезатор: саб-басы, 8-бит, синтвейв, джаз; эффекты и автомастеринг',
                  web=['synth.html', 'style.css', 'app.js', 'i18n.js', 'i18n_data.js', 'lessons.js', 'lessons_en.js', 'patches.js', 'monkeys.js', 'img/monkeys/*.jpg']),
}
PROD = PRODUCTS['synth' if 'synth' in sys.argv[1:] else 'lesson']
APP = PROD['app']
APP_VERSION = PROD['version']
WEB = PROD['web']
SLUG = PROD['slug']
INSTALL_NAME = 'Install-' + APP.replace(' ', '-') + '.command'

README_WIN = """{app} {ver} — {about} (Windows 10/11)

КАК ЗАПУСТИТЬ
1. Распакуй архив в любую папку (например, «Документы»). Запускать прямо из архива нельзя.
2. Открой папку «{app}» и дважды щёлкни «{app}.exe».
3. Если Windows покажет «Система Windows защитила ваш компьютер» — нажми
   «Подробнее» → «Выполнить в любом случае». Так бывает с любой программой без
   платной цифровой подписи.
4. Подключи MIDI-клавиатуру по USB — её имя появится вверху слева.

Удобно: правый клик по «{app}.exe» → «Отправить» → «Рабочий стол (создать ярлык)».
Настройки сохраняются автоматически.
"""

README_MAC = """{app} {ver} — {about} (macOS 10.15 Catalina и новее)

КАК УСТАНОВИТЬ (один раз)
1. Дважды щёлкни скачанный zip — появится папка с программой.
2. Сделай ПРАВЫЙ клик (или Control+клик) по файлу «{install}»
   → «Открыть» → в окне предупреждения снова «Открыть».
   Скрипт скопирует программу в «Программы» (Applications), снимет пометку
   «скачано из интернета» и запустит её.
3. Дальше запускай «{app}» из Launchpad или папки «Программы».

ЕСЛИ НАПИСАНО «ПРОГРАММА ПОВРЕЖДЕНА» или «не удаётся открыть»
Открой «Терминал» (Программы → Утилиты) и выполни:
    xattr -cr "/Applications/{app}.app"
Программа не повреждена: у неё просто нет платной подписи Apple.

MIDI-клавиатура: подключи по USB, её имя появится вверху слева.
Работает на Mac с Intel и с Apple Silicon (M1/M2… через Rosetta 2).
"""

INSTALL_COMMAND = """#!/bin/bash
# Установка {app}: копирует программу в /Applications и снимает карантин.
cd "$(dirname "$0")" || exit 1
APP="{app}.app"
if [ ! -d "$APP" ]; then echo "Не найден $APP рядом со скриптом"; read -n 1; exit 1; fi
TARGET="/Applications/$APP"
if ditto "$APP" "$TARGET.new" 2>/dev/null; then
  rm -rf "$TARGET" && mv "$TARGET.new" "$TARGET"
else
  echo "Нет прав на /Applications — запускаю из текущей папки."
  TARGET="$PWD/$APP"
fi
xattr -cr "$TARGET"
open "$TARGET"
echo "Готово! {app} установлен: $TARGET"
"""


def check_sha(name):
    want = None
    for line in (CACHE / 'SHASUMS256.txt').read_text().splitlines():
        h, f = line.split(' ', 1)
        if f.lstrip('*') == name:
            want = h
    got = hashlib.sha256((CACHE / name).read_bytes()).hexdigest()
    if want != got:
        sys.exit(f'Контрольная сумма {name} не совпадает: {got} != {want}')
    return CACHE / name


def app_files():
    """Файлы, которые кладутся в resources/app."""
    pkg = json.loads((DESK / 'package.json').read_text(encoding='utf-8'))
    pkg.update(name=PROD['name'], productName=APP, version=APP_VERSION, jlEntry=PROD['entry'], description=PROD['about'])
    yield 'package.json', json.dumps(pkg, ensure_ascii=False, indent=2).encode('utf-8')
    yield 'main.js', (DESK / 'main.js').read_bytes()
    for f in WEB:
        if '*' in f:  # папка с картинками, например фото обезьян для дизайна «Обезьяны»
            found = sorted(ROOT.glob(f))
            assert found, f'нет файлов {f}: запусти python tools/make_monkeys.py'
            for p in found:
                yield 'web/' + p.relative_to(ROOT).as_posix(), p.read_bytes()
        else:
            yield 'web/' + f, (ROOT / f).read_bytes()
    if (ROOT / 'lame.min.js').exists():  # MP3-кодировщик lamejs (LGPL) — если файл положен рядом
        yield 'web/lame.min.js', (ROOT / 'lame.min.js').read_bytes()
        yield 'web/lame.LICENSE.txt', (ROOT / 'lame.LICENSE.txt').read_bytes()


def zip_dir(folder, zip_path):
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in sorted(folder.rglob('*')):
            if p.is_file():
                z.write(p, p.relative_to(folder.parent).as_posix())


def build_win():
    src = check_sha(f'electron-v{VER}-win32-x64.zip')
    out = DIST / f'{SLUG}-Windows-{APP_VERSION}'
    if out.exists():
        shutil.rmtree(out)
    appdir = out / APP
    with zipfile.ZipFile(src) as z:
        z.extractall(appdir)
    (appdir / 'electron.exe').rename(appdir / f'{APP}.exe')
    (appdir / 'resources' / 'default_app.asar').unlink(missing_ok=True)
    for rel, data in app_files():
        p = appdir / 'resources' / 'app' / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
    (out / 'README-Windows.txt').write_text(README_WIN.format(ver=APP_VERSION, app=APP, about=PROD['about']), encoding='utf-8-sig')
    zip_path = DIST / f'{SLUG}-{APP_VERSION}-Windows-x64.zip'
    zip_path.unlink(missing_ok=True)
    zip_dir(appdir, zip_path)
    with zipfile.ZipFile(zip_path, 'a', zipfile.ZIP_DEFLATED) as z:
        z.write(out / 'README-Windows.txt', 'README-Windows.txt')
    print('Windows:', zip_path, f'{zip_path.stat().st_size / 1e6:.0f} МБ')
    return appdir


def build_mac():
    src = check_sha(f'electron-v{VER}-darwin-x64.zip')
    zip_path = DIST / f'{SLUG}-{APP_VERSION}-Mac-Catalina.zip'
    zip_path.unlink(missing_ok=True)
    old, new = 'Electron.app/', f'{APP}.app/'
    links = 0
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zout:
        for info in zin.infolist():
            name = info.filename
            data = zin.read(info)
            if name.startswith(old):
                rest = name[len(old):]
                if rest == 'Contents/Resources/default_app.asar':
                    continue
                if rest == 'Contents/Info.plist':
                    pl = plistlib.loads(data)
                    pl.update({
                        'CFBundleName': APP, 'CFBundleDisplayName': APP,
                        'CFBundleIdentifier': PROD['bundle'],
                        'CFBundleShortVersionString': APP_VERSION, 'CFBundleVersion': APP_VERSION,
                        'LSApplicationCategoryType': 'public.app-category.music',
                        'LSMinimumSystemVersion': '10.15',
                    })
                    data = plistlib.dumps(pl, fmt=plistlib.FMT_XML)
                newname = new + rest
            else:  # LICENSE, LICENSES.chromium.html, version
                newname = 'licenses/' + name
            ni = zipfile.ZipInfo(newname, date_time=info.date_time)
            ni.external_attr = info.external_attr
            ni.create_system = 3
            ni.compress_type = zipfile.ZIP_DEFLATED
            if (info.external_attr >> 16) & 0o170000 == 0o120000:
                links += 1
            zout.writestr(ni, data)

        def add(name, data, mode=0o644):
            ni = zipfile.ZipInfo(name, date_time=time.localtime()[:6])
            ni.external_attr = (0o100000 | mode) << 16
            ni.create_system = 3
            ni.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(ni, data)

        for rel, data in app_files():
            add(f'{new}Contents/Resources/app/{rel}', data)
        add(INSTALL_NAME, INSTALL_COMMAND.replace('{app}', APP).encode('utf-8'), 0o755)
        add('README-Mac.txt', README_MAC.format(ver=APP_VERSION, app=APP, about=PROD['about'], install=INSTALL_NAME).encode('utf-8'))
    print('Mac:', zip_path, f'{zip_path.stat().st_size / 1e6:.0f} МБ, символических ссылок сохранено: {links}')
    return zip_path


def selftest_win(appdir):
    out = Path(tempfile.gettempdir()) / f'{SLUG}_selftest.json'
    out.unlink(missing_ok=True)
    env = dict(os.environ, JAZZ_SELFTEST=str(out))
    subprocess.run([str(appdir / f'{APP}.exe')], env=env, timeout=90)
    print('Самопроверка Windows:', out.read_text(encoding='utf-8') if out.exists() else 'нет результата')


if __name__ == '__main__':
    DIST.mkdir(exist_ok=True)
    what = sys.argv[1:]
    if 'win' not in what and 'mac' not in what:
        what += ['win', 'mac']
    if 'win' in what:
        d = build_win()
        if '--test' in what or len(sys.argv) == 1 or sys.argv[1:] == ['synth']:
            selftest_win(d)
    if 'mac' in what:
        build_mac()
