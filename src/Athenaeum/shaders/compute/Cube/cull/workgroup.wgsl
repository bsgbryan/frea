// content from ./shared.wgsl is prepended via JavaScript

// Shared memory for the 64-thread workgroup fallback scan (256 bytes)
var<workgroup> wgScan: array<u32, 64>;
var<workgroup> wgBaseOffset: u32;

// Shared evaluation & write logic used by both entry points
struct CullResult {
  isVisible: bool,
  pos: vec3<f32>,
  gridCoord: vec3<f32>,
  scale: f32,
};

fn evaluateCube(idx: u32) -> CullResult {
  var res: CullResult;
  res.isVisible = false;
  res.scale = 0.75;

  if (idx >= sim.totalInstances) {
    return res;
  }

  let dim = sim.gridDim;
  let layerSize = dim * dim;
  let x = f32(idx % dim);
  let y = f32((idx / dim) % dim);
  let z = f32(idx / layerSize);

  let halfOffset = f32(dim - 1u) * 0.5;
  var pos = (vec3<f32>(x, y, z) - vec3<f32>(halfOffset)) * 1.8;
  pos.y += sin(sim.time * 2.5 + length(pos) * 0.5) * 0.4;

  res.pos = pos;
  res.gridCoord = vec3<f32>(x, y, z);
  res.isVisible = isSphereVisible(pos, 0.8660254 * res.scale);
  return res;
}

fn writeCube(writeIdx: u32, res: CullResult) {
  let rot = vec3<f32>(
    sim.time * 0.8 + res.gridCoord.x * 0.2,
    sim.time * 1.1 + res.gridCoord.y * 0.2,
    sim.time * 0.5 + res.gridCoord.z * 0.2
  );
  let color = res.gridCoord / f32(max(sim.gridDim - 1u, 1u));

  visibleInstances[writeIdx].posAndScale = vec4<f32>(res.pos, res.scale);
  visibleInstances[writeIdx].rotAngles = vec4<f32>(rot, 0.0);
  visibleInstances[writeIdx].color = vec4<f32>(mix(vec3<f32>(0.2), vec3<f32>(1.0), color), 1.0);
}

@compute @workgroup_size(64)
fn workgroup_main(
  @builtin(global_invocation_id) globalId: vec3<u32>,
  @builtin(local_invocation_index) localIdx: u32
) {
  let res = evaluateCube(globalId.x);
  let flag = select(0u, 1u, res.isVisible);

  // 1. Load visibility flag (0 or 1) into workgroup shared memory
  wgScan[localIdx] = flag;
  workgroupBarrier();

  // 2. Hillis-Steele inclusive prefix sum across 64 threads (6 steps: 1, 2, 4, 8, 16, 32)
  for (var offset = 1u; offset < 64u; offset <<= 1u) {
    var val = 0u;
    if (localIdx >= offset) {
      val = wgScan[localIdx - offset];
    }
    workgroupBarrier();
    wgScan[localIdx] += val;
    workgroupBarrier();
  }

  // 3. Thread 63 holds the total visible count for the entire 64-thread workgroup
  if (localIdx == 63u) {
    let totalVisible = wgScan[63];
    if (totalVisible > 0u) {
      wgBaseOffset = atomicAdd(&drawArgs.instanceCount, totalVisible);
    }
  }
  workgroupBarrier();

  // 4. Write surviving cube using exclusive offset (inclusive scan - 1)
  if (res.isVisible) {
    let localOffset = wgScan[localIdx] - 1u;
    writeCube(wgBaseOffset + localOffset, res);
  }
}
