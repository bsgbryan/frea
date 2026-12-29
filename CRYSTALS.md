# Field notes from the crystal cavern

What can we stop doing without losing the glint on a ruby? Bryan Maynard asked Mira (ChatGPT) to keep this investigation reproducible. These are Frea presentation studies, not a benchmark of Legion, HOS, a game or a working George. [Four responsibilities](src/Yggdrasil/README.md): settle what we can once; measure what depends on the moment.

## What we know so far

- **One cut, many stones (`88142b6`).** [Try the table](README.md#a-crystal-on-the-table). Moving a rigid instance doesn't change its local shape. Six profile levels give 54, 108 or 162 triangles. Each retained mesh reserves 15,552 bytes. The original 32-byte update grew to 48 with the grid. Draw only when something changes.
- **Three realizations (`9339631`).** [Methods and GPU measurements](README.md#three-ways-to-draw-the-same-stone). If we know the ring heights, angles and single radial crossing, 20 bisections find a radius without sampling a volume. That is manual specialization, not a general solution for hollow stones. A conservative distance bound allows direct tracing; zero mesh bytes does not mean zero work. Test grazing rays and exhausted searches. Neither visible surfaces nor missed rays define collision or healing.
- **A Handful of Rubies (`9d73722`).** [Workloads, timings and controls](README.md#a-handful-of-rubies). In 24 frames, changing one shared cut never, every sixth frame or every frame produced 0, 4 or 24 rebuilds per mesh method, not per stone. All 3,000 occupied centers were checked, as were empty cells. Reset must wait for submitted work, not two browser frames: Firefox exposed that assumption. Initial timing samples from these earlier studies were not retained individually; the published tables are summaries, not raw traces.

**Describe relationships too.** An author might want crystals along a southern wall, rarer and smaller near the mouth. A reviewed region, density rule, orientation, variation and seed could replace many stored transforms. A regular grid already demonstrates the narrow case. Test storage, regeneration, culling, movement and exception costs against explicit transforms. A seed cannot remember that Nell harvested the seventh ruby yesterday. Preserve stable world identities, removals and history independently of rendering, regeneration order and observers. No generated placement rule is a gameplay decision.

**Group by what changes together.** Ask how many distinct local shapes there are, how often they change, and how many change independently. A static crowd suggests shared geometry; an occasional edit suggests caching; continuous independent changes might favor a field. These are hypotheses. Compare equal outputs, not just counts. A compiler could narrow safe choices; George may only pick approved presentation fidelity within the author's bounds. He cannot remove a stone or change what it does. Compare with fixed fidelity and no viewer before calling this a tuner.

## Evening below the ridge

**Offline correction after `5ad7c87`.** A personal Safari window showed only the canvas background and the original startup text. The earlier offline check confirmed a status change in automation, not visible canvas pixels. The source template referenced `../build/cavern.js`; a missing or blocked script and pending adapter/device requests were indistinguishable. The exact cause in the personal window is unknown. `bun run cavern` now embeds the bundle in `build/cavern.html` and reports startup stages. The browser test samples actual WebDriver canvas screenshots for ruby and shadow pixels at the entrance and after walking, separately from the offscreen checks. Bryan confirmed the standalone page worked. After Safari was closed for automation, the full suite passed in Chrome 159.0.8154.113, Firefox 162.0.1 and Safari 27.3, including both displayed canvas checks.

[Walk the path](README.md#evening-below-the-ridge). The cavern reuses `06a8750`’s four analytic cuts. Six stations, two banks and five stones per bed give sixty stable study IDs. Positions, scales and turns are generated once on the CPU; this isn't a save format. Each redraw examines all sixty fixed candidates, packs those not proven outside the camera’s side planes and draws at most four mesh batches. Each stone has a conservative bounding sphere including the leaning tip. No spatial index, occlusion prediction, simulation, collision system or George. WASD steps and yaw are constrained to a central strip. Water, the sunlit opening, relief and dust are stylized shader effects, not fluid physics or a physical lighting model.

**Three different questions:** How many exist? How many did we submit? How many won at least one depth-tested pixel? At the entrance: **60 / 60 / 41** in all three browsers. A submitted stone may be outside the final image or hidden. Don't label all 19 as occluded. The manual **Inspect** pass writes the nearest stone ID in alpha, zero for rock. It reads one 1152 × 720 × 4 image (3,317,760 bytes), copies it to CPU memory, counts every pixel and lists the visible set. Only one snapshot can be pending; a changed view discards the result. Normal walking does not read back pixels. This diagnostic is an explicit exhaustive pass, not an input to gameplay or a per-frame tuning strategy.

**Work and storage:** 62,208 vertex bytes across four meshes, 1,920 GPU instance bytes, two 1,920-byte CPU transform arrays, plus uniforms, targets, depth, pipelines and driver costs. Each redraw writes 64 uniform bytes + 32 per submitted stone + 16 per changed cut. At the entrance that's 2,048 bytes initially and 1,984 without rebuilding. Unlike the grid, variable placement now has a transfer cost. The room shader allows at most 48 relief steps and 12 light samples per pixel. The diagnostic counts skipped crystal triangles, not room work or elapsed time saved.

**Checks · 2026-12-29.** `bun run test:browsers --cavern`, Apple M1 Max, macOS 27.3 arm64, same browser versions as below. Five poses (entrance, oblique, reverse, forward at far end, backward at near end) skipped 155 of 300 submissions, or 25,110 polished triangles, compared with drawing every stone. Every RGBA byte including IDs matched within each browser. This is not a proof for all camera positions. The full cavern lifecycle check including inspection readbacks, 24 changes, restoration and disposal took 395.4 / 2,034.0 / 409.0 ms in Chrome / Firefox / Safari, against a 30-second watchdog, **not** per-frame timings. All three also opened the local file and took a forward step. The gallery controls passed again after the earlier Firefox timeout.

**What next?** Compare the cost of packing and uploading visible transforms with a resident transform buffer and a compact index list. Use the same camera route, exact pixel control, transfer counts and end-to-end timing. A smaller upload may not repay extra work. Before a George trial, specify which glints and silhouettes must survive, then compare a measured, authorized fidelity choice against fixed detail and unchanged world history. The cavern currently selects edge detail manually; field alternatives remain on the original symmetric table.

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
