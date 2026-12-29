// Frea crystal study · Mira (ChatGPT). Appended to Crystal.wgsl.
struct Cut { width: f32, height: f32, lean: f32, crown: f32 }
@group(0) @binding(2) var<uniform> shape: Cut;

fn shaped(row: u32, i: u32) -> vec3f {
  let p = edge_point(row,i);
  let bend = max(0.,p.y-1.12);
  let width = shape.width + select(0.,shape.crown,row == 4u);
  return vec3f(p.x*width+bend*shape.lean,p.y*shape.height,p.z*width);
}
@compute @workgroup_size(64)
fn build_family(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.x/view.sides;
  if row >= 5u { return; }
  let i = gid.x%view.sides;
  emit(gid.x,shaped(row,i),shaped(row,i+1u),shaped(row+1u,i),shaped(row+1u,i+1u));
}
@vertex fn specimen(@location(0) point: vec4f, @location(1) normal: vec4f,
                    @builtin(instance_index) id: u32) -> Face {
  let angle = view.yaw+f32(id%4u)*.32;
  let p = turn(point.xyz,angle);
  let xy = center(id,0u);
  let cell = vec2f((xy.x+1.)*3.-1.,xy.y);
  let local = vec2f(p.x*.625,p.y-.88-p.z*.17);
  return Face(vec4f(cell+local*.174,.5-p.z*.25,1),point.xyz,turn(normal.xyz,angle),p);
}
@fragment fn velvet(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let cell = fract(at.xy/vec2f(288,180))-.5;
  let glow = exp(-6.*dot(cell,cell));
  let rim = smoothstep(.488,.5,max(abs(cell.x),abs(cell.y)));
  return vec4f(vec3f(.055,.043,.103)+vec3f(.24,.09,.13)*glow+rim*vec3f(.28,.16,.08),1);
}
