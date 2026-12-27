// Behaviour of the film engine. Build and run: python3 tests/run.py
#include "film/motion.hpp"
#include "film/synth.hpp"
#include "film/trace.hpp"
using namespace film;
static int failed = 0, ran = 0;
static void check(const char* what, bool ok) { ran++; if (!ok) failed++; std::printf("%s %s\n", ok ? "ok  " : "FAIL", what); }
static bool near(float a, float b, float e) { return std::fabs(a - b) <= e; }
static float volume(const Mesh& m) { double v = 0; for (auto& t : m.t) v += dot(t.a, cross(t.b, t.c)) / 6.0; return (float)v; }
static bool normalsAgree(const Mesh& m) { for (auto& t : m.t) if (dot(norm(cross(t.b - t.a, t.c - t.a)), norm(t.na + t.nb + t.nc)) < .3f) return false; return true; }

static void geometry() {
    Mesh c = lathe({{0, 0}, {2, 0}, {2, 3}, {0, 3}}, 256);
    check("a turned cylinder has the volume of a cylinder", near(volume(c), PI * 4 * 3, .05f)); check("a turned part faces outwards", normalsAgree(c));
    Mesh p = extrude({circle(3, 200), circle(1, 200)}, 0, 2);
    check("a hole removes material from an extruded part", near(volume(p), PI * 8 * 2, .05f)); check("walls of a hole face into the hole", normalsAgree(p));
    Mesh b = extrude({circle(3, 200)}, 0, 2, .3f), sharp = extrude({circle(3, 200)}, 0, 2);
    check("a bevel only cuts the edge", volume(b) < volume(sharp) && volume(b) > volume(sharp) - PI * 6 * .3f * .3f / 2 - .05f);
    std::vector<Loop> g{gearOutline(40, 4, .4f)}; for (auto& s : spokes(5, 1, 3, .5f)) g.push_back(s);
    float a = area(g[0]); for (size_t i = 1; i < g.size(); i++) a -= std::fabs(area(g[i]));
    check("a gear with five windows keeps exactly its outline area", near(volume(extrude(g, 0, 1)), a, .02f));
    auto o = outline([](float x, float y) { return std::fabs(std::sqrt(x * x + y * y) - 3) - 1; }, 5, 300);
    check("the outline of a ring has two loops, one of them a hole", o.size() == 2 && area(o[0]) * area(o[1]) < 0);
    check("a tube is closed", near(volume(tube([](float t) { return V3{0, 0, t * 5}; }, 4, 1, 1, {0, 1, 0}, 64)), PI * 5, .1f));
}
static void zelligeRules() {
    auto t = zellige(12, circle(10, 96), {3, 6}, 0); float s = 0; for (auto& k : t) s += area(k.shape);
    check("zellige with no joint fills the whole disc", near(s, area(circle(10, 96)), .5f));
    auto j = zellige(12, circle(10, 96), {3, 6}, .2f); float s2 = 0; bool convex = true, twelve = true;
    for (auto& k : j) { s2 += area(k.shape); for (size_t i = 0; i < k.shape.size(); i++) { size_t n = k.shape.size(); if (cross2(k.shape[(i + 1) % n] - k.shape[i], k.shape[(i + 2) % n] - k.shape[(i + 1) % n]) < -1e-3f) convex = false; } }
    std::map<int, int> per; for (auto& k : j) per[k.ring]++; for (auto& r : per) if (r.first && r.second % 12) twelve = false;
    check("joints leave space between tiles", s2 < s * .97f && s2 > s * .7f); check("every tile is a cuttable convex piece", convex); check("every ring repeats twelve times", twelve);
    bool mirror = true; for (auto& a : j) { bool f = false; for (auto& b : j) f |= len2(P2{a.centre.x, -a.centre.y} - b.centre) < 1e-2f; mirror &= f; }
    check("the pattern is its own mirror image", mirror);
}
static void tracing() {
    Mesh m; { uint32_t h = 1; auto r = [&] { h = hash(h + 77); return h / 4294967296.f * 10 - 5; }; for (int i = 0; i < 600; i++) { V3 a{r(), r(), r()}, b = a + V3{r(), r(), r()} * .3f, c = a + V3{r(), r(), r()} * .05f, n = norm(cross(b - a, c - a)); m.tri(a, b, c, n, n, n); } }
    Material mt; Moment mo; ShapeP soup = shape(m); mo.w.add(soup, mt, rotX(.7f) * scale(1.3f)); mo.w.add(soup, mt, move({4, 1, 0}) * rotY(1)); mo.prepare(); bool same = true, anySame = true; int hits = 0; uint32_t h = 5; auto r = [&] { h = hash(h + 13); return h / 4294967296.f * 2 - 1; };
    for (int i = 0; i < 4000; i++) {
        Ray ray{V3{r(), r(), r()} * 9, norm({r(), r(), r()})}; float best = 1e30f;
        for (auto& p : mo.w.parts) for (auto& t : m.t) { V3 a = p.at.pt(t.a), e1 = p.at.pt(t.b) - a, e2 = p.at.pt(t.c) - a, pv = cross(ray.d, e2); float d = dot(e1, pv); if (std::fabs(d) < 1e-9f) continue; V3 tv = ray.o - a, q = cross(tv, e1); float u = dot(tv, pv) / d, v = dot(ray.d, q) / d, k = dot(e2, q) / d; if (u >= 0 && v >= 0 && u + v <= 1 && k > 1e-4f) best = std::min(best, k); }
        Hit x; bool f = mo.trace(ray, x, false); Hit y; bool f2 = mo.trace(ray, y, false, true); hits += f; if (f != (best < 1e29f) || (f && !near(x.t, best, 2e-3f))) same = false; if (f2 != f) anySame = false;
    }
    check("the box tree finds the same nearest hit as testing every triangle", same && hits > 500); check("shadow rays agree with camera rays", anySame);
    // Regression: an empty box used to swallow the tree and turn a mesh into one giant leaf.
    size_t biggest = 0; Shape sh(extrude({circle(5, 400)}, 0, 1)); for (auto& w : sh.bvh.w) for (int k = 0; k < 4; k++) if (w.lx[k] < 1e29f) biggest = std::max(biggest, (size_t)w.count[k]);
    check("no leaf of a large flat disc holds more than 64 triangles", biggest > 0 && biggest <= 64);
}
static V3 mean(const Material& mt, float light) {   // a ball inside a uniform white room
    static ShapeP ball = shape(lathe([] { Loop l; for (int i = 0; i <= 64; i++) l.push_back({std::sin(PI * i / 64), -std::cos(PI * i / 64)}); l.front().x = l.back().x = 0; return l; }(), 128));
    Quality q; q.w = q.h = 48; q.spp = q.maxSpp = 256; q.slots = 1; q.denoise = false;
    Image im = render([&](float, World& w) { w.add(ball, mt, M34{}); w.sky = w.ground = w.backIn = w.backOut = V3{1, 1, 1} * light; w.cam.eye = {0, 0, 9}; w.cam.fov = 8; }, 0, q, 1); V3 s; for (V3 c : im.p) s += c; return s / float(im.p.size());
}
static void light() {
    Material white{COAT, {1, 1, 1}, .5f, .04f}, mirror{METAL, {1, 1, 1}, .15f}, grey{COAT, {.5f, .5f, .5f}, .5f, 0}, glass{GLASS, {1, 1, 1}, 0, .04f};
    float w = lum(mean(white, 1)), k = lum(mean(mirror, 1)), g = lum(mean(grey, 1)), c = lum(mean(glass, 1));
    std::printf("     white %.3f mirror %.3f grey %.3f glass %.3f\n", w, k, g, c);
    check("no material creates light", w <= 1.02f && k <= 1.02f && c <= 1.02f); check("a white glazed ball returns nearly all light", w > .9f); check("a mirror returns nearly all light", k > .95f); check("clear glass loses no light", c > .97f); check("a half grey ball returns half the light", near(g, .5f, .04f));
    // A softbox above a matte plate: compare with numeric integration.
    Material matte{COAT, {.6f, .6f, .6f}, 1, 0}; Quality q; q.w = q.h = 16; q.spp = q.maxSpp = 1024; q.slots = 1; q.denoise = false; Light l = Light::aim({0, 0, 5}, {0, 0, 0}, 4, 4, {1, 1, 1}, 3, 0);
    ShapeP plate = shape(extrude({circle(50, 64)}, -1, 0)); Image im = render([&](float, World& W) { W.add(plate, matte, M34{}); W.lights.push_back(l); W.sky = W.ground = {}; W.cam.eye = {0, -3, 6}; W.cam.fov = .2f; }, 0, q, 1);
    double e = 0; for (int i = 0; i < 100; i++) for (int j = 0; j < 100; j++) { double x = (i + .5) / 25 - 2, y = (j + .5) / 25 - 2, d2 = x * x + y * y + 25; e += 3 * .6 / PI * (25 / d2) / d2 * 16 / 1e4; }
    V3 s; for (V3 c2 : im.p) s += c2; float got = lum(s) / im.p.size(); std::printf("     plate %.4f expected %.4f\n", got, e); check("a softbox lights a plate as physics predicts", near(got, (float)e, (float)e * .05f));
}
static void pictures() {
    Material mt{COAT, {.8f, .2f, .1f}, .3f}; auto s = shape(extrude({circle(1, 64)}, 0, .3f, .05f)); auto b = [&](float t, World& w) { w.add(s, mt, move({t * 20, 0, 0})); w.lights.push_back(Light::aim({3, 4, 6}, {0, 0, 0}, 4, 4, {1, 1, 1}, 4)); w.cam.eye = {0, 0, 9}; w.cam.fov = 40; };
    Quality q; q.w = q.h = 96; q.spp = q.maxSpp = 16; World w; auto a = grade(render(b, 0, q, 3, nullptr, &w), w, 3), c = grade(render(b, 0, q, 3), w, 3); check("the same frame renders identically twice", a == c);
    auto width = [&](float sh) { Quality z = q; z.shutter = sh; Image im = render(b, 0, z, 3); int n = 0; for (int x = 0; x < 96; x++) n += im.at(x, 48).x > .06f; return n; }; check("a longer shutter smears a moving part", width(4) > width(.01f) + 6);
    { auto two = [&](float t, World& w) { b(0, w); w.fade = 1; if (t < 1) { w.parts.clear(); w.backIn = w.backOut = {1, 0, 0}; } else w.backIn = w.backOut = {0, 0, 1}; };
      Quality z = q; z.cuts = {1}; Image after = render(two, 1, z, 1), before = render(two, 1 - 1 / 90.f, z, 1), late = render(two, 1.005f, z, 1); V3 a0 = after.at(2, 2), b0 = before.at(2, 2), c0 = late.at(2, 2);
      check("a frame on a hard cut shows only one shot", a0.x == 0 && a0.z > .9f && b0.x > .9f && b0.z == 0 && c0.x == 0); }
    Quality hi = q; hi.spp = hi.maxSpp = 1024; hi.denoise = false; Image ref = render(b, 0, hi, 9); Quality n = q; n.spp = n.maxSpp = 8; n.denoise = false; Image raw = render(b, 0, n, 3); n.denoise = true; Image cl = render(b, 0, n, 3); auto err = [&](const Image& i) { double e = 0; for (size_t k = 0; k < i.p.size(); k++) { V3 d = i.p[k] - ref.p[k]; e += dot(d, d); } return e; };
    std::printf("     error raw %.3f cleaned %.3f\n", err(raw), err(cl)); check("noise cleaning moves the picture closer to the truth", err(cl) < err(raw) * .7);
}
static void timing() {
    Arrive before(1, 2, .8f, {9, 0, 0}, {0, 0, 1}, 1), seat(2, 2, .8f, {9, 0, 0}, {0, 0, 1}, 1); check("a part is hidden until its flight begins", !before.visible); check("a part is exactly seated at its landing time", seat.visible && length(seat.offset) < 1e-5f);
    check("a clockwork advances one step per period", near(ticks(3.99f, 0, 1), 4, 1e-3f) && ticks(-1, 0, 1) == 0);
    std::vector<Key> k{{0, {0, 0, 0}, {}, 30, 1}, {1, {5, 0, 0}, {}, 40, 1}, {3, {6, 0, 0}, {}, 20, 1}}; check("the camera passes through its keys", near(track(k, 1).eye.x, 5, 1e-4f) && near(track(k, 1).fov, 40, 1e-3f)); const float e = .002f; V3 in = (track(k, 1).eye - track(k, 1 - e).eye) / e, out = (track(k, 1 + e).eye - track(k, 1).eye) / e; check("the camera keeps its speed through a key", length(in - out) < .1f && length(in) > .5f);
    check("the camera path has no jumps", length(track(k, .9999f).eye - track(k, 1.0001f).eye) < .01f);
    synth::Track t(1); synth::pluck(t, .2f, 69, .5f, 0, .7f, .5f, 0); int z = 0; for (int i = 14400; i < 33600; i++) z += t.l[i - 1] < 0 && t.l[i] >= 0; float before2 = 0; for (int i = 0; i < 9500; i++) before2 += std::fabs(t.l[i]); std::printf("     A4 crossings in 0.4s: %d\n", z); check("a sound never starts before its moment", before2 == 0);
}
int main() { geometry(); zelligeRules(); tracing(); light(); pictures(); timing(); std::printf("%d checks, %d failed\n", ran, failed); return failed ? 1 : 0; }
