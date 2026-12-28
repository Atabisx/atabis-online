// Dokulu harita modelinden yürünecek zemini çıkarır: her hücrede bütün yatay yüzeyler (katmanlar) bulunur, başlangıç noktasından
// adım yüksekliği ve baş üstü boşluğuna bakarak yayılır. Böylece ağaç tacının, tabelanın ve kapı kemerinin altından geçilir,
// merdivenden tepeye çıkılır, evin içine/çatısına girilmez. Kullanım: tools/mapmeshy.py çağırır.
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <queue>
#include <algorithm>
#include <cmath>
using namespace std;
int main(int c, char **v) {   // girdi çıktı nx nz x0 z0 cell seedx seedz step clear [köprü: x0 z0 y0 x1 z1 y1 en ...]
  FILE *f = fopen(v[1], "rb"); int n; if (!f || !fread(&n, 4, 1, f)) return 1; vector<float> P(n * 9); if (!fread(P.data(), 4, n * 9, f)) return 1; fclose(f);
  int nx = atoi(v[3]), nz = atoi(v[4]); float x0 = atof(v[5]), z0 = atof(v[6]), h = atof(v[7]), sx = atof(v[8]), sz = atof(v[9]), step = atof(v[10]), clr = atof(v[11]);
  struct S { float y; bool flat; }; vector<vector<S>> L(nx * nz);
  for (int t = 0; t < n; t++) { float *a = &P[t*9], *b = a + 3, *d = a + 6; float e1[3], e2[3]; for (int k = 0; k < 3; k++) { e1[k] = b[k]-a[k]; e2[k] = d[k]-a[k]; }
    float ny = e1[2]*e2[0]-e1[0]*e2[2], qx = e1[1]*e2[2]-e1[2]*e2[1], qz = e1[0]*e2[1]-e1[1]*e2[0], l = sqrt(qx*qx+ny*ny+qz*qz); if (l < 1e-12 || fabs(ny) < 1e-12) continue;
    bool flat = ny / l > 0.55;
    int i0 = max(0, (int)ceil((min({a[0],b[0],d[0]})-x0)/h-0.5)), i1 = min(nx-1, (int)floor((max({a[0],b[0],d[0]})-x0)/h-0.5)), j0 = max(0, (int)ceil((min({a[2],b[2],d[2]})-z0)/h-0.5)), j1 = min(nz-1, (int)floor((max({a[2],b[2],d[2]})-z0)/h-0.5));
    for (int i = i0; i <= i1; i++) for (int j = j0; j <= j1; j++) { float x = x0+(i+.5f)*h-a[0], z = z0+(j+.5f)*h-a[2]; float u = (z*e2[0]-x*e2[2])/ny, w = (x*e1[2]-z*e1[0])/ny; if (u < -1e-4 || w < -1e-4 || u+w > 1.0001) continue; L[i*nz+j].push_back({a[1]+u*e1[1]+w*e2[1], flat}); } }
  vector<vector<float>> G(nx * nz);
  for (int k = 0; k < nx*nz; k++) { auto &q = L[k]; sort(q.begin(), q.end(), [](const S &a, const S &b) { return a.y < b.y; }); for (size_t i = 0; i < q.size(); i++) { if (!q[i].flat) continue; size_t m = i + 1; while (m < q.size() && q[m].y - q[i].y < 0.25) m++; if (m < q.size() && q[m].y - q[i].y < clr) continue; G[k].push_back(q[i].y); } }
  for (int b = 12; b + 6 < c; b += 7) { float q[7]; for (int k = 0; k < 7; k++) q[k] = atof(v[b+k]); float dx = q[3]-q[0], dz = q[4]-q[1], l = sqrt(dx*dx+dz*dz);   // köprü: modeldeki korkuluğun kapattığı geçişi açar
    for (int i = 0; i < nx; i++) for (int j = 0; j < nz; j++) { float x = x0+(i+.5f)*h-q[0], z = z0+(j+.5f)*h-q[1], t = (x*dx+z*dz)/(l*l), s = fabs(x*dz-z*dx)/l; if (t >= 0 && t <= 1 && s <= q[6]/2) G[i*nz+j].assign(1, q[2]+(q[5]-q[2])*t); } }
  vector<float> R(nx * nz, NAN); queue<int> Q; int si = (sx-x0)/h, sj = (sz-z0)/h, s = si*nz+sj; if (G[s].empty()) { printf("tohum bos\n"); return 2; } R[s] = G[s][0]; Q.push(s);
  int cnt = 0; while (!Q.empty()) { int k = Q.front(); Q.pop(); cnt++; int i = k / nz, j = k % nz; for (int di = -1; di <= 1; di++) for (int dj = -1; dj <= 1; dj++) { if (abs(di)+abs(dj) != 1) continue; int a = i+di, b = j+dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; int m = a*nz+b; if (!isnan(R[m])) continue; float best = NAN; for (float y : G[m]) if (fabs(y-R[k]) <= step && (isnan(best) || fabs(y-R[k]) < fabs(best-R[k]))) best = y; if (!isnan(best)) { R[m] = best; Q.push(m); } } }
  f = fopen(v[2], "wb"); fwrite(R.data(), 4, nx*nz, f); fclose(f); printf("yurunebilir hucre %d / %d\n", cnt, nx*nz);
}
