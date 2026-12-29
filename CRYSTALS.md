# Field notes from the crystal cavern

What can we stop doing without losing the glint on a ruby? Bryan Maynard asked Mira (ChatGPT) to keep this investigation reproducible. These are Frea presentation studies, not a benchmark of Legion, HOS, a game or a working George. [Four responsibilities](src/Yggdrasil/README.md): settle what we can once; measure what depends on the moment.

## What we know so far

- **One cut, many stones (`88142b6`).** [Try the table](README.md#a-crystal-on-the-table). Moving a rigid instance doesn't change its local shape. Six profile levels give 54, 108 or 162 triangles. Each retained mesh reserves 15,552 bytes. The original 32-byte update grew to 48 with the grid. Draw only when something changes.
- **Three realizations (`9339631`).** [Methods and GPU measurements](README.md#three-ways-to-draw-the-same-stone). If we know the ring heights, angles and single radial crossing, 20 bisections find a radius without sampling a volume. That is manual specialization, not a general solution for hollow stones. A conservative distance bound allows direct tracing; zero mesh bytes does not mean zero work. Test grazing rays and exhausted searches. Neither visible surfaces nor missed rays define collision or healing.
- **A Handful of Rubies (`9d73722`).** [Workloads, timings and controls](README.md#a-handful-of-rubies). In 24 frames, changing one shared cut never, every sixth frame or every frame produced 0, 4 or 24 rebuilds per mesh method, not per stone. All 3,000 occupied centers were checked, as were empty cells. Reset must wait for submitted work, not two browser frames: Firefox exposed that assumption. Initial timing samples from these earlier studies were not retained individually; the published tables are summaries, not raw traces.

**Describe relationships too.** An author might want crystals along a southern wall, rarer and smaller near the mouth. A reviewed region, density rule, orientation, variation and seed could replace many stored transforms. A regular grid already demonstrates the narrow case. Test storage, regeneration, culling, movement and exception costs against explicit transforms. A seed cannot remember that Nell harvested the seventh ruby yesterday. Preserve stable world identities, removals and history independently of rendering, regeneration order and observers. No generated placement rule is a gameplay decision.

**Group by what changes together.** Ask how many distinct local shapes there are, how often they change, and how many change independently. A static crowd suggests shared geometry; an occasional edit suggests caching; continuous independent changes might favor a field. These are hypotheses. Compare equal outputs, not just counts. A compiler could narrow safe choices; George may only pick approved presentation fidelity within the author's bounds. He cannot remove a stone or change what it does. Compare with fixed fidelity and no viewer before calling this a tuner.

## A family of crystals

[Open the gallery](README.md#a-family-of-crystals). One tall profile, four families including a broad stone and two leaning crowns, or sixteen distinct profiles. Turn each column differently. Compare each population with itself: switching from grouped geometry to sixteen separate buffers must reproduce every RGBA byte within each browser. Profiles, not spelling or orientation, identify compatible geometry. This analytic cutter reuses the table's edge points and triangle writer. The asymmetric cuts do not inherit the original field's distance bound.

| Profiles | Shared vertex bytes | Separate vertex bytes | Cells changed by first profile | Shared / separate rebuilds |
|---|---:|---:|---:|---:|
| 1 | 15,552 | 248,832 | 16 | 1 / 16 |
| 4 | 62,208 | 248,832 | 4 | 1 / 4 |
| 16 | 248,832 | 248,832 | 1 | 1 / 1 |

Counts are requested buffer bytes, not total driver memory. Add 48 bytes of shared uniforms and 16 per allocated cut; each draw uploads the 48 plus 16 per rebuilt slot. One dispatch per changed slot, one instanced draw per mesh. At four profiles the same picture needs 75% fewer reserved vertex bytes, not necessarily 75% less time. At sixteen unique profiles sharing saves nothing. Tests compare every affected cell, rotation without rebuilding and 32 changes between one and sixteen slots with recovery. The 30-second gallery watchdog includes setup, readback and disposal; not a frame time. The first matrix reported a Firefox WebDriver timeout after the readbacks. Both control scripts passed in an isolated Firefox session; cause unconfirmed.

## The weight of a pixel · 2026-12-29

In [the viewer](README.md#a-crystal-on-the-table), enable **A Handful of Rubies** and select **Equal area**. Each square grid holds count × nominal height² at 160,000, not 160,000 occupied pixels. Hold the polished cut and pose fixed. In a separate untimed render, omit the background, clear to transparent and count written alpha per panel. The browser test requires each coverage within 5% of the first analytic result and the three methods within 2% of one another in each layout. It also rejects missing stones. This compares coverage, not fragment invocations, overdraw, identical outlines or visual quality.

First run, Apple M1 Max, macOS 27.3 arm64, 1152 × 720, three 384 × 720 panels. All browsers below reported the same counts. GPU draw medians in microseconds are **analytic / extracted / direct**, rounded, one warmup then eight samples with rotating pass order. Isolated passes include attachment clear/store, not setup, readback, generation or room shading. Backend unverified.

| Count × height | Mesh pixels (both) | Direct pixels | Chrome 159.0.8154.113 | Firefox 162.0.1 | Safari 27.3 |
|---|---:|---:|---:|---:|---:|
| 1 × 400 | 74762 | 74653 | 66 / 66 / 98 | 1759 / 1603 / 2352 | 368 / 282 / 484 |
| 4 × 200 | 75164 | 75060 | 459 / 393 / 524 | 2410 / 2191 / 2893 | 804 / 740 / 908 |
| 16 × 100 | 74352 | 74240 | 197 / 131 / 229 | 2252 / 2021 / 2755 | 1113 / 970 / 1240 |
| 64 × 50 | 74496 | 74368 | 426 / 328 / 492 | 2461 / 2215 / 2915 | 488 / 330 / 567 |
| 256 × 25 | 74496 | 74240 | 1114 / 1049 / 1212 | 2905 / 2744 / 3690 | 1030 / 933 / 1119 |
| 1 × 400 repeat | — | — | 197 / 131 / 164 | 1525 / 1411 / 1928 | 191 / 99 / 223 |

**What changed our minds?** Similar pixel counts did not give similar timings. The 256-stone draw had higher medians than the first single stone on all three browsers, but even the repeated single stone moved. The layout, perimeter and triangle count change too. Do not infer an isolated per-instance cost or automatic crossover. Direct coverage is slightly lower; examine boundary pixels and trace termination before claiming equivalence. Zero timestamp differences in Chrome are unresolved, not free work.

After [browser setup](README.md#browser-checks), use `bun run test:browsers --area --samples` to inspect each pass, or replace `--area` with `--compare` or `--handful` for historical workloads on current code. [Separate repeat samples](test/scratch/crystal-area.csv) retain all eight measured intervals per path in µs; cut/extract are generation, analytic/extracted/direct are draws. A repeat is never a reconstruction of the first run. Keep new observations separate; record setup, revision, failed controls and what remains uncertain alongside them.
