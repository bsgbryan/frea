# Field notes from the crystal cavern

What can we stop doing without losing the glint on a ruby? Bryan Maynard asked Mira (ChatGPT) to keep this investigation reproducible. These are Frea presentation studies, not a benchmark of Legion, HOS, a game or a working George. [Four responsibilities](src/Yggdrasil/README.md): settle what we can once; measure what depends on the moment.

## What we know so far

- **One cut, many stones (`88142b6`).** [Try the table](README.md#a-crystal-on-the-table). Moving a rigid instance doesn't change its local shape. Six profile levels give 54, 108 or 162 triangles. Each retained mesh reserves 15,552 bytes. The original 32-byte update grew to 48 with the grid. Draw only when something changes.
- **Three realizations (`9339631`).** [Methods and GPU measurements](README.md#three-ways-to-draw-the-same-stone). If we know the ring heights, angles and single radial crossing, 20 bisections find a radius without sampling a volume. That is manual specialization, not a general solution for hollow stones. A conservative distance bound allows direct tracing; zero mesh bytes does not mean zero work. Test grazing rays and exhausted searches. Neither visible surfaces nor missed rays define collision or healing.
- **A Handful of Rubies (`9d73722`).** [Workloads, timings and controls](README.md#a-handful-of-rubies). In 24 frames, changing one shared cut never, every sixth frame or every frame produced 0, 4 or 24 rebuilds per mesh method, not per stone. All 3,000 occupied centers were checked, as were empty cells. Reset must wait for submitted work, not two browser frames: Firefox exposed that assumption. Initial timing samples from these earlier studies were not retained individually; the published tables are summaries, not raw traces.

**Describe relationships too.** An author might want crystals along a southern wall, rarer and smaller near the mouth. A reviewed region, density rule, orientation, variation and seed could replace many stored transforms. A regular grid already demonstrates the narrow case. Test storage, regeneration, culling, movement and exception costs against explicit transforms. A seed cannot remember that Nell harvested the seventh ruby yesterday. Preserve stable world identities, removals and history independently of rendering, regeneration order and observers. No generated placement rule is a gameplay decision.

**Group by what changes together.** Ask how many distinct local shapes there are, how often they change, and how many change independently. A static crowd suggests shared geometry; an occasional edit suggests caching; continuous independent changes might favor a field. These are hypotheses. Compare equal outputs, not just counts. A compiler could narrow safe choices; George may only pick approved presentation fidelity within the author's bounds. He cannot remove a stone or change what it does. Compare with fixed fidelity and no viewer before calling this a tuner.

## The stones that stayed put

`bun run test:browsers --samples` compares five strategies with all 60 stones at five poses and three cuts. The reference submits every transform. All tests are on the M1 Max and browser versions in the equal-area section. At the entrance, one warmup then eight interleaved samples per method, milliseconds from before encoding to queue completion, including browser scheduling, **not** isolated GPU time or display latency. Median CPU submission rounded to zero throughout; a timer limit, not free work.

| Strategy | Recurring entrance bytes | Chrome / Firefox / Safari ms | Exact RGBA and ID control |
|---|---:|---|---|
| Pack transforms (viewer) | 2000 | 1.95 / 100 / 2 | Pass |
| Resident + CPU indices | 320 | 2.15 / 100 / 2 | Pass |
| Resident + GPU selection | 80 | 2.30 / 101 / 2 | Pass |
| Regenerate on CPU and pack | 2000 | 2.05 / 100 / 2 | Pass |
| Regenerate on GPU and select | 80 | 2.10 / 100 / 2 | **Rejected** |

Add 64 bytes once for four cuts, plus 1,920 initial transform bytes for the two resident paths. Indexed paths keep 1,920 GPU transform bytes and 240 index bytes; GPU selection also writes 64 indirect-command bytes. Four invocations each inspect 15 candidates in order. No count readback. The formula variant instead dispatches 64 lanes (60 active) to rebuild the transforms each redraw. Across 4,147,200 pixel comparisons, 1,378 differed including 10 ID pixels on each browser. The JS and WGSL expressions use different precision; this comparison does not isolate a particular operation. Do not infer gameplay identity changes from ID pixels or select the formula variant. No convincing speed win here: retain packing in the viewer, keep alternatives experimental. The standalone build uses minification to remain within the same artifact budget. No single-stone mutation test yet.

## Off the Path

After `d1cbda3`, Explore and Free camera share yaw, pitch and a conservative room envelope (x ±2.55, z −4.4 to 18.4). Explore slides on independent axes using circular ground bounds (0.7 × scale + 0.18), not triangles. Flight bypasses stones, not the room, at height 0.2–3.6. These are study units and camera protections, not accurate cavern physics. Held keys use elapsed seconds capped at 60 ms, normalized diagonals and at most ten 0.05-unit substeps per move. No catch-up after a stall. Camera data grew from 16 to 32 bytes. The three browsers check resize, paging, movement with different cuts, culling under tilt, and offline pixels. Window requests: 900 × 580, 1100 × 760 and 830 × 560; assertions use actual inner dimensions. The 1152 × 720 backing surface stays fixed. At extreme zoom or impractically small windows content remains accessible rather than clipped.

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

## A more dependable stopwatch

The historical CSV has 40 zero intervals among 240 Chrome samples. Its analytic single-stone median moved from 524 to 66 µs within that run. The first run below even gave the opposite ranking for one versus 256 stones. The direct draw had the highest median in all 18 saved comparisons, not a universal ranking.

After `423633a`, `--area --samples` rotates both workloads and pass order across nine rounds (discard the first). Each workload has its own uniforms, depth and meshes, initialized before measurement. One command buffer, 540 timestamps; generation intervals now cover eight dispatches and are divided by eight. This amortizes pass overhead and is **not** an isolated dispatch latency. Draws remain single. Re-run independently, don't merge with the historical CSV. Count zeros rather than filtering them. The same machine and browsers below gave 1 × 400 analytic medians versus its duplicate of 65.54 / 163.84, 474.52 / 762.48 and 249.96 / 374.44 µs respectively. Even batched generation still had six unresolved Chrome cut samples. A second run failed Safari’s standalone start/walk check after timing. Three isolated Safari checks passed without a timeout change; cause unknown. Timing precision and order remain material. Do not derive George’s thresholds from these intervals.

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
