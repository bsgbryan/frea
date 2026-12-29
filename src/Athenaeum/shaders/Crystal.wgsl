// Frea · A crystal on the table. Original procedural study by Mira (ChatGPT).
struct View {
  yaw: f32, pitch: f32, zoom: f32, copies: u32,
  sides: u32, rings: u32, width: f32, height: f32,
}
struct Point { position: vec4f, normal: vec4f }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read_write> mesh: array<Point>;

// Extra samples round the six vertical ridges without moving the tip.
fn corner(row: u32, side: u32) -> vec3f {
  let profile = array<vec2f, 6>(vec2f(.38,0),vec2f(.54,.16),vec2f(.54,1.12),
    vec2f(.48,1.24),vec2f(.21,1.60),vec2f(0,1.78));
  let polar = profile[row];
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
@compute @workgroup_size(64)
fn cut(@builtin(global_invocation_id) gid: vec3u) {
  let cell = gid.x;
  if cell >= view.sides * view.rings { return; }
  let row = cell / view.sides;
  let side = cell % view.sides;
  let a = edge_point(row,side);
  let b = edge_point(row,side+1u);
  let c = edge_point(row+1u,side);
  let d = edge_point(row+1u,side+1u);
  let n = vec4f(normalize(cross(c-a,b-a)),0);
  // Pack just one triangle per side at the tip, with no stale tail vertices.
  let base = select(cell * 6u, row * view.sides * 6u + side * 3u, row+1u == view.rings);
  mesh[base] = Point(vec4f(a,1),n);
  mesh[base+1u] = Point(vec4f(c,1),n);
  mesh[base+2u] = Point(vec4f(b,1),n);
  if row+1u == view.rings { return; }
  mesh[base+3u] = Point(vec4f(b,1),n);
  mesh[base+4u] = Point(vec4f(c,1),n);
  mesh[base+5u] = Point(vec4f(d,1),n);
}

fn turn(p: vec3f, angle: f32) -> vec3f {
  return vec3f(p.x*cos(angle)-p.z*sin(angle),p.y,p.x*sin(angle)+p.z*cos(angle));
}
fn location(id: u32) -> vec3f {
  if id == 0u { return vec3f(0,0,1); }
  if id == 1u { return vec3f(-.86,.10,.56); }
  return vec3f(.91,-.21,.72);
}
struct Face {
  @builtin(position) pos: vec4f,
  @location(0) local: vec3f,
  @location(1) normal: vec3f,
  @location(2) world: vec3f,
}
@vertex fn crystal(@location(0) p: vec4f, @location(1) normal: vec4f,
                   @builtin(instance_index) id: u32) -> Face {
  let place = location(id);
  let angle = view.yaw + f32(id)*.37;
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
@fragment fn ruby(f: Face) -> @location(0) vec4f {
  let eye = vec3f(0,sin(view.pitch),cos(view.pitch));
  let n = normalize(f.normal);
  let p = f.local;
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

@vertex fn backdrop(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u)*4.-1.,f32(i >> 1u)*4.-1.,.99,1);
}
@fragment fn evening(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let uv = vec2f((2.*at.x-view.width)/view.height,1.-2.*at.y/view.height);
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
  for (var i=0u; i<view.copies; i++) {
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