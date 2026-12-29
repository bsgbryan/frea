// Frea · Evening below the ridge. Original procedural study by Mira (ChatGPT).
struct Camera { x: f32, z: f32, yaw: f32, inspect: f32, height: f32, c: f32, s: f32, grain: f32 }
@group(0) @binding(3) var<uniform> camera: Camera;
fn eye_position() -> vec3f { return vec3f(camera.x,camera.height,camera.z); }
fn depth_at(z: f32) -> f32 { return clamp(1.-.08/max(z,.08),0.,.99999); }
fn overlook(p: vec3f) -> vec3f {
  let q = turn(p-eye_position(),camera.yaw);
  return vec3f(q.x,camera.c*q.y-camera.s*q.z,camera.c*q.z+camera.s*q.y);
}
struct Gem {
  @builtin(position) clip: vec4f,
  @location(0) point: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) id: f32,
  @location(3) distance: f32,
}
struct Origin { place: vec4f, pose: vec4f }
@group(0) @binding(4) var<storage, read> origins: array<Origin>;
@group(0) @binding(5) var<storage, read_write> selected: array<u32>;
@group(0) @binding(6) var<storage, read_write> commands: array<vec4u>;
@group(0) @binding(7) var<storage, read_write> generated: array<Origin>;
@compute @workgroup_size(64)
fn reconstruct(@builtin(local_invocation_index) i: u32) {
  if i >= 60u { return; }
  let bank = select(-1.,1.,i%10u>=5u);
  let j = i%5u;
  let id = f32(i);
  let x = bank*(2.29+array<f32,5>(0,-.57,.41,-.35,.21)[j]+.095*cos(id*13.));
  let z = .55+f32(i/10u)*3.2+array<f32,5>(0,.34,.69,-.39,-.51)[j]+bank*.37;
  let size = array<f32,5>(1.27,.62,.83,.40,.49)[j]*(1.+.17*sin(id*7.2));
  generated[i] = Origin(vec4f(x,-.035,z,size),vec4f(id*2.39,id+1.,0,0));
}
// Four bounded lists preserve the original order. firstInstance remains zero.
@compute @workgroup_size(4)
fn choose(@builtin(local_invocation_index) family: u32) {
  var count = 0u;
  let total = arrayLength(&origins);
  for (var i=family; i<total; i+=4u) {
    let place = origins[i].place;
    let p = overlook(place.xyz+vec3f(0,place.w,0));
    if .875*abs(p.x)-p.z <= place.w*1.5*length(vec2f(1,.875))+.00001 {
      selected[family*(total/4u)+count] = i;
      count++;
    }
  }
  commands[family] = vec4u(view.sides*27u,count,0u,0u);
}
fn project_stone(vertex: vec4f, normal: vec4f, place: vec4f, pose: vec4f) -> Gem {
  let world = place.xyz+turn(vertex.xyz,pose.x)*place.w;
  let p = overlook(world);
  return Gem(vec4f(p.x*.875,p.y*1.4,p.z-.08,p.z),vertex.xyz,turn(normal.xyz,pose.x+camera.yaw),pose.y,p.z);
}
@vertex fn mineral(@location(0) vertex: vec4f, @location(1) normal: vec4f,
                   @location(2) place: vec4f, @location(3) pose: vec4f) -> Gem {
  return project_stone(vertex,normal,place,pose);
}
@vertex fn resident(@location(0) vertex: vec4f, @location(1) normal: vec4f,
                    @location(2) index: u32) -> Gem {
  return project_stone(vertex,normal,origins[index].place,origins[index].pose);
}
fn mist(c: vec3f, t: f32) -> vec3f {
  return mix(c,vec3f(.52,.31,.38),1.-exp(-.0027*t*t));
}
// Preserve the bright glints. Surface inclusions can darken a ruby by at
// most 6/255 and cannot change depth, coverage, hue differences or identity.
fn inclusions(p: vec3f) -> f32 {
  let uv = vec2f(p.x+p.z*.61,p.y);
  return .5*noise(uv*61.)+.3*noise(uv*129.)+.2*noise(uv*257.);
}
@fragment fn ember(g: Gem) -> @location(0) vec4f {
  let glow = .22+.23*g.point.y;
  let color = shade(g.point,vec3f(g.normal.xy,-g.normal.z)).rgb;
  let c = color*vec3f(.97,.7,1.05)+vec3f(.38,.042,.04)*glow;
  var shaded = mist(c,g.distance);
  if camera.grain > 0. && max(shaded.g,shaded.b) < .55 {
    shaded -= vec3f((6./255.)*inclusions(g.point));
  }
  // Wide inspection reserves alpha zero for rock and green for the ID bank.
  if camera.inspect > 1.5 {
    let id = u32(g.id)-1u;
    return vec4f(shaded.r,f32(id/255u)/255.,shaded.b,f32(id%255u+1u)/255.);
  }
  return vec4f(shaded,select(1.,g.id/255.,camera.inspect>0.));
}
fn rock(p: vec2f) -> f32 {
  return .53*noise(p)+.27*noise(p*2.23)+.14*noise(p*5.1)+.06*noise(p*13.7);
}
// Bounded visual relief; never a collision or navigation query.
fn void_space(p: vec3f) -> f32 {
  let seam = noise(vec2f(p.z*.68+sign(p.x)*3.,p.y*.54));
  let wall = 3.86-abs(p.x)-seam*.84-.12*p.y;
  let ceiling = 5.65-p.y-.165*p.x*p.x-noise(p.xz*.59)*.65;
  return min(min(wall,ceiling),min(19.-p.z,p.z+5.));
}
struct RockPixel { @location(0) color: vec4f, @builtin(frag_depth) depth: f32 }
@fragment fn grotto(@builtin(position) at: vec4f) -> RockPixel {
  let uv = vec2f(at.x-576.,360.-at.y)/504.;
  let dir = normalize(turn(vec3f(uv.x,camera.c*uv.y+camera.s,camera.c-camera.s*uv.y),-camera.yaw));
  let eye = eye_position();
  let floor_t = select(32.,-eye.y/min(dir.y,-.0001),dir.y<0.);
  var t = 0.;
  for (var i=0u; i<48u; i++) {
    let step = void_space(eye+dir*t);
    if step < .004 || t >= floor_t { break; }
    t += step*.65;
  }
  let floor_hit = floor_t <= t;
  t = min(t,floor_t);
  let p = eye+dir*t;
  let shaft = vec2f(p.x-.42*p.y+.88,p.z-.29*p.y-5.8);
  let lip = length(shaft*vec2f(.72,.5)) + .79*(rock(p.xz*2.)-.5) + .19*(noise(p.xz*12.)-.5);
  let opening = p.y>4. && lip<1.;
  let light = exp(-.24*dot(shaft,shaft));
  let wall_uv = select(vec2f(p.z+sign(p.x)*7.,p.y),p.xz,p.y>3.9 || floor_hit);
  let worn = rock(wall_uv*vec2f(1.2,2.2));
  let strata = rock(vec2f(wall_uv.x*.72,wall_uv.y*6.+worn*2.));
  let grit = noise(wall_uv*110.);
  let ledge = smoothstep(.34,.51,strata)*(.38+.62*worn);
  var c = mix(vec3f(.042,.034,.083),vec3f(.37,.30,.41),ledge)*(.56+.47*grit);
  let red = exp(-1.65*abs(abs(p.x)-2.23)-1.1*p.y)*(.55+.45*cos((p.z-.5)*1.9634954));
  c += vec3f(.86,.048,.076)*red*(.6+ledge);
  c += vec3f(1.,.59,.23)*light*(.36+ledge);
  if floor_hit {
    let pool = length((p.xz-vec2f(.35,4.7))*vec2f(.70,.31))+.19*worn;
    let ripples = noise(p.xz*vec2f(8.,58.));
    let streak = pow(max(0.,1.-abs(p.x+.57+(ripples-.5)*.68)),4.);
    let water = vec3f(.046,.13,.19)+vec3f(1.,.62,.24)*(.1+streak)*(.44+ripples)+vec3f(.74,.04,.11)*red;
    c = mix(c,water,1.-smoothstep(1.,1.035,pool));
    c += vec3f(.28,.18,.12)*(1.-smoothstep(.0,.035,abs(pool-1.02)));
  }
  if p.y>4. { c += vec3f(.95,.39,.09)*exp(-8.*abs(lip-1.)); }
  if opening { c = mix(vec3f(1.4,1.06,.73),vec3f(1.1,.58,.23),smoothstep(.35,1.,lip)); }
  // Integrate a few translucent bands along the visible part of the ray.
  var dust = 0.;
  for (var j=0u; j<12u; j++) {
    let q = eye+dir*t*(f32(j)+hash(at.xy))/12.;
    let beam = vec2f(q.x-.42*q.y+.88,q.z-.29*q.y-5.8);
    dust += exp(-.62*dot(beam,beam))*(.28+.84*noise(beam*vec2f(5.,1.4)));
  }
  c = mist(c,t)+vec3f(1.,.66,.32)*dust*t*.024;
  c *= 1.-.14*dot(uv,uv);
  return RockPixel(vec4f(c,select(1.,0.,camera.inspect>0.)),depth_at(overlook(p).z));
}
