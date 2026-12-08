import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Crosshair,
  Eye,
  Hand,
  Layers,
  Maximize2,
  Orbit,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type MamTree } from '../../engine/data';
import { MamNodePlate } from './MamNodePlate';
import {
  MAM_COL_SPACING,
  MAM_ROW_SPACING,
  computeMamTreeLayout,
  getNodeNeighborhood,
  resolveMamNodeMedia,
  type PositionedMamNode,
} from './mamUtils';

interface Mam3DRoadmapProps {
  treeKey: string;
  tree: MamTree;
  selectedNodeId: string | null;
  completedNodes: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onSwitchTo2D: () => void;
}

type ViewMode = '3d' | 'top';
type DragMode = 'pan' | 'orbit';

interface EdgeRuntime {
  id: string;
  fromId: string;
  toId: string;
  curve: THREE.CatmullRomCurve3;
  tubeMat: THREE.MeshStandardMaterial;
  pulseMeshes: THREE.Mesh[];
  pulseMat: THREE.MeshBasicMaterial;
  speed: number;
}

interface NodeRuntime {
  id: string;
  group: THREE.Group;
  anchor: THREE.Vector3;
  ringMat: THREE.MeshBasicMaterial;
  baseMat: THREE.MeshStandardMaterial;
  edgeLineMat: THREE.LineBasicMaterial;
  targetY: number;
}

const REF_CAMERA_DIST = 22;
const COLOR_ORANGE = 0xf48721;
const COLOR_GREEN = 0x22c55e;
const COLOR_CYAN = 0x38bdf8;
const COLOR_SLATE = 0x334155;
const COLOR_DIM_CONDUIT = 0x295f7a;

export function Mam3DRoadmap({
  treeKey,
  tree,
  selectedNodeId,
  completedNodes,
  onSelectNode,
  onSwitchTo2D,
}: Mam3DRoadmapProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [dragMode, setDragMode] = useState<DragMode>('pan');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const layout = useMemo(() => computeMamTreeLayout(tree), [tree]);
  const neighborhood = useMemo(
    () => getNodeNeighborhood(tree, selectedNodeId),
    [tree, selectedNodeId]
  );

  // Mutable refs for animation loop & runtime updates without rebuilding scene
  const selectedIdRef = useRef(selectedNodeId);
  const hoveredIdRef = useRef(hoveredNodeId);
  const completedRef = useRef(completedNodes);
  const neighborhoodRef = useRef(neighborhood);
  const onSelectRef = useRef(onSelectNode);

  selectedIdRef.current = selectedNodeId;
  hoveredIdRef.current = hoveredNodeId;
  completedRef.current = completedNodes;
  neighborhoodRef.current = neighborhood;
  onSelectRef.current = onSelectNode;

  const sceneRefs = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    nodes: Map<string, NodeRuntime>;
    edges: EdgeRuntime[];
    selectionGroup: THREE.Group;
    outerHalo: THREE.Mesh;
    innerHalo: THREE.Mesh;
    cameraAnim: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
  } | null>(null);

  const computeFitPose = useCallback(
    (mode: ViewMode) => {
      const el = viewportRef.current;
      const width = el?.clientWidth || 800;
      const height = el?.clientHeight || 600;
      const aspect = Math.max(0.5, width / Math.max(1, height));

      const fovRad = THREE.MathUtils.degToRad(42);
      const halfSpanX = layout.spanX * 0.5 + 2.8;
      const halfSpanZ = layout.spanZ * 0.5 + 2.6;

      // Polar angle from +Y axis: 3d = 36deg tilt (great spacing, zero card overlap), top = 6deg
      const polar = mode === '3d' ? THREE.MathUtils.degToRad(36) : THREE.MathUtils.degToRad(6);
      const sinPolar = Math.max(0.15, Math.sin(polar));
      const cosPolar = Math.cos(polar);

      const distForW = halfSpanX / (Math.tan(fovRad / 2) * aspect);
      const distForH = (halfSpanZ * cosPolar + 1.5) / Math.tan(fovRad / 2);
      const dist = THREE.MathUtils.clamp(Math.max(distForW, distForH) * 1.12, 13, 64);

      const targetLook = new THREE.Vector3(0, 0.5, 0);
      const targetPos = new THREE.Vector3(
        0,
        targetLook.y + dist * cosPolar,
        targetLook.z + dist * sinPolar
      );
      return { targetPos, targetLook };
    },
    [layout.spanX, layout.spanZ]
  );

  const animateCameraTo = useCallback((targetPos: THREE.Vector3, targetLook: THREE.Vector3) => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    ctx.cameraAnim.targetPos.copy(targetPos);
    ctx.cameraAnim.targetLook.copy(targetLook);
    ctx.cameraAnim.active = true;
  }, []);

  const handleFitView = useCallback(() => {
    const { targetPos, targetLook } = computeFitPose(viewMode);
    animateCameraTo(targetPos, targetLook);
  }, [animateCameraTo, computeFitPose, viewMode]);

  const handleToggleViewMode = useCallback(() => {
    const nextMode: ViewMode = viewMode === '3d' ? 'top' : '3d';
    setViewMode(nextMode);
    const { targetPos, targetLook } = computeFitPose(nextMode);
    animateCameraTo(targetPos, targetLook);
  }, [animateCameraTo, computeFitPose, viewMode]);

  const handleFocusSelected = useCallback(() => {
    const ctx = sceneRefs.current;
    const selId = selectedIdRef.current;
    if (!ctx || !selId) return;
    const nodeRt = ctx.nodes.get(selId);
    if (!nodeRt) return;
    const look = new THREE.Vector3(nodeRt.anchor.x, 0.5, nodeRt.anchor.z);
    const offset =
      viewMode === '3d' ? new THREE.Vector3(0, 12.5, 13.0) : new THREE.Vector3(0, 18.0, 2.0);
    animateCameraTo(look.clone().add(offset), look);
  }, [animateCameraTo, viewMode]);

  const handleZoomStep = useCallback((factor: number) => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    ctx.cameraAnim.active = false;
    const offset = ctx.camera.position.clone().sub(ctx.controls.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 8, 72);
    offset.setLength(nextLen);
    ctx.camera.position.copy(ctx.controls.target).add(offset);
  }, []);

  // Update OrbitControls mouse mapping when drag mode changes
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    if (dragMode === 'pan') {
      ctx.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
    } else {
      ctx.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
    }
  }, [dragMode]);

  // Build Three.js scene when tree changes
  useEffect(() => {
    const host = canvasHostRef.current;
    const viewport = viewportRef.current;
    if (!host || !viewport) return;

    setWebglError(null);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL 3D acceleration is unavailable in this browser context.');
      return;
    }

    const width = viewport.clientWidth || 800;
    const height = viewport.clientHeight || 600;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x080b11, 1);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x080b11, 0.0085);

    const camera = new THREE.PerspectiveCamera(42, Math.max(0.5, width / height), 0.1, 240);
    const initialPose = computeFitPose(viewMode);
    camera.position.copy(initialPose.targetPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialPose.targetLook);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = false;
    controls.minDistance = 8;
    controls.maxDistance = 72;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.mouseButtons =
      dragMode === 'pan'
        ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
        : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.update();

    // Lighting
    const ambient = new THREE.AmbientLight(0xcbd5e1, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.4);
    keyLight.position.set(14, 28, 18);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-18, 14, -18);
    scene.add(rimLight);

    // Holo-deck floor + dual grid
    const floorSize = Math.max(layout.spanX, layout.spanZ, 30) + 40;
    const floorGeo = new THREE.PlaneGeometry(floorSize, floorSize);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090d14,
      roughness: 0.88,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    const gridFine = new THREE.GridHelper(floorSize, Math.round(floorSize / 2), 0x1c2536, 0x111722);
    gridFine.position.y = 0.01;
    scene.add(gridFine);

    const gridMajor = new THREE.GridHelper(floorSize, Math.round(floorSize / 8), 0x3b2a1a, 0x182130);
    gridMajor.position.y = 0.02;
    scene.add(gridMajor);

    // Subtle holo deck boundary frame around the tree
    const frameW = layout.spanX + 3.6;
    const frameD = layout.spanZ + 3.2;
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(frameW, 0.04, frameD));
    const frameMat = new THREE.LineBasicMaterial({
      color: COLOR_ORANGE,
      transparent: true,
      opacity: 0.22,
    });
    const deckFrame = new THREE.LineSegments(frameGeo, frameMat);
    deckFrame.position.set(0, 0.04, 0);
    scene.add(deckFrame);

    // Ambient floating data particles
    const particleCount = 150;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * (frameW + 22);
      particlePositions[i * 3 + 1] = 0.3 + Math.random() * 5.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * (frameD + 22);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xf48721,
      size: 0.11,
      transparent: true,
      opacity: 0.35,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Pedestal shared geometries
    const baseGeo = new THREE.CylinderGeometry(1.18, 1.38, 0.28, 8);
    const baseEdgesGeo = new THREE.EdgesGeometry(baseGeo);
    const ringGeo = new THREE.RingGeometry(0.92, 1.09, 32);
    const pulseGeo = new THREE.SphereGeometry(0.14, 10, 10);

    const nodeRuntimes = new Map<string, NodeRuntime>();
    const pickableMeshes: THREE.Object3D[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [
      floorGeo,
      frameGeo,
      particleGeo,
      baseGeo,
      baseEdgesGeo,
      ringGeo,
      pulseGeo,
    ];
    const disposableMats: THREE.Material[] = [floorMat, frameMat, particleMat];

    for (const pNode of layout.nodes) {
      const group = new THREE.Group();
      group.position.set(pNode.wx, pNode.wy, pNode.wz);

      const baseMat = new THREE.MeshStandardMaterial({
        color: 0x1c222e,
        roughness: 0.45,
        metalness: 0.72,
      });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.userData = { mamNodeId: pNode.node.id };
      group.add(baseMesh);
      pickableMeshes.push(baseMesh);

      const edgeLineMat = new THREE.LineBasicMaterial({
        color: COLOR_SLATE,
        transparent: true,
        opacity: 0.75,
      });
      const baseEdges = new THREE.LineSegments(baseEdgesGeo, edgeLineMat);
      group.add(baseEdges);

      const ringMat = new THREE.MeshBasicMaterial({
        color: COLOR_SLATE,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.15;
      group.add(ringMesh);

      scene.add(group);
      disposableMats.push(baseMat, edgeLineMat, ringMat);

      nodeRuntimes.set(pNode.node.id, {
        id: pNode.node.id,
        group,
        anchor: new THREE.Vector3(pNode.wx, pNode.wy + 0.35, pNode.wz),
        ringMat,
        baseMat,
        edgeLineMat,
        targetY: pNode.wy,
      });
    }

    // Selected node rotating 3D orbital holo-rings
    const selectionGroup = new THREE.Group();
    const outerHaloGeo = new THREE.TorusGeometry(1.58, 0.03, 12, 48);
    const outerHaloMat = new THREE.MeshBasicMaterial({
      color: COLOR_ORANGE,
      transparent: true,
      opacity: 0.85,
    });
    const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);
    outerHalo.rotation.x = Math.PI / 2;
    selectionGroup.add(outerHalo);

    const innerHaloGeo = new THREE.TorusGeometry(1.36, 0.022, 10, 40);
    const innerHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffb366,
      transparent: true,
      opacity: 0.65,
    });
    const innerHalo = new THREE.Mesh(innerHaloGeo, innerHaloMat);
    innerHalo.rotation.x = Math.PI / 2 - 0.18;
    selectionGroup.add(innerHalo);

    const beaconGeo = new THREE.CylinderGeometry(1.05, 1.25, 0.9, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: COLOR_ORANGE,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.position.y = 0.45;
    selectionGroup.add(beaconMesh);

    selectionGroup.visible = false;
    scene.add(selectionGroup);
    disposableGeos.push(outerHaloGeo, innerHaloGeo, beaconGeo);
    disposableMats.push(outerHaloMat, innerHaloMat, beaconMat);

    // 3D Energy Conduits (collision-free corridor splines + moving photon spheres)
    const edgeRuntimes: EdgeRuntime[] = [];
    for (const edge of layout.edges) {
      const inSpreadX = edge.inCount > 1 ? (edge.inIdx - (edge.inCount - 1) / 2) * 0.45 : 0;
      const p1 = new THREE.Vector3(edge.from.wx, edge.from.wy - 0.04, edge.from.wz + 1.25);
      const pEnd = new THREE.Vector3(
        edge.to.wx + inSpreadX,
        edge.to.wy - 0.04,
        edge.to.wz - 1.25
      );
      const topZ = edge.from.wz + MAM_ROW_SPACING * 0.5;
      const botZ = edge.to.wz - MAM_ROW_SPACING * 0.5;
      const gutterX =
        (edge.gutterCol + layout.minCol - layout.midCol) * MAM_COL_SPACING;
      const yTube = 0.28;

      let ctrlPts: THREE.Vector3[];
      if (edge.routeKind === 'straight') {
        const midZ = (p1.z + pEnd.z) / 2;
        ctrlPts = [
          p1,
          new THREE.Vector3(p1.x, yTube, THREE.MathUtils.lerp(p1.z, midZ, 0.5)),
          new THREE.Vector3(pEnd.x, yTube, THREE.MathUtils.lerp(midZ, pEnd.z, 0.5)),
          pEnd,
        ];
      } else if (edge.routeKind === 'elbow') {
        const midZ = (p1.z + pEnd.z) / 2;
        ctrlPts = [
          p1,
          new THREE.Vector3(p1.x, yTube, midZ),
          new THREE.Vector3(pEnd.x, yTube, midZ),
          pEnd,
        ];
      } else if (edge.routeKind === 'top-corridor') {
        ctrlPts = [
          p1,
          new THREE.Vector3(p1.x, yTube, topZ),
          new THREE.Vector3(pEnd.x, yTube, topZ),
          new THREE.Vector3(pEnd.x, yTube, botZ),
          pEnd,
        ];
      } else if (edge.routeKind === 'bottom-corridor') {
        ctrlPts = [
          p1,
          new THREE.Vector3(p1.x, yTube, topZ),
          new THREE.Vector3(p1.x, yTube, botZ),
          new THREE.Vector3(pEnd.x, yTube, botZ),
          pEnd,
        ];
      } else {
        ctrlPts = [
          p1,
          new THREE.Vector3(p1.x, yTube, topZ),
          new THREE.Vector3(gutterX, yTube, topZ),
          new THREE.Vector3(gutterX, yTube, botZ),
          new THREE.Vector3(pEnd.x, yTube, botZ),
          pEnd,
        ];
      }

      const curve = new THREE.CatmullRomCurve3(ctrlPts, false, 'catmullrom', 0.25);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.08, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: COLOR_DIM_CONDUIT,
        emissive: COLOR_DIM_CONDUIT,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.45,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tubeMesh);

      const pulseMat = new THREE.MeshBasicMaterial({ color: COLOR_CYAN });
      const pulseMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        scene.add(pulse);
        pulseMeshes.push(pulse);
      }

      disposableGeos.push(tubeGeo);
      disposableMats.push(tubeMat, pulseMat);

      edgeRuntimes.push({
        id: edge.id,
        fromId: edge.from.node.id,
        toId: edge.to.node.id,
        curve,
        tubeMat,
        pulseMeshes,
        pulseMat,
        speed: 0.32,
      });
    }

    const cameraAnim = {
      active: false,
      targetPos: initialPose.targetPos.clone(),
      targetLook: initialPose.targetLook.clone(),
    };

    sceneRefs.current = {
      camera,
      controls,
      nodes: nodeRuntimes,
      edges: edgeRuntimes,
      selectionGroup,
      outerHalo,
      innerHalo,
      cameraAnim,
    };

    // Cancel auto-camera glide if user grabs controls
    const stopCamAnim = () => {
      cameraAnim.active = false;
    };
    controls.addEventListener('start', stopCamAnim);

    // Raycast click on 3D pedestals
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handleCanvasPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const handleCanvasPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      const hitNodeId = hits[0]?.object?.userData?.mamNodeId;
      if (typeof hitNodeId === 'string') {
        onSelectRef.current(hitNodeId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp);

    // ResizeObserver keeps WebGL aspect crisp on window / sidebar resize
    const resizeObserver = new ResizeObserver(() => {
      const w = viewport.clientWidth;
      const h = viewport.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(viewport);

    // Main render + 3D-to-2D card projection loop (zero React re-renders per frame)
    let rafId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const tmpPoint = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      if (cameraAnim.active) {
        camera.position.lerp(cameraAnim.targetPos, 0.11);
        controls.target.lerp(cameraAnim.targetLook, 0.11);
        if (
          camera.position.distanceTo(cameraAnim.targetPos) < 0.08 &&
          controls.target.distanceTo(cameraAnim.targetLook) < 0.08
        ) {
          cameraAnim.active = false;
        }
      }

      controls.update();

      // Gentle particle drift
      particles.rotation.y = elapsed * 0.015;

      // Animate pedestals and selected orbital halos
      const selId = selectedIdRef.current;
      const hovId = hoveredIdRef.current;
      let selAnchor: THREE.Vector3 | null = null;

      nodeRuntimes.forEach((rt) => {
        const isSel = rt.id === selId;
        const isHov = rt.id === hovId;
        const desiredY = isSel ? 0.72 : isHov ? 0.56 : 0.45;
        rt.group.position.y = THREE.MathUtils.lerp(rt.group.position.y, desiredY, 0.14);
        rt.anchor.y = rt.group.position.y + 0.32;
        if (isSel) selAnchor = rt.group.position;
      });

      if (selAnchor) {
        selectionGroup.visible = true;
        selectionGroup.position.copy(selAnchor);
        outerHalo.rotation.z = elapsed * 0.85;
        innerHalo.rotation.z = -elapsed * 1.25;
      } else {
        selectionGroup.visible = false;
      }

      // Animate photon pulses along 3D energy conduits
      for (let i = 0; i < edgeRuntimes.length; i++) {
        const eRt = edgeRuntimes[i];
        const count = eRt.pulseMeshes.length;
        for (let p = 0; p < count; p++) {
          const t = (elapsed * eRt.speed + i * 0.17 + p / count) % 1;
          eRt.curve.getPointAt(t, tmpPoint);
          eRt.pulseMeshes[p].position.copy(tmpPoint);
        }
      }

      renderer.render(scene, camera);

      // Sync projected HTML card positions
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      nodeRuntimes.forEach((rt, id) => {
        const el = cardRefs.current.get(id);
        if (!el) return;
        projVec.copy(rt.anchor).project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh;
        const dist = camera.position.distanceTo(rt.anchor);
        const scale = THREE.MathUtils.clamp(REF_CAMERA_DIST / Math.max(4, dist), 0.38, 1.0);
        const zOrder = Math.round((1 - projVec.z) * 1000) + (id === selId ? 500 : id === hovId ? 250 : 0);

        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.zIndex = String(zOrder);
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      });

      void dt;
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', stopCamAnim);
      renderer.domElement.removeEventListener('pointerdown', handleCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', handleCanvasPointerUp);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
      sceneRefs.current = null;
    };
    // Rebuild scene only when the selected research tree changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeKey, layout]);

  // Update Three.js materials cleanly on selection / hover / completion change
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    ctx.nodes.forEach((rt, id) => {
      const isSelected = id === selectedNodeId;
      const isHovered = id === hoveredNodeId;
      const isDone = completedNodes.has(id);
      const isAncestor = neighborhood.ancestors.has(id);
      const isChild = neighborhood.children.has(id);

      if (isSelected) {
        rt.ringMat.color.setHex(COLOR_ORANGE);
        rt.edgeLineMat.color.setHex(COLOR_ORANGE);
        rt.baseMat.color.setHex(0x2a2118);
      } else if (isDone) {
        rt.ringMat.color.setHex(COLOR_GREEN);
        rt.edgeLineMat.color.setHex(COLOR_GREEN);
        rt.baseMat.color.setHex(0x16261d);
      } else if (isAncestor || isChild || isHovered) {
        rt.ringMat.color.setHex(COLOR_CYAN);
        rt.edgeLineMat.color.setHex(COLOR_CYAN);
        rt.baseMat.color.setHex(0x1b2736);
      } else {
        rt.ringMat.color.setHex(COLOR_SLATE);
        rt.edgeLineMat.color.setHex(COLOR_SLATE);
        rt.baseMat.color.setHex(0x1c222e);
      }
    });

    for (const edge of ctx.edges) {
      const touchesSelected =
        selectedNodeId &&
        ((edge.fromId === selectedNodeId && neighborhood.children.has(edge.toId)) ||
          (edge.toId === selectedNodeId &&
            (neighborhood.ancestors.has(edge.fromId) || edge.fromId === selectedNodeId)) ||
          (neighborhood.ancestors.has(edge.fromId) && neighborhood.ancestors.has(edge.toId)));

      const bothDone = completedNodes.has(edge.fromId) && completedNodes.has(edge.toId);

      if (touchesSelected) {
        edge.tubeMat.color.setHex(COLOR_ORANGE);
        edge.tubeMat.emissive.setHex(COLOR_ORANGE);
        edge.tubeMat.emissiveIntensity = 1.05;
        edge.pulseMat.color.setHex(0xffd099);
        edge.speed = 0.55;
      } else if (bothDone) {
        edge.tubeMat.color.setHex(COLOR_GREEN);
        edge.tubeMat.emissive.setHex(COLOR_GREEN);
        edge.tubeMat.emissiveIntensity = 0.85;
        edge.pulseMat.color.setHex(0x86efac);
        edge.speed = 0.4;
      } else {
        edge.tubeMat.color.setHex(COLOR_DIM_CONDUIT);
        edge.tubeMat.emissive.setHex(0x1f6482);
        edge.tubeMat.emissiveIntensity = 0.75;
        edge.pulseMat.color.setHex(COLOR_CYAN);
        edge.speed = 0.26;
      }
    }
  }, [selectedNodeId, hoveredNodeId, completedNodes, neighborhood]);

  // Forward wheel events when pointer is over an HTML node card so zoom always works without passive listener warnings
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (e: WheelEvent) => {
      if (e.target === canvasHostRef.current?.firstChild) return;
      e.preventDefault();
      handleZoomStep(e.deltaY > 0 ? 1.12 : 0.89);
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [handleZoomStep]);

  const registerCardRef = useCallback(
    (id: string) => (el: HTMLButtonElement | null) => {
      if (el) cardRefs.current.set(id, el);
      else cardRefs.current.delete(id);
    },
    []
  );

  return (
    <div ref={viewportRef} className="mam3d-viewport">
      {/* Three.js WebGL Stage */}
      <div ref={canvasHostRef} className="mam3d-canvas-host" />

      {webglError && (
        <div className="mam3d-fallback-banner">
          <span>{webglError}</span>
        </div>
      )}

      {/* Top-Left 3D Telemetry Badge */}
      <div className="mam3d-hud-top-left">
        <div className="mam3d-hud-chip">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="mam3d-hud-tree-name">{tree.name.toUpperCase()}</span>
          <span className="mam3d-hud-count">{tree.nodes.length} NODES</span>
        </div>
      </div>

      {/* Top-Right 3D Camera Controls Toolbar (with 2D / 3D Switcher) */}
      <div className="mam3d-hud-toolbar" role="toolbar" aria-label="3D Roadmap Controls">
        <div className="mam-dim-switch" role="group" aria-label="View dimension">
          <button type="button" className="mam-dim-btn" onClick={onSwitchTo2D}>
            <Layers size={12} />
            <span>2D</span>
          </button>
          <button type="button" className="mam-dim-btn is-active">
            <Box size={12} />
            <span>3D</span>
          </button>
        </div>

        <span className="mam3d-tool-divider" aria-hidden="true" />

        <button
          type="button"
          className={`mam3d-tool-btn ${dragMode === 'pan' ? 'is-active' : ''}`}
          onClick={() => setDragMode('pan')}
          title="Left-drag to Pan (Right-drag to Orbit)"
        >
          <Hand size={13} />
          <span>Pan</span>
        </button>
        <button
          type="button"
          className={`mam3d-tool-btn ${dragMode === 'orbit' ? 'is-active' : ''}`}
          onClick={() => setDragMode('orbit')}
          title="Left-drag to Orbit in 3D (Right-drag to Pan)"
        >
          <Orbit size={13} />
          <span>Orbit</span>
        </button>

        <span className="mam3d-tool-divider" aria-hidden="true" />

        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={handleToggleViewMode}
          title={viewMode === '3d' ? 'Switch to Overhead Tactical View' : 'Switch to 3D Holo-Deck View'}
        >
          {viewMode === '3d' ? <Eye size={13} /> : <Box size={13} />}
          <span>{viewMode === '3d' ? 'Top' : '3D'}</span>
        </button>

        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={handleFitView}
          title="Fit entire research tree in view"
        >
          <Maximize2 size={13} />
          <span>Fit</span>
        </button>

        {selectedNodeId && (
          <button
            type="button"
            className="mam3d-tool-btn"
            onClick={handleFocusSelected}
            title="Focus camera on selected node"
          >
            <Crosshair size={13} />
          </button>
        )}

        <span className="mam3d-tool-divider" aria-hidden="true" />

        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={() => handleZoomStep(0.84)}
          title="Zoom In"
          aria-label="Zoom In"
        >
          <ZoomIn size={13} />
        </button>
        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={() => handleZoomStep(1.18)}
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <ZoomOut size={13} />
        </button>
      </div>

      {/* Bottom Hint Bar */}
      <div className="mam3d-hud-hint">
        <span>
          {dragMode === 'pan'
            ? 'DRAG: PAN • RIGHT-DRAG: 3D TILT • SCROLL: ZOOM'
            : 'DRAG: 3D ORBIT • RIGHT-DRAG: PAN • SCROLL: ZOOM'}
        </span>
      </div>

      {/* Projected Machined Gunmetal Node Cards */}
      <div className="mam3d-cards-layer">
        {layout.nodes.map((pNode: PositionedMamNode) => {
          const { node } = pNode;
          const isSelected = node.id === selectedNodeId;
          const isDone = completedNodes.has(node.id);
          const isLinked =
            neighborhood.ancestors.has(node.id) || neighborhood.children.has(node.id);
          const { imageKey, fallbackUrl } = resolveMamNodeMedia(node, tree.icon);

          return (
            <button
              key={node.id}
              ref={registerCardRef(node.id)}
              type="button"
              onClick={() => onSelectNode(node.id)}
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
              className={`mam3d-node-card ${isSelected ? 'is-selected' : ''} ${
                isDone ? 'is-done' : ''
              } ${isLinked ? 'is-linked' : ''}`}
              title={node.name}
            >
              <MamNodePlate
                name={node.name}
                imageKey={imageKey}
                fallbackUrl={fallbackUrl}
                isDone={isDone}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
