// Köy tavukları: yalnızca görsel; sunucuda yok, hedeflenemez, vurulamaz.
import * as THREE from 'three';
import { buildMob } from './mobs.js';
import { attachMobModel } from './models.js';
import { groundH, blockedAt, colliders, circles } from '../world/map.js';

const CENTER = { x: 25, z: 25 }, RANGE = 13;
function free(x, z) {
  if (blockedAt(x, z)) return false;
  for (const c of circles) if (Math.hypot(x - c.x, z - c.z) < (c.r || 0) + 0.35) return false;
  for (const c of colliders) if (x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3) return false;
  return true;
}
export function spawnChickens(scene, n = 3) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const v = buildMob({ shape: 'frog', color: '#f4f1e8', scale: 1 }, null);
    attachMobModel(v, { style: { model: i === 1 ? 'horoz' : 'tavuk' }, scale: 1.3 });
    v.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    let x = CENTER.x, z = CENTER.z;
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * 6.28, r = 3 + Math.random() * 9, px = CENTER.x + Math.cos(a) * r, pz = CENTER.z + Math.sin(a) * r;
      if (free(px, pz)) { x = px; z = pz; break; }
    }
    v.root.position.set(x, groundH(x, z), z);
    scene.add(v.root);
    list.push({ v, x, z, tx: x, tz: z, wait: Math.random() * 3, moving: false, ry: Math.random() * 6.28, t: Math.random() * 10 });
  }
  return {
    list,
    update(t, dt) {
      for (const c of list) {
        c.t += dt;
        if (c.wait > 0) { c.wait -= dt; c.moving = false; }
        else {
          const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
          if (d < 0.2) { c.wait = 1.5 + Math.random() * 4; c.moving = false;
            for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 4, px = c.x + Math.cos(a) * r, pz = c.z + Math.sin(a) * r;
              if (Math.hypot(px - CENTER.x, pz - CENTER.z) < RANGE && free(px, pz)) { c.tx = px; c.tz = pz; break; } } }
          else {
            const sp = 1.1 * dt, nx = c.x + dx / d * sp, nz = c.z + dz / d * sp;
            if (free(nx, nz)) { c.x = nx; c.z = nz; c.moving = true; c.ry = Math.atan2(dx, dz); } else { c.tx = c.x; c.tz = c.z; c.wait = 0.5; }
          }
        }
        let da = c.ry - c.v.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
        c.v.root.rotation.y += da * Math.min(1, dt * 8);
        c.v.root.position.set(c.x, groundH(c.x, c.z), c.z);
        c.v.update(t + c.t, c.moving, 0, dt);
      }
    },
    dispose() { for (const c of list) scene.remove(c.v.root); },
  };
}
