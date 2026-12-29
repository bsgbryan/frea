// Frea · A crystal on the table. Original procedural study by Mira (ChatGPT).
struct View {
  yaw: f32, pitch: f32, zoom: f32, copies: u32,
  sides: u32, comparison: u32, width: f32, height: f32,
  columns: u32, rows: u32, shoulder: f32, padding: f32,
}
struct Point { position: vec4f, normal: vec4f }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read_write> mesh: array<Point>;

// Extra samples round the six vertical ridges without moving the tip.
const profile = array<vec2f, 6>(vec2f(.38,0),vec2f(.54,.16),vec2f(.54,1.12),
    vec2f(.48,1.24),vec2f(.21,1.60),vec2f(0,1.78));
fn ring(row: u32) -> vec2f {
  let base = profile[row];
  return base + vec2f(select(0.,view.shoulder,row == 4u),0.);
}
fn corner(row: u32, side: u32) -> vec3f {
  let polar = ring(row);
  let angle = f32(side % 6u) * 1.04719755;
  return vec3f(polar.x*cos(angle), polar.y, polar.x*sin(angle));
}
fn edge_point(row: u32, index: u32) -> vec3f {
  let side = index * 6u / view.sides;
  let a = corner(row,side);
  if view.sides == 6u || row == 5u { return a; }
  let next = corner(row,side+1u);
  let prev = corner(row,side+5u);
  let t = index % (view.sides/6u);
  let left = mix(a,prev,.075);
  let right = mix(a,next,.075);
  if t == 0u { return left; }
  if view.sides == 18u && t == 1u { return mix(a, (left+right)*.5, .5); }
  return right;
}
// Fold six identical sectors onto the nearest ridge. The maximum of the
// supporting planes gives a conservative signed distance, not exact corner distance.
fn field(p: vec3f) -> f32 {
  let q = abs(p.xz);
  let x = max(q.x, dot(q,vec2f(.5,.8660254)));
  let z = select(abs(dot(q,vec2f(.8660254,-.5))),q.y,x == q.x);
  var radial = x + .57735027*z;
  if view.sides == 12u { radial = max(radial,x/.9625); }
  if view.sides == 18u { radial = max(radial,(x+.28867513*z)/.98125); }
  var distance = -p.y;
  for (var i=0u; i<5u; i++) {
    let a = ring(i);
    let b = ring(i+1u);
    let slope = (b.x-a.x)/(b.y-a.y);
    // All radial plane gradients have length <= 2/sqrt(3).
    distance = max(distance,(radial-a.x-slope*(p.y-a.y))*inverseSqrt(1.33333333+slope*slope));
  }
  return distance;
}

// This convex cut is star-shaped in each horizontal slice. We know where
// the ridges change direction, but find their radii from the zero crossing.
fn crossing(row: u32, index: u32) -> vec3f {
  let y = profile[row].y;
  if row == 5u { return vec3f(0,y,0); }
  let count = view.sides/6u;
  let step = index % count;
  let offset = select(atan(.075*.8660254/.9625),0.,count == 1u || (count == 3u && step == 1u));
  let angle = f32((index/count)%6u)*1.04719755 + select(offset,-offset,step == 0u);
  let direction = vec3f(cos(angle),0,sin(angle));
  let origin = vec3f(0,y,0);
  var lo = 0.;
  var hi = .6;
  for (var i=0u; i<20u; i++) {
    let mid = (lo+hi)*.5;
    if field(origin+direction*mid) > 0. { hi = mid; } else { lo = mid; }
  }
  return origin+direction*lo;
}
fn emit(cell: u32, a: vec3f, b: vec3f, c: vec3f, d: vec3f) {
  let row = cell / view.sides;
  let side = cell % view.sides;
  let n = vec4f(normalize(cross(c-a,b-a)),0);
  // Pack just one triangle per side at the tip, with no stale tail vertices.
  let base = select(cell * 6u, row * view.sides * 6u + side * 3u, row == 4u);
  mesh[base] = Point(vec4f(a,1),n);
  mesh[base+1u] = Point(vec4f(c,1),n);
  mesh[base+2u] = Point(vec4f(b,1),n);
  if row == 4u { return; }
  mesh[base+3u] = Point(vec4f(b,1),n);
  mesh[base+4u] = Point(vec4f(c,1),n);
  mesh[base+5u] = Point(vec4f(d,1),n);
}

@compute @workgroup_size(64)
fn cut(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.x/view.sides;
  if row >= 5u { return; }
  let i = gid.x%view.sides;
  emit(gid.x,edge_point(row,i),edge_point(row,i+1u),edge_point(row+1u,i),edge_point(row+1u,i+1u));
}
@compute @workgroup_size(64)
fn extract(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.x/view.sides;
  if row >= 5u { return; }
  let i = gid.x%view.sides;
  emit(gid.x,crossing(row,i),crossing(row,i+1u),crossing(row+1u,i),crossing(row+1u,i+1u));
}

fn turn(p: vec3f, angle: f32) -> vec3f {
  return vec3f(p.x*cos(angle)-p.z*sin(angle),p.y,p.x*sin(angle)+p.z*cos(angle));
}
fn location(id: u32) -> vec3f {
  if view.comparison == 1u { return vec3f((f32(id)-1.)*view.width/(1.5*view.height*view.zoom),0,1); }
  if id == 0u { return vec3f(0,0,1); }
  if id == 1u { return vec3f(-.86,.10,.56); }
  return vec3f(.91,-.21,.72);
}
// One local instance index per cell; the mesh passes use consecutive banks.
fn center(index: u32, bank: u32) -> vec2f {
  let col = f32(index % view.columns) + .5;
  let row = f32(index / view.columns) + .5;
  let x = (f32(bank) + col/f32(view.columns))/3.;
  return vec2f(x*2.-1.,1.-2.*row/f32(view.rows));
}
struct Face {
  @builtin(position) pos: vec4f,
  @location(0) local: vec3f,
  @location(1) normal: vec3f,
  @location(2) world: vec3f,
}
@vertex fn crystal(@location(0) p: vec4f, @location(1) normal: vec4f,
                   @builtin(instance_index) id: u32) -> Face {
  if view.columns > 0u {
    let local = turn(p.xyz,view.yaw);
    let h = local.y-.84;
    let projected = vec2f(local.x*view.height/view.width,h*cos(view.pitch)-local.z*sin(view.pitch));
    let xy = center(id%view.copies,id/view.copies) + projected*view.zoom;
    let depth = h*sin(view.pitch)+local.z*cos(view.pitch);
    return Face(vec4f(xy,.5-depth*.2,1),p.xyz,turn(normal.xyz,view.yaw),local);
  }
  let place = location(id);
  let angle = view.yaw + select(f32(id)*.37,0.,view.comparison == 1u);
  let w = turn(p.xyz,angle)*place.z + vec3f(place.x,0,place.y);
  let h = w.y-.84;
  let y = h*cos(view.pitch)-w.z*sin(view.pitch);
  let depth = h*sin(view.pitch)+w.z*cos(view.pitch);
  return Face(vec4f(w.x*view.zoom*view.height/view.width,y*view.zoom,.5-depth*.2,1),
              p.xyz,turn(normal.xyz,angle),w);
}
fn hash(p: vec2f) -> f32 {
  var v = fract(p.xyx*vec3f(.1031,.0973,.1137));
  v += dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let t = smoothstep(vec2f(0),vec2f(1),fract(p));
  return mix(mix(hash(i),hash(i+vec2f(1,0)),t.x),mix(hash(i+vec2f(0,1)),hash(i+1),t.x),t.y);
}
fn shade(p: vec3f, normal: vec3f) -> vec4f {
  let eye = vec3f(0,sin(view.pitch),cos(view.pitch));
  let n = normalize(normal);
  let r = reflect(-eye,n);
  let light = normalize(vec3f(-.8,.75,-.38));
  let rim = pow(1.-abs(dot(n,eye)),3.);
  let shine = max(dot(r,light),0.);
  // Stylized internal reflections, not a physical refraction model.
  let uv = vec2f(p.x+p.z*.65,p.y)+r.xy*.29;
  let vein = abs(fract(uv.x*.87+uv.y*.47)-.5);
  let shard = smoothstep(.01,.02,vein-abs(uv.y-.68)*.3);
  let glow = exp(-3.*length(uv-vec2f(-.13,.47)));
  let red = .48+.26*n.x+.20*r.y+.26*shard+.57*glow;
  var col = mix(vec3f(.135,.009,.063),vec3f(1,.014,.15),clamp(red,0.,1.));
  col += vec3f(.55,.15,.025)*glow + vec3f(.25,.08,.048)*smoothstep(.46,.5,vein);
  col *= .74+.26*smoothstep(0.,.3,p.y)+.09*noise(uv*10.);
  col += vec3f(1,.38,.18)*(.55*rim+.24*max(dot(n,light),0.));
  col += vec3f(1,.82,.58)*(pow(shine,32.)*1.2+.16*smoothstep(.7,.72,r.y));
  let face_angle = atan2(p.z,p.x);
  let ridge = abs(sin(3.*face_angle));
  let band = min(abs(p.y-.16),min(abs(p.y-1.12),min(abs(p.y-1.24),abs(p.y-1.60))));
  let edge = 1.-smoothstep(0.,1.4,min(ridge/max(fwidth(ridge),.0001),band/max(fwidth(p.y),.0001)));
  col += edge*vec3f(.52,.24,.13);
  return vec4f(col,1);
}

@fragment fn ruby(f: Face) -> @location(0) vec4f {
  return shade(f.local,f.normal);
}

// Orthographic rays start in front of the entire cut. The host scissors
// this pass to the right third. Keep derivatives outside divergent flow.
struct Screen {
  @builtin(position) pos: vec4f,
  @location(0) @interpolate(flat) origin: vec2f,
}
@vertex fn bounds(@builtin(vertex_index) i: u32, @builtin(instance_index) id: u32) -> Screen {
  if view.columns == 0u {
    return Screen(vec4f(f32(i & 1u)*4.-1.,f32(i >> 1u)*4.-1.,.99,1),vec2f(2./3.,0));
  }
  // Two screen triangles bound the ray search, not the crystal surface.
  let corners = array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
  let origin = center(id,2u);
  let extent = vec2f(.55*view.height/view.width,1.1)*view.zoom;
  return Screen(vec4f(origin+corners[i]*extent,.99,1),origin);
}
@fragment fn trace(screen_ray: Screen) -> @location(0) vec4f {
  let at = screen_ray.pos;
  let uv = (vec2f(2.*at.x-view.width,view.height-2.*at.y)-screen_ray.origin*vec2f(view.width,view.height))/(view.height*view.zoom);
  let eye = vec3f(0,sin(view.pitch),cos(view.pitch));
  let screen = vec3f(uv.x,.84+uv.y*eye.z,-uv.y*eye.y);
  let ray = turn(-eye,-view.yaw);
  var p = turn(screen+eye*1.12,-view.yaw);
  var hit = false;
  for (var i=0u; i<96u; i++) {
    let d = field(p);
    if d < .00004 { hit = true; break; }
    p += ray*d;
    if p.y < 0. || (dot(p.xz,p.xz) > .30 && dot(p.xz,ray.xz) > 0.) { break; }
  }
  let e = vec3f(.00008,0,0);
  let grad = vec3f(field(p+e)-field(p-e),field(p+e.yxy)-field(p-e.yxy),field(p+e.yyx)-field(p-e.yyx));
  let color = shade(p,turn(grad,view.yaw));
  if !hit { discard; }
  return color;
}

@vertex fn backdrop(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u)*4.-1.,f32(i >> 1u)*4.-1.,.99,1);
}
@fragment fn evening(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let uv = vec2f((2.*at.x-view.width)/view.height,1.-2.*at.y/view.height);
  if view.columns > 0u {
    let panel = fract(at.x*3./view.width);
    let relief = noise(uv*8.)*.045 + noise(uv*31.)*.025;
    let light = .5+.5*uv.y;
    let stone = mix(vec3f(.045,.035,.08),vec3f(.19,.095,.18),light)+relief;
    let seam = 1.-smoothstep(0.,.005,min(panel,1.-panel));
    return vec4f(stone+seam*vec3f(.43,.25,.12),1);
  }
  let sun = uv-vec2f(-.96,.54);
  let haze = exp(-1.6*length(sun));
  let y = uv.y;
  let x = uv.x;
  let glass = smoothstep(-1.48,-1.41,x)*(1.-smoothstep(.71,.79,x))*smoothstep(.10,.16,y);
  let hills = smoothstep(.20,.29,.28-y+noise(vec2f(x*3.,2.))*.31);
  var sky = mix(vec3f(1,.55,.26),vec3f(.36,.21,.31),smoothstep(.25,1.2,y));
  sky = mix(sky,vec3f(.22,.13,.22),hills);
  sky += vec3f(.7,.55,.27)*haze + vec3f(1,.86,.65)*(1.-smoothstep(.09,.15,length(sun)));
  let bars = smoothstep(.04,.095,abs(x+.57))*smoothstep(.04,.08,abs(x-.39));
  var col = mix(vec3f(.105,.052,.075),sky,glass*bars);
  col += vec3f(.39,.19,.06)*haze;
  let foot = -.84*cos(view.pitch)*view.zoom;
  let table = vec2f(x/view.zoom, (foot-y)/(view.zoom*sin(view.pitch)));
  let plank = table.y+.17*table.x;
  let grain = noise(vec2f(table.x*1.8,plank*5.));
  let fiber = noise(vec2f(table.x*2.5,plank*87.+grain*6.));
  let gap = smoothstep(.004,.025,abs(fract(plank*.74+.25)-.5));
  let beam = clamp(.57-.39*x+.19*sin(x*5.+y*3.),.12,1.);
  var wood = mix(vec3f(.17,.06,.055),vec3f(.82,.42,.18),beam*(.46+.44*grain+.27*fiber));
  wood *= .63+.37*gap;
  for (var i=0u; i<select(view.copies,3u,view.comparison == 1u); i++) {
    let place = location(i);
    let q = (table-place.xy)/place.z;
    wood *= 1.-.67*exp(-3.1*length(q*vec2f(1,1.8)));
    wood += vec3f(.65,.037,.022)*exp(-4.*length((q-vec2f(.31,.16))*vec2f(.88,1.7)));
  }
  col = mix(col,wood,1.-smoothstep(.08,.12,y));
  col += vec3f(1,.63,.28)*.13*haze;
  col *= 1.-.14*dot(uv,uv);
  col += (hash(at.xy)-.5)/255.;
  return vec4f(col,1);
}