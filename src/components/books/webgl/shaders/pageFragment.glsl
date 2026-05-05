// PdfFlipbook page fragment shader.
// Samples the page texture and applies simple Lambert lighting plus a
// curl-driven shadow that darkens the deepest part of the fold during a
// flip animation. UVs are mirrored horizontally for the back face so that
// page text is read correctly when the back becomes visible.

uniform sampler2D uTexture;
uniform float uIsBack;
uniform float uFlipProgress;
uniform float uTexLoaded;     // 0.0 = placeholder/blank, 1.0 = real texture
uniform float uMirrorU;       // 1.0 when mesh scaleX=-1 (left page), counter-flips UV

varying vec2 vUv;
varying vec3 vNormal;
varying float vFoldStrength;
varying float vFreeEdgeFactor;

void main() {
  vec2 uv = vUv;
  if (uIsBack > 0.5) {
    uv.x = 1.0 - uv.x;
  }
  if (uMirrorU > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  vec4 sampled = texture2D(uTexture, uv);
  // When no texture is loaded yet, fall back to a paper-white surface so
  // the page outline is still readable instead of going transparent.
  vec3 base = mix(vec3(0.96, 0.95, 0.93), sampled.rgb, uTexLoaded);

  // Lambert with a soft warm key from upper-front.
  vec3 lightDir = normalize(vec3(0.25, 0.35, 1.0));
  float lambert = max(dot(normalize(vNormal), lightDir), 0.0);
  float lighting = 0.78 + 0.22 * lambert;

  // Curl-driven darkening near the deepest fold. The free edge gets brighter
  // (slight spec hint) and the spine-side gets darker as the page peels.
  float curl = vFoldStrength;
  float gradient = mix(1.0, 0.82 + 0.18 * vFreeEdgeFactor, curl);

  vec3 color = base * lighting * gradient;
  gl_FragColor = vec4(color, 1.0);
}
