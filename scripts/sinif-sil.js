// Kaldırılan sınıfların (Suikastçı, Ejder Fatihi, Solgun Elf) karakterlerini siler. Sunucuda, proje klasöründe:
//   node scripts/sinif-sil.js           -> sadece listeler (hiçbir şey silmez)
//   node scripts/sinif-sil.js --evet    -> listelenen karakterleri SİLER (geri alınamaz; önce: bash scripts/backup.sh)
// GM karakterleri (.env GM_NAMES) asla silinmez. Aynı hesabın başka sınıftaki karakterlerine dokunulmaz.
const config = require('../server/config');
const db = require('../server/db');
const CLASSES = ['ninja', 'okcu', 'elf'];
(async () => {
  try {
    const gm = (config.gmNames || []).map((n) => n.toLowerCase());
    const r = await db.query(`SELECT c.id, c.name, c.class, c.level, a.username FROM characters c JOIN accounts a ON a.id = c.account_id
      WHERE c.class = ANY($1) ORDER BY c.class, c.level DESC`, [CLASSES]);
    const rows = r.rows.filter((c) => !gm.includes(c.name.toLowerCase()));
    const skipped = r.rows.length - rows.length;
    for (const c of rows) console.log(`  ${c.class.padEnd(5)} Sv.${String(c.level).padStart(3)}  ${c.name}  (hesap: ${c.username})`);
    console.log(`${rows.length} karakter bulundu${skipped ? `, ${skipped} GM karakteri atlandı` : ''}.`);
    if (!rows.length) return process.exit(0);
    if (process.argv.includes('--evet')) {
      const d = await db.query('DELETE FROM characters WHERE id = ANY($1)', [rows.map((c) => c.id)]);
      console.log(`SİLİNDİ: ${d.rowCount} karakter.`);
    } else console.log('Hiçbir şey silinmedi. Silmek için: node scripts/sinif-sil.js --evet');
    process.exit(0);
  } catch (e) { console.error('HATA:', e.message); process.exit(1); }
})();
