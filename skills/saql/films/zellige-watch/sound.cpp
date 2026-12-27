// Score and effects for the Zellige watch. D Hijaz, 96 BPM. Every hit reads its time from timeline.hpp.
#include "film/synth.hpp"
#include "timeline.hpp"
using namespace synth;
int main(int c, char** v) {
    if (c != 2) { std::fprintf(stderr, "usage: sound out.wav\n"); return 2; }
    using namespace tl; Track t(LENGTH);
    const float scale[] = {62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79, 81};   // D Eb F# G A Bb C ...

    // --- opening: a low breath and a clock waking up
    pad(t, 0, 3.4f, {38, 45, 50}, .10f, 1.2f, .8f, 180, 900);
    for (int i = 1; i <= 4; i++) { tick(t, i * BEAT, .34f + .05f * i, i % 2 ? -.2f : .2f, i % 2); strike(t, i * BEAT, 610, .05f, 0, .6f, METAL, 0); }
    pluck(t, .3f, 50, .26f, -.1f, 3); pluck(t, 2 * BEAT + E8, 57, .16f, .2f); pluck(t, 3 * BEAT, 58, .16f, .2f); pluck(t, 3 * BEAT + E8, 57, .16f, .1f);
    whoosh(t, PLATE - .95f, .95f, .55f, -.4f, .4f, 120, 1500, .97f);

    // --- the movement: each part has its own weight
    auto land = [&](float at, float hz, float g, float pan, const std::vector<Mode>& m) { whoosh(t, at - .62f, .62f, .15f, pan * 1.6f, pan * .4f, 500, 3600, .95f); strike(t, at, hz, g, pan, .3f, m); };
    land(PLATE, 196, .62f, 0, HEAVY); sub(t, PLATE, 1.2f, 95, 44, .55f, 3.2f);
    land(BARREL, 392, .36f, -.4f, HEAVY); land(THIRD, 880, .28f, .4f, METAL); land(FOURTH, 1046, .26f, .2f, METAL); land(ESCAPE, 1318, .24f, -.1f, METAL); land(FORK, 1568, .2f, -.3f, METAL);
    land(TRAIN_BRIDGE, 311, .42f, .4f, HEAVY); land(BARREL_BRIDGE, 293, .42f, -.4f, HEAVY); land(BALANCE, 740, .28f, -.4f, METAL); land(COCK, 330, .4f, -.3f, HEAVY);
    auto screw = [&](float at, float pan) { for (int k = 0; k < 6; k++) tick(t, at - .16f + k * .026f, .09f, pan); strike(t, at, 1864, .16f, pan, .25f, METAL); };
    for (int i = 0; i < 5; i++) screw(SCREWS + i * SCREW_STEP, -.5f + i * .25f);
    screw(ALIVE, -.2f);
    // Groove: bendir with a Gnawa-like iron pattern
    auto groove = [&](float from, float to, float g, bool iron) { for (int i = 0; from + i * E8 < to - .01f; i++) { float at = from + i * E8; int k = i % 8; if (k == 0 || k == 3) drum(t, at, .62f * g, true); if (k == 2 || k == 6) drum(t, at, .34f * g, false, .15f); if (k == 7) drum(t, at, .2f * g, false, -.15f);
        if (iron) { shaker(t, at, .13f * g, .35f); shaker(t, at + E8 * .5f, .06f * g, -.35f); shaker(t, at + E8 * .72f, .09f * g, .35f); } } };
    groove(PLATE + 2 * BEAT, 12 * BEAT, .8f, false); groove(PLATE, PLATE + E8, 1, false);
    { const int r[] = {50, 57, 62, 57, 51, 57, 62, 57, 50, 57, 62, 66, 67, 66, 63}; for (int i = 0; i < 14; i++) pluck(t, PLATE + i * E8, r[i], i % 4 ? .17f : .24f, i % 2 ? .3f : -.3f, 1.4f, .45f); }
    pad(t, PLATE, 12 * BEAT - PLATE + .5f, {38, 50, 57, 62}, .055f, .6f, .7f, 300, 1700);
    for (float at = ALIVE; at < HERO - .01f; at += E8) tick(t, at, at < FLIP ? .3f : .13f, 0, int((at - ALIVE) / E8 + .5f) % 2);

    // --- the flip: air, then the case shuts
    whoosh(t, FLIP - .1f, 1.36f, .95f, -.9f, .9f, 140, 2400, .55f); land(CASE, 233, .55f, 0, HEAVY); land(DIAL, 174, .42f, 0, HEAVY); sub(t, DIAL, 1.6f, 110, 37, .55f, 2.4f); drum(t, DIAL, .5f, true);

    // --- zellige: each ring rings one step higher in the scale
    for (int r = 0; r <= RING_MAX; r++) for (int k = 0; k < 6; k++) { float at = RINGS + r * RING_STEP + RING_SPREAD * k / 6; strike(t, at, note(scale[r] + (k % 3 == 2 ? 24 : 12)), .17f * (k ? .55f : 1), std::sin(k * TAU / 6) * .7f, .4f, CERAMIC, .5f); }
    { const int m[] = {62, 0, 63, 66, 67, 0, 66, 63, 62, 0, 69, 67, 66}; for (int i = 0; i < 13; i++) if (m[i]) pluck(t, DIAL + i * E8 - 0, m[i] - 12, .27f, -.15f, 1.7f, .55f); }
    groove(DIAL, 19 * BEAT, .85f, true); pad(t, DIAL, 5 * BAR - DIAL + .4f, {38, 50, 55, 62}, .06f, .8f, .5f, 350, 2600);
    for (int i = 0; i < 12; i++) strike(t, MARKERS + i * MARKER_STEP, 1174.7f * std::pow(2.f, i / 12.f), .11f, std::sin(TAU * i / 12) * .8f, .35f, METAL);

    // --- hands and crystal: thin out, then hold the breath
    land(HOUR, 587, .34f, -.2f, METAL); drum(t, HOUR, .55f, true); land(MINUTE, 740, .32f, .2f, METAL); drum(t, MINUTE, .5f, true); land(SECOND, 880, .3f, 0, METAL); drum(t, SECOND, .5f, true);
    pluck(t, HOUR, 50, .28f); pluck(t, MINUTE, 54, .28f); pluck(t, SECOND, 57, .3f);
    whoosh(t, CRYSTAL - 1.1f, 1.1f, .4f, .8f, -.2f, 700, 6500, .96f); strike(t, CRYSTAL, 1174.7f, .36f, 0, .9f, GLASS, .2f); sub(t, CRYSTAL, .7f, 120, 60, .35f, 6);
    pad(t, CRYSTAL, HERO - CRYSTAL + .1f, {62, 69, 74}, .05f, .5f, .05f, 500, 5000); whoosh(t, HERO - .7f, .75f, .6f, -.6f, .6f, 300, 5000, .93f);

    // --- hero
    sub(t, HERO, 2.4f, 130, 36.7f, .95f, 1.7f); strike(t, HERO, 587.3f, .22f, 0, .9f, GLASS, .2f); groove(HERO, HERO + 6 * BEAT, 1, true);
    pad(t, HERO, 4.9f, {38, 50, 57, 62, 66}, .075f, .08f, 1.9f, 2600, 500);
    { const int m[] = {74, 0, 72, 70, 69, 0, 70, 69, 67, 66, 0, 67}; for (int i = 0; i < 12; i++) if (m[i]) { pluck(t, HERO + i * E8, m[i] - 12, .34f, -.12f, 2, .62f, .4f); if (i % 2 == 0) pluck(t, HERO + i * E8, m[i], .1f, .3f, 1.5f, .7f, .5f); } }
    float end = HERO + 6 * BEAT; for (int m : {50, 57, 62, 66}) pluck(t, end + (m - 50) * .004f, m, .3f, (m - 58) * .03f, 1.25f, .5f, .5f); drum(t, end, .7f, true); strike(t, end, 1174.7f, .16f, .2f, .9f, GLASS, 0);
    tick(t, end + E8, .26f); tick(t, end + 2 * E8, .22f, 0, true); tick(t, end + 3 * E8, .16f);
    t.reverb();
    for (int i = 0; i < t.n; i++) { float x = (t.n - i) / float(RATE), g = std::min(1.f, x / .6f); t.l[i] *= g; t.r[i] *= g; }
    return t.save(v[1]) ? 0 : 3;
}
