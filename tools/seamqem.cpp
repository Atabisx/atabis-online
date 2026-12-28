// Dikiş korumalı sadeleştirme (kenar çökertme, karesel hata). Köşeler yeni yere taşınmaz, orijinal köşeler seçilir:
// UV, doku ve normaller birebir kalır; dikişte sadece dikiş boyunca çöker, böylece doku kaymaz ve yüzeyde delik açılmaz.
// Derleme: g++ -O3 -march=native -o seamqem seamqem.cpp ; girdi/çıktı ikili dosyalar (tools/meshypet.py kullanır).
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <queue>
#include <unordered_map>
#include <algorithm>
#include <cmath>
#include <array>
using namespace std;
typedef double D;
struct Q { D a[10] = {0}; void plane(D x, D y, D z, D d, D w) { D v[4] = {x, y, z, d}; int k = 0; for (int i = 0; i < 4; i++) for (int j = i; j < 4; j++) a[k++] += w * v[i] * v[j]; }
  void add(const Q &o) { for (int i = 0; i < 10; i++) a[i] += o.a[i]; }
  D ev(const D *p) const { D x = p[0], y = p[1], z = p[2]; return a[0]*x*x + 2*a[1]*x*y + 2*a[2]*x*z + 2*a[3]*x + a[4]*y*y + 2*a[5]*y*z + 2*a[6]*y + a[7]*z*z + 2*a[8]*z + a[9]; } };
struct H { float c; int u, v, su, sv; bool operator<(const H &o) const { return c > o.c; } };
int main(int ac, char **av) {   // girdi çıktı hedef [kilit: konum başına 1 bayt, 1 = yerinden silinmez, '-' yok] [gevşek: 1]
  // gevşek: sıkı geçiş tıkanınca dikişler de çöker; yüz kendi doku parçasındaki UV'sini korur (biraz esner, komşu parçaya taşmaz)
  FILE *f = fopen(av[1], "rb"); int nw, np, nf; if (fread(&nw, 4, 1, f) + fread(&np, 4, 1, f) + fread(&nf, 4, 1, f) != 3) return 1;
  vector<float> P(np * 3); vector<int> pid(nw), F(nf * 3);
  if (!fread(P.data(), 4, np * 3, f) || !fread(pid.data(), 4, nw, f) || !fread(F.data(), 4, nf * 3, f)) return 1; fclose(f);
  int target = atoi(av[3]); vector<char> lock(np, 0); if (ac > 4 && av[4][0] != '-') { FILE *k = fopen(av[4], "rb"); if (!k || !fread(lock.data(), 1, np, k)) return 1; fclose(k); }
  vector<vector<int>> vf(np); vector<char> dead(nf, 0), gone(np, 0); vector<int> st(np, 0); vector<Q> q(np);
  auto pos = [&](int p, D *o) { for (int k = 0; k < 3; k++) o[k] = P[p * 3 + k]; };
  auto nrm = [&](int a, int b, int c, D *n) { D A[3], B[3], C[3]; pos(a, A); pos(b, B); pos(c, C); D u[3], v[3]; for (int k = 0; k < 3; k++) { u[k] = B[k] - A[k]; v[k] = C[k] - A[k]; }
    n[0] = u[1]*v[2] - u[2]*v[1]; n[1] = u[2]*v[0] - u[0]*v[2]; n[2] = u[0]*v[1] - u[1]*v[0]; return sqrt(n[0]*n[0] + n[1]*n[1] + n[2]*n[2]); };
  int live = 0;
  for (int i = 0; i < nf; i++) { int a = pid[F[i*3]], b = pid[F[i*3+1]], c = pid[F[i*3+2]]; if (a == b || b == c || a == c) { dead[i] = 1; continue; } live++; vf[a].push_back(i); vf[b].push_back(i); vf[c].push_back(i); }
  unordered_map<long long, array<int, 4>> em; em.reserve(nf * 2);   // kenar: yüz sayısı, iki ucun dokusu, dikiş mi
  for (int i = 0; i < nf; i++) if (!dead[i]) { D n[3]; int p[3]; for (int k = 0; k < 3; k++) p[k] = pid[F[i*3+k]]; D l = nrm(p[0], p[1], p[2], n); if (l < 1e-20) continue; for (int k = 0; k < 3; k++) n[k] /= l;
    D A[3]; pos(p[0], A); D d = -(n[0]*A[0] + n[1]*A[1] + n[2]*A[2]); for (int k = 0; k < 3; k++) q[p[k]].plane(n[0], n[1], n[2], d, l * 0.5);
    for (int k = 0; k < 3; k++) { int w0 = F[i*3+k], w1 = F[i*3+(k+1)%3]; int a = pid[w0], b = pid[w1]; if (a > b) { swap(a, b); swap(w0, w1); } auto it = em.find((long long)a * np + b);
      if (it == em.end()) em[(long long)a * np + b] = {1, w0, w1, 0}; else { it->second[0]++; if (it->second[1] != w0 || it->second[2] != w1) it->second[3] = 1; } } }
  for (int i = 0; i < nf; i++) if (!dead[i]) { D n[3]; int p[3]; for (int k = 0; k < 3; k++) p[k] = pid[F[i*3+k]]; D l = nrm(p[0], p[1], p[2], n); if (l < 1e-20) continue; for (int k = 0; k < 3; k++) n[k] /= l;
    for (int k = 0; k < 3; k++) { int a = p[k], b = p[(k+1)%3]; auto &e = em[(long long)min(a, b) * np + max(a, b)]; if (e[0] == 2 && !e[3]) continue;
      D A[3], B[3]; pos(a, A); pos(b, B); D u[3], L = 0; for (int t = 0; t < 3; t++) { u[t] = B[t] - A[t]; L += u[t]*u[t]; } D m[3] = {u[1]*n[2] - u[2]*n[1], u[2]*n[0] - u[0]*n[2], u[0]*n[1] - u[1]*n[0]}; D ml = sqrt(m[0]*m[0] + m[1]*m[1] + m[2]*m[2]); if (ml < 1e-20) continue; for (auto &x : m) x /= ml;
      D d = -(m[0]*A[0] + m[1]*A[1] + m[2]*A[2]), w = L * (e[0] == 1 ? 3.0 : 0.25); q[a].plane(m[0], m[1], m[2], d, w); q[b].plane(m[0], m[1], m[2], d, w); } }
  em.clear();
  priority_queue<H> pq;
  auto push = [&](int u, int v) { if (lock[u]) return; Q t = q[u]; t.add(q[v]); D A[3]; pos(v, A); D B[3]; pos(u, B); D l = 0; for (int k = 0; k < 3; k++) l += (A[k]-B[k])*(A[k]-B[k]); pq.push({(float)(max(0.0, t.ev(A)) + 1e-9 * l), u, v, st[u], st[v]}); };
  auto nbr = [&](int u, vector<int> &o) { o.clear(); for (int i : vf[u]) if (!dead[i]) for (int k = 0; k < 3; k++) { int p = pid[F[i*3+k]]; if (p != u) o.push_back(p); } sort(o.begin(), o.end()); o.erase(unique(o.begin(), o.end()), o.end()); };
  vector<int> nu, nv, cm; for (int u = 0; u < np; u++) { nbr(u, nu); for (int v : nu) push(u, v); }
  float last = 0; vector<int> src(nw); for (int i = 0; i < nw; i++) src[i] = i;
  for (int pass = 0; pass < (ac > 5 ? 2 : 1); pass++) { bool relax = pass == 1;
  if (relax) { if (live <= target) break; for (int u = 0; u < np; u++) if (!gone[u]) { st[u]++; } for (int u = 0; u < np; u++) if (!gone[u]) { nbr(u, nu); for (int v : nu) push(u, v); } }
  while (live > target && !pq.empty()) {
    H h = pq.top(); if (!relax && ac > 5 && h.c > 1.5e-8) break; pq.pop(); int u = h.u, v = h.v; if (gone[u] || gone[v] || st[u] != h.su || st[v] != h.sv) continue;
    vector<pair<int,int>> mp; int shared = 0; bool ok = true;
    for (int i : vf[u]) if (!dead[i]) { int wu = -1, wv = -1; for (int k = 0; k < 3; k++) { int w = F[i*3+k]; if (pid[w] == u) wu = w; if (pid[w] == v) wv = w; } if (wv >= 0) { shared++; bool have = false; for (auto &m : mp) if (m.first == wu) { have = true; if (m.second != wv && !relax) ok = false; } if (!have) mp.push_back({wu, wv}); } }
    if (!ok || !shared) continue;
    nbr(u, nu); nbr(v, nv); cm.clear(); set_intersection(nu.begin(), nu.end(), nv.begin(), nv.end(), back_inserter(cm)); if ((int)cm.size() != shared) continue;
    if (shared == 1) {} else {   // açık kenardaki köşe içeri çökmesin
      bool border = false; for (int x : nu) { int c = 0; for (int i : vf[u]) if (!dead[i]) for (int k = 0; k < 3; k++) if (pid[F[i*3+k]] == x) c++; if (c == 1) { border = true; break; } } if (border) continue; }
    for (int i : vf[u]) if (!dead[i] && ok) { int p[3], g[3], wu = -1; bool sh = false; for (int k = 0; k < 3; k++) { p[k] = g[k] = pid[F[i*3+k]]; if (p[k] == u) { g[k] = v; wu = F[i*3+k]; } if (p[k] == v) sh = true; } if (sh) continue;
      bool have = false; for (auto &m : mp) if (m.first == wu) have = true; if (!have && !relax) { ok = false; break; }
      D a[3], b[3]; D la = nrm(p[0], p[1], p[2], a), lb = nrm(g[0], g[1], g[2], b); if (lb < 1e-16 || (la > 1e-16 && (a[0]*b[0] + a[1]*b[1] + a[2]*b[2]) < 0.25 * la * lb)) ok = false; }
    if (!ok) continue;
    if (relax) for (int i : vf[u]) if (!dead[i]) { bool sh = false; int wu = -1; for (int k = 0; k < 3; k++) { if (pid[F[i*3+k]] == v) sh = true; if (pid[F[i*3+k]] == u) wu = F[i*3+k]; } if (sh) continue;
      bool have = false; for (auto &m : mp) if (m.first == wu) have = true; if (!have) { pid.push_back(v); src.push_back(src[wu]); mp.push_back({wu, (int)pid.size() - 1}); } }
    for (int i : vf[u]) if (!dead[i]) { bool sh = false; for (int k = 0; k < 3; k++) if (pid[F[i*3+k]] == v) sh = true; if (sh) { dead[i] = 1; live--; continue; }
      for (int k = 0; k < 3; k++) if (pid[F[i*3+k]] == u) for (auto &m : mp) if (m.first == F[i*3+k]) { F[i*3+k] = m.second; break; } vf[v].push_back(i); }
    q[v].add(q[u]); gone[u] = 1; vf[u].clear(); vf[u].shrink_to_fit(); auto &L = vf[v]; L.erase(remove_if(L.begin(), L.end(), [&](int i) { return dead[i]; }), L.end()); st[v]++; last = h.c;
    nbr(v, nv); for (int x : nv) { push(v, x); push(x, v); }
    // komşuların kendi aralarındaki engeller de kalkmış olabilir
    for (int x : nv) { nbr(x, nu); for (int y : nu) if (y != v && binary_search(nv.begin(), nv.end(), y)) push(x, y); }
  } }
  f = fopen(av[2], "wb"); fwrite(&live, 4, 1, f); for (int i = 0; i < nf; i++) if (!dead[i]) fwrite(&F[i*3], 4, 3, f); if (ac > 5) { int m = pid.size(); fwrite(&m, 4, 1, f); fwrite(pid.data(), 4, m, f); fwrite(src.data(), 4, m, f); } fclose(f);
  printf("%d ucgen, son hata %g\n", live, last);
}
