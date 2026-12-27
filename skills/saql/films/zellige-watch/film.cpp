// "Zellige watch": a mechanical watch assembles itself, then receives a dial of Moroccan zellige.
// Units are millimetres. Watch frame: dial faces +z, 12 o'clock is +y. Movement frame: bridges face +z.
#include "film/motion.hpp"
#include "film/trace.hpp"
#include "timeline.hpp"
using namespace film;

// ---------- surface finishing ----------
static bool cap(const Surf& s) { return std::fabs(s.n.z) > .97f; }
static V3 radial(V3 p) { return norm(V3{p.x, p.y, 0}); }
static void circular(Surf& s) { if (cap(s)) s.brush(radial(s.p), .09f); }
static void snailed(Surf& s) {
    if (!cap(s)) return;
    float a = std::atan2(s.p.y, s.p.x), r = std::sqrt(s.p.x * s.p.x + s.p.y * s.p.y), k = (r - a / TAU * .9f) / .9f; k -= std::floor(k);
    V3 d = norm(radial(s.p) + V3{-std::sin(a), std::cos(a), 0} * .7f); s.n = norm(s.n + d * ((k - .5f) * .16f)); s.brush(d, .06f);
}
static void geneva(Surf& s) {
    if (!cap(s)) return;
    V3 d{.82f, .57f, 0}; float k = dot(s.p, d) / 1.45f; k -= std::floor(k);
    s.n = norm(s.n + d * ((k - .5f) * .34f)); s.brush({-d.y, d.x, 0}, .045f);
}
static void perlage(Surf& s) {
    if (!cap(s)) return;
    const float g = 1.05f; int ci = (int)std::floor(s.p.x / g), cj = (int)std::floor(s.p.y / g); V3 c; bool f = false;
    for (int j = cj + 1; j >= cj - 1 && !f; j--) for (int i = ci + 1; i >= ci - 1 && !f; i--) { V3 q{(i + .5f) * g, (j + .5f) * g, 0}; V3 d = s.p - q; if (d.x * d.x + d.y * d.y < .62f) { c = q; f = true; } }
    if (f) s.brush(radial(s.p - c), .17f);
}
static void sunray(Surf& s) { if (cap(s)) { V3 r = radial(s.p); s.brush({-r.y, r.x, 0}, .12f); } }
static void satin(Surf& s) { s.brush(std::fabs(s.n.z) > .9f ? radial(s.p) : V3{0, 0, 1}, .07f); }   // case flanks
static void glaze(Surf& s) {   // hand-cut zellige: uneven kiln colour, rippled glass, pits
    float h = hash01(s.id, 7), m = noise(s.p * 1.1f + V3{h * 50, 0, 0}), f = noise(s.p * 6 + V3{0, h * 50, 0});
    s.color = s.color * (1 + (h - .5f) * .42f + m * .22f + f * .07f);
    if (s.n.z > .5f) { V3 g = noiseGrad(s.p * .9f + V3{h * 90, 3, 1}) * .045f + noiseGrad(s.p * 3.5f + V3{h * 40, 0, 5}) * .014f; s.n = norm(s.n - V3{g.x, g.y, 0}); }
    float pit = noise(s.p * 9 + V3{h * 20, 9, 0}); if (pit > .74f) { s.color = s.color * .55f; s.rough = .35f; }
}
static void plaster(Surf& s) { s.color = s.color * (1 + noise(s.p * 5) * .15f); s.n = norm(s.n - noiseGrad(s.p * 7) * .05f); }
static void leather(Surf& s) {
    V3 q = s.p * 1.15f; float d1 = 9, d2 = 9; V3 c1; int X = (int)std::floor(q.x), Y = (int)std::floor(q.y), Z = (int)std::floor(q.z);
    for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        uint32_t h = hash(hash(X + i, Y + j), Z + k); V3 c{X + i + (h & 255) / 255.f, Y + j + ((h >> 8) & 255) / 255.f, Z + k + ((h >> 16) & 255) / 255.f}; float d = length(c - q);
        if (d < d1) { d2 = d1; d1 = d; c1 = c; } else if (d < d2) d2 = d;
    }
    float e = clampf((d2 - d1) * 3.2f); s.n = norm(s.n + norm(q - c1) * ((1 - e) * .5f) - noiseGrad(s.p * 4) * .03f);
    s.color = s.color * (.62f + .38f * e + noise(s.p * .5f) * .1f); s.rough += (1 - e) * .2f;
}
static void wallGlaze(Surf& s) { glaze(s); }

static const Material
    steel{METAL, {.62f, .60f, .57f}, .16f}, polished{METAL, {.66f, .64f, .61f}, .07f}, rhodium{METAL, {.70f, .67f, .63f}, .2f, .04f, geneva},
    plateM{METAL, {.64f, .60f, .55f}, .2f, .04f, perlage}, brass{METAL, {.93f, .66f, .30f}, .17f, .04f, circular}, drum{METAL, {.95f, .68f, .32f}, .16f, .04f, snailed},
    gold{METAL, {.98f, .72f, .36f}, .08f}, goldSatin{METAL, {.96f, .69f, .35f}, .17f, .04f, satin}, blued{METAL, {.035f, .11f, .52f}, .12f},
    ruby{GLASS, {.93f, .05f, .13f}, 0, .076f, nullptr, true}, crystal{GLASS, {.995f, 1, .998f}, .72f, .036f, nullptr, true},
    handGold{METAL, {1, .80f, .46f}, .34f}, handEdge{COAT, hex(0x05080D), .3f, .05f}, lacquer{COAT, hex(0xC4161C), .15f, .05f},
    grout{COAT, hex(0xB9AD97), .7f, .02f, plaster}, chapter{COAT, hex(0x07131F), .16f, .05f, sunray}, thread{COAT, hex(0xE6D3A8), .6f, .03f},
    strapM{COAT, hex(0x15574B), .42f, .045f, leather},
    tileM[6] = {{COAT, hex(0xC98A1B), .09f, .05f, glaze}, {COAT, hex(0xDCCFB2), .09f, .05f, glaze}, {COAT, hex(0x0D4C8C), .08f, .05f, glaze},
                {COAT, hex(0x0B6E58), .08f, .05f, glaze}, {COAT, hex(0x0A1A30), .08f, .05f, glaze}, {COAT, hex(0x9A4A25), .09f, .05f, glaze}},
    wallM[3] = {{COAT, hex(0x0B4038), .24f, .05f, wallGlaze}, {COAT, hex(0x0A2E40), .24f, .05f, wallGlaze}, {COAT, hex(0x125044), .24f, .05f, wallGlaze}}, wallBase{COAT, hex(0x0A0F10), .8f, .02f};

// ---------- movement layout: each distance is wheel radius + next pinion radius ----------
static const P2 C{0, 0}, Ba{-4.6f, 3.9f}, T3{4.79f, -1.74f}, F4{2.09f, -4.96f}, Es{-1.48f, -6.26f}, Bl{-6.6f, -5.2f};
static const float MS = 1.15f;   // movement scale
static const std::vector<P2> screwAt{{-11.4f, 1.1f}, {-3.1f, 12.0f}, {11.5f, 4.3f}, {11.6f, -1.2f}, {8.2f, -8.6f}, {-1.9f, -11.7f}};   // last one holds the balance cock

struct Props {
    ShapeP plate, center, barrel, third, fourth, escape, trainB, barrelB, cock, balance, balScrews, spring, screwHead, chaton, jewel, pivot, forkS, pillar;
    ShapeP caseMid, bezel, lugs, crown, back, dialBase, ring, baton, dot, hour, minute, hourEdge, minuteEdge, second, secondHub, hub, crystalS, strapS, stitch, wallBaseS;
    struct T { ShapeP s; Tile t; int col; }; std::vector<T> tiles; struct W { ShapeP s; int col; V3 at; }; std::vector<W> wall; std::vector<M34> stitches;
};

static Mesh pinion(float r, float z0, float z1, int teeth = 10) { Mesh m = extrude({gearOutline(teeth, r, .34f)}, z0, z1, .04f, true); m.add(lathe({{0, -.1f}, {.2f, -.1f}, {.2f, z1 + .5f}, {.12f, z1 + .6f}, {0, z1 + .62f}}, 24)); return m; }
static Mesh dauphine(float L, float w, float a, float tail, float h, float z) {   // faceted hand
    P2 q[4] = {{0, L}, {-w, a}, {0, -tail}, {w, a}}; Mesh m; V3 top{0, a, z + h};
    for (int i = 0; i < 4; i++) {
        P2 p = q[i], r = q[(i + 1) % 4]; V3 A{p.x, p.y, z}, B{r.x, r.y, z}, A0{p.x, p.y, z - .1f}, B0{r.x, r.y, z - .1f}, n = norm(cross(B - A, top - A)), s = norm(cross(B0 - A0, V3{0, 0, 1}));
        m.tri(A, B, top, n, n, n); m.quad(A0, B0, B, A, s, s, s, s); V3 d{0, 0, -1}; m.tri(A0, {0, a, z - .1f}, B0, d, d, d);
    }
    return m;
}
// Strap centre line in (y, z): s in mm from the lug. Bends down as if around a stand.
static P2 strapPath(float s) { P2 p{20.3f, -3.6f}; const int n = 40; for (int i = 0; i < n; i++) { float x = s * (i + .5f) / n, a = -(.10f + x * .021f); p = p + P2{std::cos(a), std::sin(a)} * (s / n); } return p; }
static V3 strapPoint(float s, float x, float lift) { P2 p = strapPath(s), q = strapPath(s + .05f), d = (q - p) * 20; float l = len2(d); d = d * (1 / l); return {x, p.x - d.y * lift, p.y + d.x * lift}; }

static Props make() {
    Props P;
    { std::vector<Loop> l{circle(13.9f, 180)}; for (auto s : {P2{0, 9.3f}, P2{9.2f, 7.4f}}) l.push_back(circle(.55f, 32, s)); P.plate = shape(extrude(l, -1.5f, 0, .14f, true)); }
    { Mesh m = extrude([] { std::vector<Loop> l{gearOutline(72, 4.3f, .36f)}; for (auto& s : spokes(5, 1.0f, 3.55f, .55f)) l.push_back(s); return l; }(), .15f, .45f, .05f, true); m.add(pinion(1.03f, .45f, 1.5f, 12)); P.center = shape(m); }
    { Mesh m = extrude({gearOutline(84, 5.0f, .36f)}, .6f, .95f, .05f, true); m.add(lathe({{0, .5f}, {4.35f, .5f}, {4.35f, 1.72f}, {4.2f, 1.86f}, {1.1f, 1.86f}, {1.0f, 1.76f}, {0, 1.76f}}, 128)); P.barrel = shape(m); }
    auto train = [](int n, float r, int arms, float z, float pr, float z0, float z1) { std::vector<Loop> l{gearOutline(n, r, .34f)}; for (auto& s : spokes(arms, .85f, r - .72f, .45f)) l.push_back(s); Mesh m = extrude(l, z, z + .28f, .045f, true); m.add(pinion(pr, z0, z1)); return shape(m); };
    P.third = train(64, 3.5f, 5, .62f, .8f, .1f, 1.5f); P.fourth = train(60, 3.2f, 4, 1.12f, .7f, .5f, 1.5f);
    { Loop l; for (int i = 0; i < 15; i++) { float a = TAU * i / 15; for (P2 q : {P2{1.62f, -.01f}, P2{2.18f, .10f}, P2{2.24f, .20f}, P2{2.05f, .22f}, P2{1.62f, .17f}}) l.push_back(polar(q.x, a + q.y)); }
      std::vector<Loop> v{l}; for (auto& s : spokes(4, .6f, 1.3f, .32f)) v.push_back(s); Mesh m = extrude(v, .55f, .8f, .035f, true); m.add(pinion(.6f, .8f, 1.5f, 8)); P.escape = shape(m); }
    { auto f = outline([](float x, float y) { float a = sdCapsule(x, y, {0, 0}, {-2.1f, .75f}, .34f, .2f), b = sdCapsule(x, y, {0, 0}, {1.1f, 1.25f}, .34f, .16f), c = sdCapsule(x, y, {0, 0}, {1.05f, -1.2f}, .34f, .16f); return smin(a, smin(b, c, .35f), .35f); }, 3.2f, 200); P.forkS = shape(extrude(f, .9f, 1.15f, .06f, true)); }
    auto bridge = [](auto f, float z0, float z1) { return shape(extrude(outline(f, 15, 420), z0, z1, .2f, false, .2f)); };
    auto rim = [](float x, float y) { return std::sqrt(x * x + y * y) - 13.75f; };
    P.trainB = bridge([&](float x, float y) {
        float d = sdCapsule(x, y, {11.3f, 5.2f}, {11.9f, -1.5f}, 1.9f, 1.9f); d = smin(d, sdCapsule(x, y, {11.9f, -1.5f}, {8.2f, -8.9f}, 1.9f, 1.8f), 1.2f);
        d = smin(d, sdCapsule(x, y, {10.8f, 4.2f}, C, 1.35f, .95f), 1.3f); d = smin(d, sdCapsule(x, y, {11.6f, -1.4f}, T3, 1.3f, .95f), 1.3f);
        d = smin(d, sdCapsule(x, y, {9.6f, -6.6f}, F4, 1.2f, .9f), 1.3f); d = smin(d, sdCapsule(x, y, {7.8f, -9.2f}, Es, 1.2f, .85f), 1.3f); return std::max(d, rim(x, y)); }, 2.0f, 2.75f);
    P.barrelB = bridge([&](float x, float y) { float d = smin(sdCapsule(x, y, {-11.9f, .9f}, Ba, 1.75f, 1.5f), sdCapsule(x, y, Ba, {-3.0f, 12.4f}, 1.5f, 1.75f), 1.6f); return std::max(d, rim(x, y)); }, 2.0f, 2.75f);
    P.cock = bridge([&](float x, float y) { float d = smin(sdCapsule(x, y, {-1.7f, -12.0f}, {-3.4f, -10.2f}, 2.0f, 1.5f), sdCapsule(x, y, {-3.4f, -10.2f}, Bl, 1.5f, 1.05f), 1.4f); return std::max(d, rim(x, y)); }, 3.0f, 3.7f);
    { Mesh m = lathe({{3.65f, 1.5f}, {4.15f, 1.5f}, {4.2f, 1.55f}, {4.2f, 1.95f}, {4.15f, 2.0f}, {3.65f, 2.0f}, {3.6f, 1.95f}, {3.6f, 1.55f}}, 128, true);
      auto arm = outline([](float x, float y) { return smin(std::sqrt(x * x + y * y) - .7f, sdCapsule(x, y, {-3.75f, 0}, {3.75f, 0}, .28f, .28f), .5f); }, 4.4f, 220); m.add(extrude(arm, 1.62f, 1.85f, .05f, true)); m.add(lathe({{0, .6f}, {.2f, .6f}, {.2f, 3.0f}, {0, 3.0f}}, 24)); P.balance = shape(m); }
    { Mesh one = lathe({{0, 0}, {.21f, 0}, {.21f, .34f}, {.16f, .4f}, {0, .4f}}, 20), m; for (int i = 0; i < 16; i++) if (i % 8) m.add(one, rotZ(TAU * i / 16) * move({4.18f, 0, 1.75f}) * rotY(PI / 2)); P.balScrews = shape(m); }
    P.spring = shape(tube([](float t) { float a = TAU * 9 * t, r = .62f + 1.95f * t; return V3{r * std::cos(a), r * std::sin(a), 2.4f}; }, 700, .035f, .15f, {0, 0, 1}, 8));
    { Loop half; for (int i = 0; i <= 24; i++) { float a0 = .17f, a = lerp(a0, PI - a0, i / 24.f); half.push_back(polar(.78f, a)); } Mesh h = extrude({half}, 0, .42f, .06f), m; m.add(h); m.add(h, rotZ(PI)); m.add(lathe({{0, 0}, {.76f, 0}, {.76f, .2f}, {0, .2f}}, 48)); P.screwHead = shape(m); }
    P.chaton = shape(lathe({{.52f, -.02f}, {.86f, -.02f}, {.86f, .05f}, {.8f, .1f}, {.6f, .1f}, {.52f, .02f}}, 64, true));
    P.jewel = shape(lathe({{.16f, -.3f}, {.54f, -.3f}, {.54f, .02f}, {.46f, .1f}, {.34f, .11f}, {.2f, 0}, {.16f, -.04f}}, 48, true));
    P.pivot = shape(lathe({{0, -.4f}, {.13f, -.4f}, {.13f, .02f}, {.09f, .07f}, {0, .08f}}, 24));
    P.pillar = shape(lathe({{0, 0}, {1.35f, 0}, {1.35f, 2.0f}, {0, 2.0f}}, 48));

    P.caseMid = shape(lathe({{16.4f, -7.3f}, {18.0f, -7.3f}, {18.5f, -7.1f}, {19.5f, -5.9f}, {19.9f, -5.0f}, {20.0f, -4.2f}, {20.0f, .3f}, {19.9f, .7f}, {19.5f, 1.1f}, {16.4f, 1.1f}}, 220, true));
    P.bezel = shape(lathe({{16.5f, 1.1f}, {19.3f, 1.1f}, {19.5f, 1.25f}, {19.5f, 1.55f}, {19.3f, 1.85f}, {18.6f, 2.6f}, {17.9f, 3.1f}, {17.4f, 3.25f}, {17.0f, 3.2f}, {16.75f, 3.0f}, {16.3f, 1.7f}}, 220, true));
    { auto pr = outline([](float x, float y) { return smin(sdCapsule(x, y, {15, -2.6f}, {20.2f, -2.7f}, 3.1f, 2.7f), sdCapsule(x, y, {20.2f, -2.7f}, {24.2f, -6.0f}, 2.7f, 1.35f), 1.f); }, 27, 700); Mesh l = extrude(pr, 0, 2.7f, .38f, true), m;
      M34 up; up.x = {0, 1, 0}; up.y = {0, 0, 1}; up.z = {1, 0, 0}; for (int s = 0; s < 2; s++) for (float x : {10.25f, -12.95f}) m.add(l, rotZ(PI * s) * move({x, 0, 0}) * up); P.lugs = shape(m); }
    { Mesh m = extrude({gearOutline(40, 3.0f, .34f)}, .5f, 3.6f, .3f, true), k; m.add(lathe({{0, -.6f}, {1.7f, -.6f}, {1.7f, .6f}, {0, .6f}}, 40)); m.add(lathe({{0, 3.5f}, {2.3f, 3.5f}, {2.2f, 3.8f}, {1.5f, 3.98f}, {0, 4.05f}}, 64)); k.add(m, move({20.0f, 0, -3}) * rotY(PI / 2)); P.crown = shape(k); }
    P.dialBase = shape(lathe({{0, -1.2f}, {16.35f, -1.2f}, {16.35f, -.06f}, {0, -.06f}}, 160));
    P.ring = shape(lathe({{13.35f, -.06f}, {16.35f, -.06f}, {16.35f, .5f}, {13.5f, .32f}, {13.35f, .24f}}, 200, true));
    P.baton = shape(extrude({{{-.36f, 13.7f}, {.36f, 13.7f}, {.46f, 15.7f}, {0, 16.0f}, {-.46f, 15.7f}}}, .3f, .85f, .2f)); P.dot = shape(lathe({{0, .3f}, {.15f, .3f}, {.13f, .52f}, {0, .57f}}, 20));
    P.hour = shape(dauphine(8.6f, 1.25f, 1.9f, 2.2f, .26f, 1.12f)); P.minute = shape(dauphine(12.9f, 1.0f, 2.3f, 2.6f, .24f, 1.62f));
    P.hourEdge = shape(dauphine(9.7f, 1.62f, 1.9f, 2.9f, .05f, 1.06f)); P.minuteEdge = shape(dauphine(14.2f, 1.34f, 2.3f, 3.4f, .05f, 1.56f));
    { Mesh m = tube([](float t) { return V3{0, lerp(-4.2f, 14.4f, t), 2.05f}; }, 2, .12f, .05f, {0, 0, 1}, 8); Loop st; for (int i = 0; i < 16; i++) st.push_back(polar(i % 2 ? .52f : .95f, TAU * i / 16) + P2{0, -4.6f}); m.add(extrude({st}, 1.98f, 2.12f, .04f, true)); P.second = shape(m); }
    P.hub = shape(lathe({{0, .3f}, {.62f, .3f}, {.62f, 1.9f}, {.5f, 2.0f}, {0, 2.0f}}, 40)); P.secondHub = shape(lathe({{0, 1.9f}, {.5f, 1.9f}, {.5f, 2.18f}, {.36f, 2.3f}, {0, 2.34f}}, 40));
    { Loop l{{0, 2.75f}}; for (int i = 1; i <= 24; i++) { float r = 16.6f * i / 24; l.push_back({r, 2.75f - .35f * r * r / 275}); } l.push_back({16.6f, 2.85f}); for (int i = 23; i >= 0; i--) { float r = 16.6f * i / 24; l.push_back({r, 3.65f - .6f * r * r / 275}); } P.crystalS = shape(lathe(l, 180)); }

    // Dial: two families of twelve cuts give the twelve-fold khatam and its petals.
    {
        std::vector<Tile> ts; const float g = .15f;
        for (auto& t : zellige(12, circle(13.2f, 96), {3.35f, 6.2f, 9.6f}, g)) if (t.ring) ts.push_back(t);
        Loop heart; for (int i = 0; i < 12; i++) heart.push_back(polar(3.35f / std::cos(PI / 12), TAU * (i + .5f) / 12));
        for (auto& t : zellige(12, heart, {1.15f, 2.3f}, g * .8f)) ts.push_back(t);
        std::vector<float> cls;   // pieces at the same distance from the centre share a colour
        for (auto& t : ts) { float r = len2(t.centre); bool f = false; for (float c : cls) f |= std::fabs(c - r) < .06f; if (!f) cls.push_back(r); }
        std::sort(cls.begin(), cls.end());
        static const int pal[] = {0, 4, 3, 1, 5, 3, 1, 4, 0, 3, 1, 3, 5, 1, 2, 4, 0, 3, 1, 2, 3, 0, 3, 5, 1};
        for (auto& t : ts) { Loop l = t.shape; for (P2& p : l) p = p - t.centre; float r = len2(t.centre); int c = 0; while (std::fabs(cls[c] - r) >= .06f) c++;
            t.ring = std::min(tl::RING_MAX, int(r / 13.2f * (tl::RING_MAX + 1))); P.tiles.push_back({shape(extrude({l}, -.06f, .3f, std::min(.05f, std::sqrt(area(l)) * .08f))), t, pal[c % 25]}); }
    }
    // Strap
    { const float L = 62; auto half = [&](float s) { return lerp(9.9f, 8.1f, smooth(clampf(s / 45))); };
      Mesh m = patch(72, 160, [&](float u, float v) { float s = v * L, a = -TAU * u, c = std::cos(a), q = std::sin(a), hw = half(s), th = lerp(1.75f, 1.2f, clampf(s / 25));
          float x = std::copysign(std::pow(std::fabs(c), .22f), c) * hw, z = std::copysign(std::pow(std::fabs(q), .5f), q) * th; float pad = q > 0 ? .55f * (1 - smooth(clampf(s / 50))) * std::exp(-std::pow(x / (hw * .72f), 6.f)) : 0; return strapPoint(s, x, z + pad); });
      P.strapS = shape(m); P.stitch = shape(tube([](float t) { return V3{0, lerp(-.8f, .8f, t), .16f * std::sin(PI * t)}; }, 8, .17f, .12f, {0, 0, 1}, 8));
      for (int side = 0; side < 2; side++) for (float s = 1.6f; s < L; s += 2.5f) { float x = (side ? 1 : -1) * (half(s) - 1.45f), th = lerp(1.75f, 1.2f, clampf(s / 25)) - .02f; V3 a = strapPoint(s, x, th), d = norm(strapPoint(s + .1f, x, th) - a), X{1, 0, 0}; P.stitches.push_back({X, d, cross(X, d), a}); } }
    // Hero wall: the same cutter at architectural size.
    { for (auto& t : zellige(12, circle(118, 64), {16, 30, 46, 62, 80}, 1.1f)) { Loop l = t.shape; for (P2& p : l) p = p - t.centre; P.wall.push_back({shape(extrude({l}, 0, 2.6f, .5f)), int(hash01(t.ring, 5) * 3) % 3, {t.centre.x, t.centre.y, 0}}); } P.wallBaseS = shape(extrude({circle(200, 24)}, -1, .2f)); }
    return P;
}

int main(int argc, char** argv) {
    static const Props P = make();
    auto build = [](float t, World& w) {
        using namespace tl;
        const bool hero = t >= HERO; const V3 Z{0, 0, 1};
        // ---- the watch as a whole ----
        float flip = smoother(ramp(t, FLIP - .05f, DIAL)), lift = std::sin(PI * flip);
        M34 Q = rotY(PI * (1 - flip)) * rotX(-.35f * lift); Q.o = {0, 0, lift * 6};
        if (hero) { float u = t - HERO; Q = rotX(-.10f) * rotY(lerp(.46f, -.15f, smooth(ramp(u, -.8f, 5.2f)))); Q.o = {0, 0, 0}; }
        const M34 mv = Q * rotY(PI) * move({0, 0, 1.4f + 1.5f * MS}) * scale(MS);
        unsigned id = 1;
        auto at = [](P2 p, float a = 0) { return move({p.x, p.y, 0}) * rotZ(a); };

        // ---- movement: visible until the dial covers it ----
        float intro = ticks(t, BEAT, BEAT) * (t < PLATE), step = t < PLATE ? intro : 4 + ticks(t, ALIVE, E8), a = step * TAU / 72 * 1.5f;
        if (t < DIAL + .3f) {
            w.add(P.center, brass, mv * at(C, a), id);
            auto fly = [&](float land, float dur, V3 from, float hover = 1.6f) { return Arrive(t, land, dur, from, Z, hover); };
            auto put = [&](const Arrive& f, const ShapeP& s, const Material& m, M34 l) { if (f.visible) w.add(s, m, mv * move(f.offset) * l, id++); };
            Arrive pl = fly(PLATE, .95f, {0, 0, -46}, 0); pl.offset.z -= 3.2f * (1 - pl.snap); put(pl, P.plate, plateM, {});
            for (size_t i = 0; i < 6; i++) put(pl, P.pillar, steel, at(screwAt[i]) * (i == 5 ? M34{{1, 0, 0}, {0, 1, 0}, {0, 0, 1.5f}, {}} : M34{}));
            auto gear = [&](float land, V3 from, const ShapeP& s, const Material& m, P2 p, float ang) { Arrive f = fly(land, 1.05f, from); if (f.visible) w.add(s, m, mv * move(f.offset) * at(p, ang + (1 - f.glide) * 4.f) * rotX((1 - f.glide) * 1.1f), id++); };
            gear(BARREL, {-26, 20, 24}, P.barrel, drum, Ba, -a * .25f); gear(THIRD, {28, 6, 26}, P.third, brass, T3, -a * 4.2f); gear(FOURTH, {16, -30, 26}, P.fourth, brass, F4, a * 9); gear(ESCAPE, {-14, -30, 28}, P.escape, polished, Es, -step * TAU / 30);
            Arrive fk = fly(FORK, 1, {-28, -14, 24}); float beat = t > ALIVE ? std::sin(TAU * (t - ALIVE) / (2 * E8)) : 0; put(fk, P.forkS, polished, at({-3.95f, -6.1f}, .12f + .09f * clampf(beat * 6, -1, 1)));
            Arrive tb = fly(TRAIN_BRIDGE, 1.1f, {30, -4, 22}, 2), bb = fly(BARREL_BRIDGE, 1.1f, {-26, 22, 22}, 2), ck = fly(COCK, 1.1f, {-16, -30, 22}, 2), bl = fly(BALANCE, 1.1f, {-30, -8, 24}, 2);
            put(tb, P.trainB, rhodium, {}); put(bb, P.barrelB, rhodium, {}); put(ck, P.cock, rhodium, {});
            auto jewel = [&](const Arrive& f, P2 p, float z) { M34 l = move({p.x, p.y, z}); put(f, P.chaton, gold, l); put(f, P.jewel, ruby, l * move({0, 0, .06f})); put(f, P.pivot, polished, l * move({0, 0, .06f})); };
            jewel(tb, C, 2.75f); jewel(tb, T3, 2.75f); jewel(tb, F4, 2.75f); jewel(tb, Es, 2.75f); jewel(bb, Ba, 2.75f); jewel(ck, Bl, 3.7f);
            for (int i = 0; i < 6; i++) { float land = i == 5 ? ALIVE : SCREWS + i * SCREW_STEP; Arrive s = fly(land, .75f, {screwAt[i].x * .6f, screwAt[i].y * .6f, 26}, 2.4f); put(s, P.screwHead, blued, move({screwAt[i].x, screwAt[i].y, i == 5 ? 3.68f : 2.73f}) * rotZ(i * 1.3f + (1 - s.snap) * 9)); }
            float swing = t > ALIVE ? 2.3f * smooth(ramp(t, ALIVE, ALIVE + .5f)) * std::sin(TAU * (t - ALIVE) / (2 * E8)) : 0;
            if (bl.visible) { M34 l = mv * move(bl.offset) * at(Bl); w.add(P.balance, gold, l * rotZ(.5f + swing), id++); w.add(P.balScrews, polished, l * rotZ(.5f + swing), id++); w.add(P.spring, blued, l * rotZ(swing * .45f), id++); }
        }
        // ---- case ----
        Arrive cs(t, CASE, .85f, {0, 0, 60}, Z, 3); if (hero) cs.offset = {};
        if (cs.visible) { M34 q = Q * move(cs.offset); w.add(P.caseMid, goldSatin, q); w.add(P.lugs, gold, q); w.add(P.crown, gold, q * move({0, 0, 0})); }
        // ---- dial ----
        Arrive di(t, DIAL, .8f, {0, 0, 55}, Z, 3);
        if (di.visible) { M34 q = Q * move(di.offset); w.add(P.dialBase, grout, q); w.add(P.ring, chapter, q); for (int i = 0; i < 60; i++) if (i % 5) w.add(P.dot, gold, q * rotZ(TAU * i / 60)* move({0, 15.0f, 0})); }
        for (size_t i = 0; i < P.tiles.size(); i++) {
            const auto& k = P.tiles[i]; unsigned h = (unsigned)i; float ang = std::atan2(k.t.centre.y, k.t.centre.x) / TAU; ang -= std::floor(ang);
            float land = RINGS + std::min(k.t.ring, RING_MAX) * RING_STEP + ang * RING_SPREAD; Arrive f(t, land, .7f, {k.t.centre.x * .55f, k.t.centre.y * .55f, 34}, Z, 1.2f); if (!f.visible) continue;
            float g = 1 - f.glide, tilt = .022f; M34 l = move(V3{k.t.centre.x, k.t.centre.y, hash01(h, 3) * .05f} + f.offset) * rot({hash01(h, 4) - .5f, hash01(h, 5) - .5f, .2f}, g * 5) * rotX((hash01(h, 6) - .5f) * 2 * tilt) * rotY((hash01(h, 8) - .5f) * 2 * tilt);
            w.add(k.s, tileM[k.col], Q * l, 1000 + h);
        }
        for (int i = 0; i < 12; i++) { Arrive f(t, MARKERS + i * MARKER_STEP, .6f, {0, 0, 24}, Z, 1); if (f.visible) w.add(P.baton, gold, Q * move(f.offset) * rotZ(-TAU * i / 12)); }
        // ---- hands at ten past ten ----
        float sec = 25 * 6 * PI / 180 + ticks(t, SECOND + E8, E8) * TAU / 240;
        auto hand = [&](float land, const ShapeP& s, const Material& m, float target, float spin) { Arrive f(t, land, .75f, {0, 0, 30}, Z, 2.2f); if (f.visible) w.add(s, m, Q * move(f.offset) * rotZ(-(target + (1 - f.glide) * spin))); };
        hand(HOUR, P.hub, gold, 0, 0); hand(HOUR, P.hourEdge, handEdge, (10 + 9 / 60.f) / 12 * TAU, 3); hand(MINUTE, P.minuteEdge, handEdge, 9.3f / 60 * TAU, 4); hand(HOUR, P.hour, handGold, (10 + 9 / 60.f) / 12 * TAU, 3); hand(MINUTE, P.minute, handGold, 9.3f / 60 * TAU, 4); hand(SECOND, P.second, lacquer, sec, 6); hand(SECOND, P.secondHub, gold, 0, 0);
        Arrive cr(t, CRYSTAL, 1.15f, {0, -18, 46}, Z, 4); if (cr.visible) { M34 l = Q * move(cr.offset) * rotX(.5f * (1 - cr.glide)); w.add(P.crystalS, crystal, l); w.add(P.bezel, gold, l); }

        // ---- cameras and light, one block per shot ----
        w.sky = {.085f, .086f, .095f}; w.ground = {.035f, .031f, .027f};
        const V3 warm{1, .86f, .68f}, cool{.72f, .85f, 1}, white{1, .97f, .92f}; Key k;
        if (t < DIAL) {
            static const std::vector<Key> cam{{0, {13, -21, 15}, {1.8f, -2.6f, 3.6f}, 22, .3f}, {2.2f, {-4, -27, 21}, {.2f, -.8f, 3.6f}, 25, .3f}, {3.3f, {-15, -64, 96}, {0, 1.5f, 2}, 28, .8f},
                {5.6f, {17, -58, 102}, {0, 2, 2}, 27, .8f}, {6.95f, {-14, -36, 48}, {-4, -4, 4}, 24, .6f}, {7.45f, {-13, -36, 50}, {-4, -4, 4}, 24, .6f}, {8.3f, {0, -30, 150}, {0, 0, 0}, 25, .8f}, {8.76f, {2, -48, 118}, {0, 0, 0}, 25, .8f}};
            k = track(cam, t); float sw = smooth(ramp(t, .1f, 2.2f)), up = smooth(ramp(t, 2.3f, 3.4f));
            w.lights.push_back(Light::aim({lerp(-60, 34, sw), 30, 42}, {0, 0, 3}, 16, 60, warm, lerp(7, 3, up), .7f));
            w.lights.push_back(Light::aim({-55, 60, 75}, {0, 0, 0}, 70, 70, white, 4.6f * up, .6f)); w.lights.push_back(Light::aim({75, 5, 45}, {0, 0, 0}, 22, 90, cool, lerp(.7f, 4, up), .6f)); w.lights.push_back(Light::aim({0, -90, 60}, {0, 0, 0}, 90, 26, warm, 1.7f * up, .7f));
            w.backIn = V3{.014f, .012f, .011f} * lerp(.35f, 1.3f, up); w.backOut = {.002f, .002f, .0025f}; w.exposure = lerp(2.4f, 1.55f, up) + smooth(ramp(t, 7.5f, 8.6f)) * .85f; w.fade = smooth(ramp(t, -.05f, .22f));
        } else if (!hero) {
            static const std::vector<Key> cam{{8.74f, {2, -48, 118}, {0, 0, 0}, 25, .8f}, {10.6f, {12, -42, 100}, {0, 0, 0}, 26, .7f}, {12.3f, {0, -26, 110}, {0, 0, 0}, 26, .7f}, {13.6f, {-18, -54, 74}, {0, 1, 1}, 26, .5f}, {15.01f, {-10, -58, 92}, {0, 0, 1}, 28, .6f}};
            k = track(cam, t); float sw = smooth(ramp(t, 13.4f, 15));
            w.lights.push_back(Light::aim({-55, 60, 75}, {0, 0, 0}, 70, 70, white, 4.6f, .6f)); w.lights.push_back(Light::aim({75, 5, 45}, {0, 0, 0}, 22, 90, cool, 4, .6f)); w.lights.push_back(Light::aim({0, -90, 60}, {0, 0, 0}, 90, 26, warm, 1.7f, .7f));
            w.lights.push_back(Light::aim({lerp(-90, 70, sw), 70, 60}, {0, 0, 0}, 9, 90, white, 13 * std::sin(PI * sw), .8f, .3f));
            w.backIn = {.018f, .016f, .015f}; w.backOut = {.002f, .002f, .0025f}; w.exposure = 2.6f;
        } else {
            for (int s = 0; s < 2; s++) { M34 q = Q * rotZ(PI * s); w.add(P.strapS, strapM, q); for (auto& m : P.stitches) w.add(P.stitch, thread, q * m); }
            M34 wl = move({0, 14, -62}); w.add(P.wallBaseS, wallBase, wl); for (size_t i = 0; i < P.wall.size(); i++) { unsigned h = (unsigned)i; w.add(P.wall[i].s, wallM[P.wall[i].col], wl * move(P.wall[i].at) * rotX((hash01(h, 6) - .5f) * .05f) * rotY((hash01(h, 8) - .5f) * .05f), 5000 + h); }
            static const std::vector<Key> cam{{14.9f, {14, -34, 118}, {0, 0, -1}, 30, 1.5f}, {17.0f, {5, -16, 148}, {0, -6.5f, -2}, 30, 1.6f}, {20.1f, {-3, -10, 154}, {0, -7, -2}, 30, 1.6f}};
            k = track(cam, t); float sw = smooth(ramp(t, 15, 17.4f));
            w.lights.push_back(Light::aim({-85, 85, 85}, {0, 0, 0}, 80, 80, white, 5.2f, .6f)); w.lights.push_back(Light::aim({95, 10, 40}, {0, 0, 0}, 24, 120, cool, 4.5f, .6f)); w.lights.push_back(Light::aim({0, -110, 70}, {0, 0, 0}, 110, 30, warm, 2.6f, .7f)); w.lights.push_back(Light::aim({-10, 20, 170}, {0, 0, 0}, 60, 60, white, .55f, .8f));
            w.lights.push_back(Light::aim({lerp(-110, 90, sw), 60, 90}, {0, 0, 0}, 9, 110, white, 11 * std::sin(PI * sw), .8f, .35f)); w.lights.push_back(Light::aim({0, 95, -30}, {0, 0, -62}, 120, 20, warm, 3.2f, .7f));
            w.exposure = 3.0f; w.fade = 1 - smooth(ramp(t, 19.45f, 19.95f)); w.vignette = .55f;
        }
        w.cam.eye = k.eye; w.cam.at = k.at; w.cam.fov = k.fov; w.cam.lens = k.lens; if (hero) w.cam.focus = length(k.eye) - 2;
    };
    return run(argc, argv, build, {tl::HERO});
}
