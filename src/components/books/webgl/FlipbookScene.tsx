import { useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { BookPageImageManifest } from '@shared/types';
import { PageMesh } from './Page';
import { useFlipController, type FlipState } from './hooks/useFlipController';
import { usePageTextures } from './hooks/usePageTextures';

interface FlipbookSceneProps {
  manifest: BookPageImageManifest;
  /** Aspect ratio of the rendering surface (width / height) used to size the camera. */
  containerWidth: number;
  containerHeight: number;
  /** True for two-page (landscape) layout, false for single-page (portrait). */
  twoPage: boolean;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  /** Camera zoom factor (KOREKSI-03 — orthographic zoom, NOT camera Z position). */
  zoom: number;
  /** Camera pan offset in world units (applied when zoom > 1). */
  panX: number;
  panY: number;
  /** Forwarded to PageMesh for tessellation. */
  isMobile: boolean;
  /** Called when underlying flip controller settles a flip. */
  onCommit?: (page: number) => void;
  /** Imperative handle exposed to parent for toolbar buttons. */
  controlsRef?: React.MutableRefObject<FlipbookControls | null>;
}

export interface FlipbookControls {
  flipNext: () => void;
  flipPrev: () => void;
  goToPage: (page: number) => void;
  getCurrentPage: () => number;
  getFlipState: () => FlipState;
}

/**
 * The world coordinate system is fixed in "page units": one page is
 * `pageWidth` units wide. The camera frustum is sized to fit the spread
 * exactly when zoom=1, with extra margin baked in. Zoom is applied via
 * `camera.zoom` per KOREKSI-03.
 */
export function FlipbookScene({
  manifest,
  containerWidth,
  containerHeight,
  twoPage,
  initialPage = 0,
  onPageChange,
  zoom,
  panX,
  panY,
  isMobile,
  onCommit,
  controlsRef,
}: FlipbookSceneProps) {
  // World units derive from the FIRST page's intrinsic dimensions; later
  // pages are assumed similar in aspect (typical for PDF books).
  const firstPage = manifest.pages[0];
  const naturalRatio = firstPage ? firstPage.width / firstPage.height : 0.7;

  // Choose page world-size that comfortably fits the container with margin.
  const { pageWorldWidth, pageWorldHeight, frustumW, frustumH } = useMemo(() => {
    // Reserve some viewport margin so the book doesn't touch the edges.
    const marginFactor = 0.92;
    const availableW = containerWidth * marginFactor;
    const availableH = containerHeight * marginFactor;

    const spreadCount = twoPage ? 2 : 1;
    // Compute fit: page height = pageWidth / aspect.
    // Spread width = spreadCount * pageWidth.
    let pageW = availableW / spreadCount;
    let pageH = pageW / naturalRatio;
    if (pageH > availableH) {
      pageH = availableH;
      pageW = pageH * naturalRatio;
    }
    return {
      pageWorldWidth: pageW,
      pageWorldHeight: pageH,
      frustumW: containerWidth,
      frustumH: containerHeight,
    };
  }, [containerWidth, containerHeight, twoPage, naturalRatio]);

  const totalPages = manifest.pageCount;

  const controller = useFlipController({
    totalPages,
    twoPage,
    initialPage,
    onPageChange: (page) => {
      onPageChange?.(page, totalPages);
      onCommit?.(page);
    },
  });

  // Expose imperative handle for toolbar.
  if (controlsRef) {
    controlsRef.current = {
      flipNext: controller.flipNext,
      flipPrev: controller.flipPrev,
      goToPage: controller.goToPage,
      getCurrentPage: () => controller.currentPage,
      getFlipState: () => controller.flipState,
    };
  }

  const wantHQ = zoom > 1.4;
  const { getTexture } = usePageTextures({
    manifest,
    currentPage: controller.currentPage,
    wantHQ,
  });

  // Drag-to-flip state. Held in a ref so pointer handlers don't trigger
  // re-renders on every move event (we drive the visual via the controller).
  const dragRef = useRef({
    active: false,
    flipStarted: false,
    startX: 0,
    pointerId: -1,
  });

  // Threshold (in fraction of pageWorldWidth) below which we treat the
  // gesture as a click rather than a drag. Avoids spurious flips from
  // micro-jitter while a user is selecting text or hovering.
  const DRAG_START_THRESHOLD = 0.02;
  const DRAG_COMMIT_THRESHOLD = 0.4;

  const handleSurfacePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (controller.flipState.active) return;
    // Forward flip only in MVP — drag must start on the right page.
    if (!twoPage) return;
    if (event.point.x <= 0) return;
    // Don't initiate at the very last page (no next spread to flip into).
    if (controller.currentPage + 2 >= totalPages) return;

    event.stopPropagation();
    const target = event.target as Element | null;
    try {
      target?.setPointerCapture?.(event.pointerId);
    } catch {
      // Some browsers throw if pointer is not active; safe to ignore.
    }
    dragRef.current = {
      active: true,
      flipStarted: false,
      startX: event.point.x,
      pointerId: event.pointerId,
    };
  };

  const handleSurfacePointerMove = (event: ThreeEvent<PointerEvent>) => {
    const drag = dragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    // Forward drag direction is right-to-left, so deltaX = startX - currentX.
    const deltaX = drag.startX - event.point.x;
    const progress = Math.max(0, Math.min(1, deltaX / pageWorldWidth));

    if (!drag.flipStarted && progress > DRAG_START_THRESHOLD) {
      // Cross threshold → commit to a drag. The controller switches to drag
      // mode and lerps progress toward dragTarget (KOREKSI-02 lerp factor 0.35).
      drag.flipStarted = controller.startDrag('forward');
      if (!drag.flipStarted) {
        drag.active = false;
        return;
      }
    }
    if (drag.flipStarted) {
      controller.updateDrag(progress);
    }
  };

  const handleSurfacePointerUp = (event: ThreeEvent<PointerEvent>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    const target = event.target as Element | null;
    try {
      target?.releasePointerCapture?.(drag.pointerId);
    } catch {
      // Pointer may already be released.
    }
    if (drag.flipStarted) {
      const deltaX = drag.startX - event.point.x;
      const progress = Math.max(0, Math.min(1, deltaX / pageWorldWidth));
      controller.endDrag(progress > DRAG_COMMIT_THRESHOLD);
    }
    drag.flipStarted = false;
  };

  // KOREKSI-01: heightSegments scaled down on mobile to save GPU.
  const widthSegments = isMobile ? 20 : 32;
  const heightSegments = isMobile ? 6 : 8;

  // Determine page indices to render based on flip state.
  const cur = controller.currentPage;
  const flip = controller.flipState;
  const leftIndex = twoPage ? cur : cur;
  const rightIndex = twoPage ? cur + 1 : -1;
  // During a forward flip from spread [N, N+1] to [N+2, N+3]:
  //   - leaf-front shows N+1 (page being flipped away)
  //   - leaf-back shows N+2 (new left page becoming visible)
  //   - the static-right is replaced with N+3 (the new right) so it shows
  //     when the leaf clears.
  const flipFrontIndex = rightIndex >= 0 ? rightIndex : -1;
  const flipBackIndex =
    twoPage ? cur + 2 : cur + 1;
  const newRightIndex = twoPage ? cur + 3 : -1;

  const leftTex = getTexture(leftIndex)?.texture ?? null;
  const rightTex = flip.active && twoPage
    ? null /* static-right hidden behind leaf during flip */
    : (rightIndex >= 0 ? getTexture(rightIndex)?.texture ?? null : null);
  const newRightTex =
    flip.active && newRightIndex >= 0 && newRightIndex < totalPages
      ? getTexture(newRightIndex)?.texture ?? null
      : null;
  const leafFrontTex =
    flip.active && flipFrontIndex >= 0 ? getTexture(flipFrontIndex)?.texture ?? null : null;
  const leafBackTex =
    flip.active && flipBackIndex >= 0 && flipBackIndex < totalPages
      ? getTexture(flipBackIndex)?.texture ?? null
      : null;

  return (
    <Canvas
      orthographic
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      dpr={[1, 2]}
      camera={{
        left: -frustumW / 2,
        right: frustumW / 2,
        top: frustumH / 2,
        bottom: -frustumH / 2,
        near: -100,
        far: 100,
        position: [panX, panY, 10],
        zoom,
      }}
      onCreated={({ camera, gl }) => {
        gl.setClearColor(new THREE.Color('#1c1917'));
        camera.zoom = zoom;
        camera.position.set(panX, panY, 10);
        camera.updateProjectionMatrix();
      }}
    >
      <CameraSync zoom={zoom} panX={panX} panY={panY} />

      {/* Static LEFT page (mirrored into the negative X half-space). */}
      {twoPage && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[0, 0, -0.002]}
          scaleX={-1}
          flipProgress={0}
          flipDirection={1}
          texture={leftTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={0}
        />
      )}

      {/* Static RIGHT page — shows next-spread right page during flip, otherwise current right. */}
      {!flip.active && rightTex && twoPage && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[0, 0, -0.002]}
          scaleX={1}
          flipProgress={0}
          flipDirection={1}
          texture={rightTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={0}
        />
      )}

      {/* Single-page (portrait) static face. */}
      {!twoPage && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[-pageWorldWidth / 2, 0, -0.002]}
          scaleX={1}
          flipProgress={0}
          flipDirection={1}
          texture={leftTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={0}
        />
      )}

      {/* Next-right static (revealed when leaf clears the right side). */}
      {flip.active && twoPage && newRightTex && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[0, 0, -0.003]}
          scaleX={1}
          flipProgress={0}
          flipDirection={1}
          texture={newRightTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={0}
        />
      )}

      {/* Flipping leaf — front face. */}
      {flip.active && twoPage && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[0, 0, 0.001]}
          scaleX={1}
          flipProgress={flip.progress}
          flipDirection={1}
          isBack={false}
          texture={leafFrontTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={2}
        />
      )}

      {/* Flipping leaf — back face. KOREKSI-04: separate mesh, not DoubleSide. */}
      {flip.active && twoPage && (
        <PageMesh
          pageWidth={pageWorldWidth}
          pageHeight={pageWorldHeight}
          position={[0, 0, 0.0005]}
          scaleX={1}
          flipProgress={flip.progress}
          flipDirection={1}
          isBack={true}
          texture={leafBackTex}
          widthSegments={widthSegments}
          heightSegments={heightSegments}
          renderOrder={2}
        />
      )}

      {/* Drag-to-flip interaction surface.
       *
       * An invisible flat plane sitting in front of all page meshes serves
       * as the raycast target for pointer events. Using R3F's event system
       * (rather than a manual `Raycaster` + `getBoundingClientRect`) sidesteps
       * three classes of bugs that bite hand-rolled raycasting at zoom > 1:
       *
       *   1. Canvas/container scroll offset — R3F reads pointer position
       *      from `gl.domElement.getBoundingClientRect()` directly, so any
       *      parent scroll is naturally compensated.
       *   2. Stale projection matrix on zoom change — `CameraSync` calls
       *      `updateProjectionMatrix()` in `useFrame`, which always runs
       *      before R3F's pointer raycast for that frame.
       *   3. Stale world matrix on pan — same `CameraSync` invokes
       *      `updateMatrixWorld()`, ensuring `event.point` reflects the
       *      current camera position.
       *
       * The surface uses a static (non-deforming) plane so `event.point.x`
       * stays stable while the leaf curls — picking the deforming leaf
       * itself would yield jittery progress as vertices move.
       */}
      <mesh
        position={[0, 0, 0.5]}
        renderOrder={10}
        onPointerDown={handleSurfacePointerDown}
        onPointerMove={handleSurfacePointerMove}
        onPointerUp={handleSurfacePointerUp}
        onPointerCancel={handleSurfacePointerUp}
        onPointerLeave={handleSurfacePointerUp}
      >
        <planeGeometry args={[pageWorldWidth * 2.1, pageWorldHeight * 1.05]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <ambientLight intensity={0.85} />
      <directionalLight position={[0.3, 0.6, 1]} intensity={0.4} />
    </Canvas>
  );
}

/**
 * R3F doesn't reactively update camera zoom/position when you change the
 * `camera` prop after init; this helper applies imperative updates each
 * frame so toolbar zoom-in/out is reflected without a remount.
 */
function CameraSync({ zoom, panX, panY }: { zoom: number; panX: number; panY: number }) {
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    if (!camera) return;
    if (
      camera.zoom !== zoom ||
      camera.position.x !== panX ||
      camera.position.y !== panY
    ) {
      camera.zoom = zoom;
      camera.position.x = panX;
      camera.position.y = panY;
      // Both matrices must refresh so subsequent raycasts (R3F pointer
      // events) see the new zoom & pan. Skipping `updateMatrixWorld` would
      // cause `event.point` to lag one frame behind on pan changes.
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
    }
  });
  return null;
}
