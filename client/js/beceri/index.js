// Savaş Sanatları: her beceri kendi dosyasında { key, sure, hareket, poz, efekt, ses } verir.
// hareket(t): gövde eğrisi (game.js MOVES.fn) · poz(t, r): kemikler · efekt(S, K): görüntü · ses(A): ses. Zamanlar saniyedir ve shared/skills.json'daki hits/bas/gecik ile aynıdır.
import dalga from './kizil_dalga.js';
import ates from './ates_seli.js';
import sutun from './cehennem_sutunlari.js';
import buz from './buz_kiyameti.js';
import zincir from './yildirim_zinciri.js';
import halka from './ruh_carki.js';
import sok from './yer_sarsan.js';
import gok from './goksel_yikim.js';
import ejder from './kizil_ejder.js';
import savur from './goge_savuran.js';
import { GOK } from './gok_muhafizi.js';
import { ALEV } from './alev_lordu.js';
import { AK } from './ak_ejder.js';
import { kilicIsik } from './kahraman.js';
import { kur } from './ortak.js';

export const SANAT = Object.fromEntries([dalga, ates, sutun, buz, zincir, halka, sok, gok, ejder, savur, ...GOK, ...ALEV, ...AK].map((b) => [b.key, b]));
export const sanatHareket = Object.fromEntries(Object.values(SANAT).map((b) => [b.key, { dur: b.sure, cast: 'sanat:' + b.key, fn: b.hareket }]));
let K = null;
export function sanatKur(api) { K = kur(api); const G = {}; K.paylasGeo = (ad, f) => G[ad] || (G[ad] = Object.assign(f(), { userData: { shared: true } })); }
export const sanatHazirla = () => { if (K) K.hazirla(); };
export function sanatOyna(sk, ctx) {   // true: beceri burada çizildi
  const b = SANAT[sk.key]; if (!b || !K) return false;
  const f = { x: ctx.from.x, z: ctx.from.z };   // başlangıç noktası sabit; yürürse yalnız takip eden parçalar gelir
  b.efekt({ sk, f, face: ctx.facing || 0, follow: ctx.caster ? ctx.caster.group.position : null, caster: ctx.caster || null, T: ctx.targets || [], lv: ctx.lv || 1 }, K); return true;
}
export const sanatIsik = (p, sn) => { if (K && sn > 1) kilicIsik(K, p, sn); };   // haritaya güçlendirmesi açıkken giren oyuncu
