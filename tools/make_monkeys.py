"""Обезьяний дизайн: готовит фото из папки photo для кнопок звуков.

Ассоциативный ряд: чем ниже звук, тем крупнее и толще обезьяна.
  big   — крупные (горилла, орангутаны, мандрилы) → басы и саб-басы
  mid   — средние (шимпанзе, носачи, ринопитеки)  → клавиши, пэды, соло в середине
  small — мелкие (игрунки, детёныши, макаки)      → высокие звуки, 8-бит эффекты, колокольчики

Внутри группы звуки идут от низких к высоким, а фото — от самых крупных к мелким,
поэтому самый глубокий саб получает самую толстую обезьяну.

Запуск: python tools/make_monkeys.py
Пишет: img/monkeys/*.jpg, monkeys.js (для программ) и plugin/Resources/monkeys/* (для плагина).
Новое фото: положи его в photo и допиши имя файла в нужную группу ниже (от крупных к мелким).
"""
import json
import shutil
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'photo'

# фото: (имя файла, центр кадра x, y в долях, доля короткой стороны) — от самых крупных к мелким
BIG = [
    ('istockphoto-1047213762-612x612.jpg', .55, .5, 1),          # горилла
    ('images (5).jfif', .5, .3, 1),                              # толстый орангутан сидит
    ('images (6).jfif', .5, .45, 1),                              # орангутан-самец с щёками
    ('images (2).jfif', .55, .5, 1),                              # орангутан-самец
    ('images (3).jfif', .5, .35, 1),                              # рыжий орангутан
    ('images (1).jfif', .55, .45, 1),                             # орангутан на бревне
    ('images (4).jfif', .5, .45, 1),                              # орангутан сидит
    ('istockphoto-174994821-170667a.jpg', .5, .45, 1),            # орангутан, крупно
    ('images.jfif', .5, .45, 1),                                  # пожилой орангутан
    ('istockphoto-899747778-612x612.jpg', .5, .5, 1),             # смеющийся орангутан
    ('africa_animal_ape_baboon_botswana_dangerous_mammal_mandril-1067289.jpg!s2', .5, .35, 1),  # мандрил с канатом
    ('istockphoto-1223736525-612x612.jpg', .5, .4, 1),            # мандрил анфас
    ('images (7).jfif', .5, .4, 1),                               # мандрил, нос
    ('closeup-shot-lonely-mandrill-blurred_181624-7176.avif', .6, .5, 1),  # мандрил в темноте
    ('shot-drill-monkey-with-brown-eyes-pink-nose-looking-sky_181624-47564.avif', .5, .4, 1),  # дрил
]
MID = [
    ('1699227720_pofoto-club-p-martishkovie-29.jpg', .5, .5, 1),  # павиан
    ('vertical-closeup-chimpanzees-sitting-rock-sunny-day_181624-35708.avif', .55, .45, .9),  # шимпанзе на камне
    ('istockphoto-1347086252-612x612.jpg', .5, .5, 1),            # шимпанзе
    ('istockphoto-146861367-612x612.jpg', .5, .5, 1),             # смеющийся шимпанзе
    ('носач-nasalis-larvatus-467172045.webp', .5, .4, 1),         # носач
    ('istockphoto-629676126-612x612.jpg', .5, .4, 1),             # носач на ветке
    ('профи-ь-обезьяны-хоботка-борнео-73978100.webp', .5, .35, 1),  # носач, нос
    ('images (13).jfif', .5, .45, 1),                             # золотистый ринопитек
    ('images (10).jfif', .5, .5, 1),                              # ринопитек, губы
    ('images (11).jfif', .5, .5, 1),                              # ринопитек, губы
    ('Rhinopithecus-1.jpg', .5, .5, 1),                           # ринопитек скалится
    ('images (12).jfif', .62, .28, .8),                           # золотистый ринопитек на дереве
]
SMALL = [
    ('Macaca_nigra_self-portrait_large.jpg', .5, .3, 1),          # хохлатый макак (селфи)
    ('portrait-long-tailed-macaque_181624-34646.avif', .5, .35, 1),  # макак-крабоед
    ('orangutan-child-playing-tree_488145-1258.avif', .45, .45, .65),  # детёныш орангутана
    ('f6e05a37fe706a45a3adcb31c79e5130.jpg', .5, .35, 1),         # детёныш капуцина
    ('images (9).jfif', .5, .4, 1),                               # игрунка
    ('images (8).jfif', .6, .45, 1),                              # игрунка на ветке
]

# звуки по группам, от низких к высоким (id инструментов программы; k_* — пресеты плагина)
SOUNDS_BIG = ['sub_808', 'sub_clean', 'sw_subbass', 'sub_warm', 'reese', 'chip_boom', 'upright', 'sw_moog',
              'chip_tri', 'chip_gbbass', 'chip_sawbass', 'sw_octbass', 'sw_arpbass', 'sw_tom',
              'exp_drone', 'exp_whale', 'space_monster', 'space_engine']
SOUNDS_MID = ['strings', 'organ', 'piano', 'sw_choir', 'sw_space', 'sw_sunset', 'sw_juno', 'sw_gated', 'ep', 'sw_dxep',
              'guitar', 'clav', 'sw_brass', 'brass', 'sw_supersaw', 'chip_pad', 'chip_noise', 'sw_pluck',
              'lead', 'sw_lead', 'sw_drive', 'chip_sq', 'chip_p25', 'chip_p12', 'chip_vib', 'chip_flute',
              'exp_choir', 'exp_wind', 'exp_radio', 'exp_metal', 'exp_glitch', 'exp_scratch',
              'space_roar', 'space_pad', 'space_sweep', 'space_brass', 'space_hunter', 'space_creature', 'space_alarm']
SOUNDS_SMALL = ['vibes', 'sw_glass', 'sw_dxbell', 'chip_echo', 'chip_arpmaj', 'chip_arpmin', 'sw_laserarp', 'chip_arpoct',
                'chip_bell', 'chip_powerup', 'chip_jump', 'chip_coin', 'chip_laser',
                'exp_scalerun', 'exp_glass', 'exp_bubbles', 'exp_insects',
                'space_theremin', 'space_radar', 'space_beep', 'space_laser', 'space_stars']
PLUGIN_ALIAS = {'k_ep': 'ep', 'k_piano': 'piano', 'k_organ': 'organ', 'k_vibes': 'vibes', 'k_guitar': 'guitar',
                'k_clav': 'clav', 'k_strings': 'strings', 'k_upright': 'upright', 'bass': 'upright'}  # bass — «Контрабас» программы
TIER_NAME = {'big': 'крупная обезьяна — низкий звук', 'mid': 'средняя обезьяна — средний звук', 'small': 'мелкая обезьяна — высокий звук'}


def category(sid):
    """Вкладка инструмента в программе: синтвейв, 8-бит, саб и басы, джазовые."""
    if sid.startswith('sw_'):
        return 'wave'
    if sid.startswith('chip_'):
        return 'chip'
    if sid.startswith('exp_'):
        return 'exp'
    if sid.startswith('space_'):
        return 'space'
    if sid.startswith('sub_') or sid == 'reese':
        return 'bass'
    return 'jazz'


def crop(path, fx, fy, part, size):
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    w, h = im.size
    side = int(min(w, h) * part)
    cx, cy = int(w * fx), int(h * fy)
    x0 = max(0, min(w - side, cx - side // 2))
    y0 = max(0, min(h - side, cy - side // 2))
    return im.crop((x0, y0, x0 + side, y0 + side)).resize((size, size), Image.LANCZOS)


def main():
    out_web = ROOT / 'img' / 'monkeys'
    out_plug = ROOT / 'plugin' / 'Resources' / 'monkeys'
    for d in (out_web, out_plug):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)
    files = {}
    for tier, lst in (('big', BIG), ('mid', MID), ('small', SMALL)):
        files[tier] = []
        for i, (name, fx, fy, part) in enumerate(lst):
            fn = f'{tier}_{i + 1:02d}.jpg'
            img = crop(SRC / name, fx, fy, part, 320)
            img.save(out_web / fn, quality=82, optimize=True, progressive=True)
            img.resize((160, 160), Image.LANCZOS).save(out_plug / fn, quality=80, optimize=True)
            files[tier].append(fn)
    sounds = {}
    for tier, lst in (('big', SOUNDS_BIG), ('mid', SOUNDS_MID), ('small', SOUNDS_SMALL)):
        ph = files[tier]
        # фото раскладываются отдельно для каждой вкладки, чтобы рядом не стояли одинаковые обезьяны;
        # внутри вкладки звуки идут от низких к высоким, а фото — от крупных к мелким
        for cat in dict.fromkeys(map(category, lst)):
            ids = [sid for sid in lst if category(sid) == cat]
            n = len(ids)
            for i, sid in enumerate(ids):
                k = 0 if n == 1 else round(i * (len(ph) - 1) / (n - 1))
                sounds[sid] = {'tier': tier, 'img': ph[k]}
    sounds = {sid: sounds[sid] for sid in SOUNDS_BIG + SOUNDS_MID + SOUNDS_SMALL}  # порядок: от низких к высоким
    for k, v in PLUGIN_ALIAS.items():
        sounds[k] = sounds[v]
    data = {'tiers': TIER_NAME, 'files': files, 'sounds': sounds}
    (ROOT / 'monkeys.js').write_text('// создано tools/make_monkeys.py — какая обезьяна у какого звука\nwindow.MONKEYS = '
                                      + json.dumps(data, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
    (out_plug / 'monkeys.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    print({t: len(f) for t, f in files.items()}, 'звуков:', len(sounds))


if __name__ == '__main__':
    main()
