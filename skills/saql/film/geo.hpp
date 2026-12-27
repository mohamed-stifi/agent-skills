#pragma once
// Procedural geometry for films. C++17, standard library only.
// Every builder returns a triangle Mesh in local units. Outward faces are counter-clockwise.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <map>
#include <utility>
#include <vector>
namespace film {
constexpr float PI = 3.14159265358979f, TAU = 2 * PI;

struct V3 {
    float x = 0, y = 0, z = 0;
    V3 operator+(V3 b) const { return {x + b.x, y + b.y, z + b.z}; }
    V3 operator-(V3 b) const { return {x - b.x, y - b.y, z - b.z}; }
    V3 operator-() const { return {-x, -y, -z}; }
    V3 operator*(float k) const { return {x * k, y * k, z * k}; }
    V3 operator*(V3 b) const { return {x * b.x, y * b.y, z * b.z}; }
    V3 operator/(float k) const { return *this * (1 / k); }
    V3& operator+=(V3 b) { return *this = *this + b; }
    V3& operator*=(V3 b) { return *this = *this * b; }
    float operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
};
inline V3 operator*(float k, V3 v) { return v * k; }
inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float length(V3 a) { return std::sqrt(dot(a, a)); }
inline V3 norm(V3 a) { float l = length(a); return l > 1e-20f ? a / l : V3{0, 0, 1}; }
inline V3 lerp(V3 a, V3 b, float t) { return a + (b - a) * t; }
inline float lerp(float a, float b, float t) { return a + (b - a) * t; }
inline float clampf(float x, float a = 0, float b = 1) { return x < a ? a : x > b ? b : x; }
inline V3 vmin(V3 a, V3 b) { return {std::min(a.x, b.x), std::min(a.y, b.y), std::min(a.z, b.z)}; }
inline V3 vmax(V3 a, V3 b) { return {std::max(a.x, b.x), std::max(a.y, b.y), std::max(a.z, b.z)}; }
inline float maxc(V3 a) { return std::max(a.x, std::max(a.y, a.z)); }
inline float lum(V3 c) { return .2126f * c.x + .7152f * c.y + .0722f * c.z; }
// 0xRRGGBB in sRGB to linear light.
inline V3 hex(unsigned c) {
    auto f = [](unsigned v) { float x = (v & 255) / 255.f; return x <= .04045f ? x / 12.92f : std::pow((x + .055f) / 1.055f, 2.4f); };
    return {f(c >> 16), f(c >> 8), f(c)};
}

// Affine transform: columns x, y, z and origin o.
struct M34 {
    V3 x{1, 0, 0}, y{0, 1, 0}, z{0, 0, 1}, o{0, 0, 0};
    V3 vec(V3 v) const { return x * v.x + y * v.y + z * v.z; }
    V3 pt(V3 v) const { return vec(v) + o; }
    M34 operator*(const M34& b) const { return {vec(b.x), vec(b.y), vec(b.z), pt(b.o)}; }
};
inline M34 move(V3 p) { M34 m; m.o = p; return m; }
inline M34 scale(float s) { M34 m; m.x.x = m.y.y = m.z.z = s; return m; }
inline M34 rot(V3 axis, float a) {
    axis = norm(axis);
    float c = std::cos(a), s = std::sin(a);
    auto r = [&](V3 v) { return v * c + cross(axis, v) * s + axis * (dot(axis, v) * (1 - c)); };
    return {r({1, 0, 0}), r({0, 1, 0}), r({0, 0, 1}), {}};
}
inline M34 rotX(float a) { return rot({1, 0, 0}, a); }
inline M34 rotY(float a) { return rot({0, 1, 0}, a); }
inline M34 rotZ(float a) { return rot({0, 0, 1}, a); }
inline M34 inverse(const M34& m) {
    V3 a = cross(m.y, m.z), b = cross(m.z, m.x), c = cross(m.x, m.y);
    float d = dot(m.x, a);
    if (std::fabs(d) < 1e-20f) { std::fprintf(stderr, "Singular transform (zero scale?)\n"); std::exit(2); }
    a = a / d; b = b / d; c = c / d;
    M34 r{{a.x, b.x, c.x}, {a.y, b.y, c.y}, {a.z, b.z, c.z}, {}};
    r.o = -r.vec(m.o);
    return r;
}

struct Tri { V3 a, b, c, na, nb, nc; };
struct Mesh {
    std::vector<Tri> t;
    void add(const Mesh& m) { t.insert(t.end(), m.t.begin(), m.t.end()); }
    void add(const Mesh& m, const M34& x) {   // rigid or uniform scale only
        for (Tri q : m.t) {
            q.a = x.pt(q.a); q.b = x.pt(q.b); q.c = x.pt(q.c);
            q.na = norm(x.vec(q.na)); q.nb = norm(x.vec(q.nb)); q.nc = norm(x.vec(q.nc));
            t.push_back(q);
        }
    }
    void tri(V3 a, V3 b, V3 c, V3 na, V3 nb, V3 nc) {
        auto same = [](V3 p, V3 q) { return p.x == q.x && p.y == q.y && p.z == q.z; };   // fans collapse to a point on the axis
        if (!same(a, b) && !same(b, c) && !same(c, a) && length(cross(b - a, c - a)) > 1e-12f) t.push_back({a, b, c, na, nb, nc});
    }
    void quad(V3 a, V3 b, V3 c, V3 d, V3 na, V3 nb, V3 nc, V3 nd) { tri(a, b, c, na, nb, nc); tri(a, c, d, na, nc, nd); }
};

// Same surface contract as saql::Scene::patch: P(u,v) on [0,1]^2, normal = dP/du x dP/dv.
template <class F> Mesh patch(int nu, int nv, F P) {
    const float h = 1e-3f;
    std::vector<V3> p((nu + 1) * (nv + 1)), n(p.size());
    for (int j = 0; j <= nv; j++) for (int i = 0; i <= nu; i++) {
        float u = float(i) / nu, v = float(j) / nv;
        V3 du = P(std::min(1.f, u + h), v) - P(std::max(0.f, u - h), v);
        V3 dv = P(u, std::min(1.f, v + h)) - P(u, std::max(0.f, v - h));
        p[j * (nu + 1) + i] = P(u, v); n[j * (nu + 1) + i] = norm(cross(du, dv));
    }
    Mesh m;
    for (int j = 0; j < nv; j++) for (int i = 0; i < nu; i++) {
        int a = j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = c - 1;
        m.quad(p[a], p[b], p[c], p[d], n[a], n[b], n[c], n[d]);
    }
    return m;
}

struct P2 { float x, y; };
inline P2 operator+(P2 a, P2 b) { return {a.x + b.x, a.y + b.y}; }
inline P2 operator-(P2 a, P2 b) { return {a.x - b.x, a.y - b.y}; }
inline P2 operator*(P2 a, float k) { return {a.x * k, a.y * k}; }
inline float cross2(P2 a, P2 b) { return a.x * b.y - a.y * b.x; }
inline float dot2(P2 a, P2 b) { return a.x * b.x + a.y * b.y; }
inline float len2(P2 a) { return std::sqrt(dot2(a, a)); }
inline P2 polar(float r, float a) { return {r * std::cos(a), r * std::sin(a)}; }
using Loop = std::vector<P2>;
inline float area(const Loop& l) {
    float s = 0;
    for (size_t i = 0; i < l.size(); i++) s += cross2(l[i], l[(i + 1) % l.size()]);
    return s / 2;
}

// Revolve a profile (radius, z) round the z axis. The profile walks with the outside on its right,
// e.g. up the outer wall, then inwards over the top. Corners sharper than ~35 degrees stay crisp.
inline Mesh lathe(const Loop& prof, int seg = 128, bool closed = false) {
    Mesh m;
    int n = (int)prof.size(), e = closed ? n : n - 1;
    auto en = [&](int i) { P2 d = prof[(i + 1) % n] - prof[i]; float l = len2(d); return l > 0 ? P2{d.y / l, -d.x / l} : P2{0, 0}; };
    for (int i = 0; i < e; i++) {
        P2 a = prof[i], b = prof[(i + 1) % n], N = en(i), na = N, nb = N;
        auto smooth = [&](int j, P2& out) {
            if (!closed && (j < 0 || j >= n - 1)) return;
            P2 q = en((j + n) % n);
            if (dot2(q, N) > .82f) { P2 s = q + N; out = s * (1 / len2(s)); }
        };
        smooth(i - 1, na); smooth(i + 1, nb);
        for (int k = 0; k < seg; k++) {
            float t0 = TAU * k / seg, t1 = TAU * ((k + 1) % seg) / seg;
            float c0 = std::cos(t0), s0 = std::sin(t0), c1 = std::cos(t1), s1 = std::sin(t1);
            auto P = [](P2 p, float c, float s) { return V3{p.x * c, p.x * s, p.y}; };
            m.quad(P(a, c0, s0), P(a, c1, s1), P(b, c1, s1), P(b, c0, s0), P(na, c0, s0), P(na, c1, s1), P(nb, c1, s1), P(nb, c0, s0));
        }
    }
    return m;
}

// Sweep an ellipse (half sizes rw across, rh along `up`) along a curve C(t), t in [0,1], with round-ish end caps.
template <class F> Mesh tube(F C, int n, float rw, float rh, V3 up = {0, 0, 1}, int sides = 10) {
    Mesh m;
    std::vector<V3> p, nn;
    for (int i = 0; i <= n; i++) {
        float t = float(i) / n;
        V3 d = norm(C(std::min(1.f, t + 1e-3f)) - C(std::max(0.f, t - 1e-3f)));
        V3 s = norm(cross(d, up)), u = cross(s, d), c = C(t);
        for (int k = 0; k < sides; k++) {
            float a = TAU * k / sides;
            p.push_back(c + s * (rw * std::cos(a)) + u * (rh * std::sin(a)));
            nn.push_back(norm(s * (std::cos(a) / rw) + u * (std::sin(a) / rh)));
        }
    }
    for (int i = 0; i < n; i++) for (int k = 0; k < sides; k++) {
        int a = i * sides + k, b = i * sides + (k + 1) % sides, c = b + sides, d = a + sides;
        m.quad(p[a], p[d], p[c], p[b], nn[a], nn[d], nn[c], nn[b]);
    }
    for (int e = 0; e < 2; e++) {
        int o = e ? n * sides : 0;
        V3 c = C(float(e)), N = norm(C(e ? 1.f : 0.f) - C(e ? .999f : .001f));
        for (int k = 0; k < sides; k++) {
            V3 a = p[o + k], b = p[o + (k + 1) % sides];
            if (dot(cross(a - c, b - c), N) < 0) std::swap(a, b);
            m.tri(c, a, b, N, N, N);
        }
    }
    return m;
}

// Ear clipping with holes. Returns triangles as points. Outer is counter-clockwise, holes clockwise.
inline std::vector<P2> triangulate(Loop outer, std::vector<Loop> holes) {
    std::sort(holes.begin(), holes.end(), [](const Loop& a, const Loop& b) {
        auto mx = [](const Loop& l) { float m = -1e9f; for (P2 p : l) m = std::max(m, p.x); return m; };
        return mx(a) > mx(b);
    });
    for (auto& h : holes) {   // join each hole to the outline through a visible bridge
        size_t hi = 0;
        for (size_t i = 0; i < h.size(); i++) if (h[i].x > h[hi].x) hi = i;
        P2 M = h[hi];
        float best = 1e30f; size_t bi = 0; bool found = false;
        for (size_t i = 0; i < outer.size(); i++) {
            P2 q = outer[i]; float d = dot2(q - M, q - M);
            if (d >= best) continue;
            P2 pr = outer[(i + outer.size() - 1) % outer.size()], nx = outer[(i + 1) % outer.size()];
            bool convex = cross2(q - pr, nx - q) >= 0;   // the bridge must leave q into the interior
            bool l = cross2(q - pr, M - pr) > 0, r = cross2(nx - q, M - q) > 0;
            if (convex ? !(l && r) : !(l || r)) continue;
            bool ok = true;
            auto hits = [&](P2 a, P2 b) {
                float s1 = cross2(q - M, a - M), s2 = cross2(q - M, b - M), s3 = cross2(b - a, M - a), s4 = cross2(b - a, q - a);
                return s1 * s2 < 0 && s3 * s4 < 0;
            };
            for (size_t k = 0; ok && k < outer.size(); k++) ok = !hits(outer[k], outer[(k + 1) % outer.size()]);
            for (size_t g = 0; ok && g < holes.size(); g++)
                for (size_t k = 0; ok && k < holes[g].size(); k++) ok = !hits(holes[g][k], holes[g][(k + 1) % holes[g].size()]);
            if (ok) { best = d; bi = i; found = true; }
        }
        if (!found) { std::fprintf(stderr, "triangulate: hole without a visible bridge\n"); std::exit(2); }
        Loop j(outer.begin(), outer.begin() + bi + 1);
        for (size_t k = 0; k <= h.size(); k++) j.push_back(h[(hi + k) % h.size()]);
        j.insert(j.end(), outer.begin() + bi, outer.end());
        outer = j;
    }
    std::vector<P2> out;
    int n = (int)outer.size();
    std::vector<int> nx(n), pv(n);
    for (int i = 0; i < n; i++) { nx[i] = (i + 1) % n; pv[i] = (i + n - 1) % n; }
    int left = n, i = 0, stall = 0;
    while (left > 3) {
        P2 a = outer[pv[i]], b = outer[i], c = outer[nx[i]];
        float cr = cross2(b - a, c - a);
        bool ear = cr > 0;
        if (ear) for (int k = nx[nx[i]]; k != pv[i]; k = nx[k]) {
            P2 p = outer[k];
            if (cross2(outer[k] - outer[pv[k]], outer[nx[k]] - outer[k]) > 0) continue;   // only reflex corners can block
            if ((p.x == a.x && p.y == a.y) || (p.x == b.x && p.y == b.y) || (p.x == c.x && p.y == c.y)) continue;
            if (cross2(b - a, p - a) >= 0 && cross2(c - b, p - b) >= 0 && cross2(a - c, p - c) >= 0) { ear = false; break; }
        }
        if (ear || stall > left) {
            if (cr > 0) { out.push_back(a); out.push_back(b); out.push_back(c); }
            nx[pv[i]] = nx[i]; pv[nx[i]] = pv[i]; left--; stall = 0; i = pv[i];
        } else { i = nx[i]; stall++; }
    }
    P2 a = outer[pv[i]], b = outer[i], c = outer[nx[i]];
    if (cross2(b - a, c - a) > 0) { out.push_back(a); out.push_back(b); out.push_back(c); }
    return out;
}

// Move every edge inwards by d (left of the walking direction).
inline Loop inset(const Loop& l, float d) {
    size_t n = l.size(); Loop r(n);
    for (size_t i = 0; i < n; i++) {
        P2 a = l[i] - l[(i + n - 1) % n], b = l[(i + 1) % n] - l[i];
        a = a * (1 / std::max(len2(a), 1e-9f)); b = b * (1 / std::max(len2(b), 1e-9f));
        P2 na{-a.y, a.x}, nb{-b.y, b.x}, s = na + nb;
        float k = std::max(dot2(s, na), .35f);   // limit the mitre on very sharp corners
        r[i] = l[i] + s * (d / k);
    }
    return r;
}

// Solid between z0 and z1 with a bevel on the top edge (and the bottom one when both=true).
// loops[0] may be in any order; orientation is fixed by nesting: outlines ccw, holes cw.
inline Mesh extrude(std::vector<Loop> loops, float z0, float z1, float bevel = 0, bool both = false, float bevelH = -1) {
    if (bevelH < 0) bevelH = bevel;
    Mesh m;
    auto inside = [](P2 p, const Loop& l) {
        bool c = false;
        for (size_t i = 0, j = l.size() - 1; i < l.size(); j = i++)
            if ((l[i].y > p.y) != (l[j].y > p.y) && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) c = !c;
        return c;
    };
    std::vector<int> depth(loops.size(), 0);
    for (size_t i = 0; i < loops.size(); i++) {
        for (size_t j = 0; j < loops.size(); j++) if (i != j && inside(loops[i][0], loops[j])) depth[i]++;
        if ((area(loops[i]) > 0) != (depth[i] % 2 == 0)) std::reverse(loops[i].begin(), loops[i].end());
    }
    std::vector<Loop> top;
    for (auto& l : loops) top.push_back(bevel > 0 ? inset(l, bevel) : l);
    for (int side = 0; side < 2; side++) {
        const auto& use = side == 0 || both ? top : loops;
        float z = side == 0 ? z1 : z0; V3 N{0, 0, side == 0 ? 1.f : -1.f};
        for (size_t i = 0; i < use.size(); i++) if (depth[i] % 2 == 0) {
            std::vector<Loop> h;
            for (size_t j = 0; j < use.size(); j++) if (depth[j] == depth[i] + 1 && inside(use[j][0], use[i])) h.push_back(use[j]);
            auto t = triangulate(use[i], h);
            for (size_t k = 0; k < t.size(); k += 3) {
                V3 a{t[k].x, t[k].y, z}, b{t[k + 1].x, t[k + 1].y, z}, c{t[k + 2].x, t[k + 2].y, z};
                side == 0 ? m.tri(a, b, c, N, N, N) : m.tri(a, c, b, N, N, N);
            }
        }
    }
    for (size_t q = 0; q < loops.size(); q++) {
        const Loop &l = loops[q], &u = top[q]; size_t n = l.size();
        auto en = [&](size_t i) { P2 d = l[(i + 1) % n] - l[i % n]; float L = std::max(len2(d), 1e-9f); return P2{d.y / L, -d.x / L}; };
        for (size_t i = 0; i < n; i++) {
            size_t j = (i + 1) % n;
            P2 N = en(i), pa = en(i + n - 1), pb = en(j), na = N, nb = N;
            if (dot2(pa, N) > .8f) { na = pa + N; na = na * (1 / len2(na)); }
            if (dot2(pb, N) > .8f) { nb = pb + N; nb = nb * (1 / len2(nb)); }
            auto band = [&](const Loop& A, float za, const Loop& B, float zb, float nz) {
                auto up = [&](P2 v) { return norm(V3{v.x, v.y, nz}); };
                m.quad({A[i].x, A[i].y, za}, {A[j].x, A[j].y, za}, {B[j].x, B[j].y, zb}, {B[i].x, B[i].y, zb}, up(na), up(nb), up(nb), up(na));
            };
            float s = bevel > 0 ? bevel / bevelH : 0;
            float b0 = both && bevel > 0 ? z0 + bevelH : z0, b1 = bevel > 0 ? z1 - bevelH : z1;
            band(l, b0, l, b1, 0);
            if (bevel > 0) band(l, b1, u, z1, s);
            if (bevel > 0 && both) band(u, z0, l, b0, -s);
        }
    }
    return m;
}

// Outlines of {f < 0} by marching squares over a square of half size R. Smooth unions of simple
// distance functions give organic bridges and levers with no manual vertex work.
template <class F> std::vector<Loop> outline(F f, float R, int n = 260) {
    float h = 2 * R / n;
    std::vector<float> g((n + 1) * (n + 1));
    auto at = [&](int i, int j) { return P2{-R + i * h, -R + j * h}; };
    for (int j = 0; j <= n; j++) for (int i = 0; i <= n; i++) { P2 p = at(i, j); float v = f(p.x, p.y); g[j * (n + 1) + i] = v == 0 ? 1e-7f : v; }
    std::map<int, std::pair<int, P2>> next;   // edge id -> (edge id, point)
    auto eid = [&](int i, int j, int dir) { return 2 * (j * (n + 1) + i) + dir; };
    auto cut = [&](int i, int j, int dir) {
        float a = g[j * (n + 1) + i], b = dir ? g[(j + 1) * (n + 1) + i] : g[j * (n + 1) + i + 1];
        float t = clampf(a / (a - b), .02f, .98f); P2 p = at(i, j);
        return dir ? P2{p.x, p.y + t * h} : P2{p.x + t * h, p.y};
    };
    for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) {
        bool c[4] = {g[j * (n + 1) + i] < 0, g[j * (n + 1) + i + 1] < 0, g[(j + 1) * (n + 1) + i + 1] < 0, g[(j + 1) * (n + 1) + i] < 0};
        struct E { int id; P2 p; } e[4] = {{eid(i, j, 0), {}}, {eid(i + 1, j, 1), {}}, {eid(i, j + 1, 0), {}}, {eid(i, j, 1), {}}};
        int from[2], to[2], k = 0, q = 0;   // walk with the inside on the left
        for (int s = 0; s < 4; s++) {
            bool a = c[s], b = c[(s + 1) % 4];
            if (a && !b) from[k++] = s; else if (!a && b) to[q++] = s;
        }
        for (int s = 0; s < k; s++) {
            int a = from[s], b = k == 2 ? (a + 3) % 4 : to[0];
            P2 p = a == 0 ? cut(i, j, 0) : a == 1 ? cut(i + 1, j, 1) : a == 2 ? cut(i, j + 1, 0) : cut(i, j, 1);
            next[e[a].id] = {e[b].id, p};
        }
    }
    std::vector<Loop> out;
    while (!next.empty()) {
        Loop l; int s = next.begin()->first, c = s;
        do {
            auto it = next.find(c);
            if (it == next.end()) break;
            l.push_back(it->second.second); int nx = it->second.first; next.erase(it); c = nx;
        } while (c != s);
        Loop r;   // drop points that add no shape
        for (size_t i = 0; i < l.size(); i++) {
            P2 a = r.empty() ? l.back() : r.back(), b = l[i], d = l[(i + 1) % l.size()];
            float L = len2(d - a);
            if (L > 1e-6f && std::fabs(cross2(b - a, d - a)) / L < h * .012f && len2(b - a) < h * 6) continue;
            r.push_back(b);
        }
        if (r.size() > 3 && std::fabs(area(r)) > h * h * 4) out.push_back(r);
    }
    return out;
}
inline float sdCapsule(float x, float y, P2 a, P2 b, float ra, float rb) {
    P2 p{x, y}, d = b - a; float t = clampf(dot2(p - a, d) / dot2(d, d));
    return len2(p - a - d * t) - lerp(ra, rb, t);
}
inline float smin(float a, float b, float k) { float h = clampf(.5f + .5f * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); }

inline Loop circle(float r, int n = 96, P2 c = {0, 0}) { Loop l; for (int i = 0; i < n; i++) l.push_back(c + polar(r, TAU * i / n)); return l; }

// Gear outline with rounded cycloid-like teeth.
inline Loop gearOutline(int teeth, float r, float depth) {
    Loop l;
    static const float a[] = {-.27f, -.235f, -.15f, -.06f, .06f, .15f, .235f, .27f}, d[] = {-1, .05f, .62f, .95f, .95f, .62f, .05f, -1};
    for (int i = 0; i < teeth; i++) for (int k = 0; k < 8; k++) l.push_back(polar(r + d[k] * depth * .5f, TAU * (i + a[k]) / teeth));
    return l;
}
// Windows between `n` spokes, from hub radius to rim radius.
inline std::vector<Loop> spokes(int n, float r0, float r1, float w) {
    std::vector<Loop> o;
    for (int i = 0; i < n; i++) {
        Loop l; float a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
        auto arc = [&](float r, bool fwd) {
            float d = std::asin(std::min(.99f, w / 2 / r)), s = a0 + d, e = a1 - d; int k = 14;
            for (int j = 0; j <= k; j++) l.push_back(polar(r, fwd ? lerp(s, e, float(j) / k) : lerp(e, s, float(j) / k)));
        };
        arc(r1, true); arc(r0, false); o.push_back(l);
    }
    return o;
}

// Zellige: straight cuts through a disc. Each piece remembers its ring (how many cuts it lies outside).
struct Tile { Loop shape; int ring; P2 centre; };
// Every second family of cuts is turned by half a step. Call it again on one tile's outline to subdivide that tile.
inline std::vector<Tile> zellige(int n, const Loop& region, std::vector<float> dists, float gap) {
    struct Line { P2 n; float d; };
    std::vector<Line> lines;
    for (size_t s = 0; s < dists.size(); s++) for (int i = 0; i < n; i++)
        lines.push_back({polar(1, TAU * (i + (s % 2 ? .5f : 0)) / n), dists[s]});
    std::vector<Loop> cells{region};
    for (auto& ln : lines) {
        std::vector<Loop> nx;
        for (auto& c : cells) {
            Loop a, b;
            for (size_t i = 0; i < c.size(); i++) {
                P2 p = c[i], q = c[(i + 1) % c.size()];
                float dp = dot2(p, ln.n) - ln.d, dq = dot2(q, ln.n) - ln.d;
                if (std::fabs(dp) < 1e-5f) dp = 0;
                if (std::fabs(dq) < 1e-5f) dq = 0;
                if (dp >= 0) a.push_back(p);
                if (dp <= 0) b.push_back(p);
                if (dp * dq < 0) { P2 x = p + (q - p) * (dp / (dp - dq)); a.push_back(x); b.push_back(x); }
            }
            for (auto* l : {&a, &b}) if (l->size() > 2 && std::fabs(area(*l)) > 1e-4f) nx.push_back(*l);
        }
        cells = nx;
    }
    std::vector<Tile> out;
    for (auto& c : cells) {
        P2 g{0, 0}; for (P2 p : c) g = g + p; g = g * (1.f / c.size());
        int ring = 0; for (auto& ln : lines) ring += dot2(g, ln.n) > ln.d;
        // Shrink by clipping against each edge moved inwards: always a valid convex shape.
        Loop s = c;
        for (size_t i = 0; i < c.size() && s.size() > 2; i++) {
            P2 p = c[i], q = c[(i + 1) % c.size()], e = q - p; float L = len2(e); if (L < 1e-6f) continue;
            P2 nn{-e.y / L, e.x / L}; Loop r;
            for (size_t k = 0; k < s.size(); k++) {
                P2 a = s[k], b = s[(k + 1) % s.size()];
                float da = dot2(a - p, nn) - gap / 2, db = dot2(b - p, nn) - gap / 2;
                if (da >= 0) r.push_back(a);
                if (da * db < 0) r.push_back(a + (b - a) * (da / (da - db)));
            }
            s = r;
        }
        Loop r;
        for (P2 p : s) if (r.empty() || len2(p - r.back()) > .012f) r.push_back(p);
        while (r.size() > 3 && len2(r.front() - r.back()) < .012f) r.pop_back();
        if (r.size() > 2 && area(r) > .03f) out.push_back({r, ring, g});
    }
    return out;
}
}  // namespace film
