# [👽](https://en.wikipedia.org/wiki/Xenon) greets you

👽 is a rendering engine built to be blisteringly fast, incredibly efficient, and shockingly straightforward to use

## Tilt shift

If the captain walks toward the bow, what should stay sharp? The badge on the hat **and** the boots. The [lens](TiltShift.ts) keeps a gently tilted strip through the visible subject. Its [width](focus.ts) includes the corners of the projected bounds. This is a screen-space miniature effect, not optical depth of field: a tree on that same diagonal will also be sharp.

After `Xenon.init()`, a presenter can assign `Xenon.focus_subject`. It receives the current frame’s borrowed view-projection matrix; don’t change or retain it. Return `{ x, y, half_width, half_height }` in fractions of the viewport measured from the top left, or `null` if no authorized subject is visible. For example a centered 80 × 120 pixel subject on a 1000 × 600 target gives `{ x: .5, y: .5, half_width: .04, half_height: .1 }`. Project only completed, permitted presentation data. Never recover hidden positions from research data. No callback is installed by default.

[Xenon.render](index.ts) sends the scene through two [shader passes](tilt_shift.wgsl) before overlays: horizontal blur into scratch space, then vertical blur into the canvas. Both use a direct texel load inside the band and at most nine samples per pixel outside it. The band rises 12% of the image height across the frame; softness ramps over 30% of its height. Sampling clamps at the edges. There’s no CPU readback in the render loop.

The lens owns two reusable color textures (8 bytes per pixel total with 8-bit RGBA/BGRA, about 15.8 MiB at 1920 × 1080), a 16-byte uniform and pipeline resources. Missing, invalid or offscreen centers and targets beyond device limits or 8,847,360 pixels bypass both passes. Bypass retains the last allocation, not the last focus. The next active resize replaces the textures. Call `Xenon.disable_tilt_shift()` to clear the callback and release storage. Device loss and reinitialization clear it too. Reinstall only after the new device is ready.

The [browser checks](../../test/browser.js) call the same lens directly: `begin` returns a scene surface or `null`, `finish` encodes once to a distinct destination of the same format and dimensions. Submit before starting the next frame. The [captain study](../../scratch/captain.ts) supplies painted bounds for now; the future 3D presenter must supply projected ones.
