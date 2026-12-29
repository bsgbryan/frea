# Field notes from the crystal cavern

What can we stop doing without losing the glint on a ruby? Bryan Maynard asked Mira (ChatGPT) to keep this investigation reproducible. These are Frea presentation studies, not a benchmark of Legion, HOS or a game. [George’s first walk](#georges-first-walk) tests one scratch policy. [Four responsibilities](src/Yggdrasil/README.md): settle what we can once; measure what depends on the moment.

## Research checkpoint · pause here

Bryan Maynard chose to pause the cavern study. **Keep** shared shapes, bounded work, stable transitions, separate clocks and [evidence of recovery](src/Yggdrasil/README.md#did-that-help). **Keep experimental** the thresholds, George's scratch policy and the submission trials. Auto remains the default; neither a permanent reservation nor a new host responsibility follows from these samples.

The [offline studies](README.md#take-the-gpu-comparison-to-another-machine) and [human mark](#the-human-clock) remain available. Reopen a specific question when a marked interruption, another machine or a real moving scene exposes a decision we cannot make. Defer spatial-age prediction, frame valuation and more elaborate recovery controllers. This is not evidence for a production scheduler, scanout timing or a change to Legion or HOS.

## What we know so far

- **One cut, many stones (`88142b6`).** [Try the table](README.md#a-crystal-on-the-table). Moving a rigid instance doesn't change its local shape. Six profile levels give 54, 108 or 162 triangles. Each retained mesh reserves 15,552 bytes. The original 32-byte update grew to 48 with the grid. Draw only when something changes.
- **Three realizations (`9339631`).** [Methods and GPU measurements](README.md#three-ways-to-draw-the-same-stone). If we know the ring heights, angles and single radial crossing, 20 bisections find a radius without sampling a volume. That is manual specialization, not a general solution for hollow stones. A conservative distance bound allows direct tracing; zero mesh bytes does not mean zero work. Test grazing rays and exhausted searches. Neither visible surfaces nor missed rays define collision or healing.
- **A Handful of Rubies (`9d73722`).** [Workloads, timings and controls](README.md#a-handful-of-rubies). In 24 frames, changing one shared cut never, every sixth frame or every frame produced 0, 4 or 24 rebuilds per mesh method, not per stone. All 3,000 occupied centers were checked, as were empty cells. Reset must wait for submitted work, not two browser frames: Firefox exposed that assumption. Initial timing samples from these earlier studies were not retained individually; the published tables are summaries, not raw traces.

**Describe relationships too.** An author might want crystals along a southern wall, rarer and smaller near the mouth. A reviewed region, density rule, orientation, variation and seed could replace many stored transforms. A regular grid already demonstrates the narrow case. Test storage, regeneration, culling, movement and exception costs against explicit transforms. A seed cannot remember that Nell harvested the seventh ruby yesterday. Preserve stable world identities, removals and history independently of rendering, regeneration order and observers. No generated placement rule is a gameplay decision.

**Group by what changes together.** Ask how many distinct local shapes there are, how often they change, and how many change independently. A static crowd suggests shared geometry; an occasional edit suggests caching; continuous independent changes might favor a field. These are hypotheses. Compare equal outputs, not just counts. A compiler could narrow safe choices; George may only pick approved presentation fidelity within the author's bounds. He cannot remove a stone or change what it does. Compare with fixed fidelity and no viewer before calling this a tuner.

## Room to change your mind

If we always keep a free slot for a reversal, will turning around feel faster? Bryan Maynard asked us to test that idea and to distinguish depth, age and response. [Run the portable walk](README.md#take-the-reversal-test-too). This extends [the immediate route](#i-changed-my-mind); the viewer still defaults to Auto. Pair always allows two outstanding notifications. Reserve also allows two for a held-key change, including starting or reversing, but only one for continuing the same motion. Repeated keydown doesn't refresh the allowance. Both advance camera motion on blocked callbacks. Neither changes George's presentation. Unlike Two, these controls never adapt their ceiling.

The additional `frea-turns-v1` fields are optional in older files. For each reversal sample the oldest and newest outstanding ages since queue submit returned (`oldest_ms`, `newest_ms`; null if empty). Track up to three timestamps in submission order, removing each on notification. `slot_ms` ends when a slot first becomes available through completion or a higher limit, zero if already available. `submit_ms` ends at the first subsequent submission return. `limit_changed` compares the allowance there with the one at the change. `response_ms` still ends when the harness observes submitted depth past the previous submitted depth in the new direction. Zero can reflect clock resolution. None of these measures scanout.

### A free slot and an old view

M1 Max, macOS 27.3 arm64, WebGPU backend unverified. Same 1152 × 720 scene, 830 × 560 outer window, 120 route callbacks including two stopped. `bun run test:browsers --cavern --rhythm` with [fixture setup](README.md#browser-checks). Auto, Early, Probe, Two, Pair, Reserve then reverse. First matrix rejected Firefox when hidden during crossing. Complete rerun below; times in ms, first / reverse order.

| Firefox 162.0.1, first reversal | Pair | Reserve |
|---|---:|---:|
| Pending | 2 / 2 | 1 / 1 |
| Oldest age | 7 / 10 | 84 / 93 |
| Newest age | 0 / 1 | 84 / 93 |
| Slot available | 2 / 1 | 0 / 0 |
| First post-change submission | 8 / 4 | 7 / 6 |
| Cross prior submitted depth | 8 / 4 | 119 / 106 |
| Moving submissions, whole route | 88 / 83 | 13 / 13 |

One free slot did not undo the cost of withholding earlier views. The camera can advance beyond the submitted position before the reversal. The next pose can incorporate the new direction yet remain ahead of that old position. We didn't directly measure the unsent displacement or what reached the display. At the **second** Pair reversal, both passes had two pending, but oldest/newest ages were 8/0 and 19/14 ms; slot waits were 1 and 35 ms. Age adds context, not a reliable prediction from two observations.

Chrome 159.0.8154.113 and Safari 27.3 each submitted 118 moving views in both orders under both controls. First crossing times: Chrome Pair 8.6 / 8.6, Reserve 8.4 / 8.7; Safari Pair 18 / 16, Reserve 17 / 17. No compelling advantage to a permanent reservation. Firefox Two retained its allowance once and rejected it once, with first crossings of 7 and 70 ms. Don't change defaults on these samples.

### When did the walk recover?

Repeat [the offscreen pressure phases](#the-cost-of-being-wrong) in Auto → Two → Two → Auto order. Start the recovery clock just before requesting the first ordinary callback after heavy work. `first` measures time to the first ordinary group submission return. `cadence` confirms 12 consecutive inter-submission intervals ≤25 ms. `restored` also requires unsent waits ≤25 ms across that run. Check blocked callbacks too: a later gap or wait above 25 ms revokes confirmation and counts one relapse until reconfirmed. Report the last surviving confirmation or −1 if absent by the end of 96 opportunities. Count allowance changes separately. These are confirmation times, not the duration of a visible hitch or proof that every experience requirement recovered.

| Firefox run | Groups / 96 | First ms | Cadence ms | Surviving confirmation ms | Relapses | Allowance changes |
|---|---:|---:|---:|---:|---:|---:|
| Auto | 65 | 6 | 294 | 684 | 1 | 1 |
| Two | 79 | 42 | 142 | 742 | 2 | 1 |
| Two | 91 | 50 | 150 | 150 | 0 | 0 |
| Auto | 83 | 42 | 141 | 699 | 2 | 1 |

Chrome and Safari each admitted all 96 groups in all four runs, without relapses or limit changes in the complete matrix. First / confirmation ranges: Chrome 7.6–8.7 / 107.6–108.4 ms; Safari 16–18 / 216–218 ms. Twelve intervals take longer at a slower cadence even without an interruption. Firefox changed limits at most once per recovery; that is not evidence of repeated oscillation or a guarantee against it.

### The human clock

The first H mark now adds `data.marker` to the [quiet report](#catch-it-in-the-wild). `after_callback_ms` compares handling time to the last sampled animation timestamp, not to display or perception; it is null if no current timestamp is available. `segment` counts motion segments and `moving` records whether a movement key was held. `trusted` is the browser's event flag, not proof of a human. No mark means no evidence of a perceived interruption, not evidence of smoothness. Compare the manual window's callback and submission gaps, blocking and notifications with the automatic trace separately. Short windows or a segment boundary limit interpretation. Scripted marks exercise the instrument only. No human-marked data or other-machine measurements were available for this comparison.

## The cost of being wrong

Does a queue that eventually empties mean the experience recovered? In the [immediate walk](#i-changed-my-mind) a fast first step didn't guarantee a prompt turn. To separate that question from display pacing, `--cavern` also runs the real pacer against offscreen work. A deterministic control first forces one full opportunity in a provisional 16-turn window, checks rollback to one, then requires a successful new comparison when conditions change. This control tests logic, not GPU speed.

On the same machine and matrix as the immediate results, run Auto then Two without draining between phases within a policy. Advance the same alternating camera steps every callback, including when blocked. A slot represents a **group** ending in one completion notification, not one draw. Use 32 ordinary opportunities, 24 with a single 16-draw group followed by ordinary work, 72 with eight draws per admitted group, then 96 with one draw per group. At most three groups outstanding; reject hidden runs, verify counts and pose, drain before switching policies. Extra work includes CPU encoding and queue overhead; this is not isolated GPU time or a reproduction of a single expensive shader.

Final matrix, Auto / Two. Blocked counts are opportunities, not consecutive hitches. Worst recovery wait includes any carryover from the preceding phase.

| Browser | Blocked during spike phase / 24 (Auto, Two) | Blocked under load / 72 (Auto, Two) | Recovery groups / 96 (Auto, Two) | Worst recovery wait ms (Auto, Two) |
|---|---:|---:|---:|---:|
| Chrome | 3, 3 | 7, 7 | 96, 96 | 0, 0 |
| Firefox | 20, 3 | 47, 48 | 92, 90 | 57.3, 83.0 |
| Safari | 1, 1 | 2, 3 | 96, 96 | 0, 0 |

All finished and drained. Firefox still exceeded the experimental 25 ms freshness target. In the preliminary matrix Firefox blocked 15 times under **both** policies during the spike phase, then admitted 91 recovery groups each. Treat the final spike difference as a reason to repeat in counterbalanced order, not proof of a winner. These test-only bursts are absent from the viewer and portable walk.

## I changed my mind

What if I walk into the cavern before the entrance draw finishes, then immediately turn back? [Run the offline walk](README.md#take-the-reversal-test-too). The previous [warm comparison](#the-first-few-frames) deliberately waited for the entrance notification. This one does not. Both use the same viewer, original grain, polished cut and 1152 × 720 canvas. The normal viewer still defaults to Auto.

`frea-turns-v1` starts the clock at Walk, including adapter and device setup but not page load. A mutation observer sees the entrance submission and presses W while its completion notification is outstanding. At external callback 32 switch to S and turn right, at 64 switch to W and stop turning, at 96 release, at 98 restart backwards, at 120 release. Require six consecutive settled observations with stable submitted depth, yaw and moving view count. Reject hidden or cancelled walks, device failure, missing responses, or runs exceeding 600 callbacks or 20 seconds. Reload for a new viewer. A slow machine that cannot complete a leg is **incomplete**, not evidence of zero delay.

`entrance_ms` ends at W dispatch; `first_motion_ms` ends when the harness observes a submitted depth beyond the entrance; `after_input_ms` is their difference. `changes` records pending notifications, capacity and time until submitted depth crosses the last submitted depth in the new direction. This can include catching up with motion that had not yet been drawn. `limits` records [external callback, observed allowance] changes. `stopped` and `restarted` count outstanding notifications, not milliseconds. `walk` uses the [quiet recorder](#catch-it-in-the-wild). Polling itself costs work. No clock establishes physical display latency. Compare **within** a machine and run order before comparing machines; the route is time-based, not identical poses.

### Immediate results

M1 Max, macOS 27.3 arm64, WebGPU backend unverified. `bun run test:browsers --cavern --rhythm` with the [fixture](README.md#browser-checks), fresh standalone pages, 830 × 560 outer window. Auto, Early, Probe, Two then reverse. Final matrix, first / reverse, ms. All changes below had at least one outstanding notification.

| Firefox 162.0.1 | W to motion | Walk to motion | First reversal | Second reversal |
|---|---:|---:|---:|---:|
| Auto | 58 / 100 | 69 / 106 | 68 / 68 | 126 / 6 |
| Early | 24 / 24 | 28 / 30 | 8 / 42 | 7 / 9 |
| Probe | 91 / 100 | 99 / 104 | 84 / 74 | 7 / 8 |
| Two | 8 / 8 | 17 / 14 | 6 / 42 | 8 / 9 |

Two retained both slots in both Firefox passes and moved to three at callback 64. At the first reversal both slots were occupied in both passes. The 42 ms observation therefore did **not** require rollback. Probe did not open a provisional slot before motion; the ordinary policy later raised the limit. In a preliminary matrix before logging allowance changes, Two's first reversal took 82 / 37 ms and Early's took 10 / 9 ms. Neither small sample gives a dependable ranking for reversals. Don't infer queue age from depth alone.

Chrome 159.0.8154.113: W to motion fell from Auto 16.2 / 16.7 to Two 6.5 / 6.2 ms. First reversals were 8.3 / 8.2 versus 7.6 / 10.5 ms. Safari 27.3: W to motion 17 / 18 versus 17 / 15 ms; first reversals 17 / 18 versus 15 / 17 ms. Both browsers returned Two to one at callback 16. Safari submitted 118 moving views in every pass. These are observations, not a universal preference or a discrete GPU result.

## The first few frames

If a second slot costs nothing when it goes unused, why wait for a hitch to try it? That premise needs checking: capacity is not occupancy, and extra queued work can age a view. Bryan requested a comparison, not a change to the default. The [quiet viewer](README.md#evening-below-the-ridge) keeps 16-opportunity Auto. Load a fresh page with one fragment to opt in; no browser identity, persisted choice, change to grain or extra warmup draw.

- `#early`: on the third consecutive full callback during the initial window, allow a second draw immediately. A new held-key segment breaks the streak.
- `#probe`: if the initial entrance draw takes **more than 25 ms** from CPU preparation to completion notification before motion, allow two. This includes first-use setup. A late, invalid or superseded result cannot change the trial. It is the first page draw, not each Entrance reset. The viewer never waits for it to accept motion.
- `#two`: allow two immediately. For all three provisional paths, over the next 16 evaluated motion opportunities require at least three with one pending draw, none full and a positive mean valid completion ≤40 ms. Otherwise revert to one. Count opportunities, not guaranteed presentations. A retained slot gets one cooldown window. Return to [ordinary 24-opportunity evaluation](#the-freshest-frame); a strategy that never triggered follows normal Auto. `walkReport()` exposes the strategy, probe time if available and the provisional trial separately from later decisions. An unfinished trial has no retention verdict.

### What changed on this machine?

M1 Max, macOS 27.3 arm64, WebGPU backend unverified, 1152 × 720 original polished view. Run `bun run test:browsers --cavern --rhythm` with the [reviewed fixture](README.md#browser-checks). After the [instrument controls](#the-invisible-instrument), run baseline 24, Auto 16, early, probe, two, then reverse the whole sequence. Fresh page each time. **Automation waits for the entrance draw to drain before pressing W.** The 180 external callbacks exclude launch cost. Results do not establish performance for immediate movement during setup. Each pair is first / reverse, rounded; one machine, not a browser rule.

Firefox 162.0.1:

| Start | Moving submissions | Largest submission gap (ms) | Worst unsent wait (ms) |
|---|---:|---:|---:|
| Baseline 24 | 160 / 160 | 101 / 99 | 91.8 / 91.7 |
| Auto 16 | 167 / 167 | 83 / 83 | 75 / 75 |
| Early | 178 / 178 | 26 / 25 | 16.7 / 16.7 |
| Probe | 180 / 180 | 10 / 10 | 0 / 0 |
| Two | 180 / 180 | 10 / 10 | 0 / 0 |

Early intervened on opportunity four both times. Probe measured 91 ms twice. Two found 15 / 14 overlap opportunities; both retained two slots. In Chrome 159.0.8154.113 and Safari 27.3, Two found zero overlaps and returned to one both times. Chrome submitted 180 / 179 under Two versus 179 / 180 under Auto. Chrome Early ended at two once despite peak one: a later ordinary decision, not the early trigger. Safari submitted 180 throughout, yet the first Probe walk saw two external intervals >25 ms (maximum 27 ms), zero unsent wait and only one pending draw at peak. Its 10 / 12 ms entrance measurements did not activate the trial. A change in allowance cannot explain those two gaps.

After each walk drains, press S until submitted depth decreases, release, wait for readiness and zero pending, then verify five stable callbacks. Across the four Firefox policies reversal was observed in 5–8 ms, but readiness after release took 91–92 ms. This includes test callback polling and completion notification, **not** evidence of an extra 91 ms of visible movement. This is a restart in the opposite direction, not a reversal mid-queue. Test immediate movement and mid-queue reversals before choosing a new default. Two is the leading candidate because it needs no advance classification. Recheck on other GPUs rather than assuming spare capacity is free.

### Following a frame to the screen

Separate standalone check: after pixel validation, issue a trusted WebDriver Walk click. The viewer registers its draw before the test listener requests a callback. Check submitted depth changed by that callback and sample the next callback. Observe supported Performance Timeline entries until at least 12 callbacks and idle, then disconnect. No timeline observer ships in the viewer. One click each, times in ms from the test listener, not hardware input:

| Browser | First callback | Next callback | Event Timing click duration |
|---|---:|---:|---:|
| Chrome | 0.2 | 11 | 16 |
| Firefox | 0 | 6 | unavailable |
| Safari | 12 | 29 | unavailable |

All advertised paint and event entries; only Chrome advertised long tasks and long animation frames among these probes. Paint milestones are not per-canvas receipts. Event Timing uses a requested 16 ms threshold and coarse durations; absent entries are unknown, zero elapsed time can reflect clock precision. Neither the callback pair nor a click duration identifies the displayed WebGPU frame or measures scanout. Keep input-to-display unknown. The independent [human mark](#catch-it-in-the-wild) and [other-machine comparison](#portable-comparison-v1) remain separate evidence.

## Catch it in the wild

What if a walk feels uneven but the clock never crosses our threshold? Bryan asked for a quiet viewer without losing the evidence. [Mark the moment yourself](README.md#evening-below-the-ridge). The mark is evidence of **when you reacted**, not a measurement of when a frame reached your eyes.

`frea-walk-v1` uses the [guided trace fields](#the-missing-frame). `trace` centers on the first interval >25 ms on either clock. `manual` centers on the last recorded callback when H first arrives after sampling starts. Later marks don't overwrite it. Each holds at most six earlier and six later callbacks, even when the other window has frozen. Rows can span movement segments; first gaps restart at zero. Count held-key motion only, not idle time, pointer-only changes, button steps or inspection. Fixed limits can wait for completion before requesting another callback; these are not all display opportunities. Hidden windows break the segment. Two 13 × 11 × 8 rings plus two 252 × 4 histograms cost 4,304 bytes of typed storage, excluding object overhead, the 16-byte draw timing pair and on-demand copies. After 4,294,967,295 callbacks sampling stops and the next attempt flags saturation. Never infer success from missing samples.

For local tools, `document.querySelector('#cave').walkReport()` returns a fresh summary, including the latest completed trial if any. `queue_ms` and trial drain start before encoding, unlike trace notification time. `walkState` gives the last submitted depth and live scheduler state. At rest, `await document.querySelector('#cave').inspectView()` explicitly checks all 60 IDs, returning submitted count and visible IDs, shared cuts and final pixel counts. Busy or superseded requests return no result. No automatic readbacks, profiling uploads or persistent device classification.

### The invisible instrument

Run `bun run test:browsers --cavern --rhythm` with the [reviewed fixture](README.md#browser-checks). M1 Max, macOS 27.3 arm64, WebGPU backend unverified, 1152 × 720, original grain, polished cut. After startup and configuration draws drain, hold W for 180 external animation callbacks, mark at callback 91. Use a fresh page per case, first in table order then reversed, including the two Auto cases below. Same input, not identical poses: movement follows elapsed time. Append a fragment **before loading** to select a research control. At fixed three slots, all passes submitted 180 moving views. Maximum external callback interval in ms, first / reverse, rounded:

| Instrument | Chrome 159.0.8154.113 | Firefox 162.0.1 | Safari 27.3 |
|---|---:|---:|---:|
| `#full` draw panel | 9.4 / 9.4 | 9.3 / 9.1 | 22 / 21 |
| `#4hz` panel | 9.2 / 9.3 | 9.3 / 9.3 | 21 / 21 |
| Quiet (default) | 9.1 / 9.4 | 9.3 / 8.8 | 18 / 19 |
| `#off` no recorder | 9.3 / 9.4 | 9.3 / 9.3 | 19 / 18 |

Full wrote 180 times, 4 Hz wrote 5–12 times and Quiet wrote zero. Off still runs the host scheduler and external test clock. The panel changes layout as well as text; two repeats cannot isolate its cost. In a preceding matrix the guided Quiet Safari walk had two callback gaps >25 ms (maximum 31 ms, peak one pending, both recovered). In this matrix the reverse live Safari baseline reached 27 ms with zero unsent wait. Neither a deep queue nor visible updates are necessary for those gaps. Neither proves the cause of Bryan’s earlier stutter.

### How soon can we tell?

Auto tries [the same decision](#the-freshest-frame) after 16 held-motion opportunities instead of 24. If it tries another slot, compare 16 against 16; otherwise, or once that comparison ends, use 24 thereafter. `#baseline` keeps 24 throughout. This is host configuration from observed behavior, not code generation or browser detection. No startup draws just for measurement.

Chrome and Safari finished at one slot with 180 submissions and zero worst unsent wait in both orders under both policies. Firefox finished at two. At 24, Firefox submitted 150 / 160 views with 102 / 101 ms maximum submission gaps and 91.7 / 91.2 ms worst unsent wait. At 16 it submitted 167 / 167, gaps 83 / 82 ms and waits 75.0 / 75.0 ms. External callbacks stayed below 10 ms throughout those Firefox passes. A responsive clock can hide a stale image. This is a shorter initial delay, not a solution. Fixed three avoided that startup cost here; it doesn't establish that three is needed or safe everywhere.

### A budget for inconsistency

Experimental flags, not acceptance criteria: separately for callbacks and submissions, after 120 intervals allow at most 1% above 25 ms, none above 50 ms and no consecutive late intervals. Count late runs and returns to ≤25 ms separately. A run interrupted before recovery is unknown unless already too long. Flag Auto's worst unsent wait above 25 ms separately; Firefox still misses it. Insufficient or saturated evidence, unavailable wait, input-to-display and perceptual transition stability are `null`, not passes. No threshold changes fidelity. Next compare a bounded earlier response to sustained blocking against the cost of unnecessary overlap, preserving already satisfactory cadence and checking reversal and stop behavior.

## The quiet observer

Could writing the timing panel cause [the brief hitch Bryan noticed](#a-brief-hitch-in-safari)? [Try the separate guided walk](README.md#the-quiet-observer). On the M1 Max, macOS 27.3 arm64, the original 53–70 ms Safari callback gaps did **not** recur in this fixture. No change to the viewer’s pacing or fidelity policy. This does not establish that the interactive viewer, the OS or Safari is free of hitches.

`bun run test:browsers --cavern --rhythm` with the [trusted fixture and visible automation windows](README.md#browser-checks) runs all three installed browsers. Add `--samples` for trace rows. The offline page takes one warmup draw and waits for its notification, then renders 360 polished, fine-grain views at 1152 × 720. Move 0.08 units along the center per submission for 180 draws, then reverse for 180. Count callbacks denied a slot separately. The route is fixed by draw index, **not elapsed time**: a blocked walk lasts longer rather than skipping poses. The main viewer uses elapsed input time instead. The same shader, cutter, movement, draw-status formatting and timing probes run in all modes. Only Full formats and writes the panel on every draw; 4 Hz gates that work by 250 ms and Quiet waits until the end. This is one combined panel, not a replica of the viewer’s separate asynchronous updates. Automation counts panel mutations and checks layout; that monitoring can itself add work.

### The rhythm of the world

900 × 580 outer window, limit three, Full → 4 Hz → Quiet → Quiet → 4 Hz → Full. Each pair gives both passes in execution order. Times are milliseconds. Every pass had 359 submission intervals. The 99th percentile is a nearest-rank upper bound using 1 ms bins. Maxima use the browser clock directly. These are not GPU time, presented frames or input-to-photon measurements.

| Browser | Mode | Writes per pass | Callback p99 | Longest callback gap | Longest submission gap |
| --- | --- | ---: | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | Full | 360 | 10 / 9 | 9.4 / 9.2 | 9.4 / 9.2 |
| Chrome | 4 Hz | 12 | 10 / 10 | 9.3 / 9.3 | 9.4 / 9.4 |
| Chrome | Quiet | 0 | 10 / 10 | 9.5 / 9.5 | 9.5 / 9.4 |
| Firefox 162.0.1 | Full | 360 | 10 / 10 | 16.68 / 9.36 | 22 / 14 |
| Firefox | 4 Hz | 12 | 10 / 17 | 16.4 / 16.66 | 15 / 20 |
| Firefox | Quiet | 0 | 10 / 10 | 9.34 / 9.32 | 15 / 15 |
| Safari 27.3 | Full | 360 | 18 / 19 | 24 / 21 | 24 / 21 |
| Safari | 4 Hz | 24 | 19 / 19 | 21 / 20 | 20 / 19 |
| Safari | Quiet | 0 | 18 / 18 | 19 / 19 | 21 / 19 |

No interval exceeded 25 ms in these 18 passes. A lower maximum in a short run is not enough to attribute the earlier interruption to the counters. A follow-up in Safari at 1100 × 760 repeated Full/4 Hz/Quiet, 4 Hz/Quiet/Full, Quiet/Full/4 Hz, Quiet/4 Hz/Full without the mutation counter. The largest callback gaps by mode were 23 / 21 / 21 ms. Peak outstanding was at most two. Including the two depth controls below, Safari completed 20 passes, 7,200 draws (7,180 within-pass submission gaps), none over 25 ms. The test does not isolate other main-thread activity, compositor delays or perceived smoothness.

**Quiet controls, limits 1 then 8:** Chrome’s longest submission gaps were 9.5 / 9.4 ms; Safari’s were 19 / 19 ms. Both peaked at one outstanding draw. Firefox at one had 3,951 blocked callbacks, a callback median bin of 9 ms but a submission median of 100 ms. All 359 submission intervals exceeded 50 ms; this was sustained waiting, not a single hitch. At eight Firefox peaked at three pending draws, with zero blocks, an 8 ms submission median and 18 ms maximum. This control intentionally waits for notifications, unlike the adaptive viewer. It does not justify an eight-slot default.

### The missing frame

`frea-rhythm-v1` measures differences between successive animation callback timestamps and, separately, successive returns from queue submission. Two fixed 252-counter histograms include unresolved zeros and a >250 ms overflow bin. `recovered` counts runs of gaps >25 ms followed by a gap ≤25 ms; it does not imply perceived recovery. The first gap strictly above 25 ms on either clock freezes up to six prior callbacks, the trigger and up to six later callbacks. A trace may be short at either end or empty (`trigger` −1). The first interval on each clock is a zero placeholder in the trace only. Each row follows `fields`: callback index, callback gap, pending before, submitted view number, camera z, submitted stone count, CPU preparation through encoding, queue submit call, time from submit return to completion handler, diagnostic write flag, submission gap. Timing units are ms. Unavailable fields are −1, including draw fields on blocked callbacks. These are proxies; submitted stones are not visible area. A completion can include other work and browser scheduling. The study bounds measurement at 8,000 callbacks or 52 seconds with no partial export. Original recorder numeric storage was 3,160 bytes (two 252 × 4 histograms and 13 × 11 × 8 trace slots), excluding object overhead, GPU resources and report serialization.

The synthetic 8,000-callback control caught a duplicate completion overwriting a frozen sample; recording now accepts only the first valid completion for that slot and callback. Tests cover wraparound, the exact threshold, overflow, a clipped trace, clock reversal, cancellation, restart, layout, panel counts, route, no network resources and all three installed browsers. To isolate a future hitch, compare the same scene with live input, capture actual presentation evidence separately and look for a repeatable association before changing the scheduler.

## The freshest frame

Bryan Maynard reported a little stutter at a manual limit of eight. This is a human observation, not a diagnosis or evidence that eight draws were actually pending. His objective: **produce the freshest useful frame in time for presentation, not the most frames possible.** See [stable to a person](src/Yggdrasil/README.md#stable-to-a-person). The previous trials below remain historical.

**Try it:** in the [standalone walk](README.md#evening-below-the-ridge) select George and Auto. Hold W, turn and release. Compare against fixed 1, 2 and 8. Watch for delayed stops, stutter, popping or glint flicker. Keep the cut and grain fixed for comparison. Auto changes only Frea’s scheduling. One was the original default; Auto now starts there. It doesn't require a GPU identity or George.

Auto starts at one. Each steady-state window of 24 held-motion callbacks counts full slots, the longest wait since the first unsent callback and mean draw-to-notification time. The last two are proxies, **not** physical input latency, GPU duration or scanout. Three or more blocked opportunities with positive completion evidence permit one more slot, up to three. In the next window require fewer blocks, no longer worst wait and a positive completion mean no worse than 1.25 × baseline + 2 ms. Otherwise step back. Wait one window after success or three after rollback. Three unblocked evaluation windows with mean notification over 40 ms also reduce the limit, followed by two cooldown windows. These are experimental bounds, not a device rating. Ignore invalid, stale or rebuilt completion samples. Restart on grain, facet or limit changes and Entrance. Visibility changes end the current motion segment and invalidate pending samples. Never cancel submitted work to shrink the limit.

While slots are full Auto advances held camera motion on requested callbacks, keeps only the newest pending pose and submits it when capacity returns. At rest there is no ongoing sampling. The original elapsed-time cap and camera-only scope still apply. Manual limits remain controls, not estimates of actual GPU occupancy. In Auto, George reports overlapping timings without performing a drained-queue test or changing fine grain.

### The world between frames and the unchanging ruby

A test-only camera crosses a boundary, pauses, returns and crosses again. Compare all eight commands against an explicit position and yaw oracle and four ordered enter/leave events at command indices 0, 4, 6 and 7. Render every step, only steps four and eight, or none. Check final pose for all three, compare every byte of repeated ID/color snapshots on pause and reversal, and compare sparse images with their full counterparts. This demonstrates a camera fixture, not an authoritative Legion event queue or proof of perceived temporal stability.

### Portable comparison v1

[Copy and run](README.md#take-the-gpu-comparison-to-another-machine) the same standalone file for every machine. `scratch/crossing.js` is shared with `test/browser.js`. `frea-crossing-v1` carries no machine identifier or automatic hardware inventory. Keep environment notes separately. One warmup and eight measured rounds rotate order per trial. Within each raw row read successive blocks in the listed strategy/size order, not execution order:

- `strategy_samples`: pairs of CPU submission and CPU-start-to-queue-notification milliseconds for packed, resident index and GPU selection. [Thousand-stone controls](#a-thousand-lights-beneath-the-mountain) check two views against exhaustive inspection before timing the front view. `visible_counts` is not the submission count.
- `upload_samples`: fill, write call, remaining time through notification, total milliseconds for each prefix (0, 32,000, 320,000, 3,200,000 bytes). Fixed GPU consumption, verified sums outside timing; [details](#the-cost-of-crossing). This measures WebGPU payload, not bus transfers. Keep zero intervals as unresolved. Compare medians, variability and repeat runs, not a single minimum.

Only successful complete runs enable export. No report establishes which physical adapter satisfied a browser preference. No separate-VRAM machine tested here.

### Current validation

M1 Max, macOS 27.3 arm64, 1152 × 720. Chrome 159.0.8154.113 observed Auto 1; Firefox 162.0.1 observed 1 → 2 in 96 held-motion callbacks. Both passed subsequent stopping, reset, replay, standalone rendering and portable cancellation, recovery, sample dimensions, visible layout and no resource requests. Controlled windows exercise rollback, lag, exhaustion and recovery. After an earlier Safari launch refusal, the full `bun run test:browsers --cavern` matrix passed with the trusted fixture. Safari 27.3 observed Auto 1 over 96 callbacks, passed replay, live controls, offline canvas and portable comparison checks, then closed automatically. No discrete GPU result inferred.

### A brief hitch in Safari

Bryan reported occasional temporary stutter but very responsive movement. The setting during that walk was not established. In a separate exploratory Safari 27.3 run on the same Mac, open `build/cavern.html` at 1100 × 760 outer size, reset to Entrance and select George for each of 1, Auto, 8, 8, Auto, 1. Allow ten animation callbacks to settle, hold W for 120 callbacks then S for 120. Record callback timestamp intervals and `performance.now()` gaps between `#status` child-list mutations as a proxy for submitted views, not displayed frames. Sample canvas height and the reported peak or Auto limit each callback. Reject hidden runs.

Median callback gap was 17 ms in every pass. Maximum callback gaps in order were 53 / 20 / 70 / 18 / 20 / 21 ms; corresponding status-update maxima were 52 / 22 / 69 / 19 / 20 / 21 ms. Three gaps exceeded 25 ms in the first fixed-one pass and one in the first fixed-eight pass; none elsewhere. Both eight-slot passes reported peak one, Auto stayed at one, and height was constant within each pass. A deep queue was not necessary for the observed gaps. This does not reproduce Bryan’s exact session, establish perceptual stutter, isolate Safari from application or OS work, or prove Auto prevents hitches. No pacing thresholds changed.

## The room that didn't wait

**Current behavior supersedes the visible trials below.** In the [standalone walk](README.md#evening-below-the-ridge), compare In flight 1 (original default), 2, 3, 4 and 8. Frea submits at most once per animation callback, only on demand. Queue writes precede the corresponding draw. Outstanding normal draws bound the queue; lowering a limit lets old draws drain, not cancel. Coalesce requests, not simulation work. Explicit inspection is a separate bounded readback. George holds fine grain throughout, never switches to measure a cheaper image and doesn't interpret overlapping notifications as isolated costs. The historical reduction and recovery policy is exercised offscreen. See [stable to a person](src/Yggdrasil/README.md#stable-to-a-person). Pixel equality and steady settings don't establish perceived smoothness.

**Preliminary, not a completed browser gate.** M1 Max, macOS 27.3 arm64, 1152 × 720. `bun run test:browsers --cavern --samples` with the [fixture prerequisites](README.md#browser-checks). Selected completed research blocks: Chrome 159.0.8154.113 and Safari 27.3 from the same matrix, Firefox 162.0.1 from a separate positioned-window run before the interruption guard. Chrome and Safari passed live controls in earlier runs. Firefox timed out later in its suite. Visibility interruptions occurred even with clocks first: the current guard rejects a hidden research page. Latest run: Chrome passed, Firefox hidden during drained notification, Safari timed out after research; Safari cleanup confirmed closed. Keep automation visible throughout and rerun. Do not infer that every timeout had the same cause.

**How many slots?** As in the [earlier test](#do-we-have-to-wait-before-drawing-again), twelve ordered synthetic commands per limit, forward then reverse limit order. Check final ID image and camera against independent unqueued replay, full drain and peak counts. Mean gaps between submissions in ms per run, not display FPS:

| Limit | Chrome | Firefox (partial suite) | Safari |
| ---: | ---: | ---: | ---: |
| 1 | 9.07 / 8.29 | 100.36 / 98.09 | 16.73 / 15.82 |
| 2 | 7.67 / 7.94 | 16.09 / 8.27 | 15.18 / 14.27 |
| 3 | 7.78 / 7.18 | 8.00 / 8.09 | 15.36 / 14.45 |
| 4 | 7.85 / 7.19 | 8.27 / 7.45 | 15.00 / 15.27 |
| 8 | 7.85 / 7.02 | 8.18 / 7.55 | 14.27 / 13.73 |

At limit 8 the peaks were only 2 / 3 / 2 respectively across the two runs. Firefox blocked 122 and 120 callbacks at one slot, 11 and 0 at two, none above two. Worst synthetic input wait was 1,017 ms at one, 93 ms at two and ≤1 ms at three or more. A useful next test is sustained motion and stop latency at two versus three; no universal optimum or automatic controller yet. Host proposal: raise a small cap only after repeated blocked opportunities with fresh input, measure the effect, and back off if input age or drain delay grows. Never fill a queue just because slots exist.

**What if we never waited?** Offscreen, submit bursts of 1, 2, 3, 4, 8 and 16 draws in both orders, no animation wait inside each burst, drain before continuing. Chrome submitted 16 in 0.2 / 0.1 ms, then waited 18.5 / 18.6 ms for notification; one draw waited 1.6 / 1.4 ms. Safari waited 21 / 21 ms for sixteen; Firefox 98 / 98 ms, close to its empty notification delay. This bounds exposure, not sustained saturation. The last image replaces earlier ones; dividing by sixteen measures amortized work, not responsiveness.

### The cost of crossing

Rotate changed prefixes of one fixed 3,200,000-byte storage allocation, one warmup and eight samples per size. Always sum all 800,000 words on the GPU, draw the same entrance and check all 12,500 partial sums by readback outside timing. `crossing` prints median CPU fill, write call, remaining submission through notification and total ms per size (independent medians). Zero intervals are unresolved. This tests API payload, not physical bus traffic or isolated GPU transfer duration.

| Updated bytes | Chrome total ms | Firefox total ms | Safari total ms |
| ---: | ---: | ---: | ---: |
| 0 | 1.65 | 94.5 | 2 |
| 32,000 | 1.75 | 95.5 | 2 |
| 320,000 | 2.15 | 95 | 2 |
| 3,200,000 | 3.4 | 96 | 2.5 |

Chrome's largest fill and write medians were 0.3 and 1.0 ms. No discrete adapter measured; repeat on verified separate VRAM before attributing this to topology.

### The jeweler's promise

Keep all 162 triangles and face normals of each polished cut. Reuse one duplicated corner inside each of 72 lower faces via 972 bytes of shared 16-bit indices. Distinct referenced vertices fell from 486 to 414; the original vertex allocation remains. Five forward and reversing poses matched exactly, including identity and glints. With one warmup and eight alternating trials, plain versus indexed median completion was 1.50 / 1.55 ms in Chrome, 100 / 100 in Firefox and 2 / 2 in Safari. No demonstrated speedup. Reusing both duplicates (342 distinct references) failed the exact test in every measured browser: 205 changed color channels across five poses, maximum difference two, zero ID differences. Cause not isolated. Neither representation is selected in the viewer.

## Before spending a glint

Could the notification itself be slow? In the opt-in walk, after three slow draws George now asks once about an already drained queue before testing original grain. Keep fine if inspection interferes, the answer is invalid or unresolved, or the wait is ≥20 ms or ≥half the slow median. Use the failed-trial cooldown and rearm rule below. A quick answer permits an experiment, not a diagnosis. No idle polling, hardware classification or GPU queries in the viewer. The viewer still allows one outstanding normal draw.

`bun run test:browsers --cavern --samples` with the [fixture prerequisites](README.md#browser-checks), M1 Max, macOS 27.3 arm64, 1152 × 720. Chrome 159.0.8154.113, Firefox 162.0.1 and Safari 27.3 passed, including offline pixels, the thousand-stone controls and the new experiments. The first Firefox script timed out at 60 s. A 55 s stage watchdog localized two later stalls to clocks after the readback suite, even after page reload. Isolated research passed; placing it first passed the complete suite with unchanged WebDriver limits. Cause not isolated. Safari automation cleanup reported closed after each matrix run.

| Browser | GPU pass median ms | Drained median ms | Submit to notification median ms | Fine draws |
| --- | ---: | ---: | ---: | ---: |
| Chrome | 3.5062 | 0.15 | 4.4 | 12/12 |
| Firefox | 3.8311 | 100 | 97 | 12/12 |
| Safari | 3.9983 | 1 | 5 | 12/12 |

One warmup and eight clock samples; drained zeros 1 / 0 / 2 respectively, included but unresolved. The separate moving Firefox trial saw 99, 100, 100 ms then a **101 ms drained control**. George left grain alone. Controlled tests cover the other branch and veto rearming. The earlier rollback experiment below predates this veto.

### Do we have to wait before drawing again?

Test only: on a WebGPU canvas, enqueue one synthetic movement per animation callback up to twelve, consume in order, submit at most one draw per callback and retain at most one or two outstanding notifications. No dropping input. Queue writes precede each draw on the same queue. Check completion order, peak, full drain, render-free camera replay and exact final ID image copied before compositing. The final submission includes a diagnostic copy. Runs in order 1, 2, 2, 1 after the reference draw. Each pair below is two runs, **not** a confidence interval. Wait is from synthetic input generation to submission, not input-to-display latency.

| Browser | Mean submission gap, limit 1 (ms) | Limit 2 (ms) | Worst wait, limit 1 (ms) | Limit 2 (ms) |
| --- | --- | --- | --- | --- |
| Chrome | 8.45 / 8.03 | 7.79 / 7.93 | 9.4 / 0.1 | 0.2 / 0.1 |
| Firefox | 104.55 / 97.82 | 18.73 / 8.45 | 1059 / 974 | 108 / 1 |
| Safari | 16.45 / 15.36 | 14.09 / 14.73 | 1 / 18 | 0 / 20 |

Mean animation callback gaps ranged from 7.75–8.04, 8.45–9.28 and 13.50–16.36 ms respectively. Both slots were exercised. Firefox is promising but variable; Safari’s worst wait did not improve. Don’t infer displayed FPS, change the default or feed overlapping timings into George’s drained control from this fixture.

### Which details could an author protect?

Experimental measurements only. Keep visible identities and chosen cut separate from silhouette distance, glint brightness and color. For each changed ownership pixel ask whether the displaced ID exists within a two-pixel Euclidean radius in the other image, in both directions. For each reference glint seek a bright pixel of the same ID within that radius with max(green, blue) within 12 levels. Count same-ID colors differing by >6 on any channel separately. Matches can share pixels; these are not perceptual equivalence or an approved tolerance. `features` extends the earlier scores with distant ownership, unmatched glints, recolored pixels and recovered shifted glints, in that order.

All browsers agreed. At the entrance, 12 / 6 sides left 32 / 153 distant ownership pixels, 292 / 290 unmatched glints and 21,083 / 20,276 color exceptions. Only 0 / 2 previously lost highlights found nearby matches. Close up, both left 2,300 of 2,302 glints unmatched; 13 / 1,132 distant ownership pixels and 27,427 / 31,021 color exceptions remained. The 18-sided grain control had zero exceptions in both views. Facets remain manual.

### Does unified memory explain the transfer result?

Bryan Maynard proposed comparing discrete VRAM with the M1 Max’s shared physical memory. At 1,000 stones the 32,000-byte saving per draw is only 1.92 MB/s at a hypothetical 60 draws/s, **API payload**, not measured bus traffic. WebGPU may stage or copy data on either architecture; selection also adds compute, indirect commands and buffer reads. Median packed / resident-index / GPU completion was 1.50 / 1.45 / 1.65 ms in Chrome, 100.5 / 100 / 101 ms in Firefox and 4 / 4 / 4 ms in Safari. No discrete GPU tested. Repeat the identical fixture on a verified discrete adapter, matching browser, backend where possible, resolution, coverage and power conditions. Separate initial uploads from steady state, vary bytes independently of visible work and inspect transfer counters where available before attributing a crossover to memory topology.

## Did that help?

**Earlier follow-up, not a browser ranking.** Use `bun run test:browsers --cavern --samples` with the [fixture prerequisites](README.md#browser-checks). The first two browsers passed on the M1 Max below. SafariDriver could not create a session; no new Safari result. The earlier first-walk measurements below use a different policy.

### Where did the time go?

At the 1152 × 720 entrance, discard one warmup and take eight samples. `clocks` reports median milliseconds in this order. The last column uses optional timestamp queries around the render pass, resolved after the trial. Other columns use browser clocks. Zero intervals are unresolved, not free work.

| Browser | CPU through submit | Submit to notification | Already drained queue notification | Adjacent animation callbacks | Callback span across wait | GPU pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 0 | 3.35 | 0.1 | 8.3 | 8.3 | 2.4248 |
| Firefox 162.0.1 | 0 | 94 | 100 | 0.2 | 100.32 | 3.0026 |

Chrome had five unresolved CPU samples and one drained-queue zero; Firefox had six unresolved CPU samples. The unusually short Firefox animation interval is a callback timestamp difference, **not** display cadence. This is offscreen work; no scanout measurement. The drained control submits nothing. Its delay shows that a long notification does not require costly drawing. Do not subtract medians from different clocks to assign the delay to a particular browser subsystem.

### What did George undo?

After three consecutive valid draws above 20 ms, compare their median with the next five original-grain draws. Keep reduced detail only for at least a 20% drop in the median. Invalid trial evidence restores fine immediately. After a verdict, skip four valid samples, then require six consecutive valid samples below 12 ms before restoring or rearming. A failed trial cannot repeat under uninterrupted pressure. These are experimental safeguards, not proof of causation: the viewpoint may change. The first walk’s reset and exclusion rules still apply.

On the same twelve steps, Chrome stayed fine (original/fine/adaptive medians 1.75/1.95/1.85 ms). Firefox measured 102, 99, 100 ms, tried original for 100, 58, 100, 102, 101 ms and **restored fine on draw nine**. Both trial medians were 100 ms; whole-walk medians were 100/100/100.5 ms. A single faster result would have been misleading. Controlled tests also exercise improvement, invalid evidence, recovery and 10,000 further slow notifications without repeated sacrifices.

### A thousand lights beneath the mountain

Test fixture only: 1,000 small crystals in two banks, four families of 250. Not a larger navigable world. The same entrance and turned views showed 995 and 168 distinct stones respectively in both browsers. Wide inspection reserves alpha zero for rock and encodes IDs as alpha + 255 × green on stone pixels. Check ID 1,000 explicitly. Packed, resident-index and GPU-selected inspection images matched exhaustive drawing exactly in both poses. This checks IDs and the remaining color channels, not ordinary green. The viewer keeps its sixty-stone format.

`rows` gives CPU-through-submit and completion pairs per strategy, rotating order, one warmup then eight samples. At the front view all 1,000 are submitted. Recurring bytes were 32,080 / 4,080 / 80 respectively, versus 2,000 / 320 / 80 for sixty. Resident paths additionally upload 32,000 bytes once. Median completion was 1.4 / 1.5 / 1.6 ms in Chrome and 100 / 100 / 101 ms in Firefox. CPU medians were 0.05 / 0 / 0 and 0.5 / 0.5 / 0 ms, with 4 / 7 / 8 and 4 / 4 / 7 unresolved samples. No demonstrated latency crossover. Different projected areas prevent treating this as an isolated per-stone curve.

### The glint we couldn’t lose

A **proposed** alternative screen-space test: preserve the set of visible IDs, every reference bright pixel on the same stone (green or blue ≥142), and limit changed ID pixels to 1% of reference stone area. Compare 18 sides with grain, 12 and 6 against 18 without grain. The first passed; neither geometry alternative passed in either view. This does not relax the viewer contract or authorize automatic facet changes.

| View | Reference pixels / bright | 12 sides: changed IDs / lost bright | 6 sides: changed IDs / lost bright |
| --- | ---: | ---: | ---: |
| Entrance | 248,129 / 2,869 | 1,088 / 290 | 2,411 / 288 |
| Turned close view | 384,409 / 2,302 | 1,062 / 2,300 | 3,386 / 2,298 |

Both browsers agreed. Six sides also lost one visible stone at the entrance. A glint moving one pixel can count as lost here; this is not a judgment of perceived beauty. Ask the author which glints may move before accepting a looser rule.

## George’s first walk

If a frame finishes late, was the grain expensive? Choose **Grain → George** in the [standalone cavern](README.md#evening-below-the-ridge). The scratch policy starts fine. Three consecutive queue completions above 20 ms select original on the next requested draw. After either change, wait four valid samples before counting again. Six consecutive samples below 12 ms restore fine. Equality, invalid or unresolved intervals break a streak; nonpositive or nonfinite intervals cannot advance cooldown. These are experimental thresholds, not a world requirement. One timed draw at a time, constant storage, no idle probes or pixel reads. Exclude mesh rebuilds and draws begun during inspection; reset evidence on facet, grain or visibility changes and Entrance. If original still misses the budget, report it and keep all sixty stones.

Run `bun run test:browsers --cavern --samples` with the [browser prerequisites](README.md#browser-checks). On the M1 Max, macOS 27.3 arm64, rotate three modes over the same 12 steps after one warmup each at 1152 × 720. Median milliseconds from CPU draw start through queue completion notification, including browser scheduling, **not** GPU duration or displayed frame time:

| Browser | Original | Fine | George | Fine draws selected |
| --- | ---: | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 1.65 | 1.80 | 2.05 | 12/12 |
| Firefox 162.0.1 | 100 | 100 | 100 | 3/12 |
| Safari 27.3 | 2 | 2 | 2 | 12/12 |

No zero intervals. Firefox reported 99, 100 and 100 ms before switching. Even its fastest subsequent sample was 62 ms. The decision followed the evidence; **we did not establish that removing grain helped**. Check callback delay against GPU intervals before expanding the policy. Recovery is verified with controlled samples, not observed here. Compare camera state at every step with a render-free replay, and IDs and colors every fourth step with both fixed controls. The selected image matched its fixed counterpart exactly. This is a camera experiment, not proof about Legion history, live input pacing or a production Yggdrasil integration.

## The shape of a promise

For this study only: preserve all 60 IDs, positions, projected silhouettes, asymmetric tips, depth and the authored cut. Bright glints (8-bit green or blue ≥142 on a ruby) and background must match exactly. Red-dominant pixels (red minus green >90) must stay red-dominant (>83). Preserve bevels and reflections. Only extra grain inside a stone is optional: darken by 0–6 levels per channel. The original fixed picture is the no-grain reference. Compare the final RGBA and ID image for each pose within each browser; inject wrong IDs, wrong colors and an unauthorized geometry change as negative controls. This is a deliberately narrow sufficient condition, not human perceptual validation or permission to change all resource types.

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
