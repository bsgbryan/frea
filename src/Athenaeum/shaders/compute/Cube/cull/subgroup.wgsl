// enable subgroups is prefixed via JavaScript when applicable
// content from ./shared.wgsl is prepended via JavaScript

fn subgroupPrefixCount(ballot: vec4<u32>, laneId: u32) -> u32 {
  var count = 0u;
  if (laneId >= 32u) { count += countOneBits(ballot.x); }
  if (laneId >= 64u) { count += countOneBits(ballot.y); }
  if (laneId >= 96u) { count += countOneBits(ballot.z); }

  // Mask out bits at or above laneId within the thread's own 32-bit word
  let wordIdx = laneId >> 5u; // laneId / 32
  let bitIdx = laneId & 31u;  // laneId % 32
  let mask = select((1u << bitIdx) - 1u, 0u, bitIdx == 0u);

  let targetWord = ballot[wordIdx];
  return count + countOneBits(targetWord & mask);
}

@compute @workgroup_size(64)
fn subgroup_main(
  @builtin(  global_invocation_id) globalId: vec3<u32>,
  @builtin(subgroup_invocation_id) laneId: u32
) {
  let idx = globalId.x;
  let inBounds = idx < sim.totalInstances;

  var pos = vec3<f32>(0.0);
  var x = 0.0;
  var y = 0.0;
  var z = 0.0;
  let scale = 0.75;
  var isVisible = false;

  // 1. Evaluate visibility without early returns (keeps control flow uniform for subgroup ops)
  if (inBounds) {
    let dim = sim.gridDim;
    let layerSize = dim * dim;
    x = f32(idx % dim);
    y = f32((idx / dim) % dim);
    z = f32(idx / layerSize);

    let halfOffset = f32(dim - 1u) * 0.5;
    pos = (vec3<f32>(x, y, z) - vec3<f32>(halfOffset)) * 1.8;
    pos.y += sin(sim.time * 2.5 + length(pos) * 0.5) * 0.4;

    let boundingRadius = 0.8660254 * scale;
    isVisible = isSphereVisible(pos, boundingRadius);
  }

  // 2. Subgroup Ballot & Total Survivor Count
  let ballot = subgroupBallot(isVisible);
  let totalVisibleInSubgroup =
    countOneBits(ballot.x) +
    countOneBits(ballot.y) +
    countOneBits(ballot.z) +
    countOneBits(ballot.w);

  // 3. One atomicAdd per subgroup instead of one per thread
  var baseOffset = 0u;
  if (subgroupElect()) {
    baseOffset = atomicAdd(&drawArgs.instanceCount, totalVisibleInSubgroup);
  }
  baseOffset = subgroupBroadcastFirst(baseOffset);

  // If no cubes in this entire subgroup are visible, exit immediately
  if (totalVisibleInSubgroup == 0u) {
    return;
  }

  // 4. Write surviving cube to its exact compacted slot
  if (isVisible) {
    let localOffset = subgroupPrefixCount(ballot, laneId);
    let writeIdx = baseOffset + localOffset;

    let rot = vec3<f32>(
      sim.time * 0.8 + x * 0.2,
      sim.time * 1.1 + y * 0.2,
      sim.time * 0.5 + z * 0.2
    );
    let color = vec3<f32>(x, y, z) / f32(max(sim.gridDim - 1u, 1u));

    visibleInstances[writeIdx].posAndScale = vec4<f32>(pos, scale);
    visibleInstances[writeIdx].rotAngles = vec4<f32>(rot, 0.0);
    visibleInstances[writeIdx].color = vec4<f32>(mix(vec3<f32>(0.2), vec3<f32>(1.0), color), 1.0);
  }
}
