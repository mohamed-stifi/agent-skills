#pragma once
// Sound from arithmetic. C++17, standard library only. Everything mixes into one stereo Track.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>
namespace synth {
constexpr int RATE = 48000; constexpr float TAU = 6.2831853f;
struct Noise { uint32_t s; explicit Noise(uint32_t seed) : s(seed * 2654435761u + 1) {} float operator()() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (int32_t)s / 2147483648.f; } };
inline float note(float midi) { return 440 * std::pow(2.f, (midi - 69) / 12); }
struct Biquad {   // RBJ filters
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void set(int kind, float f, float q) { float w = TAU * std::min(f, RATE * .45f) / RATE, c = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;   // 0 low, 1 band, 2 high
        if (kind == 0) { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (kind == 1) { b0 = al; b1 = 0; b2 = -al; } else { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0; }
    float operator()(float x) { float y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
};
struct Track {
    std::vector<float> l, r, wl, wr; int n;
    explicit Track(float seconds) : n(int(std::lround(seconds * RATE))) { l.assign(n, 0); r = wl = wr = l; }
    // f(t) is a mono voice starting at `at`; pan -1..1; wet = share sent to the hall
    template <class F> void voice(float at, float dur, float gain, float pan, float wet, F f) {
        int s = int(at * RATE), m = int(dur * RATE); float gl = std::cos((pan + 1) * TAU / 8) * gain, gr = std::sin((pan + 1) * TAU / 8) * gain;
        for (int i = 0; i < m; i++) { float v = f(float(i) / RATE); if (i > m - 240) v *= (m - i) / 240.f; int k = s + i; if (k < 0 || k >= n) continue; l[k] += v * gl; r[k] += v * gr; wl[k] += v * gl * wet; wr[k] += v * gr * wet; }
    }
    void reverb(float decay = 2.4f, float level = .5f) {   // eight-line feedback delay network
        const int d[8] = {1557, 1879, 2203, 2539, 2917, 3307, 3739, 4211}; std::vector<float> q[8]; int p[8] = {}; float lp[8] = {}, g[8];
        for (int i = 0; i < 8; i++) { q[i].assign(d[i], 0); g[i] = std::pow(.001f, d[i] / (decay * RATE)); }
        for (int k = 0; k < n; k++) {
            float o[8], s = 0; for (int i = 0; i < 8; i++) { lp[i] += .42f * (q[i][p[i]] - lp[i]); o[i] = lp[i] * g[i]; s += o[i]; } s *= .25f;
            for (int i = 0; i < 8; i++) { q[i][p[i]] = o[i] - s + (i & 1 ? wr[k] : wl[k]) * .5f; if (++p[i] == d[i]) p[i] = 0; }
            l[k] += (o[0] + o[2] - o[4] + o[6]) * level; r[k] += (o[1] + o[3] - o[5] + o[7]) * level;
        }
    }
    bool save(const std::string& path, float peak = .89f, float drive = 1.6f) {   // gentle saturation, then 16-bit WAV
        float m = 1e-9f; for (int i = 0; i < n; i++) { l[i] = std::tanh(l[i] * drive); r[i] = std::tanh(r[i] * drive); m = std::max(m, std::max(std::fabs(l[i]), std::fabs(r[i]))); }
        FILE* f = std::fopen(path.c_str(), "wb"); if (!f) return false; auto u4 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); }; auto u2 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
        std::fwrite("RIFF", 1, 4, f); u4(36 + n * 4); std::fwrite("WAVEfmt ", 1, 8, f); u4(16); u2(1); u2(2); u4(RATE); u4(RATE * 4); u2(4); u2(16); std::fwrite("data", 1, 4, f); u4(n * 4);
        for (int i = 0; i < n; i++) { u2((uint16_t)(int16_t)std::lround(l[i] / m * peak * 32767)); u2((uint16_t)(int16_t)std::lround(r[i] / m * peak * 32767)); } return std::fclose(f) == 0;
    }
};
// ---------- instruments ----------
inline void pluck(Track& t, float at, float midi, float gain, float pan = 0, float dur = 2.2f, float bright = .5f, float wet = .35f) {   // oud-like pair of strings
    for (int c = 0; c < 2; c++) {
        float f = note(midi) * (c ? 1.0022f : .9985f), len = RATE / f - .5f; int N = int(len); float fr = len - N; std::vector<float> b(N + 1); Noise z(uint32_t(at * 1000) + c * 77 + int(midi)); float lp = 0;
        for (float& v : b) { lp += bright * (z() - lp); v = lp; }
        std::vector<float> e = b; int pk = std::max(1, N / 6); for (int i = 0; i <= N; i++) b[i] = e[i] - e[(i + pk) % (N + 1)];   // pluck position
        int p = 0; float damp = std::pow(.001f, 1 / (f * (1.1f + 90 / f))), last = 0; Biquad body; body.set(1, 210, 1.1f);
        t.voice(at + c * .004f, dur, gain * 1.5f, pan, wet, [&, p, last](float) mutable { int q = (p + 1) % (N + 1); float o = b[p], v = o * (1 - fr) + b[q] * fr; last = damp * (.72f * v + .28f * last); b[p] = last; p = q; return o + body(o) * 1.6f; });
    }
}
inline void drum(Track& t, float at, float gain, bool low, float pan = 0) {   // bendir: skin plus snare gut
    Noise z(uint32_t(at * 997) + low); Biquad bp; bp.set(1, low ? 900 : 2300, .8f); float ph = 0;
    t.voice(at, low ? .7f : .28f, gain, pan, .25f, [=](float x) mutable { ph += TAU * (low ? 58 + 62 * std::exp(-x * 26) : 165 + 60 * std::exp(-x * 50)) / RATE; float s = std::sin(ph) * std::exp(-x * (low ? 6.5f : 17)); return s * (low ? 1.1f : .5f) + bp(z()) * std::exp(-x * (low ? 15 : 24)) * (low ? .5f : 1.3f); });
}
inline void shaker(Track& t, float at, float gain, float pan) {   // qraqeb: small iron castanets
    Noise z(uint32_t(at * 3331)); Biquad hp; hp.set(2, 5200, .8f); t.voice(at, .09f, gain, pan, .15f, [=](float x) mutable { float m = std::sin(TAU * 3140 * x) + std::sin(TAU * 4730 * x) + std::sin(TAU * 6890 * x); return (hp(z()) * .8f + m * .18f) * std::exp(-x * 55); });
}
struct Mode { float ratio, gain, decay; };
inline void strike(Track& t, float at, float hz, float gain, float pan, float wet, const std::vector<Mode>& m, float click = .3f) {   // anything solid
    Noise z(uint32_t(at * 7919) + uint32_t(hz)); Biquad hp; hp.set(2, 2500, .7f); float len = .05f; for (auto& q : m) len = std::max(len, 6 / q.decay);
    t.voice(at, len, gain, pan, wet, [=](float x) mutable { float v = 0; for (auto& q : m) v += std::sin(TAU * hz * q.ratio * x) * q.gain * std::exp(-x * q.decay); return v * std::min(1.f, x * 4000) + hp(z()) * click * std::exp(-x * 420); });
}
inline const std::vector<Mode> METAL{{1, .6f, 16}, {2.76f, .5f, 22}, {5.4f, .3f, 32}, {8.93f, .16f, 45}}, CERAMIC{{1, .8f, 13}, {2.32f, .32f, 24}, {4.25f, .16f, 45}}, GLASS{{1, .7f, 1.7f}, {2.0f, .22f, 2.6f}, {2.76f, .35f, 3}, {5.4f, .16f, 5}}, HEAVY{{1, 1, 9}, {1.51f, .5f, 12}, {2.63f, .3f, 18}, {4.1f, .2f, 30}};
inline void tick(Track& t, float at, float gain, float pan = 0, bool tock = false) { strike(t, at, tock ? 2650 : 3300, gain, pan, .2f, {{1, .5f, 130}, {1.63f, .3f, 180}, {.31f, .5f, 90}}, .6f); }
inline void whoosh(Track& t, float at, float dur, float gain, float pan0, float pan1, float lo = 300, float hi = 2600, float peak = .85f) {
    Noise z(uint32_t(at * 4421) + 9);
    for (int c = 0; c < 2; c++) { Biquad bp; t.voice(at, dur, gain, c ? pan1 : pan0, .3f, [=](float x) mutable { float u = x / dur, e = u < peak ? std::pow(u / peak, 2.4f) : std::pow((1 - u) / (1 - peak), 1.5f); if (int(x * RATE) % 32 == 0) bp.set(1, lo * std::pow(hi / lo, e), 1.2f); return bp(z()) * e * (c ? u : 1 - u) * 2; }); }
}
inline void pad(Track& t, float at, float dur, const std::vector<float>& chord, float gain, float attack, float release, float cut0, float cut1) {
    int k = 0; for (float m : chord) for (int c = 0; c < 2; c++, k++) { float f = note(m) * (c ? 1.004f : .996f), ph = k * .37f; Biquad lp;
        t.voice(at, dur, gain, c ? .7f : -.7f, .45f, [=](float x) mutable { ph += f / RATE; ph -= std::floor(ph); if (int(x * RATE) % 64 == 0) lp.set(0, cut0 * std::pow(cut1 / cut0, std::min(1.f, x / dur)), .7f); float e = std::min(1.f, x / attack) * std::min(1.f, (dur - x) / release); return lp(2 * ph - 1) * e * e; }); }
}
inline void sub(Track& t, float at, float dur, float hz0, float hz1, float gain, float decay) { float ph = 0; t.voice(at, dur, gain, 0, .05f, [=](float x) mutable { ph += TAU * (hz1 + (hz0 - hz1) * std::exp(-x * 9)) / RATE; return std::sin(ph) * std::exp(-x * decay) * std::min(1.f, x * 200); }); }
}  // namespace synth
