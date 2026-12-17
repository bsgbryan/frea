
struct InstanceData {
  posAndScale: vec4<f32>, // xyz = world position, w = uniform scale
  rotAngles: vec4<f32>,   // xyz = euler rotation (radians), w = unused
  color: vec4<f32>,       // rgb = base color, a = 1.0
};

struct SimUniforms {
  time: f32,
  instanceCount: u32,
  gridDim: u32,
  _pad: u32,
};

@group(0) @binding(0) var<storage, read_write> instance_data: array<InstanceData>;
@group(0) @binding(1) var<uniform> sim: SimUniforms;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let idx = id.x;
  if (idx >= sim.instanceCount) { return; }

  // Map 1D thread index to 3D grid coordinates (x, y, z)
  let dim = sim.gridDim;
  let layerSize = dim * dim;
  let x = f32(idx % dim);
  let y = f32((idx / dim) % dim);
  let z = f32(idx / layerSize);

  // Center the grid around (0, 0, 0) with spacing of 1.8 units
  let halfOffset = f32(dim - 1u) * 0.5;
  let spacing = 1.8;
  var pos = (vec3<f32>(x, y, z) - vec3<f32>(halfOffset)) * spacing;

  // Add subtle sine-wave animation based on position and time
  let dist = length(pos);
  pos.y += sin(sim.time * 2.5 + dist * 0.5) * 0.4;

  // Compute unique rotation per cube
  let rot = vec3<f32>(
    sim.time * 0.8 + x * 0.2,
    sim.time * 1.1 + y * 0.2,
    sim.time * 0.5 + z * 0.2
  );

  // Color gradient based on normalized grid coordinates
  let color = vec3<f32>(x, y, z) / f32(max(dim - 1u, 1u));

  instance_data[idx].posAndScale = vec4<f32>(pos, 0.75);
  instance_data[idx].rotAngles = vec4<f32>(rot, 0.0);
  instance_data[idx].color = vec4<f32>(mix(vec3<f32>(0.2), vec3<f32>(1.0), color), 1.0);
}

