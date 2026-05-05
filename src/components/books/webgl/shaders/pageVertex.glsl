// PdfFlipbook page vertex shader.
// Deforms a flat PlaneGeometry along a cubic Bezier curve in the (X, Z) plane
// to simulate a paper page being turned. The geometry is authored with x in
// [0, uPageWidth] (spine at x=0, free edge at x=uPageWidth) and y in
// [-uPageHeight/2, +uPageHeight/2]. Y coordinates are not deformed.
//
// uFlipProgress: 0 → page is flat at its rest position
//                1 → page is fully flipped to the opposite side
// uFlipDirection: +1.0 forward (right-to-left swing)
//                 -1.0 backward (left-to-right swing)

uniform float uFlipProgress;
uniform float uFlipDirection;
uniform float uPageWidth;
uniform float uPageHeight;
uniform float uIsBack; // 1.0 for back face mesh, 0.0 for front

varying vec2 vUv;
varying vec3 vNormal;
varying float vFoldStrength;
varying float vFreeEdgeFactor;

const float PI = 3.14159265358979;

void main() {
  float u = clamp(position.x / max(uPageWidth, 0.0001), 0.0, 1.0);

  float theta = uFlipProgress * PI * uFlipDirection;
  float s = sin(theta);
  float c = cos(theta);
  float W = uPageWidth;
  float lift = W * 0.18;
  float absS = abs(s);

  // Cubic Bezier control points (X, Z plane).
  // P0: spine, fixed at origin.
  // P3: free edge corner, swinging around spine on a circle of radius W.
  // P1, P2: lifted handles that taper as the flip nears completion.
  vec2 P0 = vec2(0.0, 0.0);
  vec2 P3 = vec2(W * c, W * absS);
  vec2 P1 = vec2(W * 0.33, lift * absS);
  vec2 P2 = vec2(
    mix(W * 0.66, W * 0.33 * c, uFlipProgress),
    lift * absS * 1.4 - W * absS * 0.18 * uFlipProgress
  );

  float t = u;
  float omt = 1.0 - t;
  vec2 B =
    omt * omt * omt * P0 +
    3.0 * omt * omt * t * P1 +
    3.0 * omt * t * t * P2 +
    t * t * t * P3;

  // First derivative for tangent → normal in (X, Z) plane.
  vec2 T =
    3.0 * omt * omt * (P1 - P0) +
    6.0 * omt * t * (P2 - P1) +
    3.0 * t * t * (P3 - P2);

  vec3 newPosition = vec3(B.x, position.y, B.y);

  vec3 tangent = normalize(vec3(T.x, 0.0, T.y));
  // Rotate tangent 90° around Y to get the surface normal.
  vec3 nrm = vec3(-tangent.y, 0.0, tangent.x);
  // Back face normal points the opposite way.
  if (uIsBack > 0.5) nrm = -nrm;

  vNormal = normalize((modelMatrix * vec4(nrm, 0.0)).xyz);
  vUv = uv;
  vFoldStrength = absS;
  vFreeEdgeFactor = u;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}
