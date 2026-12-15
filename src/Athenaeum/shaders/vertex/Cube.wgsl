struct Uniforms {
  mvpMatrix:  mat4x4f,
  resolution: vec2f,
};

@binding(0) @group(0) var<uniform> uniforms : Uniforms;

struct VertexInput {
  @location(0) position: vec4<f32>,
  @location(1) normal: vec4<f32>,
  @location(2) color: vec4<f32>,
};

struct VertexOutput {
  @builtin(position) clipPosition: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) color: vec3<f32>,
};

@vertex
fn main(in: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.clipPosition = uniforms.mvpMatrix * in.position;
  out.normal = in.normal.xyz;
  out.color = in.color.xyz;
  return out;
}
