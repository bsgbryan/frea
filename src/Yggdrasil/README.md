# Greetings and good tidings from [Yggdrasil](https://en.wikipedia.org/wiki/Yggdrasil)!

If the ferry disappears behind a hill, which work can we stop doing?

**Today:** [Yggdrasil](index.ts) samples elapsed browser time around the [TypeScript ECS](../Legion/index.ts) and [render submission](../Xenon/index.ts). It exposes ratios against a target frame budget. Submission time does not tell us when the GPU finished. These samples alone do not select mesh detail or guarantee a frame rate.

**Bryan Maynard’s direction:** make Yggdrasil a dedicated Legion Composition for real-time profiling and per-resource tuning in Frea and HOS. See Legion `ARCHITECTURE.md` → Yggdrasil. The proposed browser role is to measure local costs and apply reviewed choices. Distance matters for a visible mesh; a distant warning may still deserve priority over nearby ripples. Neither camera position nor an audio deadline may change what a simulated inhabitant heard.

[Who decides how the crystal is drawn?](https://github.com/bsgbryan/legion/blob/main/ARCHITECTURE.md#who-decides-how-the-crystal-is-drawn) Bryan approved four roles: the author defines shape and visual bounds, the specializing compiler narrows compatible alternatives, George selects only approved presentation fidelity from measurements, and Frea or HOS realizes the choice. [The crystal study](../../README.md#a-handful-of-rubies) measures alternatives manually; it is not a running tuner.

Lead with what someone may notice and what Yggdrasil can try. Offer **Why?** and then measurements on request. **Enter anyway** acknowledges this warning, not permission to share data. For `mayb.games`, explore local, reversible filtering by likely experience on the selected target. Keep unknowns visible; any reporting needs separate informed opt-in. See [the shared proposal](https://github.com/bsgbryan/legion/blob/main/ARCHITECTURE.md#which-worlds-might-shine-here).

Before launch, compare the creator’s measurable experience bounds with representative evidence for this browser, device and settings. Report Required, Preferred and Optional impacts separately. Show the target, observation, likely consequence, uncertainty and choices, including trying anyway when safe. A missing timing API is unknown evidence, not a failing graphics card. Don’t infer audio latency or GPU completion from the current phase timers. See Legion `ARCHITECTURE.md` → Yggdrasil for the shared decision.

Before integrating, measure completed work separately from submission and test pressure, recovery and absent viewers. This is not a replacement of the TypeScript ECS or an implemented Rust bridge.