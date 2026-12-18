diagnostic(off, subgroup_uniformity);

struct InstanceData {
  posAndScale: vec4<f32>,
  rotAngles: vec4<f32>,
  color: vec4<f32>,
};

struct DrawIndirectArgs {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
};

struct SimUniforms {
  time: f32,
  totalInstances: u32,
  gridDim: u32,
  _pad: u32,
  frustumPlanes: array<vec4<f32>, 6>,
};

@group(0) @binding(0) var<storage, read_write> visibleInstances: array<InstanceData>;
@group(0) @binding(1) var<storage, read_write> drawArgs: DrawIndirectArgs;
@group(0) @binding(2) var<uniform> sim: SimUniforms;

fn isSphereVisible(center: vec3<f32>, radius: f32) -> bool {
  for (var i = 0u; i < 6u; i++) {
    let plane = sim.frustumPlanes[i];
    if (dot(plane.xyz, center) + plane.w < -radius) {
      return false;
    }
  }
  return true;
}
