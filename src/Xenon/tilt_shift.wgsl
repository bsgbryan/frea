@group(0) @binding(0) var image: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var<uniform> band: vec4f;

@vertex fn triangle(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(select(-1., 3., i == 1u), select(-1., 3., i == 2u), 0., 1.);
}

fn blur(p: vec2f, axis: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(image));
  let uv = p / size;
  let distance = abs(uv.y - (band.x + uv.x * band.y));
  let amount = smoothstep(band.z, band.z + band.w, distance);
  let center = textureLoad(image, vec2i(p), 0);
  if (amount == 0.) { return center; }

  // Nine symmetric binomial taps per axis, bounded even on a large display.
  let step_uv = axis * amount * clamp(size.y / 300., 1., 3.) / size;
  let weights = array<f32, 4>(56., 28., 8., 1.);
  var color = center * 70.;
  for (var i = 0u; i < 4u; i++) {
    let offset = step_uv * f32(i + 1u);
    color += weights[i] * (textureSampleLevel(image, linear, uv + offset, 0.) +
                           textureSampleLevel(image, linear, uv - offset, 0.));
  }
  return color / 256.;
}

@fragment fn horizontal(@builtin(position) p: vec4f) -> @location(0) vec4f {
  return blur(p.xy, vec2f(1., 0.));
}

@fragment fn vertical(@builtin(position) p: vec4f) -> @location(0) vec4f {
  return blur(p.xy, vec2f(0., 1.));
}
