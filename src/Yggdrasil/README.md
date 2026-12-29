# Greetings and good tidings from [Yggdrasil](https://en.wikipedia.org/wiki/Yggdrasil)!

If the ferry disappears behind a hill, which work can we stop doing?

**Today:** [Yggdrasil](index.ts) samples elapsed browser time around the [TypeScript ECS](../Legion/index.ts) and [render submission](../Xenon/index.ts). It exposes ratios against a target frame budget. Submission time does not tell us when the GPU finished. These samples alone do not select mesh detail or guarantee a frame rate.

## Did that help?

**Settle what we can once. Measure what depends on the moment.** The author sets limits; specialization can rule out unsuitable choices before the walk. George can choose only among the remaining permitted presentations. Never change the world to meet a timing target.

**When we intervene, measure whether we helped.** Detect the missed target, investigate its cause, then compare the outcome with a baseline. These are three separate questions. Define the expected benefit, uncertainty, recovery and stopping rule before trying a reversible change. If the evidence doesn’t support sacrificing detail, restore it and report the unresolved shortfall. A before/after difference alone does not establish cause.

**Before creating a diagnostic workload, ask whether the work we already need to perform can provide the evidence.** Bryan Maynard approved using an ordinary draw as an example. The [first entrance draw](../../CRYSTALS.md#the-first-few-frames) costs no extra submission, but includes setup and may finish too late. Report those limits rather than blocking input or pretending it represents steady motion.

**When a reversible allowance is inexpensive, consider learning from its use rather than delaying useful work to predict its use.** Allowing two submissions need not put two in flight. Bound the trial, count actual use, check the outcome against a baseline and withdraw the allowance if it doesn't help. A busy slot alone doesn't prove benefit. Don't experiment this way when the trial risks scarce resources, visible instability, irreversible effects or another person's experience. This grants no new authority to George.

**Queue depth describes how much work is outstanding. It does not tell us how long a new intention must wait.** Bryan Maynard approved separating occupancy, age and response. At a reversal, record what is pending, how long since submission, when a slot becomes available and when the changed view is submitted. A notification is not a display receipt. Don't assume the oldest work will finish soonest just because it is old.

**Recovery is not merely the resumption of useful work. It is the restoration of the required experience.** Bryan asks us to distinguish the first useful result from sustained cadence and freshness. Set the observation period, tolerances and relapse rule before measuring. Report unmet or unseen requirements separately. Neither an empty queue nor a return to the previous quality setting proves recovery.

## Stable to a person

**An improvement must not silently spend something that was already working.** Bryan Maynard wants a responsive walk to stay responsive while we address a hitch. Compare cadence, long gaps, recovery, freshness and visible transitions separately. A better average cannot excuse a worse stop or a flashing facet. State what remains unmeasured. [The live walk](../../CRYSTALS.md#catch-it-in-the-wild) lets Frea choose a submission allowance from real motion; it gives George no new authority over pacing or appearance.

**Before asking the world to become less beautiful, make sure the machinery isn't getting in its own way.** Bryan Maynard requires the presentation to appear stable to a person. Two individually acceptable images can flicker, pop or leave an apparent trail when alternated. Never run a visible downgrade-and-rollback experiment on the viewer. Prefer offline comparisons or bounded offscreen evidence. Even a blend can produce ghosting. Hold the current presentation unless the transition itself has been reviewed in motion, at rest and across reversals. Check the sequence, frame pacing and human perception, not just endpoint pixels or cooldowns.

A subdivision may approximate a smooth shape. A principal facet may **define** a gemstone. Preserve the latter, including its normal and the highlights it makes, unless the author explicitly permits variation. Sharing a position across a crease does not permit smoothing the crease. Optional detail must be identified, not inferred from cost.

Legion owns what happens, the author sets acceptable variation, and specialization narrows compatible alternatives. George may use host evidence to recommend approved resource fidelity only. Frea or HOS owns input order, pacing, queue limits, resource lifetimes, measurement and recovery. Report missed presentation opportunities and input age separately from shader cost. Prefer the shallowest queue that meets the experience target without building stale work; completion notifications are not display confirmations.

**Produce the freshest useful frame in time for presentation, not the most frames possible.** Bryan approved this objective. A busy GPU can be drawing obsolete views. Let the host measure pressure, input age and the result of small reversible pacing changes. Never discard an accepted action, a simulation step or an event because the corresponding view was superseded. The [scratch scheduler](../../CRYSTALS.md#the-freshest-frame) is not a presentation-time oracle.

**Separate scratch experiment:** [George’s first walk](../../CRYSTALS.md#georges-first-walk) uses queue completion to choose optional ruby grain. It does not alter this module. A late callback gives us a reason to investigate, not proof the shader was expensive. [The drained-queue control](../../CRYSTALS.md#before-spending-a-glint) can veto a reduction; a fast notification alone never proves the shader caused the delay. The [current walk](../../CRYSTALS.md#the-room-that-didnt-wait) holds grain steady; queue experiments and visual tolerances are not production choices.

**Bryan Maynard’s direction:** make Yggdrasil a dedicated Legion Composition for real-time profiling and per-resource tuning in Frea and HOS. See Legion `ARCHITECTURE.md` → Yggdrasil. The proposed browser role is to measure local costs and apply reviewed choices. Distance matters for a visible mesh; a distant warning may still deserve priority over nearby ripples. Neither camera position nor an audio deadline may change what a simulated inhabitant heard.

[Who decides how the crystal is drawn?](https://github.com/bsgbryan/legion/blob/main/ARCHITECTURE.md#who-decides-how-the-crystal-is-drawn) Bryan approved four roles: the author defines shape and visual bounds, the specializing compiler narrows compatible alternatives, George selects only approved presentation fidelity from measurements, and Frea or HOS realizes the choice. [The crystal study](../../README.md#a-handful-of-rubies) measures alternatives manually; it is not a running tuner.

Lead with what someone may notice and what Yggdrasil can try. Offer **Why?** and then measurements on request. **Enter anyway** acknowledges this warning, not permission to share data. For `mayb.games`, explore local, reversible filtering by likely experience on the selected target. Keep unknowns visible; any reporting needs separate informed opt-in. See [the shared proposal](https://github.com/bsgbryan/legion/blob/main/ARCHITECTURE.md#which-worlds-might-shine-here).

Before launch, compare the creator’s measurable experience bounds with representative evidence for this browser, device and settings. Report Required, Preferred and Optional impacts separately. Show the target, observation, likely consequence, uncertainty and choices, including trying anyway when safe. A missing timing API is unknown evidence, not a failing graphics card. Don’t infer audio latency or GPU completion from the current phase timers. See Legion `ARCHITECTURE.md` → Yggdrasil for the shared decision.

Before integrating, measure completed work separately from submission and test pressure, recovery and absent viewers. This is not a replacement of the TypeScript ECS or an implemented Rust bridge.