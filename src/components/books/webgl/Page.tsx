import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import '@react-three/fiber';
import pageVertexShader from './shaders/pageVertex.glsl';
import pageFragmentShader from './shaders/pageFragment.glsl';

interface PageMeshProps {
  /** Page width in world units (one page, NOT spread). */
  pageWidth: number;
  pageHeight: number;
  /** Position of the spine corner in world space. The geometry is authored
   *  with x ∈ [0, pageWidth]; for left-side static pages, pass scaleX=-1
   *  to mirror it into the negative half-space. */
  position?: [number, number, number];
  scaleX?: 1 | -1;
  zOffset?: number;
  /** Flip animation progress (0 = flat at rest, 1 = fully flipped). */
  flipProgress: number;
  /** +1 for forward flip (right-to-left), -1 for backward flip. */
  flipDirection: 1 | -1;
  /** True if this mesh represents the back face of a flipping leaf. */
  isBack?: boolean;
  /** Texture to display, or null for paper-white fallback. */
  texture: THREE.Texture | null;
  /** Geometry tessellation. Higher = smoother curves, more GPU cost. */
  widthSegments?: number;
  heightSegments?: number;
  /** Renderer order hint — higher draws later (on top). */
  renderOrder?: number;
}

const PLACEHOLDER = (() => {
  const data = new Uint8Array([245, 243, 235, 255]); // soft paper white
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
})();

/**
 * A single page face mesh with Bezier deformation. Used for static pages
 * (flipProgress=0) and as the front/back halves of a flipping leaf.
 *
 * KOREKSI-01: heightSegments default 8 (mobile 6) for natural diagonal
 *             curl; KOREKSI-04: front and back are separate meshes.
 */
export function PageMesh({
  pageWidth,
  pageHeight,
  position = [0, 0, 0],
  scaleX = 1,
  zOffset = 0,
  flipProgress,
  flipDirection,
  isBack = false,
  texture,
  widthSegments = 32,
  heightSegments = 8,
  renderOrder = 0,
}: PageMeshProps) {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  // Geometry authored with x ∈ [0, pageWidth], y ∈ [-pageHeight/2, +pageHeight/2].
  // Recreated only when dimensions or tessellation change.
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      pageWidth,
      pageHeight,
      widthSegments,
      heightSegments,
    );
    // PlaneGeometry centers at origin → shift so spine is at x=0 and free
    // edge at x=pageWidth, matching the shader's u = position.x / pageWidth.
    geo.translate(pageWidth / 2, 0, 0);
    return geo;
  }, [pageWidth, pageHeight, widthSegments, heightSegments]);

  // Dispose geometry when it changes / unmounts.
  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  // Shader material is created once and uniforms are mutated each frame to
  // avoid material churn during animation.
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: pageVertexShader,
      fragmentShader: pageFragmentShader,
      uniforms: {
        uTexture: { value: texture ?? PLACEHOLDER },
        uTexLoaded: { value: texture ? 1.0 : 0.0 },
        uIsBack: { value: isBack ? 1.0 : 0.0 },
        uFlipProgress: { value: flipProgress },
        uFlipDirection: { value: flipDirection },
        uPageWidth: { value: pageWidth },
        uPageHeight: { value: pageHeight },
        uMirrorU: { value: scaleX === -1 ? 1.0 : 0.0 },
      },
      side: THREE.FrontSide,
      transparent: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally not re-creating material on prop changes
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  // Sync uniforms when props change.
  useEffect(() => {
    material.uniforms.uTexture.value = texture ?? PLACEHOLDER;
    material.uniforms.uTexLoaded.value = texture ? 1.0 : 0.0;
  }, [texture, material]);

  useEffect(() => {
    material.uniforms.uIsBack.value = isBack ? 1.0 : 0.0;
  }, [isBack, material]);

  useEffect(() => {
    material.uniforms.uPageWidth.value = pageWidth;
    material.uniforms.uPageHeight.value = pageHeight;
  }, [pageWidth, pageHeight, material]);

  useEffect(() => {
    material.uniforms.uFlipProgress.value = flipProgress;
  }, [flipProgress, material]);

  useEffect(() => {
    material.uniforms.uFlipDirection.value = flipDirection;
  }, [flipDirection, material]);

  useEffect(() => {
    material.uniforms.uMirrorU.value = scaleX === -1 ? 1.0 : 0.0;
  }, [scaleX, material]);

  // Save material ref for parent imperative tweaks (e.g. velocity-based
  // updates inside requestAnimationFrame loops).
  materialRef.current = material;

  const finalPosition: [number, number, number] = [position[0], position[1], position[2] + zOffset];

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={finalPosition}
      scale={[scaleX, 1, 1]}
      renderOrder={renderOrder}
    />
  );
}
