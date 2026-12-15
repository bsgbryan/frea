struct VertexOutput {
  @builtin(position) clipPosition: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) color: vec3<f32>,
};

@fragment
fn main(in: VertexOutput) -> @location(0) vec4<f32> {
  // Simple directional light coming from top-right-front
  let lightDir = normalize(vec3<f32>(0.5, 0.8, 0.6));
  let diffuse = max(dot(normalize(in.normal), lightDir), 0.15); // 0.15 ambient floor
  return vec4<f32>(diffuse * in.color, 1.0);
}
