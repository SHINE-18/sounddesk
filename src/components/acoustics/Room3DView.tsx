import { bassCoverage } from './bassCoverage';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clamp, roomWidthAtY, type RoomAnalysis } from '../../acoustics/roomPhysics';
import { useStationStore, type CameraPreset3D } from '../../store/useStationStore';

interface Props {
  analysis: RoomAnalysis;
}

function clearGeometry(group: THREE.Group) {
  group.traverse(object => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    if (!mesh.material) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
  });
  group.clear();
}

const CAMERA_PRESETS: { id: CameraPreset3D; label: string }[] = [
  { id: 'orbit', label: '3D Iso Orbit' },
  { id: 'foh', label: 'FOH Mix POV' },
  { id: 'stage', label: 'Pastor Stage POV' },
  { id: 'top', label: 'Top Plan' },
  { id: 'side', label: 'Side Cutaway' }
];

export function Room3DView({ analysis }: Props) {
  const { room, updateRoom } = useStationStore();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneObjsRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    rootGroup: THREE.Group;
  } | null>(null);

  // Initialize Three.js WebGL context once cleanly
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const W = Math.max(320, container.clientWidth);
    const H = 460;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x050911, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050911, 0.0085);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 400);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 4;
    controls.maxDistance = 120;

    // Clean Three-Point Architectural Lighting
    scene.add(new THREE.AmbientLight(0x9fb8db, 0.72));
    const keyLight = new THREE.DirectionalLight(0xe6f2ff, 1.05);
    keyLight.position.set(-14, 24, 18);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x1ce8b5, 0.45);
    rimLight.position.set(18, 14, -18);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    sceneObjsRef.current = { renderer, scene, camera, controls, rootGroup };

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!mountRef.current) return;
      const nW = Math.max(320, mountRef.current.clientWidth);
      camera.aspect = nW / H;
      camera.updateProjectionMatrix();
      renderer.setSize(nW, H);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      clearGeometry(rootGroup);
      renderer.dispose();
      sceneObjsRef.current = null;
    };
  }, []);

  // Apply Camera Presets smoothly when clicked or room scales dramatically
  useEffect(() => {
    const objs = sceneObjsRef.current;
    if (!objs) return;
    const { camera, controls } = objs;
    const { Lm, Wm, Hm, stageM, fohPosM } = analysis;

    const to3DX = (yM: number) => yM - Lm / 2;
    const to3DZ = (xM: number) => xM - Wm / 2;

    if (room.cameraPreset3D === 'orbit') {
      camera.position.set(Lm * 0.56, Hm * 1.15, Wm * 0.92);
      controls.target.set(0, Hm * 0.25, 0);
    } else if (room.cameraPreset3D === 'foh') {
      camera.position.set(to3DX(fohPosM.yM), 1.65, to3DZ(fohPosM.xM));
      controls.target.set(to3DX(stageM * 0.6), analysis.stageH_m + 1.4, 0);
    } else if (room.cameraPreset3D === 'stage') {
      camera.position.set(to3DX(stageM - 0.8), analysis.stageH_m + 1.68, 0);
      controls.target.set(to3DX(Lm * 0.72), 1.4, 0);
    } else if (room.cameraPreset3D === 'top') {
      camera.position.set(0, Math.max(Lm, Wm) * 1.18, 0.01);
      controls.target.set(0, 0, 0);
    } else if (room.cameraPreset3D === 'side') {
      camera.position.set(0, Hm * 0.52, Wm * 1.38);
      controls.target.set(0, Hm * 0.45, 0);
    }
    controls.update();
  }, [room.cameraPreset3D, analysis.Lm, analysis.Wm, analysis.Hm, room.cameraPreset3D === 'foh' && analysis.fohPosM.xM, room.cameraPreset3D === 'foh' && analysis.fohPosM.yM, analysis.stageM]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rebuild 3D Acoustic Architecture & Speaker Cones whenever room state changes
  useEffect(() => {
    const objs = sceneObjsRef.current;
    if (!objs) return;
    const { rootGroup } = objs;

    // Dispose old meshes & materials cleanly to avoid WebGL leaks
    clearGeometry(rootGroup);

    const ac = analysis;
    const toX = (yM: number) => yM - ac.Lm / 2;
    const toZ = (xM: number) => xM - ac.Wm / 2;

    // Subtle Blueprint Floor Grid under sanctuary
    const grid = new THREE.GridHelper(Math.max(ac.Lm, ac.Wm) * 1.6, 28, 0x1e3a5f, 0x0f1c2e);
    grid.position.y = -0.02;
    rootGroup.add(grid);

    // Custom Room Floor Polygon (supports Rectangular, Fan-shaped, Narrow)
    const fW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0);
    const rW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.Lm);
    const floorShape = new THREE.Shape();
    floorShape.moveTo(toX(0), -fW / 2);
    floorShape.lineTo(toX(ac.Lm), -rW / 2);
    floorShape.lineTo(toX(ac.Lm), rW / 2);
    floorShape.lineTo(toX(0), fW / 2);
    floorShape.closePath();

    const floorGeo = new THREE.ShapeGeometry(floorShape);
    floorGeo.rotateX(Math.PI / 2);
    const floorMesh = new THREE.Mesh(
      floorGeo,
      new THREE.MeshStandardMaterial({ color: ac.mat.floorColorHex, roughness: 0.85, metalness: 0.1 })
    );
    rootGroup.add(floorMesh);
    if (ac.layers.bass && ac.bassSources.length) {
      const map = bassCoverage(ac);
      const texture = new THREE.CanvasTexture(map.canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const overlay = new THREE.Mesh(new THREE.PlaneGeometry(ac.Lm, map.span),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      overlay.rotation.x = -Math.PI/2;
      overlay.position.y = 0.025;
      rootGroup.add(overlay);
    }

    // Architectural Glass/Translucent Room Bounding Cage
    const corners: [number, number][] = [
      [toX(0), -fW / 2],
      [toX(ac.Lm), -rW / 2],
      [toX(ac.Lm), rW / 2],
      [toX(0), fW / 2]
    ];
    const linePts: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      // floor perimeter
      linePts.push(new THREE.Vector3(a[0], 0, a[1]), new THREE.Vector3(b[0], 0, b[1]));
      // ceiling perimeter
      linePts.push(new THREE.Vector3(a[0], ac.Hm, a[1]), new THREE.Vector3(b[0], ac.Hm, b[1]));
      // verticals
      linePts.push(new THREE.Vector3(a[0], 0, a[1]), new THREE.Vector3(a[0], ac.Hm, a[1]));
    }
    const wallEdges = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(linePts),
      new THREE.LineBasicMaterial({ color: 0x4f7eb3, transparent: true, opacity: 0.65 })
    );
    rootGroup.add(wallEdges);

    // Stage Riser Box
    const stageW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.stageM * 0.5);
    const stageMesh = new THREE.Mesh(
      new THREE.BoxGeometry(ac.stageM, ac.stageH_m, stageW * 0.96),
      new THREE.MeshStandardMaterial({ color: 0x1c2b3d, roughness: 0.7 })
    );
    stageMesh.position.set(toX(ac.stageM / 2), ac.stageH_m / 2, 0);
    rootGroup.add(stageMesh);

    // Acoustic Stage Backdrop Drape
    const drape = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, Math.min(ac.Hm - ac.stageH_m - 0.3, 4.0), stageW * 0.8),
      new THREE.MeshStandardMaterial({ color: 0x134e4a, roughness: 0.95 })
    );
    drape.position.set(toX(0.25), ac.stageH_m + Math.min(ac.Hm - ac.stageH_m - 0.3, 4.0) / 2, 0);
    rootGroup.add(drape);

    // Worship Leader Silhouette on Stage
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 1.45, 10),
      new THREE.MeshStandardMaterial({ color: 0x9ec1e6 })
    );
    body.position.set(toX(ac.stageM - 0.8), ac.stageH_m + 0.75, 0);
    rootGroup.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xcfe0f5 })
    );
    head.position.set(toX(ac.stageM - 0.8), ac.stageH_m + 1.62, 0);
    rootGroup.add(head);

    // Congregation Pews / Chair Blocks
    const pewMat = new THREE.MeshStandardMaterial({ color: 0x293548, roughness: 0.85 });
    for (let ry = ac.stageM + 1.6; ry < ac.Lm - 1.5; ry += 1.2) {
      const rw = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ry);
      const sideW = (rw - Math.max(2.0, rw * 0.22) - Math.max(1.2, rw * 0.1)) / 2;
      if (sideW > 0.9) {
        const zCenter = Math.max(0.6, rw * 0.05) + sideW / 2;
        [-zCenter, zCenter].forEach((zOff) => {
          const pew = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, sideW), pewMat);
          pew.position.set(toX(ry), 0.41, zOff);
          rootGroup.add(pew);
        });
      }
    }

    // Rear Balcony Deck if shape === 'balcony'
    if (ac.shape === 'balcony') {
      const balY = ac.Lm * 0.65;
      const balLen = ac.Lm - balY;
      const balH = clamp(ac.Hm * 0.44, 2.7, 5.0);
      const balMesh = new THREE.Mesh(
        new THREE.BoxGeometry(balLen, 0.35, rW * 0.98),
        new THREE.MeshStandardMaterial({ color: 0x2e2359, transparent: true, opacity: 0.78 })
      );
      balMesh.position.set(toX(balY + balLen / 2), balH, 0);
      rootGroup.add(balMesh);
    }

    // FOH Mixing Desk
    const foh = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.95, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x0f2744, emissive: 0x09213f })
    );
    foh.position.set(toX(ac.fohPosM.yM), 0.48, toZ(ac.fohPosM.xM));
    rootGroup.add(foh);

    // Critical Distance Dc Amber Floor Arc
    if (ac.layers.spl) {
      const dcArcGeo = new THREE.RingGeometry(ac.dcM - 0.12, ac.dcM + 0.12, 64, 1, -Math.PI * 0.42, Math.PI * 0.84);
      dcArcGeo.rotateX(-Math.PI / 2);
      const dcMesh = new THREE.Mesh(
        dcArcGeo,
        new THREE.MeshBasicMaterial({ color: 0xf2b233, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      dcMesh.position.set(toX(ac.mainY), 0.04, 0);
      rootGroup.add(dcMesh);
    }

    // Acoustic Panels, Corner Bass Traps & Ceiling Clouds
    if (ac.layers.rays) {
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x22d3a7, emissive: 0x064e3b });
      [ac.reflectY, ac.secondReflectY].forEach((ry) => {
        const wy = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ry);
        [-wy / 2 + 0.06, wy / 2 - 0.06].forEach((zW) => {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.1), panelMat);
          panel.position.set(toX(ry), clamp(ac.mainZ * 0.65, 1.4, ac.Hm - 1), zW);
          rootGroup.add(panel);
        });
      });

      const cloudY = ac.mainY + Math.max(4.0, (ac.Hm - ac.mainZ) * 2.0);
      if (cloudY < ac.Lm - 1.5) {
        const cloud = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, stageW * 0.48), panelMat);
        cloud.position.set(toX(cloudY), ac.Hm - 0.25, 0);
        rootGroup.add(cloud);
      }

      const trapMat = new THREE.MeshStandardMaterial({ color: 0xf2b233, roughness: 0.9 });
      [
        [toX(0.25), -fW / 2 + 0.25],
        [toX(0.25), fW / 2 - 0.25],
        [toX(ac.Lm - 0.25), -rW / 2 + 0.25],
        [toX(ac.Lm - 0.25), rW / 2 - 0.25]
      ].forEach(([cx, cz]) => {
        const trap = new THREE.Mesh(new THREE.BoxGeometry(0.45, ac.Hm * 0.85, 0.45), trapMat);
        trap.position.set(cx, (ac.Hm * 0.85) / 2, cz);
        rootGroup.add(trap);
      });
    }

    // Helper: Place 3D Speaker Enclosure + Extruded Volumetric Dispersion Cone
    const add3DSpeakerAndCone = (
      xM: number,
      yM: number,
      zM: number,
      panDegSigned: number,
      tiltDegDown: number,
      hDeg: number,
      vDeg: number,
      reachM: number,
      colorHex: number,
      isLineArray: boolean
    ) => {
      const grp = new THREE.Group();
      grp.position.set(toX(yM), zM, toZ(xM));

      // Three.js Y-rotation turns +X forward toward center audience when rotated around Y,
      // and Z-rotation tilts +X nose downward (-tilt)
      grp.rotation.order = 'YXZ';
      grp.rotation.y = (-panDegSigned * Math.PI) / 180;
      grp.rotation.z = (-tiltDegDown * Math.PI) / 180;

      const boxH = isLineArray ? 1.55 : 0.72;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, boxH, 0.42),
        new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.25 })
      );
      grp.add(box);

      if (ac.layers.cones) {
        const halfH = Math.tan(((hDeg * 0.5) * Math.PI) / 180) * reachM;
        const halfV = Math.tan(((vDeg * 0.5) * Math.PI) / 180) * reachM;

        // Build clean custom 4-sided Frustum/Pyramid Cone extending along +X from speaker grille
        const vertices = new Float32Array([
          // Front face triangles from origin (0,0,0) to rectangle at x = reachM
          0, 0, 0,  reachM, halfV, -halfH,   reachM, halfV, halfH,
          0, 0, 0,  reachM, halfV, halfH,    reachM, -halfV, halfH,
          0, 0, 0,  reachM, -halfV, halfH,   reachM, -halfV, -halfH,
          0, 0, 0,  reachM, -halfV, -halfH,  reachM, halfV, -halfH
        ]);
        const coneGeo = new THREE.BufferGeometry();
        coneGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
        coneGeo.computeVertexNormals();

        const coneMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        grp.add(new THREE.Mesh(coneGeo, coneMat));

        const edges = new THREE.EdgesGeometry(coneGeo);
        grp.add(
          new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.48 })
          )
        );
      }

      rootGroup.add(grp);
    };

    const mainReach = Math.min(ac.throwM * 0.94, ac.needsDelay ? ac.throwM * 0.75 : ac.throwM * 1.02);
    const isTall = ac.resolvedPa === 'column' || ac.resolvedPa === 'linearray';

    add3DSpeakerAndCone(
      ac.mainXLeft,
      ac.mainY,
      ac.mainZ,
      ac.toeInDeg,
      ac.downtiltDeg,
      ac.paSpecs.hDeg,
      ac.paSpecs.vDeg,
      mainReach,
      0x1ce8b5,
      isTall
    );
    add3DSpeakerAndCone(
      ac.mainXRight,
      ac.mainY,
      ac.mainZ,
      -ac.toeInDeg,
      ac.downtiltDeg,
      ac.paSpecs.hDeg,
      ac.paSpecs.vDeg,
      mainReach,
      0x1ce8b5,
      isTall
    );

    const dly = ac.speakers.find((s) => s.kind === 'delay-lr');
    if (dly && dly.x2M !== undefined) {
      const dReach = (ac.Lm - dly.yM) * 0.95;
      add3DSpeakerAndCone(dly.xM, dly.yM, dly.zM, 0, 18, 80, 45, dReach, 0x38bdf8, false);
      add3DSpeakerAndCone(dly.x2M, dly.yM, dly.zM, 0, 18, 80, 45, dReach, 0x38bdf8, false);
    }

    const fill = ac.speakers.find(s => s.kind === 'front-fill');
    if (fill) add3DSpeakerAndCone(fill.xM, fill.yM, fill.zM, 0, 5, 100, 40, Math.min(6, ac.throwM*0.3), 0xb196f7, false);
    for (const s of ac.bassSources) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.85),
        new THREE.MeshStandardMaterial({ color: s.polarity < 0 ? 0xb196f7 : 0xf2b233 }));
      box.position.set(toX(s.yM), s.zM, toZ(s.xM));
      rootGroup.add(box);
    }
  }, [analysis]);

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          padding: '8px 14px',
          background: '#070C14',
          borderBottom: '1px solid #1A2838'
        }}
      >
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {CAMERA_PRESETS.map((cp) => (
            <button
              key={cp.id}
              className={`cad-view-btn${room.cameraPreset3D === cp.id ? ' active' : ''}`}
              onClick={() => updateRoom({ cameraPreset3D: cp.id })}
            >
              {cp.label}
            </button>
          ))}
        </div>
        <span className="ms-box__sub" style={{ fontSize: '0.68rem', color: 'var(--ms-mint)' }}>
          Drag to Orbit · Scroll to Zoom · Right-Drag to Pan
        </span>
      </div>
      <div
        ref={mountRef}
        id="cad3DViewport"
        style={{ width: '100%', height: '460px', background: '#050911', cursor: 'grab' }}
      />
    </div>
  );
}

