struct Vertex {
  position: vec4<f32>,
  normal: vec4<f32>,
  color: vec4<f32>,
};

struct Time {
  value: f32,
  // 12 bytes of implicit padding here to align the struct to 16 bytes
};

@group(0) @binding(0) var<storage, read_write> vertices: array<Vertex>;
@group(0) @binding(1) var<uniform> time: Time;

// Helper: Rotates a 3D point around the X and Y axes
fn rotateXY(p: vec3<f32>, angleX: f32, angleY: f32) -> vec3<f32> {
  let cx = cos(angleX);
  let sx = sin(angleX);
  let cy = cos(angleY);
  let sy = sin(angleY);

  // Rotate around X
  let p1 = vec3<f32>(
    p.x,
    p.y * cx - p.z * sx,
    p.y * sx + p.z * cx
  );

  // Rotate around Y
  return vec3<f32>(
    p1.x * cy + p1.z * sy,
    p1.y,
    -p1.x * sy + p1.z * cy
  );
}

@compute @workgroup_size(36)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let index = id.x;
  if (index >= 36u) { return; }

  // 1. Determine which face (0..5) and which vertex on that face (0..5)
  let faceIdx = index / 6u;
  let vertInFace = index % 6u;

  // 2. Map the 6 vertices of a face to a 2D quad (-0.5 to +0.5)
  // Two counter-clockwise triangles: (0, 1, 2) and (2, 1, 3)
  var quadIndices = array<u32, 6>(0u, 1u, 2u, 2u, 1u, 3u);
  let corner = quadIndices[vertInFace];
  
  // Extract 2D UV coordinates (-0.5 or +0.5) using bitwise ops
  let u = f32(corner & 1u) - 0.5;
  let v = f32((corner >> 1u) & 1u) - 0.5;

  // 3. Orient the 2D quad into 3D space based on faceIdx
  var localPos = vec3<f32>(0.0);
  var localNormal = vec3<f32>(0.0);
  var faceColor = vec3<f32>(1.0);

  switch (faceIdx) {
    case 0u: { // Front (+Z)
      localPos = vec3<f32>(u, v, 0.5);
      localNormal = vec3<f32>(0.0, 0.0, 1.0);
      faceColor = vec3<f32>(0.2, 0.6, 1.0); // Blue
    }
    case 1u: { // Back (-Z)
      localPos = vec3<f32>(-u, v, -0.5);
      localNormal = vec3<f32>(0.0, 0.0, -1.0);
      faceColor = vec3<f32>(1.0, 0.4, 0.2); // Orange
    }
    case 2u: { // Top (+Y)
      localPos = vec3<f32>(u, 0.5, -v);
      localNormal = vec3<f32>(0.0, 1.0, 0.0);
      faceColor = vec3<f32>(0.2, 0.9, 0.4); // Green
    }
    case 3u: { // Bottom (-Y)
      localPos = vec3<f32>(u, -0.5, v);
      localNormal = vec3<f32>(0.0, -1.0, 0.0);
      faceColor = vec3<f32>(0.9, 0.2, 0.5); // Pink
    }
    case 4u: { // Right (+X)
      localPos = vec3<f32>(0.5, v, -u);
      localNormal = vec3<f32>(1.0, 0.0, 0.0);
      faceColor = vec3<f32>(0.9, 0.8, 0.2); // Yellow
    }
    default: { // Left (-X)
      localPos = vec3<f32>(-0.5, v, u);
      localNormal = vec3<f32>(-1.0, 0.0, 0.0);
      faceColor = vec3<f32>(0.7, 0.3, 0.9); // Purple
    }
  }

  // 4. Apply animation / transformation in the compute shader
  let angleX = time.value * 0.8;
  let angleY = time.value * 1.2;
  
  let worldPos = rotateXY(localPos, angleX, angleY);
  let worldNormal = rotateXY(localNormal, angleX, angleY);

  // 5. Write final vertex to the shared storage/vertex buffer
  vertices[index].position = vec4<f32>(worldPos, 1.0);
  vertices[index].normal = vec4<f32>(worldNormal, 0.0);
  vertices[index].color = vec4<f32>(faceColor, 1.0);
}
