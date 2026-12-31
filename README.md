# Frea welcomes you 😊

Frea is a thoroughly-modern real-time game engine.

**The vision: Frea is a browser runtime for Legion.** HOS is its bare-metal counterpart. A browser might show the evening light on the water; closing that view shouldn’t change what the captain decided. The Rust Legion experiments are not a production host. Frea’s [TypeScript Legion](src/Legion/README.md) remains a separate ECS.

**Print World · proposed, not a live service.** Bryan Maynard imagines writing a world locally at `mayb.games`, visiting it with Frea and printing a personal HOS edition. Fetch only what the creator needs and support portable offline exports. Explore open-source AI in the browser as optional authoring help, never a requirement for accepted gameplay or a reason to send work elsewhere. A closed tab cannot keep a world running: that calls for a powered HOS device or optional paid simulation hosting. No production bridge or model ships with this proposal.

What does that mean?

1. Frea is easy to get along with:<br>
  _Modern tools and technologies like [Bun](https://bun.sh/), [TypeScript](https://www.typescriptlang.org/), [AssemblyScript](https://www.assemblyscript.org/), [WebAssembly](https://webassembly.org/), [SIMD](https://github.com/WebAssembly/simd), and [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) enable Frea to be simple to use & work with while also being incredibly efficient_
1. Frea is smol:<br>
  _A long-standing axiom in development is "Smaller things are easier to understand, change, and fix"; Frea follows this axiom by using lots of little pieces, each focused on doing a single thing, to construct nuanced behavior_
1. Frea has strong opinions:<br>
  _"Simple" and "flexible" are, often, antithetical; whenever this is the case, Frea simplifies things for you and I by making an opinionated decision - meaning that there absolutely is an "Frea's Way"_

**Development source, not a production release.** We share development work on GitHub. Production publication outside GitHub remains blocked. See the [source and distribution review](PROVENANCE.md) for the AssemblyScript migration and outstanding third-party questions.

# Playing around

How many points does a cube need? Eight corners describe it. But ask the renderer to draw a list of triangles without an index buffer and it needs 36 vertices: six faces, two triangles per face, three vertices per triangle. Try both answers in a local checkout with Bun 1.4.5:

```sh
bun install --frozen-lockfile --ignore-scripts
bun test test/Athenaeum/Cube.test.ts
bun run review
```

The install may contact the package registry. The test checks the eight corners and the 432-byte draw buffer separately. The [development review](PROVENANCE.md#development-checks-are-not-release-approval) checks selected safeguards; `bun run review:release` is expected to fail.

**Before running `bun run check` or `bun run test`, preserve anything you need in `compiled/`.** Both delete and regenerate that directory. `check` runs review, compiles AssemblyScript and checks host TypeScript. `test` recompiles and runs the Bun suite. Prepare the Legion fixtures for [the harbor](#the-last-fruit-boat) and [Nell’s walk](#what-did-you-mean-by-that) before running that suite. Neither proves a shader drew the right thing. The interactive `bun run frea` also rebuilds and starts a network-facing development server using local TLS files. Don’t use it for these tests or expose it to an untrusted network.

## The last fruit boat

If three people hear the same bell, how many of them will keep doing what they were doing? Start under the saffron awning in **Pear Arcade**. Follow Teo to **South Quay** when he leaves. On the next beat, who waves a cart through?

Open `build/harbor.html` locally if you have the prepared page. To rebuild it, start with the original samples in a trusted matching Legion checkout. See its `SPECIALIZATION.md` for the toolchain and QEMU prerequisites. Run `make test test_press test_harbor` there, then these commands in Frea. Building replaces the generated workshop. No server, download or model is needed once the tools and reviewed inputs are local.

```sh
bun run harbor
open build/harbor.html
```

**Visit.** Select any of the five places. Look for a clay fish at the kiln or a rabbit in the garden. Each button under **Look closer** circles a particular detail. Choose **Copper vane** at the arcade to turn the little arrow, then turn it back. Sound is optional. Choose **Sound on** and **Replay day** to hear the bell. Close the view for a few beats or change the level of detail. The day continues through its tenth beat as long as the page can run. The tab can be throttled when hidden.

**Change the reading.** Choose **Edit reading**, then **Iva and the kite** and **Build & replay**. Return to town. Does Iva share a box or brace the stack on beat five? Compare with **Undo**, which compiles the original reading again. Now try **Tavi’s promise**. Both mornings show the same hands counting pears through the first bell. Our visitor knows what Tavi did. The separate authoring study in Legion asks why.

**Take a closer look.** The desk reports the module size, validation time and the first changed byte offset from zero. While the workshop is open, `document.querySelector('canvas').edition.bytes` in the local browser console gives you a copy of the latest emitted Wasm. `WebAssembly.Module.imports(new WebAssembly.Module(document.querySelector('canvas').edition.bytes))` should return an empty array. Canceling discards the compiler worker. The next build recreates it from the page. Select **Change the wind** for an unsupported request. The last good morning remains available.

**Build a visitor edition.** To edit the natural pages, follow Legion’s `authoring/harbor/README.md`. Run `make harbor_review` and check the effect of your words. After reviewing the decisions, run `make harbor_edition` there and the exact `bun run harbor` command it prints here, including the digest. Open `build/harbor-visit.html`. This separate page contains one finished world with no author controls. Try changing saffron to teal and checking the awning itself. Rebuild and reload after undoing the change. Use only a trusted local selection. The digest checks the exact catalog and module together. It cannot authenticate an author or approve code.

**What travels to the browser?** [The packager](bin/harbor.ts) reads `../legion/target/harbor` (or set `FREA_LEGION_FIXTURE` to the trusted Legion root). The workshop embeds a pinned compiler, the catalog, a reviewed sequence of signals, and original procedural art. The compiler generates a new function for the selected relationships. The [playback worker](scratch/harbor-worker.ts) sends one completed observation per requested turn. [The host](scratch/harbor.ts) schedules the next, displays public work and draws the selected place. The first request comes after 800 ms, subsequent ones after 1,700 ms. It can slow under load. No input, audio or drawing choice can skip a turn. The visitor still needs a trusted external build for different relationships, schedules, prose and place definitions. The scene assumes this particular cast, order, set of landmarks and ten-beat day. Keep all outputs private.

**Check the result.** Run `bun test test/scratch/harbor.test.ts` and, after [browser setup](#browser-checks) steps 1–2, `bun run test:browsers --harbor`. This focused suite covers the shared pace compiler, the original visitor and the workshop in Chrome, Firefox and Safari. It replaces the generated test pages and workshop, leaving your authored visitor alone. Expect visible windows and an automated bell test. For a focused Safari retry after closing Safari, append `--safari-only`. See [measurements and limits](CONTINUITY.md#brindle-in-the-browser).

## What did you mean by that?

How far should Nell walk carefully? In a trusted Legion checkout with the original samples run `make test test_press`. See `SPECIALIZATION.md` for the compiler, LLVM tools and QEMU prerequisites. Then in the matching Frea checkout run `bun run press` and `open build/press.html`. The second build embeds the pinned local Legion compiler in one offline page. No server or inference service is needed.

**Try 641, then 0, then 250.** Select **Build & walk** each time. The first note always rings at two simulation seconds. With 641 she takes ten wary steps and arrives at 8.5 s. Zero gives ten eager steps and 6 s. At 250 she takes four wary steps then six eager ones and arrives at 7 s. Why four? The pace rule reads the leading contact at the start of the turn. When a foot lands at 252, the previous contact was 168. That turn has already selected the next step’s pace. Nothing retimes a foot in the air. Bryan confirmed that Nell pauses to reconsider. These pace experiments keep the original immediate departure. What she does if the sound stops during her pause remains open.

The builder shows the accepted threshold, module bytes and elapsed milliseconds through validation. Restart reuses the last successful edition. A canceled or invalid build leaves it running. Rebuild with 641 to undo. Reload to drop the compiler worker and start over. To inspect a copy, open the local browser console and try `document.querySelector('canvas').edition`. Its `bytes` are the emitted module. Compare the results of `WebAssembly.Module.imports(new WebAssembly.Module(document.querySelector('canvas').edition.bytes))` with the expected empty list.

The compiler generates a new function in the browser. One prepared Rust walk supplies the rest. Only the position threshold is editable here. Use [From Page to Place](#from-page-to-place) and Legion’s `authoring/walk/review.md` for prose, review and the broader trusted build. The input is an integer in hundredths of a scene unit, 0–641 inclusive. The tool never accepts code, files or module bytes from the page user. This local proof does not authorize executing untrusted worlds.

`bun test test/scratch/press.test.ts` checks the pinned compiler, rejected inputs, storage lifetime and reference histories. `bun run test:browsers --press` exercises compilation in Chrome, Firefox and Safari. Use `--press-matrix` instead for the shared place and evening consumers too. These are visible checks with audio scheduling in the evening study. For a focused retry after a failed Safari session, quit Safari first and use `bun run test:browsers --press-matrix --safari-only`. The standalone file is a local experiment, with publication still pending separate review.

## From Page to Place

Can a sentence change Nell's walk? In a trusted matching Legion checkout, start with `authoring/walk/review.md` → **From Page to Place**. Change “She takes eager steps.” to “She takes wary steps.” in `authoring/walk/resident.md`. Run `make place` in Legion. In Frea run the exact `bun run place` command it prints, then `open build/place.html`. Watch for both feet to settle at 8.5 rather than 6 simulation seconds. The author picks one evening, not a menu of six. Try a red scarf instead of blue. That changes the picture but not the compiled journey.

Use only your own reviewed local build, never a supplied package and hash from an unknown source. The digest covers the visitor choice, color and Wasm together; it checks the handoff, not authorization. The default input is `../legion/target/drop/place.bin` (or set `FREA_LEGION_FIXTURE` to the trusted Legion root). No automatic rebuild, download or pin change. A failure can leave an older HTML file; fix the indicated page or mismatch, rebuild both steps and reload. The existing demo below remains independent.

For reference tests use the original sample pages and `make test_drop` in Legion, then `bun test test/scratch/evening.test.ts` and `bun run test:browsers --place` here. The test uses its own pinned package and `build/place-test.html`; it never overwrites your edition. Check `--evening` and `--somewhere` when changing their shared code. No arbitrary prose interpretation, new runtime dependency or browser-side Rust compiler.

## A window into Nell’s world

What happens if you stop watching while Nell is crossing the stream? Open `build/evening.html` locally. Turn **Sound off** to **Sound on**, press **Restart** and wait for the first note. Once she sets off, choose **Close view**. Wait five seconds, then open the view again. Look for both feet on the far bank. The page must stay open; this isn't background hosting.

- **A wide stream:** let Nell reach the bank, then choose **Narrow stream**. You change the water, not her mind.
- **A wary evening:** compare the same ten landings with **The first drop**. Arrival is at 8.50 instead of 6.00 simulation seconds. **A little birdsong** takes her to the near tree at 3.60 seconds, even with a wide stream.
- **A missed note:** you can hear a sound that Nell missed. Compare **A quiet evening**. Muting the speakers never changes the world. Sound starts only by request; missed notes aren't replayed.
- **Simple view** removes decorative landscape work. Changing view doesn't restart the evening. Changing the evening or pressing Restart replaces the worker and starts a fresh world.

### Rebuild the evening

This is an experimental local integration, not a production SDK. In the trusted sibling Rust Legion checkout run `make test_drop` first (nightly Rust with the documented targets, Python, Bun and TypeScript; compiles and executes local verification code). Then from Frea:

```sh
bun run evening
open build/evening.html
```

[The builder](bin/evening.ts) reads six explicitly pinned `target/drop/live-*.wasm` files and the corresponding license notice from `../legion` or `FREA_LEGION_FIXTURE`. It does not launch sibling tools, follow project text, download code or use AssemblyScript. Missing or changed bytes stop the build; confirm the checkout, compiler and Legion tests before reviewing new pins. Never refresh digests just to get a green build. Only the new self-contained HTML is needed for local playback. Don't publish the combined artifact.

The [worker](scratch/evening-worker.ts) owns one instance of the selected compiled journey. Every accepted turn advances 50 ms and sends one completed word, with at most one awaiting acknowledgement. If the page stalls, pacing can slow rather than dropping accepted events or accumulating a backlog. A blocked crossing accepts one narrowing request. The [view](scratch/window.ts) checks the revision and decodes the public projection from Legion's `SPECIALIZATION.md` (“The evening window”). It maps contacts to the river, illustrates at most one additional turn within a committed swing and solves knees locally. Expressive carriage follows the visible stride duration. There is no second destination planner. The original [sandbox](#somewhere-to-be) keeps its independent TypeScript walker; both use the [same illustration](scratch/river.ts).

Closing the view stops scene drawing and disconnects the visitor's sound, not the running worker. Browser suspension can delay both. Leaving the page terminates the worker. An unavailable worker or unsupported module reports a startup problem instead of silently running a substitute. The public projection isn't a security boundary against inspecting the local program.

Use `bun test test/scratch/evening.test.ts` for artifact, state and pose checks; `bun run test:browsers --evening` for the six evenings in actual Chrome, Firefox and Safari. It uses visible windows and briefly enables synthesized audio. `bun run test:browsers --somewhere` checks the shared illustration's other consumer. Both use the local browser prerequisites below and no server. No need to run unrelated cavern studies.

## Somewhere to Be

What does a body need to know if all you give it is a destination? Build the offline riverside scene from a prepared Frea checkout:

```sh
bun run somewhere
open build/somewhere.html
```

- **Journey:** Click along the path, choose Cottage or Lantern, or focus the canvas and use the left/right arrows. The gold marker is the requested destination. Change your mind mid-step: the walker finishes the chosen landing, then turns and plans from there. It never queues a list of old destinations.
- **A stream in the way:** Reset, set Stream width to 1.20 and choose Lantern. Expect *Blocked* on the near bank. Narrow the stream to 0.54: the same intention can now succeed. Targets in open water are not valid landings. Changes that would remove current support or a committed landing are rejected. Reset before widening underneath the walker. Try changing Right bank during a step.
- **Two feet planted:** Move the shared hip or raise one platform. When a target is impossible the dashed line shows the miss, not a stretching bone. Changing modes or resetting starts the selected experiment over.
- **Energy:** Compare the same journey at both ends of the slider. It affects posture, expression, scarf movement and the tempo and clearance of the next step, never the crossing limit. Bryan Maynard wants how Nell feels to be a major contributor to how she moves. This is a manual expressive control for an original test walker, not Nell's emotional model or a claim that any feeling has a fixed gait.

[The walker](scratch/stride.ts) plans one foothold at a time along a single axis. Two depth lanes share the [analytical leg solver](scratch/leg.ts). The trailing foot can pass its support by at most 0.84 scene units; approach the lip first if needed. At rest the feet can share a path coordinate, not the same lane. The pelvis follows the feet, with a small lift and a speed ramp near departure and arrival. Each animation callback advances at most 60 ms and completes at most one landing; hidden time is not replayed. Arrival requires both contacts at the requested coordinate. Blocked means no next step under these rules, not that no other route exists. The [scene](scratch/somewhere.ts) projects the turn and limbs; no recorded joint poses, force simulation, general navigation or production host integration.

Run `bun test test/scratch/stride.test.ts` for geometry, arrivals, reversals, recovery, 50,000 slices (2.5 s host budget including checks) and the 32 KiB standalone budget. `bun run test:browsers --somewhere` uses only [browser setup](#browser-checks) steps 1–2. It checks both modes at three window sizes, rendered character pixels, input, blocked travel, changed terrain and arrival. No server, Legion checkout or unrelated scene required.

## A foot on uneven ground

Can you move a hip without sliding the foot? From a prepared checkout, run:

```sh
bun run foot
open build/foot.html
```

The standalone file works offline. Drag the brass hip, or use the keyboard-accessible sliders. Watch the knee rather than the foot. Move **Height** all the way up: the ring stays on the ground, but the ankle can't reach it. The dashed line shows what's missing. Lower the hip or choose **Reset**. Press **Step**, then raise the **Right bank** before landing. Step again to return. **View** rotates the cutaway, not the leg's constraints. Reset cancels a step; hiding the page cancels back to its starting bank.

The [solver](scratch/leg.ts) intersects circles centered at the hip and the requested foot, with radii 0.96 and 0.84 scene units. Only distances from 0.12 to 1.80 are possible. Clamp the requested distance, not the bones. At coincident centers choose down; at either tangent there is a single knee. Otherwise choose the positive perpendicular in the movement plane. The solver accepts finite coordinates within ±10; the reported contact tolerance is 10⁻¹² units. Two links allow a direct answer without an iterative solver.

The [viewer](scratch/foot.ts) uses Canvas 2D to project a procedural 3D terrain strip and a planar leg. The 1.8-second step requests the opposite of two fixed footholds, sampling current ground height plus a smooth arc. The foot is a point, not a shoe. An unreachable landing stays a miss. This demonstrates a changing target without authored joint poses, **not** balance, automatic footfall decisions, collision, weight transfer or a gameplay rule. Stop here until a movement decision needs more evidence. The [cavern investigation is paused](CRYSTALS.md#research-checkpoint--pause-here).

`bun test test/scratch/foot.test.ts` checks known solutions, boundaries and 100,000 poses against rigid-length, reach and bend invariants (2 s host budget including the oracle). `bun run test:browsers --foot` runs only the standalone walk after browser setup steps 1–2 below, without a server, Legion fixture or crystal builds. It checks pixels, controls, resizing, repeated updates, cancellation and a terrain change during a step. The 64-update budget of 3 s measures synchronous redraw requests and pose checks, not scanout.

## A crystal on the table

How many times do we need to cut a crystal to put three of them on a table? From a prepared Frea checkout on macOS, build the viewer and open it in a WebGPU browser:

```sh
bun run crystal
open scratch/crystal.html
```

No server or Legion fixture needed. If WebGPU is unavailable for local files, try another WebGPU browser rather than disabling security checks. Reload after device loss.

Drag the crystal or focus the canvas and use the arrow keys. Try zooming and switching on **Three instances**. Watch the mesh build count: it should stay at **one**. Now change **Edge detail**. A compute shader cuts a new mesh once, and all three instances use it. **Reset view** restores the original cut and view.

The 1152 × 720 canvas draws on demand. Sharp, Beveled and Polished use 54, 108 and 162 triangles per crystal in one shared 15,552-byte vertex buffer. Each redraw writes 48 bytes of parameters, up from 32 before the grid and shoulder controls. The timer measures CPU submission, not GPU completion. The sunset, wood and ruby reflections are shader illustrations, not a simulation of light.

### Three ways to draw the same stone

Turn on **Compare methods**. Watch the thin highlights along the shoulders as you rotate all three together. They share a profile, pose, scale and shading. The viewer spaces them one third of a canvas apart and scales zoom by 0.64 to fit. Turn comparison off to return to your previous instance choice.

- **Left · analytic.** Calculate the vertices directly from the six-sided profile.
- **Middle · extracted.** The shape tells us which heights and directions to sample. Bisect each radial interval 20 times to find the surface where the field crosses zero. This depends on a single convex cross-section per ring; it is not a general extractor for caves or overhangs.
- **Right · direct.** Trace the same field from the camera through the right third of the canvas, up to 96 steps per pixel. Its supporting planes give a safe distance bound outside, not exact Euclidean distance near corners. Grazing rays can exhaust the budget; a miss leaves the background visible. The screen triangle carries the shader, not the shape.

The two meshes each reserve 15,552 bytes and rebuild independently on cut changes. The second buffer is allocated on first comparison and kept until disposal. Direct tracing uses no crystal vertex storage but repeats its search on every redraw. All three share one 48-byte upload. Neither triangles nor ray hits feed simulation.

With the [browser setup](#browser-checks), `bun run test:browsers --compare` writes `build/comparison.png` instead of the single-stone preview. It also requests optional GPU timestamps **only in the test**. Each path gets one warmup and eight measured passes in rotating order. Draws use one polished crystal per 384 × 720 region of a 1152 × 720 attachment, including clear/store but no room shading. Generation dispatches are measured separately. No pipeline construction, JavaScript or readback time is added to the pass intervals.

One Apple M1 Max run, macOS 27.3 arm64, median GPU pass interval in microseconds (backend unverified):

| Browser | Analytic build | Extract | Analytic draw | Extracted draw | Direct draw |
|---|---:|---:|---:|---:|---:|
| Chrome 159.0.8154.113 | 65.54 | 65.54 | 360.45 | 262.14 | 393.22 |
| Firefox 162.0.1 | 24.27 | 237.85 | 917.67 | 689.19 | 1039.77 |
| Safari 27.3 | 47.29 | 60.40 | 589.69 | 598.81 | 680.83 |

Don't rank these methods from this run. Even the two equal-sized meshes drawn through the same pipeline show different medians. Draw ranges overlap in every browser, and Chrome reported some zero-length compute intervals. Zero is not free. Compare repeated runs and vary projected area before choosing a method. The test prints ranges and reports missing timestamp support explicitly.

### A Handful of Rubies

See the [crystal investigation log](CRYSTALS.md) for the equal-area presets, measured coverage, timing samples, caveats and open questions.

How many times do you need to cut a thousand identical stones when their shoulders change together? Open the [crystal viewer](#a-crystal-on-the-table), turn on **A Handful of Rubies** and try this:

1. Set **Height** to 12 px. Change **Per method** from 1 to 10, 100 and 1,000. Watch the build counters stay still. The columns use analytic geometry, an extracted mesh and direct tracing, respectively. Each gets the full population.
2. Stay at ten stones. Try 12, 48 and 96 px. Height means the projected length of the upright axis before tilt, a proxy for distance in an orthographic view. It is not an exact count of shaded pixels. The slider caps at 560, 112, 42 or 14 px depending on population, so the tilted stones fit without overlap. A smaller limit reduces the size, never the count.
3. Try **Run 24 frames** with each shape-change rate. Every run rotates the stones 60 degrees and returns the shoulder to its initial radius. From a settled cut, each mesh builds **0, 4 or 24** more times for never, every sixth frame or every frame. The directly traced stones still need a fresh search each redraw. Stop or reset to interrupt. The run waits for GPU completion between submissions; it is not a frame-rate benchmark.

Cells come from instance indices, not uploaded transforms. Both mesh paths still reserve just 31,104 vertex bytes **combined**. The direct path bounds each search with two screen triangles per instance; they describe the search rectangle, not the ruby. A single 48-byte parameter update drives all three methods. These savings depend on repeated geometry, a regular layout and synchronized deformation. They don't predict the cost of a thousand independently changing shapes.

With [browser prerequisites](#browser-checks), `bun run test:browsers --handful` saves Chrome’s `build/handful.png` and requests GPU timestamps. The harness holds height at 12 px for the population sweep, varies height at ten stones, then repeats ten at 12 px. It measures static draws and generation separately, not elapsed animation time. Same Apple M1 Max, macOS 27.3 arm64, one warmup and eight samples per path per workload as above. Backend unverified. Median draw pass **µs**, ordered analytic / extracted / direct:

| Browser | 10 × 12 px | 1,000 × 12 px | 10 × 96 px | Repeat 10 × 12 px |
|---|---:|---:|---:|---:|
| Chrome 159.0.8154.113 | 98 / 66 / 131 | 918 / 852 / 1,114 | 655 / 557 / 819 | 66 / 66 / 98 |
| Firefox 162.0.1 | 1,554 / 1,247 / 1,802 | 3,136 / 2,891 / 3,669 | 2,110 / 1,782 / 2,613 | 1,604 / 1,343 / 1,822 |
| Safari 27.3 | 42 / 38 / 68 | 537 / 482 / 645 | 86 / 51 / 128 | 37 / 32 / 53 |

The repeat isn't identical. Even the two mesh controls differ. Inspect the printed ranges before comparing methods; these data do not establish a switching threshold. The regular suite checks every cell center including empty cells, compares tilted red silhouettes at 480 px (less than 1% mask disagreement), tests shoulder changes, invalid inputs, reset and rebuild counts. That is not proof of visual equivalence at every size or evidence of a working [George](src/Yggdrasil/README.md).

### A family of crystals

Run `bun run gallery` then `open scratch/gallery.html`. Turn sixteen rubies, try one, four or sixteen profiles and toggle **Separate mesh per stone**. Watch the vertex bytes rather than the picture. Now change the first profile. Which stones changed, and how many meshes had to be rebuilt? See [the family results](CRYSTALS.md#a-family-of-crystals). `bun run test:browsers --family` captures `build/family.png` from Chrome after the offscreen checks.

### Evening below the ridge

```sh
bun run cavern
open build/cavern.html
```

Open the generated **standalone** file, not the source template. The script and shaders travel inside the HTML; no sibling script access or relaxed Safari security settings needed. If startup stalls, note the stage below the controls. Rebuild and reopen the generated file before retrying. Browser tests also regenerate `build/cavern.html` and `build/cavern.js`.

**In flight → Auto** starts with one slot. Hold W and Frea uses the walk itself to decide whether to try a second or third. Compare fixed limits 1, 2, 3, 4 and 8. These are ceilings, not targets. Frea submits at most once per animation callback and lets older draws finish if you lower the limit. **Grain → George** keeps fine detail steady; he never flashes a cheaper image to collect evidence. **Original** turns grain off. [What did the shorter probe buy?](CRYSTALS.md#catch-it-in-the-wild)

Click the picture. Hold **WASD** to walk and use all four arrows or drag to look around. **Explore** slides around conservative stone boundaries. **Free camera** passes through stones; hold **Q/E** to descend/ascend. Switching back inside a stone returns you to the center line. Choose Slow for a close look. **Entrance** restores the starting view. The canvas fits the remaining window at 16:10. Try changing **Facets** near a cluster. No server required; `bun run test:browsers --cavern` captures the entrance in `build/cavern.png` with the browser prerequisites below.

**Felt a hitch?** With the scene focused, tap **H** once while walking. Keep moving for another second, stop, then press **R** to save `frea-walk.json` locally. There’s no on-screen confirmation. The first mark and the first automatic interruption are independent. The report now distinguishes marking during held movement from marking after release, and records the time since the last sampled callback timestamp when available. It cannot measure when you first noticed anything. Review the file before sharing: it contains timing, settings and short traces including camera depth, not a recording of your keys. Nothing is sent. Save before changing grain, facets or the submission limit, returning to Entrance, reloading or closing: those start a fresh record or discard it. [Trace fields, controls and limits](CRYSTALS.md#catch-it-in-the-wild).

Curious about the first few steps? Open `build/cavern.html#two` in a fresh browser tab, click the scene and hold W. Frea can use a second slot immediately, then checks whether it was useful. Compare the ordinary file (unchanged Auto), `#early` and `#probe`. Load each separately; changing the fragment alone won't restart the experiment. [Startup measurements and what the browser can tell us about a click](CRYSTALS.md#the-first-few-frames).

## The quiet observer

Does updating the counters change the walk? `bun run cavern` also builds **`build/rhythm.html`**. Open that file, leave **In flight** at 3 and click **Start walk**. The camera follows 360 fixed steps out and back. Compare Full (every draw), 4 Hz (at most every 250 ms) and Quiet (results only); reverse the order on a repeat. Then compare Quiet at 1 and 8. Keep the window visible. A slow one-slot walk can take about 36 seconds in Firefox. Cancel or hide the window to discard a pass.

**Save JSON** after each walk you want to keep, before starting another. Reports stay local and contain interval summaries and a short trace around the first gap over 25 ms, not a video or a hardware inventory. The two clocks measure browser callbacks and draw submissions, not what reached the screen. [Read the observations and limits](CRYSTALS.md#the-quiet-observer).

## A little ferry in focus

Look at the badge on the captain’s hat, then at the cottages on the far bank. The same image is sharp in one place and soft in the other. With the [browser setup](#browser-checks) below, run `bun run test:browsers --preview` to render the [procedural study](scratch/captain.ts) through [Xenon’s tilt-shift pass](src/Xenon/README.md#tilt-shift). This writes or replaces `build/captain.png` locally from Chrome’s GPU readback. The illustration is a camera experiment, **not** the live 3D world. No Legion state drives the picture.

The browser suite also tests the lens without `--preview`. Each browser checks 16 moving-target frames and two 1200 × 750 studies across two lens lifetimes. The 30-second watchdog includes setup, CPU drawing, uploads, readbacks and checks; it is not an estimate of gameplay frame time.

## Take the GPU comparison to another machine

Run `bun run cavern` on the development Mac. Copy **only `build/crossing.html`** to your other machine. Open the file in a current WebGPU browser. No install, network, account or local server is needed. If local WebGPU is disabled, try a supported browser rather than relaxing security settings.

1. Plug in, close unrelated GPU workloads and note the OS, browser version, power mode, GPU and driver. On a multi-GPU system select the browser’s GPU in the OS if available and verify activity with the OS GPU monitor. **High performance is a hint**, not proof of discrete VRAM. Mark unknowns explicitly.
2. Choose the preference, select **Run comparison** and keep the page visible. A hidden or cancelled run is incomplete; rerun from the beginning. Reload if the device is lost. The scene is rendered offscreen.
3. Review the report and click **Save JSON**. Repeat three times per configuration using the same file and browser version where possible. Rename each file locally. Send Bryan’s chosen reports and the configuration notes together, not screenshots of private system information. Nothing is uploaded automatically. [Workload and columns](CRYSTALS.md#portable-comparison-v1).

### Take the reversal test too

For pacing rather than transfers, copy **`build/turns.html`** from the same build. Open it offline, choose **auto**, click **Walk** and keep the window visible without touching the controls. The camera starts immediately, reverses, turns, stops and restarts. **Save JSON** after completion. Reload between runs, including after cancellation or interruption. Try auto → early → probe → two → pair → reserve, then reverse the order. For a shorter comparison use **pair → reserve → reserve → pair**. Both have two slots; reserve holds one back during unchanged motion. These two controls are exclusive to the study. [Read the slot and reversal times separately](CRYSTALS.md#room-to-change-your-mind). Keep repeats separate with the same environment notes as above; no machine identifier is recorded. The report includes timing, scheduler decisions and the scripted camera path, not a video. Review before sharing. [What counts as a reversal?](CRYSTALS.md#i-changed-my-mind)

## Browser checks

What if the worker carrying a warning disappears before the warning arrives? `bun run test:browsers` checks the saved world in a fresh worker, then checks actual pixels separately. It runs Google Chrome, Mozilla Firefox and Apple Safari in sequence. A missing or failed browser fails the suite.

Setup for macOS (tested on 27.3 arm64, Python 3.13.3):

1. Install the three browsers in `/Applications`. Enable Safari’s **Allow Remote Automation**, authorize SafariDriver if prompted, and leave Safari closed for its first automated launch. The runner uses the installed `/usr/bin/swift` and macOS AppKit to request a normal quit after WebDriver teardown, including failed checks. It requires a fresh launch, `--automation`, the same PID and launch time, and no remaining normal browser window. Look for `Safari automation cleanup: closed`. Pre-existing or ambiguous instances are left alone; if cleanup is blocked, close Safari yourself before retrying. No force quit, Accessibility permission or personal browser scripting is required.
2. In Frea, run `python3 -m venv .browser-tools` and `.browser-tools/bin/python -m pip install selenium==4.55.0`. This downloads development tools. Install matching `chromedriver` and `geckodriver` executables in `.browser-tools/bin/` from their official distributions. SafariDriver comes with macOS. No drivers are fetched by the test.
3. In a trusted sibling `legion` checkout at `31231cd`, run `make test_world`. The test reads `WORLD.md`, checks the full verification artifact against its reviewed digest and rejects the silent profile as a negative control. If bytes differ, check the revision and Rust toolchain before reviewing any new pin.
4. Back in Frea, run `bun run test:browsers`. If the sibling checkout has moved on, set `FREA_LEGION_FIXTURE` to the root of a separate trusted `31231cd` checkout built as above. The same oracle, digest and negative control apply. A temporary loopback server serves only the test and study pages, their bundles, the worker and the full probe. No scratch server or TLS files required.

Use `bun run test:browsers --crystal` to write or replace `build/crystal.png` from Chrome’s GPU readback. With or without the flag, each browser checks crystal pixels at 192 × 120 and 1152 × 720, mesh reuse, recovery after 48 stress draws, disposal and the viewer controls. The 30-second crystal watchdog covers setup through disposal, including readbacks, not the separate controls check.

Expect 16 complete state/event records and nine compute-and-draw checks per browser. A short save must be rejected before four valid histories. The probe reconstructs each requested boundary from a checkpoint; this is **not** a continuous production session. The graphics test doubles three values with `Block.wgsl` and reads every pixel of a 9 × 9 offscreen cube using Frea’s position-gradient and single-color shaders. It checks both the face and the empty border, allowing one 8-bit rounding step. It does not render the Ferry world or exercise the full Xenon frame loop.

The first draw warms up the test. Eight subsequent wall-clock samples include pipeline creation, submission and both readbacks. The 5-second per-sample limit is a hang diagnostic, not a frame budget. One macOS 27.3 arm64 run (median / maximum in ms): Chrome 159.0.8154.113 **1.85 / 8.10**, Firefox 162.0.1 **200 / 201**, Safari 27.3 **3 / 4**. Adapter backend and timer precision were not established. Investigate Firefox pacing before drawing any GPU speed conclusion.

# Frea's Parts

* **[Athenaeum](./src/Athenaeum):** A colleciton of super-useful things
* **[Benzaiten](./assembly/Benzaiten):** Generates procedural meshes
* **[Eunomia](./src/Eunomia):** Just a little thing that keeps the engine in good running order
* **[Finesse](./src/Finesse):** Flexible, sensible, shockingly-adept input handling
* **[Kali](./src/Kali):** A tiny tool that makes scaling time in the engine as easy as a single method call
* **[Legion](./src/Legion):** An implementation of the [ECS](https://en.wikipedia.org/wiki/Entity_component_system) design pattern
* **[Sunya](./assembly/Sunya)** A library of helpful mathmatical functions for 3D data structures
* **Strata:** UI tooling. It's all of Frea's buttons, switches, dialogs, and stuff
* **[Xenon](./src/Xenon):** A blisteringly-fast, elegant rendering engine
* **[Yggdrasil](./src/Yggdrasil):** Samples browser phase timings today. The goal is a Legion Composition that tunes individual resources in real time across Frea and HOS.

# Goals

* **Simplicity:** Using the various pieces of Frea should be straightforward and require very little upfront work
* **Composability:** Frea's pieces should be organized such that using them together is unambiguous and intuitive
* **Efficiency:** Frea strives to make the best use of available resources; including our time as developers/designers

It's important to note that flexibility is _not_ one of Frea's goals. Frea is not intended to render 2D graphics, for example. It is also not designed or intended to load static 3D assets generated using external tools. I understand this will be frustrating and feels limiting. Frea is intended to generate and simulate things. It is also intended to be as self-contained as possible.

# A Personal Note

This is all new to me 😊

I've been a hobbyist game developer for several years, but this is my first time attempting to create my own simulation/game engine. I'm going to make mistakes, bad calls, and change my mind about things - when I learn something I thought was a great idea won't, in fact, work. This already happened, actually; I originally thought Frea could do all instanced *and* indexed rendering. I found out the hard way that that isn't really feasible in the context of purely runtime-generated meshes 😅 I'm sure there will be more situations like that - so if you read design goal or decision and think to yourself "That will *not* work" I'll likely realize that shortly too 👍🏻
