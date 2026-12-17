struct CameraUniforms {
  viewProj: mat4x4<f32>,
};

@group(0) @binding(0) var<uniform> camera: CameraUniforms;

struct VertexInput {
  // Per-vertex attributes (from base mesh buffer)
  @location(0) localPos: vec4<f32>,
  @location(1) localNormal: vec4<f32>,
  // Per-instance attributes (from instance storage buffer)
  @location(2) posAndScale: vec4<f32>,
  @location(3) rotAngles: vec4<f32>,
  @location(4) color: vec4<f32>,
};

struct VertexOutput {
  @builtin(position) clipPosition: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) color: vec3<f32>,
};

fn rotateEuler(v: vec3<f32>, angles: vec3<f32>) -> vec3<f32> {
  let c = cos(angles);
  let s = sin(angles);

  // Rotate X
  let p1 = vec3<f32>(v.x, v.y * c.x - v.z * s.x, v.y * s.x + v.z * c.x);
  // Rotate Y
  let p2 = vec3<f32>(p1.x * c.y + p1.z * s.y, p1.y, -p1.x * s.y + p1.z * c.y);
  // Rotate Z
  return vec3<f32>(p2.x * c.z - p2.y * s.z, p2.x * s.z + p2.y * c.z, p2.z);
}

@vertex
fn main(in: VertexInput) -> VertexOutput {
  let worldNormal = rotateEuler(in.localNormal.xyz, in.rotAngles.xyz);
  let scaledPos = in.localPos.xyz * in.posAndScale.w;
  let worldPos = rotateEuler(scaledPos, in.rotAngles.xyz) + in.posAndScale.xyz;

  var out: VertexOutput;
  out.clipPosition = camera.viewProj * vec4<f32>(worldPos, 1.0);
  out.normal = worldNormal;
  out.color = in.color.xyz;
  return out;
}