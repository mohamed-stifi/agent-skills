#pragma once
// CPU path tracer for films. C++17, standard library only.
// A film fills a World for any time t. The renderer samples several times inside the shutter, so
// motion blur, depth of field, reflections, refraction and soft shadows all come from the same rays.
#include "geo.hpp"
#include <array>
#include <atomic>
#include <chrono>
#include <cstring>
#include <memory>
#include <string>
#include <thread>
namespace film {

// ---------- threads ----------
inline int& threadCount() { static int n = std::max(1, (int)std::thread::hardware_concurrency() - 2); return n; }
template <class F> void parallel(int n, F f) {
    std::atomic<int> next{0}; std::vector<std::thread> pool;
    for (int k = 0; k < std::min(threadCount(), n); k++) pool.emplace_back([&] { for (int i; (i = next++) < n;) f(i); });
    for (auto& t : pool) t.join();
}

// ---------- low-discrepancy random numbers (Owen-scrambled Sobol pairs) ----------
inline uint32_t hash(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; return x ^ (x >> 16); }
inline uint32_t hash(uint32_t a, uint32_t b) { return hash(a ^ (hash(b) + 0x9e3779b9U + (a << 6) + (a >> 2))); }
inline uint32_t rev(uint32_t x) {
    x = (x >> 16) | (x << 16); x = ((x & 0xff00ff00U) >> 8) | ((x & 0x00ff00ffU) << 8);
    x = ((x & 0xf0f0f0f0U) >> 4) | ((x & 0x0f0f0f0fU) << 4); x = ((x & 0xccccccccU) >> 2) | ((x & 0x33333333U) << 2);
    return ((x & 0xaaaaaaaaU) >> 1) | ((x & 0x55555555U) << 1);
}
inline uint32_t lk(uint32_t x, uint32_t s) { x += s; x ^= x * 0x6c50b47cU; x ^= x * 0xb82f1e52U; x ^= x * 0xc7afe638U; x ^= x * 0x8d22f6e6U; return x; }
inline uint32_t owen(uint32_t x, uint32_t s) { return rev(lk(rev(x), s)); }
inline uint32_t sobol1(uint32_t n) {
    n ^= (n >> 16) & 0x0000ffffU; n ^= (n >> 8) & 0x00ff00ffU; n ^= (n >> 4) & 0x0f0f0f0fU; n ^= (n >> 2) & 0x33333333U; n ^= (n >> 1) & 0x55555555U;
    return rev(n);
}
struct Rng {
    uint32_t seed, index, dim = 0;
    P2 two() {
        uint32_t s = hash(seed, dim++), i = owen(index, s);
        const float k = 1.f / 4294967296.f;
        float a = owen(rev(i), hash(s, 1)) * k, b = owen(sobol1(i), hash(s, 2)) * k;
        return {std::min(a, .99999994f), std::min(b, .99999994f)};
    }
    float one() { return two().x; }
};

// ---------- value noise for procedural surfaces ----------
inline float noise(V3 p) {
    int ix = (int)std::floor(p.x), iy = (int)std::floor(p.y), iz = (int)std::floor(p.z);
    float fx = p.x - ix, fy = p.y - iy, fz = p.z - iz;
    auto w = [](float t) { return t * t * (3 - 2 * t); };
    auto h = [&](int a, int b, int c) { return hash(hash((uint32_t)(ix + a), (uint32_t)(iy + b)), (uint32_t)(iz + c)) * (2.f / 4294967296.f) - 1; };
    fx = w(fx); fy = w(fy); fz = w(fz);
    auto L = [](float a, float b, float t) { return a + (b - a) * t; };
    return L(L(L(h(0,0,0), h(1,0,0), fx), L(h(0,1,0), h(1,1,0), fx), fy), L(L(h(0,0,1), h(1,0,1), fx), L(h(0,1,1), h(1,1,1), fx), fy), fz);
}
inline V3 noiseGrad(V3 p) {
    const float e = .08f; float c = noise(p);
    return V3{noise(p + V3{e, 0, 0}) - c, noise(p + V3{0, e, 0}) - c, noise(p + V3{0, 0, e}) - c} / e;
}

// ---------- materials ----------
enum Kind { METAL, COAT, GLASS, GLOW };   // COAT = diffuse body under a clear glossy layer
struct Surf {          // what a material shader sees and may change; local coordinates of the part
    V3 p, n; V3 color; float rough, gloss; unsigned id; float r1, r2;   // r1, r2: two gaussian numbers
    void brush(V3 across, float amount) { n = norm(n + across * (r1 * amount)); }   // micro grooves: blur only across them
};
struct Material {
    Kind kind = COAT; V3 color{.5f, .5f, .5f}; float rough = .3f;      // GLASS: strength of the anti-reflection coating, 0 none .. 1 perfect
    float gloss = .04f;                 // COAT/GLASS reflectance facing the camera
    void (*shade)(Surf&) = nullptr;
    bool clear = false;                 // light and bounced rays pass straight through (crystals, jewels)
};

// ---------- geometry acceleration ----------
struct Ray { V3 o, d; };
struct Box { V3 lo{1e30f, 1e30f, 1e30f}, hi{-1e30f, -1e30f, -1e30f}; void add(V3 p) { lo = vmin(lo, p); hi = vmax(hi, p); } void add(const Box& b) { lo = vmin(lo, b.lo); hi = vmax(hi, b.hi); }   // safe for empty boxes
    float half() const { V3 d = hi - lo; return d.x < 0 ? 0 : d.x * d.y + d.y * d.z + d.z * d.x; } };
// Four floats at once (GCC and Clang vector extension: NEON, SSE).
typedef float f4 __attribute__((vector_size(16)));
inline f4 min4(f4 a, f4 b) { return a < b ? a : b; }
inline f4 max4(f4 a, f4 b) { return a > b ? a : b; }
struct Node { V3 lo; uint32_t first; V3 hi; uint32_t count; };   // count 0: children at first, first+1
struct Bvh {
    std::vector<Node> n; std::vector<uint32_t> ids;
    void build(const std::vector<Box>& b, int leaf) {
        n.clear(); ids.resize(b.size()); for (uint32_t i = 0; i < ids.size(); i++) ids[i] = i;
        if (b.empty()) return;
        std::vector<V3> c(b.size()); for (size_t i = 0; i < b.size(); i++) c[i] = (b[i].lo + b[i].hi) * .5f;
        n.reserve(b.size() * 2); n.push_back({}); split(b, c, 0, 0, (uint32_t)b.size(), leaf);
        w.clear(); w.reserve(n.size()); collapse(0); n.clear(); n.shrink_to_fit();
    }
    void split(const std::vector<Box>& b, const std::vector<V3>& c, uint32_t me, uint32_t s, uint32_t e, int leaf) {
        Box all, cb; for (uint32_t i = s; i < e; i++) { all.add(b[ids[i]]); cb.add(c[ids[i]]); }
        n[me].lo = all.lo; n[me].hi = all.hi; n[me].first = s; n[me].count = e - s;
        if (e - s <= 1) return;
        const int B = 16; float best = 1e30f; int ax = -1, at = 0;
        for (int a = 0; a < 3; a++) {
            float lo = cb.lo[a], w = cb.hi[a] - lo; if (w < 1e-9f) continue;
            Box bb[B]; int bn[B] = {};
            for (uint32_t i = s; i < e; i++) { int k = std::min(B - 1, int((c[ids[i]][a] - lo) / w * B)); bb[k].add(b[ids[i]]); bn[k]++; }
            float r[B]; Box acc; int cnt = 0;
            for (int k = B - 1; k > 0; k--) { acc.add(bb[k]); cnt += bn[k]; r[k] = cnt ? acc.half() * cnt : 1e30f; }
            acc = Box(); cnt = 0;
            for (int k = 0; k < B - 1; k++) { acc.add(bb[k]); cnt += bn[k]; if (cnt && r[k + 1] < 1e29f) { float q = acc.half() * cnt + r[k + 1]; if (q < best) { best = q; ax = a; at = k; } } }
        }
        if (ax < 0 || (e - s <= (uint32_t)leaf && best >= all.half() * (e - s - 1.f))) { if (e - s <= 64 || ax < 0) return; }
        float lo = cb.lo[ax], w = cb.hi[ax] - lo;
        auto mid = std::partition(ids.begin() + s, ids.begin() + e, [&](uint32_t i) { return std::min(B - 1, int((c[i][ax] - lo) / w * B)) <= at; });
        uint32_t m = uint32_t(mid - ids.begin()), k = (uint32_t)n.size();
        n.push_back({}); n.push_back({}); n[me].first = k; n[me].count = 0;
        split(b, c, k, s, m, leaf); split(b, c, k + 1, m, e, leaf);
    }
    // Four boxes per step. The binary tree is only a building aid.
    struct Wide { f4 lx, ly, lz, hx, hy, hz; uint32_t first[4], count[4]; };
    std::vector<Wide> w;
    uint32_t collapse(uint32_t i) {
        uint32_t c[4] = {i}, k = 1;
        while (k < 4) {   // open the largest inner child
            int best = -1; float area = -1;
            for (uint32_t j = 0; j < k; j++) if (!n[c[j]].count) { Box b; b.lo = n[c[j]].lo; b.hi = n[c[j]].hi; if (b.half() > area) { area = b.half(); best = (int)j; } }
            if (best < 0) break;
            uint32_t f = n[c[best]].first; c[best] = f; c[k++] = f + 1;
        }
        uint32_t me = (uint32_t)w.size(); w.push_back({}); Wide q{};
        for (uint32_t j = 0; j < 4; j++) {
            V3 lo{1e30f, 1e30f, 1e30f}, hi{-1e30f, -1e30f, -1e30f}; q.count[j] = 1; q.first[j] = 0;
            if (j < k) { const Node& s = n[c[j]]; lo = s.lo; hi = s.hi; q.count[j] = s.count; q.first[j] = s.count ? s.first : collapse(c[j]); }
            q.lx[j] = lo.x; q.ly[j] = lo.y; q.lz[j] = lo.z; q.hx[j] = hi.x; q.hy[j] = hi.y; q.hz[j] = hi.z;
        }
        w[me] = q; return me;
    }
    template <class Leaf> bool walk(const Ray& r, float& tmax, Leaf leaf) const {
        if (w.empty()) return false;
        auto safe = [](float d) { return 1 / (std::fabs(d) < 1e-12f ? (d < 0 ? -1e-12f : 1e-12f) : d); };
        const float ix = safe(r.d.x), iy = safe(r.d.y), iz = safe(r.d.z);
        struct E { uint32_t i, c; float t; } st[128]; int sp = 0; bool hit = false; uint32_t i = 0;
        for (;;) {
            const Wide& q = w[i];
            // Pick the near and far plane by ray sign: an empty slot then always misses.
            f4 nx = ((ix < 0 ? q.hx : q.lx) - r.o.x) * ix, fx = ((ix < 0 ? q.lx : q.hx) - r.o.x) * ix, ny = ((iy < 0 ? q.hy : q.ly) - r.o.y) * iy, fy = ((iy < 0 ? q.ly : q.hy) - r.o.y) * iy;
            f4 nz = ((iz < 0 ? q.hz : q.lz) - r.o.z) * iz, fz = ((iz < 0 ? q.lz : q.hz) - r.o.z) * iz;
            f4 a = max4(max4(nx, ny), max4(nz, f4{0, 0, 0, 0})), b = min4(min4(fx, fy), min4(fz, f4{tmax, tmax, tmax, tmax})) * 1.0000005f;
            int base = sp;
            for (int k = 0; k < 4; k++) if (a[k] <= b[k]) {   // keep the nearest on top of the stack
                E e{q.first[k], q.count[k], a[k]}; int j = sp++; while (j > base && st[j - 1].t < e.t) { st[j] = st[j - 1]; j--; } st[j] = e;
            }
            for (;;) {
                if (!sp) return hit;
                E e = st[--sp]; if (e.t >= tmax) continue;
                if (!e.c) { i = e.i; break; }
                for (uint32_t k = e.i; k < e.i + e.c; k++) if (leaf(ids[k], k, tmax)) hit = true;
            }
        }
    }
};
struct Shape {   // an immutable mesh ready for tracing
    struct T { V3 a, e1, e2; };
    std::vector<T> t; std::vector<std::array<V3, 3>> n; Bvh bvh; Box box;
    explicit Shape(const Mesh& m) {
        for (auto& q : m.t) { box.add(q.a); box.add(q.b); box.add(q.c); }
        // Long thin triangles have huge, mostly empty boxes. Chop those boxes; the triangle stays whole.
        std::vector<Box> b; std::vector<uint32_t> of; const float big = box.half() * 6 / clampf(float(m.t.size()), 24, 6000);
        std::function<void(const std::vector<V3>&, uint32_t, int)> chop = [&](const std::vector<V3>& p, uint32_t id, int depth) {
            Box x; for (V3 v : p) x.add(v);
            if (depth < 14 && x.half() > big) {
                V3 d = x.hi - x.lo; int ax = d.x > d.y ? (d.x > d.z ? 0 : 2) : (d.y > d.z ? 1 : 2); float mid = (x.lo[ax] + x.hi[ax]) * .5f; std::vector<V3> l, r;
                for (size_t i = 0; i < p.size(); i++) {
                    V3 u = p[i], v = p[(i + 1) % p.size()]; float du = u[ax] - mid, dv = v[ax] - mid;
                    if (du <= 0) l.push_back(u);
                    if (du >= 0) r.push_back(u);
                    if (du * dv < 0) { V3 c = lerp(u, v, du / (du - dv)); l.push_back(c); r.push_back(c); }
                }
                if (l.size() > 2 && r.size() > 2) { chop(l, id, depth + 1); chop(r, id, depth + 1); return; }
            }
            V3 e = (box.hi - box.lo) * 1e-6f + V3{1e-6f, 1e-6f, 1e-6f}; x.lo = x.lo - e; x.hi = x.hi + e; b.push_back(x); of.push_back(id);
        };
        for (uint32_t i = 0; i < m.t.size(); i++) chop({m.t[i].a, m.t[i].b, m.t[i].c}, i, 0);
        bvh.build(b, 4);
        for (uint32_t i : bvh.ids) { auto& q = m.t[of[i]]; t.push_back({q.a, q.b - q.a, q.c - q.a}); n.push_back({q.na, q.nb, q.nc}); }
    }
};
using ShapeP = std::shared_ptr<const Shape>;
inline ShapeP shape(const Mesh& m) { return std::make_shared<const Shape>(m); }

// ---------- world ----------
struct Part { const Shape* shape; const Material* mat; M34 at; unsigned id; };
struct Light {        // a rectangular softbox facing `n`
    V3 c, u, v, n; V3 power; float edge;   // edge: 0 hard border, 1 fades from the centre
    static Light aim(V3 from, V3 to, float w, float h, V3 colour, float strength, float edge = .5f, float roll = 0) {
        Light l; l.c = from; l.n = norm(to - from); V3 up = std::fabs(l.n.y) > .95f ? V3{0, 0, 1} : V3{0, 1, 0};
        V3 r = norm(cross(l.n, up)), t = cross(r, l.n);
        l.u = (r * std::cos(roll) + t * std::sin(roll)) * (w / 2); l.v = (t * std::cos(roll) - r * std::sin(roll)) * (h / 2);
        l.power = colour * strength; l.edge = edge; return l;
    }
    V3 radiance(float a, float b) const {
        auto f = [&](float x) { float s = clampf((1 - std::fabs(x)) / std::max(edge, 1e-3f)); return s * s * (3 - 2 * s); };
        return power * (f(a) * f(b));
    }
    float areaOf() const { return 4 * length(u) * length(v); }
};
struct Camera { V3 eye{0, 0, 60}, at{0, 0, 0}, up{0, 1, 0}; float fov = 30, lens = 0, focus = 0; };   // fov: vertical degrees; focus 0 = look-at point
struct World {
    std::vector<Part> parts; std::vector<Light> lights; Camera cam;
    V3 sky{.02f, .02f, .025f}, ground{.01f, .01f, .01f};       // what bounced rays see when they escape
    V3 backIn{.03f, .03f, .035f}, backOut{.005f, .005f, .006f}; P2 backAt{0, 0}; float backSize = 1;   // camera backdrop
    float exposure = 1, bloom = .06f, vignette = .3f, fade = 1;
    void add(const ShapeP& s, const Material& m, const M34& at, unsigned id = 0) { parts.push_back({s.get(), &m, at, id}); }
    // Shapes and materials must outlive the render; passing a temporary would leave a dangling pointer.
    void add(ShapeP&&, const Material&, const M34&, unsigned = 0) = delete;
    void add(const ShapeP&, Material&&, const M34&, unsigned = 0) = delete;
};
using Build = std::function<void(float, World&)>;

struct Hit { float t = 1e30f; uint32_t part = 0, tri = 0; float u = 0, v = 0; };
struct Moment {      // the world frozen at one instant of the shutter
    World w; std::vector<M34> inv; Bvh top; std::vector<float> cdf;
    void prepare() {
        inv.clear(); std::vector<Box> b;
        for (auto& p : w.parts) {
            inv.push_back(inverse(p.at)); Box x;
            for (int k = 0; k < 8; k++) x.add(p.at.pt({k & 1 ? p.shape->box.hi.x : p.shape->box.lo.x, k & 2 ? p.shape->box.hi.y : p.shape->box.lo.y, k & 4 ? p.shape->box.hi.z : p.shape->box.lo.z}));
            b.push_back(x);
        }
        top.build(b, 1); cdf.clear(); float s = 0;
        for (auto& l : w.lights) cdf.push_back(s += lum(l.power) * l.areaOf());
        for (float& c : cdf) c /= std::max(s, 1e-20f);
    }
    bool trace(const Ray& r, Hit& h, bool skipClear, bool any = false) const {
        return top.walk(r, h.t, [&](uint32_t i, uint32_t, float& tm) {
            if (any && h.t < 0) return false;
            const Part& p = w.parts[i]; if (skipClear && p.mat->clear) return false;
            Ray q{inv[i].pt(r.o), inv[i].vec(r.d)}; const Shape& s = *p.shape;
            return s.bvh.walk(q, tm, [&](uint32_t, uint32_t k, float& tt) {
                const auto& T = s.t[k]; V3 pv = cross(q.d, T.e2); float det = dot(T.e1, pv);
                if (std::fabs(det) < 1e-14f) return false;
                float id = 1 / det; V3 tv = q.o - T.a; float u = dot(tv, pv) * id; if (u < 0 || u > 1) return false;
                V3 qv = cross(tv, T.e1); float v = dot(q.d, qv) * id; if (v < 0 || u + v > 1) return false;
                float t = dot(T.e2, qv) * id; if (t <= 1e-5f || t >= tt) return false;
                h.part = i; h.tri = k; h.u = u; h.v = v; tt = any ? -1 : t; return true;
            });
        });
    }
};

// ---------- reflection model ----------
inline void basis(V3 n, V3& a, V3& b) { float s = n.z >= 0 ? 1.f : -1.f, k = -1 / (s + n.z), q = n.x * n.y * k; a = {1 + s * n.x * n.x * k, s * q, -s * n.x}; b = {q, s + n.y * n.y * k, -n.y}; }
inline float schlick(float c) { c = clampf(1 - c); return c * c * c * c * c; }
struct Bsdf {
    Kind kind; V3 n, a, b, v, color; float al, f0; float pSpec;
    Bsdf(Kind k, V3 N, V3 V, V3 col, float rough, float gloss) : kind(k), n(N), color(col), f0(gloss) {
        basis(n, a, b); v = {dot(V, a), dot(V, b), dot(V, n)}; al = std::max(rough * rough, .0015f);
        float F = f0 + (1 - f0) * schlick(v.z);
        pSpec = kind == METAL ? 1 : clampf(F / (F + (1 - F) * lum(color) + 1e-4f), .2f, .9f);
    }
    float lam(V3 w) const { float c2 = w.z * w.z; return .5f * (std::sqrt(1 + al * al * std::max(0.f, 1 - c2) / std::max(c2, 1e-8f)) - 1); }
    float D(V3 h) const { float k = h.z * h.z * (al * al - 1) + 1; return al * al / (PI * k * k); }
    V3 eval(V3 L, float& pdf) const {   // returns f * cos
        V3 l{dot(L, a), dot(L, b), dot(L, n)}; pdf = 0; if (l.z <= 0 || v.z <= 0) return {};
        V3 h = norm(l + v); float d = D(h), lv = lam(v), g2 = 1 / (1 + lv + lam(l)), c = schlick(dot(h, l));
        float sp = d * g2 / (4 * v.z); pdf = pSpec * d / ((1 + lv) * 4 * v.z);
        if (kind == METAL) return (color + (V3{1, 1, 1} - color) * c) * sp;
        float F = f0 + (1 - f0) * c, Fv = f0 + (1 - f0) * schlick(v.z), Fl = f0 + (1 - f0) * schlick(l.z);
        pdf += (1 - pSpec) * l.z / PI;
        return V3{1, 1, 1} * (F * sp) + color * ((1 - Fv) * (1 - Fl) * l.z / PI);
    }
    V3 sample(P2 r, float pick) const {
        V3 l;
        if (pick < pSpec) {   // visible-normal sampling
            V3 vh = norm({al * v.x, al * v.y, v.z}); float phi = TAU * r.x, z = (1 - r.y) * (1 + vh.z) - vh.z, s = std::sqrt(clampf(1 - z * z));
            V3 h = V3{s * std::cos(phi), s * std::sin(phi), z} + vh; h = norm({al * h.x, al * h.y, std::max(h.z, 1e-6f)});
            l = h * (2 * dot(v, h)) - v;
        } else { float q = std::sqrt(r.x); l = {q * std::cos(TAU * r.y), q * std::sin(TAU * r.y), std::sqrt(1 - r.x)}; }
        return a * l.x + b * l.y + n * l.z;
    }
};

struct Sample { V3 c, nrm, alb; };
inline Sample radiance(const Moment& m, Ray r, Rng& g, P2 screen) {
    const World& w = m.w; Sample out; V3 beta{1, 1, 1}; bool chain = true, first = true, delta = true; float pdf = 0;
    for (int depth = 0; depth < 12; depth++) {
        Hit h; bool hit = m.trace(r, h, !chain);
        if (!first || !delta) for (size_t i = 0; i < w.lights.size(); i++) {   // softboxes: seen only in reflections
            const Light& l = w.lights[i]; float dn = dot(r.d, l.n); if (dn >= 0) continue;
            float t = dot(l.c - r.o, l.n) / dn; if (t <= 1e-4f || t >= h.t) continue;
            V3 q = r.o + r.d * t - l.c; float a = dot(q, l.u) / dot(l.u, l.u), b = dot(q, l.v) / dot(l.v, l.v);
            if (std::fabs(a) > 1 || std::fabs(b) > 1) continue;
            float mis = 1;
            if (!delta) { float pl = (m.cdf[i] - (i ? m.cdf[i - 1] : 0)) * t * t / (l.areaOf() * -dn); mis = pdf * pdf / (pdf * pdf + pl * pl); }
            V3 c = beta * l.radiance(a, b) * mis; float k = maxc(c); out.c += k > 40 ? c * (40 / k) : c;
        }
        if (!hit) {
            if (first && delta) {
                float d = len2(screen - w.backAt) / w.backSize; V3 c = lerp(w.backIn, w.backOut, 1 - std::exp(-d * d)); out.c += beta * c; out.alb = c;
            } else out.c += beta * lerp(w.ground, w.sky, .5f + .5f * r.d.y);
            break;
        }
        const Part& p = w.parts[h.part]; const Shape& s = *p.shape; const Material& mt = *p.mat; const auto& T = s.t[h.tri]; const auto& N = s.n[h.tri];
        V3 pos = r.o + r.d * h.t, ln = norm(N[0] * (1 - h.u - h.v) + N[1] * h.u + N[2] * h.v), gn = norm(p.at.vec(norm(cross(T.e1, T.e2)))), vdir = -r.d;
        if (mt.kind == GLOW) { out.c += beta * mt.color; break; }
        P2 ga = g.two(); float gr = std::sqrt(-2 * std::log(std::max(1e-7f, 1 - ga.x)));
        Surf sf{T.a + T.e1 * h.u + T.e2 * h.v, ln, mt.color, mt.rough, mt.gloss, p.id, gr * std::cos(TAU * ga.y), gr * std::sin(TAU * ga.y)};
        if (mt.shade) mt.shade(sf);
        V3 n = norm(p.at.vec(sf.n)); bool front = dot(gn, vdir) > 0;
        if (mt.kind == GLASS) {
            if (!front) n = -n;
            if (dot(n, vdir) < 1e-3f) n = front ? gn : -gn;
            float ior = (1 + std::sqrt(sf.gloss)) / (1 - std::sqrt(sf.gloss)), e = front ? 1 / ior : ior, c = dot(n, vdir), k = 1 - e * e * (1 - c * c);
            float F = 1; if (k > 0) { float ct = std::sqrt(k), rs = (e * c - ct) / (e * c + ct), rp = (c - e * ct) / (c + e * ct); F = .5f * (rs * rs + rp * rp) * (1 - sf.rough); }
            if (depth == 0) { out.nrm = n; out.alb = {.5f, .5f, .5f}; }
            if (g.one() < F) { r = {pos + (front ? gn : -gn) * 1e-3f, norm(n * (2 * c) - vdir)}; first = false; }
            else { r = {pos - (front ? gn : -gn) * 1e-3f, norm(r.d * e + n * (e * c - std::sqrt(k)))}; beta *= sf.color; if (first && depth > 3) first = false; }
            // A straight look through a crystal still counts as a camera view, so lights stay hidden there.
            continue;
        }
        if (!front) { n = -n; gn = -gn; }
        if (dot(n, vdir) < .02f) n = norm(n + vdir * (.03f - dot(n, vdir)));
        if (first && depth < 4) { out.nrm = n; out.alb = sf.color; }
        float rough = chain ? sf.rough : std::max(sf.rough, .35f);
        Bsdf f(mt.kind, n, vdir, sf.color, rough, sf.gloss); V3 off = pos + gn * 1.5e-3f;
        first = false; bool sharp = f.al < .02f;
        if (!sharp || mt.kind == COAT) chain = false;
        if (!w.lights.empty()) {
            float u = g.one(); P2 q = g.two(); size_t i = std::lower_bound(m.cdf.begin(), m.cdf.end(), u) - m.cdf.begin(); i = std::min(i, w.lights.size() - 1);
            const Light& l = w.lights[i]; float a = 2 * q.x - 1, b = 2 * q.y - 1; V3 d = l.c + l.u * a + l.v * b - off; float t = length(d); d = d / t; float dn = -dot(d, l.n);
            if (dn > 0 && dot(d, gn) > 0) {
                float pl = (m.cdf[i] - (i ? m.cdf[i - 1] : 0)) * t * t / (l.areaOf() * dn), pb; V3 fc = f.eval(d, pb);
                if (pb > 0) {
                    V3 c = beta * fc * l.radiance(a, b) * (pl / (pl * pl + pb * pb)); float k = maxc(c);
                    if (k > 1e-5f) { Hit sh; sh.t = t * .9999f; if (!m.trace({off, d}, sh, true, true)) out.c += k > 40 ? c * (40 / k) : c; }
                }
            }
        }
        P2 q = g.two(); V3 d = f.sample(q, g.one()); if (dot(d, gn) <= 0) break;
        V3 fc = f.eval(d, pdf); if (pdf <= 1e-12f) break;
        beta *= fc / pdf; delta = false; r = {off, d};
        if (depth > 2) { float q2 = clampf(maxc(beta), .05f, .95f); if (g.one() > q2) break; beta = beta / q2; }
    }
    if (!(out.c.x + out.c.y + out.c.z < 1e9f)) out.c = {};
    return out;
}

// ---------- images ----------
struct Image { int w = 0, h = 0; std::vector<V3> p; Image() = default; Image(int W, int H) : w(W), h(H), p(size_t(W) * H) {} V3& at(int x, int y) { return p[size_t(y) * w + x]; } const V3& at(int x, int y) const { return p[size_t(y) * w + x]; } };

// Non-local means guided by measured noise. Each half of the samples is filtered with weights from the
// other half, so noise cannot vote for itself and fine metal detail survives.
inline Image denoise(const Image& A, const Image& B, const std::vector<float>& var, const Image& nrm, const Image& alb, float k = .5f, int R = 7) {
    int W = A.w, H = A.h; size_t N = size_t(W) * H; const float g = 6;
    auto lg = [&](V3 c) { return V3{std::log1p(g * std::max(0.f, c.x)), std::log1p(g * std::max(0.f, c.y)), std::log1p(g * std::max(0.f, c.z))}; };
    std::vector<V3> la(N), lb(N); std::vector<float> v(N), vs(N);
    parallel(H, [&](int y) { for (int x = 0; x < W; x++) { size_t i = size_t(y) * W + x; la[i] = lg(A.p[i]); lb[i] = lg(B.p[i]); float L = lum((A.p[i] + B.p[i]) * .5f), d = g / (1 + g * L); v[i] = 2 * var[i] * d * d; } });
    parallel(H, [&](int y) { for (int x = 0; x < W; x++) { float s = 0; int c = 0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { s += v[size_t(Y) * W + X]; c++; } } vs[size_t(y) * W + x] = s / c; } });
    Image out(W, H); const int band = 24;
    parallel((H + band - 1) / band, [&](int bi) {
        int y0 = bi * band, y1 = std::min(H, y0 + band), P = 2, ya = std::max(0, y0 - P), yb = std::min(H, y1 + P), h = yb - ya;
        std::vector<V3> sa(size_t(W) * (y1 - y0)), sb(sa); std::vector<float> wa(sa.size()), wb(sa.size()), da(size_t(W) * h), db(da), ta(da), tb(da);
        for (int dy = -R; dy <= R; dy++) for (int dx = -R; dx <= R; dx++) {
            for (int y = ya; y < yb; y++) for (int x = 0; x < W; x++) {
                size_t i = size_t(y) * W + x, o = size_t(y - ya) * W + x; int X = x + dx, Y = y + dy;
                if (X < 0 || Y < 0 || X >= W || Y >= H) { da[o] = db[o] = 50; continue; }
                size_t j = size_t(Y) * W + X; float vv = vs[i] + std::min(vs[i], vs[j]), dn = 1 / (1e-5f + k * k * (vs[i] + vs[j]) * 3);
                V3 a = la[i] - la[j], b = lb[i] - lb[j]; da[o] = (dot(a, a) - 3 * vv) * dn; db[o] = (dot(b, b) - 3 * vv) * dn;
            }
            auto blur = [&](std::vector<float>& s, std::vector<float>& t) {
                for (int y = 0; y < h; y++) for (int x = 0; x < W; x++) { float q = 0; for (int i = -P; i <= P; i++) q += s[size_t(y) * W + std::min(W - 1, std::max(0, x + i))]; t[size_t(y) * W + x] = q; }
                for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) { float q = 0; for (int i = -P; i <= P; i++) q += t[size_t(std::min(h - 1, std::max(0, y - ya + i))) * W + x]; s[size_t(y - y0) * W + x] = q / 25; }
            };
            blur(da, ta); blur(db, tb);
            for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) {
                int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
                size_t o = size_t(y - y0) * W + x, i = size_t(y) * W + x, j = size_t(Y) * W + X;
                V3 nn = nrm.p[i] - nrm.p[j], aa = alb.p[i] - alb.p[j]; float f = dot(nn, nn) * 6 + dot(aa, aa) * 40;
                float p = std::exp(-std::max(0.f, da[o]) - f), q = std::exp(-std::max(0.f, db[o]) - f);
                sb[o] += B.p[j] * p; wb[o] += p; sa[o] += A.p[j] * q; wa[o] += q;
            }
        }
        for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) { size_t o = size_t(y - y0) * W + x, i = size_t(y) * W + x;
            out.p[i] = ((wa[o] > 1e-6f ? sa[o] / wa[o] : A.p[i]) + (wb[o] > 1e-6f ? sb[o] / wb[o] : B.p[i])) * .5f; }
    });
    return out;
}

struct Quality { int w = 1080, h = 1920, spp = 32, maxSpp = 128, slots = 16; float noise = .035f; bool denoise = true; float shutter = .5f, fps = 30; std::vector<float> cuts; };   // cuts: times of hard cuts between shots
struct Stats { double seconds = 0, spp = 0; };

inline Image render(const Build& build, float t, const Quality& q, unsigned frame, Stats* stats = nullptr, World* graded = nullptr) {
    auto t0 = std::chrono::steady_clock::now(); int W = q.w, H = q.h; size_t N = size_t(W) * H;
    std::vector<Moment> mo(q.slots);
    parallel(q.slots, [&](int i) { float x = t + ((i + .5f) / q.slots - .5f) * q.shutter / q.fps;
        for (float c : q.cuts) x = t >= c - 1e-4f ? (x < c && t - c < .1f ? c : x) : std::min(x, c - 1e-4f);   // the shutter never sees two shots
        build(x, mo[i].w); mo[i].prepare(); });
    Image A(W, H), B(W, H), nrm(W, H), alb(W, H); std::vector<float> s1(N), s2(N), var(N); std::vector<int> cnt(N);
    const int T = 16, tx = (W + T - 1) / T, ty = (H + T - 1) / T; std::vector<int> todo(tx * ty), want(tx * ty, q.spp), done(tx * ty, 0);
    for (size_t i = 0; i < todo.size(); i++) todo[i] = (int)i;
    struct Lens { V3 e, r, u, f; float k, foc; }; std::vector<Lens> ls;
    for (auto& m : mo) { const Camera& c = m.w.cam; V3 f = norm(c.at - c.eye), r = norm(cross(f, c.up)); ls.push_back({c.eye, r, cross(r, f), f, std::tan(c.fov * PI / 360), c.focus > 0 ? c.focus : length(c.at - c.eye)}); }
    while (!todo.empty()) {
        parallel((int)todo.size(), [&](int k) {
            int ti = todo[k], X0 = ti % tx * T, Y0 = ti / tx * T;
            for (int y = Y0; y < std::min(H, Y0 + T); y++) for (int x = X0; x < std::min(W, X0 + T); x++) {
                size_t i = size_t(y) * W + x; uint32_t seed = hash(hash((uint32_t)i), frame);
                for (int s = done[ti]; s < want[ti]; s++) {
                    Rng g{seed, (uint32_t)s}; P2 j = g.two(), l = g.two(); int si = std::min(q.slots - 1, int(g.one() * q.slots)); const Lens& L = ls[si];
                    // tent filter, one pixel wide each side
                    auto tent = [](float u) { return u < .5f ? std::sqrt(2 * u) - 1 : 1 - std::sqrt(2 - 2 * u); };
                    float px = (x + .5f + tent(j.x) * .75f - W * .5f) / (H * .5f), py = -(y + .5f + tent(j.y) * .75f - H * .5f) / (H * .5f);
                    V3 d = L.f + L.r * (px * L.k) + L.u * (py * L.k), e = L.e; float ap = mo[si].w.cam.lens;
                    if (ap > 0) { P2 a = polar(ap * std::sqrt(l.x), TAU * l.y); V3 o = L.r * a.x + L.u * a.y; d = d * L.foc - o; e += o; }
                    Sample v = radiance(mo[si], {e, norm(d)}, g, {px, py});
                    (s & 1 ? B : A).p[i] += v.c; nrm.p[i] += v.nrm; alb.p[i] += v.alb; float Y = std::min(lum(v.c), 8.f); s1[i] += Y; s2[i] += Y * Y; cnt[i]++;
                }
            }
        });
        std::vector<int> nx;
        for (int ti : todo) {
            done[ti] = want[ti]; if (done[ti] >= q.maxSpp) continue; double e = 0; int c = 0;
            for (int y = ti / tx * T; y < std::min(H, ti / tx * T + T); y++) for (int x = ti % tx * T; x < std::min(W, ti % tx * T + T); x++) {
                size_t i = size_t(y) * W + x; float n = (float)cnt[i], mean = s1[i] / n, v = std::max(0.f, s2[i] / n - mean * mean) / n; e += std::sqrt(v) / (mean + .06f); c++;
            }
            if (e / c > q.noise) { want[ti] = std::min(q.maxSpp, done[ti] * 2); nx.push_back(ti); }
        }
        todo = nx;
    }
    double total = 0;
    for (size_t i = 0; i < N; i++) { float n = (float)cnt[i], mean = s1[i] / n; total += n; var[i] = std::max(0.f, s2[i] / n - mean * mean) / n; A.p[i] = A.p[i] * (2 / n); B.p[i] = B.p[i] * (2 / n); nrm.p[i] = nrm.p[i] / n; alb.p[i] = alb.p[i] / n; }
    Image out;
    if (q.denoise) out = denoise(A, B, var, nrm, alb);
    else { out = Image(W, H); for (size_t i = 0; i < N; i++) out.p[i] = (A.p[i] + B.p[i]) * .5f; }
    if (graded) *graded = mo[q.slots / 2].w;
    if (stats) { stats->spp = total / N; stats->seconds = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); }
    return out;
}

// Bloom, vignette, filmic curve, grain. Returns 8-bit sRGB.
inline std::vector<unsigned char> grade(Image im, const World& w, unsigned frame) {
    int W = im.w, H = im.h;
    if (w.bloom > 0) {
        int s = 4, bw = W / s, bh = H / s; Image acc(bw, bh), src(bw, bh);
        parallel(bh, [&](int y) { for (int x = 0; x < bw; x++) { V3 c; for (int j = 0; j < s; j++) for (int i = 0; i < s; i++) c += im.at(x * s + i, y * s + j); c = c * (w.exposure / (s * s)); float l = lum(c); src.at(x, y) = c * (l > .7f ? (l - .7f) / l : 0); } });
        for (float sig : {H * .0012f, H * .004f, H * .012f}) {
            int r = std::max(1, int(sig * 2.5f)); std::vector<float> k; float sum = 0; for (int i = -r; i <= r; i++) { k.push_back(std::exp(-.5f * i * i / (sig * sig))); sum += k.back(); }
            Image t(bw, bh), o(bw, bh);
            parallel(bh, [&](int y) { for (int x = 0; x < bw; x++) { V3 c; for (int i = -r; i <= r; i++) c += src.at(std::min(bw - 1, std::max(0, x + i)), y) * k[i + r]; t.at(x, y) = c / sum; } });
            parallel(bh, [&](int y) { for (int x = 0; x < bw; x++) { V3 c; for (int i = -r; i <= r; i++) c += t.at(x, std::min(bh - 1, std::max(0, y + i))) * k[i + r]; o.at(x, y) = c / sum; } });
            for (size_t i = 0; i < acc.p.size(); i++) acc.p[i] += o.p[i] / 3;
        }
        parallel(H, [&](int y) { for (int x = 0; x < W; x++) {
            float fx = clampf((x + .5f) / s - .5f, 0, bw - 1.001f), fy = clampf((y + .5f) / s - .5f, 0, bh - 1.001f); int i = (int)fx, j = (int)fy; fx -= i; fy -= j;
            V3 b = lerp(lerp(acc.at(i, j), acc.at(i + 1, j), fx), lerp(acc.at(i, j + 1), acc.at(i + 1, j + 1), fx), fy); im.at(x, y) += b * (w.bloom * 6 / std::max(w.exposure, 1e-4f)); } });
    }
    std::vector<unsigned char> o(size_t(W) * H * 3);
    parallel(H, [&](int y) { for (int x = 0; x < W; x++) {
        V3 c = im.at(x, y) * (w.exposure * w.fade); P2 d{(x + .5f) / W * 2 - 1, (y + .5f) / H * 2 - 1}; c = c * (1 - w.vignette * clampf(dot2(d, d) * .5f));
        // ACES filmic fit (S. Hill)
        V3 a{.59719f * c.x + .35458f * c.y + .04823f * c.z, .076f * c.x + .90834f * c.y + .01566f * c.z, .0284f * c.x + .13383f * c.y + .83777f * c.z};
        auto f = [](float v) { return (v * (v + .0245786f) - .000090537f) / (v * (.983729f * v + .432951f) + .238081f); }; a = {f(a.x), f(a.y), f(a.z)};
        c = {1.60475f * a.x - .53108f * a.y - .07367f * a.z, -.10208f * a.x + 1.10813f * a.y - .00605f * a.z, -.00327f * a.x - .07276f * a.y + 1.07602f * a.z};
        uint32_t s = hash(hash(uint32_t(y * W + x)), frame); float g1 = (hash(s, 1) + 0.f) / 4294967296.f + (hash(s, 2) + 0.f) / 4294967296.f - 1;
        for (int k = 0; k < 3; k++) { float v = clampf(c[k]); v = v <= .0031308f ? 12.92f * v : 1.055f * std::pow(v, 1 / 2.4f) - .055f; v = v * 255 + g1 * (1.f + 1.6f * (1 - v)); o[(size_t(y) * W + x) * 3 + k] = (unsigned char)clampf(v + .5f, 0, 255); }
    } });
    return o;
}

// Command line shared by every film: film OUT_DIR WIDTH HEIGHT FPS FIRST LAST STEP SPP MAXSPP NOISE [THREADS]
// Finished frames are skipped, and a frame appears only when complete, so a stopped render resumes.
inline int run(int c, char** v, const Build& build, std::vector<float> cuts = {}, float shutter = .5f) {
    if (c < 11) { std::fprintf(stderr, "usage: film out w h fps first last step spp maxspp noise [threads]\n"); return 2; }
    std::string out = v[1]; Quality q; q.w = atoi(v[2]); q.h = atoi(v[3]); q.fps = (float)atof(v[4]); q.spp = atoi(v[8]); q.maxSpp = atoi(v[9]); q.noise = (float)atof(v[10]); q.shutter = shutter; q.cuts = cuts;
    if (c > 11) threadCount() = std::max(1, atoi(v[11]));
    if (q.w < 16 || q.h < 16 || q.w > 7680 || q.h > 7680 || q.fps <= 0 || q.spp < 2 || q.spp % 2 || atoi(v[7]) < 1) { std::fprintf(stderr, "bad size, fps, step or odd spp\n"); return 2; }
    for (int f = atoi(v[5]); f <= atoi(v[6]); f += atoi(v[7])) {
        char name[32]; std::snprintf(name, sizeof name, "/f%05d.ppm", f); std::string path = out + name;
        if (FILE* e = std::fopen(path.c_str(), "rb")) { std::fclose(e); continue; }
        Stats s; World w; Image im = render(build, f / q.fps, q, (unsigned)f, &s, &w); auto px = grade(std::move(im), w, (unsigned)f);
        std::string tmp = path + ".part"; FILE* o = std::fopen(tmp.c_str(), "wb"); if (!o) { std::perror(tmp.c_str()); return 3; }
        std::fprintf(o, "P6\n%d %d\n255\n", q.w, q.h); bool ok = std::fwrite(px.data(), 1, px.size(), o) == px.size(); ok = std::fclose(o) == 0 && ok;
        if (!ok || std::rename(tmp.c_str(), path.c_str())) { std::fprintf(stderr, "cannot write %s\n", path.c_str()); return 3; }
        std::printf("frame %d  %.1fs  %.0f spp\n", f, s.seconds, s.spp); std::fflush(stdout);
    }
    return 0;
}
}  // namespace film
