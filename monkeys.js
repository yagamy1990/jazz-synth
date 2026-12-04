// создано tools/make_monkeys.py — какая обезьяна у какого звука
window.MONKEYS = {
 "tiers": {
  "big": "крупная обезьяна — низкий звук",
  "mid": "средняя обезьяна — средний звук",
  "small": "мелкая обезьяна — высокий звук"
 },
 "files": {
  "big": [
   "big_01.jpg",
   "big_02.jpg",
   "big_03.jpg",
   "big_04.jpg",
   "big_05.jpg",
   "big_06.jpg",
   "big_07.jpg",
   "big_08.jpg",
   "big_09.jpg",
   "big_10.jpg",
   "big_11.jpg",
   "big_12.jpg",
   "big_13.jpg",
   "big_14.jpg",
   "big_15.jpg"
  ],
  "mid": [
   "mid_01.jpg",
   "mid_02.jpg",
   "mid_03.jpg",
   "mid_04.jpg",
   "mid_05.jpg",
   "mid_06.jpg",
   "mid_07.jpg",
   "mid_08.jpg",
   "mid_09.jpg",
   "mid_10.jpg",
   "mid_11.jpg",
   "mid_12.jpg"
  ],
  "small": [
   "small_01.jpg",
   "small_02.jpg",
   "small_03.jpg",
   "small_04.jpg",
   "small_05.jpg",
   "small_06.jpg"
  ]
 },
 "sounds": {
  "sub_808": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "sub_clean": {
   "tier": "big",
   "img": "big_06.jpg"
  },
  "sw_subbass": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "sub_warm": {
   "tier": "big",
   "img": "big_10.jpg"
  },
  "reese": {
   "tier": "big",
   "img": "big_15.jpg"
  },
  "chip_boom": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "upright": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "sw_moog": {
   "tier": "big",
   "img": "big_05.jpg"
  },
  "chip_tri": {
   "tier": "big",
   "img": "big_06.jpg"
  },
  "chip_gbbass": {
   "tier": "big",
   "img": "big_10.jpg"
  },
  "chip_sawbass": {
   "tier": "big",
   "img": "big_15.jpg"
  },
  "sw_octbass": {
   "tier": "big",
   "img": "big_08.jpg"
  },
  "sw_arpbass": {
   "tier": "big",
   "img": "big_11.jpg"
  },
  "sw_tom": {
   "tier": "big",
   "img": "big_15.jpg"
  },
  "exp_drone": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "exp_whale": {
   "tier": "big",
   "img": "big_15.jpg"
  },
  "space_monster": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "space_engine": {
   "tier": "big",
   "img": "big_15.jpg"
  },
  "strings": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "organ": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "piano": {
   "tier": "mid",
   "img": "mid_04.jpg"
  },
  "sw_choir": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "sw_space": {
   "tier": "mid",
   "img": "mid_02.jpg"
  },
  "sw_sunset": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "sw_juno": {
   "tier": "mid",
   "img": "mid_04.jpg"
  },
  "sw_gated": {
   "tier": "mid",
   "img": "mid_05.jpg"
  },
  "ep": {
   "tier": "mid",
   "img": "mid_06.jpg"
  },
  "sw_dxep": {
   "tier": "mid",
   "img": "mid_07.jpg"
  },
  "guitar": {
   "tier": "mid",
   "img": "mid_07.jpg"
  },
  "clav": {
   "tier": "mid",
   "img": "mid_09.jpg"
  },
  "sw_brass": {
   "tier": "mid",
   "img": "mid_08.jpg"
  },
  "brass": {
   "tier": "mid",
   "img": "mid_10.jpg"
  },
  "sw_supersaw": {
   "tier": "mid",
   "img": "mid_09.jpg"
  },
  "chip_pad": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "chip_noise": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "sw_pluck": {
   "tier": "mid",
   "img": "mid_10.jpg"
  },
  "lead": {
   "tier": "mid",
   "img": "mid_12.jpg"
  },
  "sw_lead": {
   "tier": "mid",
   "img": "mid_11.jpg"
  },
  "sw_drive": {
   "tier": "mid",
   "img": "mid_12.jpg"
  },
  "chip_sq": {
   "tier": "mid",
   "img": "mid_05.jpg"
  },
  "chip_p25": {
   "tier": "mid",
   "img": "mid_07.jpg"
  },
  "chip_p12": {
   "tier": "mid",
   "img": "mid_08.jpg"
  },
  "chip_vib": {
   "tier": "mid",
   "img": "mid_10.jpg"
  },
  "chip_flute": {
   "tier": "mid",
   "img": "mid_12.jpg"
  },
  "exp_choir": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "exp_wind": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "exp_radio": {
   "tier": "mid",
   "img": "mid_05.jpg"
  },
  "exp_metal": {
   "tier": "mid",
   "img": "mid_08.jpg"
  },
  "exp_glitch": {
   "tier": "mid",
   "img": "mid_10.jpg"
  },
  "exp_scratch": {
   "tier": "mid",
   "img": "mid_12.jpg"
  },
  "space_roar": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "space_pad": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "space_sweep": {
   "tier": "mid",
   "img": "mid_05.jpg"
  },
  "space_brass": {
   "tier": "mid",
   "img": "mid_07.jpg"
  },
  "space_hunter": {
   "tier": "mid",
   "img": "mid_08.jpg"
  },
  "space_creature": {
   "tier": "mid",
   "img": "mid_10.jpg"
  },
  "space_alarm": {
   "tier": "mid",
   "img": "mid_12.jpg"
  },
  "vibes": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "sw_glass": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "sw_dxbell": {
   "tier": "small",
   "img": "small_03.jpg"
  },
  "chip_echo": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "chip_arpmaj": {
   "tier": "small",
   "img": "small_02.jpg"
  },
  "chip_arpmin": {
   "tier": "small",
   "img": "small_02.jpg"
  },
  "sw_laserarp": {
   "tier": "small",
   "img": "small_06.jpg"
  },
  "chip_arpoct": {
   "tier": "small",
   "img": "small_03.jpg"
  },
  "chip_bell": {
   "tier": "small",
   "img": "small_03.jpg"
  },
  "chip_powerup": {
   "tier": "small",
   "img": "small_04.jpg"
  },
  "chip_jump": {
   "tier": "small",
   "img": "small_05.jpg"
  },
  "chip_coin": {
   "tier": "small",
   "img": "small_05.jpg"
  },
  "chip_laser": {
   "tier": "small",
   "img": "small_06.jpg"
  },
  "exp_scalerun": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "exp_glass": {
   "tier": "small",
   "img": "small_03.jpg"
  },
  "exp_bubbles": {
   "tier": "small",
   "img": "small_04.jpg"
  },
  "exp_insects": {
   "tier": "small",
   "img": "small_06.jpg"
  },
  "space_theremin": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "space_radar": {
   "tier": "small",
   "img": "small_02.jpg"
  },
  "space_beep": {
   "tier": "small",
   "img": "small_03.jpg"
  },
  "space_laser": {
   "tier": "small",
   "img": "small_05.jpg"
  },
  "space_stars": {
   "tier": "small",
   "img": "small_06.jpg"
  },
  "k_ep": {
   "tier": "mid",
   "img": "mid_06.jpg"
  },
  "k_piano": {
   "tier": "mid",
   "img": "mid_04.jpg"
  },
  "k_organ": {
   "tier": "mid",
   "img": "mid_03.jpg"
  },
  "k_vibes": {
   "tier": "small",
   "img": "small_01.jpg"
  },
  "k_guitar": {
   "tier": "mid",
   "img": "mid_07.jpg"
  },
  "k_clav": {
   "tier": "mid",
   "img": "mid_09.jpg"
  },
  "k_strings": {
   "tier": "mid",
   "img": "mid_01.jpg"
  },
  "k_upright": {
   "tier": "big",
   "img": "big_01.jpg"
  },
  "bass": {
   "tier": "big",
   "img": "big_01.jpg"
  }
 }
};
