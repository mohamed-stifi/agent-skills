#pragma once
// Timing and movement helpers shared by films.
#include "geo.hpp"
namespace film {
inline float ramp(float t, float a, float b) { return clampf((t - a) / (b - a)); }
inline float smooth(float x) { return x * x * (3 - 2 * x); }
inline float smoother(float x) { return x * x * x * (x * (x * 6 - 15) + 10); }
inline float outCubic(float x) { x = 1 - x; return 1 - x * x * x; }
inline float hash01(unsigned a, unsigned b = 0) { unsigned x = a * 374761393u + b * 668265263u + 1274126177u; x = (x ^ (x >> 13)) * 1274126177u; return ((x ^ (x >> 16)) & 0xffffff) / 16777216.f; }

// A part arriving: glide from `from`, hover just above its seat, then snap home exactly at `land`.
struct Arrive {
    bool visible; V3 offset; float glide, snap;   // glide and snap go 0..1
    Arrive(float t, float land, float dur, V3 from, V3 axis, float hover) {
        float s = land - .14f; glide = outCubic(ramp(t, land - dur, s)); float q = ramp(t, s - .06f, land); snap = q * q;
        visible = t > land - dur; offset = from * (1 - glide) + axis * (hover * (1 - snap));
    }
};
// One tick of a clockwork: quick step with a small rebound. Returns completed steps at time t.
inline float ticks(float t, float start, float period) {
    if (t <= start) return 0;
    float k = std::floor((t - start) / period), x = (t - start - k * period) / .13f;
    return k + (x >= 1 ? 1 : 1 - std::exp(-5 * x) * std::cos(9 * x) * (1 - x));
}
struct Key { float t; V3 eye, at; float fov, lens; };
// Smooth camera path through keys (monotone time, Catmull-Rom tangents, rest at both ends).
inline Key track(const std::vector<Key>& k, float t) {
    if (t <= k.front().t) return k.front();
    if (t >= k.back().t) return k.back();
    size_t i = 0; while (t > k[i + 1].t) i++;
    float h = k[i + 1].t - k[i].t, u = (t - k[i].t) / h, a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u) * h, c = -u * u * (1 - u) * h;
    auto tan = [&](size_t j, auto get) { using T = decltype(get(k[0])); if (j == 0 || j + 1 == k.size()) return T{}; return T((get(k[j + 1]) - get(k[j - 1])) * (1 / (k[j + 1].t - k[j - 1].t))); };
    auto mix = [&](auto get) { return get(k[i]) * (1 - a) + get(k[i + 1]) * a + tan(i, get) * b + tan(i + 1, get) * c; };
    Key r; r.t = t; r.eye = mix([](const Key& q) { return q.eye; }); r.at = mix([](const Key& q) { return q.at; });
    r.fov = mix([](const Key& q) { return q.fov; }); r.lens = std::max(0.f, mix([](const Key& q) { return q.lens; })); return r;
}
}  // namespace film
