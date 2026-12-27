#pragma once
// The one list of moments. film.cpp animates to it and sound.cpp plays to it.
namespace tl {
constexpr float BEAT = .625f, E8 = BEAT / 2, BAR = BEAT * 4, LENGTH = 20;   // 96 BPM, 8 bars
// Movement
constexpr float PLATE = 5 * BEAT, BARREL = PLATE + E8, THIRD = BARREL + E8, FOURTH = THIRD + E8, ESCAPE = FOURTH + E8, FORK = ESCAPE + E8;
constexpr float TRAIN_BRIDGE = FORK + E8, BARREL_BRIDGE = TRAIN_BRIDGE + E8, SCREWS = BARREL_BRIDGE + E8, SCREW_STEP = E8 / 4;   // six screws
constexpr float BALANCE = SCREWS + 2 * E8, COCK = BALANCE + E8, ALIVE = COCK + E8;
// Case
constexpr float FLIP = 3 * BAR, CASE = FLIP + BEAT, DIAL = FLIP + 2 * BEAT;
// Zellige: ring r lands from RINGS + r * RING_STEP, tiles spread over RING_SPREAD
constexpr float RINGS = DIAL + E8, RING_STEP = E8, RING_SPREAD = E8 * .8f;
constexpr int RING_MAX = 9;
constexpr float MARKERS = 19 * BEAT, MARKER_STEP = BEAT / 12;
constexpr float HOUR = 5 * BAR + E8, MINUTE = HOUR + E8, SECOND = MINUTE + E8, CRYSTAL = 23 * BEAT;
// Hero
constexpr float HERO = 6 * BAR;
}
