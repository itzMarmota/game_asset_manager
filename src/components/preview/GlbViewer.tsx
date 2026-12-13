import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Grid3X3, Play, Pause, Box } from 'lucide-react';
import { readFileAsBlobUrl } from '../../fs/localFs';

interface GlbViewerProps {
  url: string;
  dirHandle: FileSystemDirectoryHandle;
  relPath: string;
}

interface ModelStats {
  meshes: number;
  triangles: number;
  animations: string[];
}

function resolveRelativePath(baseFileRelPath: string, uri: string): string {
  const decoded = decodeURIComponent(uri);
  const baseParts = baseFileRelPath.split('/').slice(0, -1);
  const uriParts = decoded.replace(/\\/g, '/').split('/');
  const resolved = [...baseParts];
  for (const part of uriParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function isExternalRelativeUri(uri: unknown): uri is string {
  if (typeof uri !== 'string' || !uri.trim()) return false;
  return !/^(data:|blob:|https?:)/i.test(uri.trim());
}

export default function GlbViewer({ url, dirHandle, relPath }: GlbViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<ModelStats | null>(null);

  const stateRef = useRef<{
    model?: THREE.Object3D;
    grid?: THREE.GridHelper;
    playing: boolean;
  }>({ playing: true });

  useEffect(() => {
    stateRef.current.playing = playing;
  }, [playing]);

  useEffect(() => {
    if (stateRef.current.grid) {
      stateRef.current.grid.visible = showGrid;
    }
  }, [showGrid]);

  useEffect(() => {
    const model = stateRef.current.model;
    if (!model) return;
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if ('wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        });
      }
    });
  }, [wireframe]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setLoading(true);
    setError(null);
    setStats(null);

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 240;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f3f4f6');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.01, 1000);
    camera.position.set(2.5, 2, 2.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.1);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(5, 8, 5);
    scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x94a3b8, 0.6);
    backLight.position.set(-4, 3, -5);
    scene.add(backLight);

    const grid = new THREE.GridHelper(10, 10, 0x9ca3af, 0xd1d5db);
    grid.visible = showGrid;
    scene.add(grid);
    stateRef.current.grid = grid;

    let mixer: THREE.AnimationMixer | null = null;
    let loadedModel: THREE.Object3D | null = null;
    let disposed = false;
    const extraBlobUrls: string[] = [];

    const onLoaded = (gltf: GLTF) => {
      if (disposed) return;
      const root = gltf.scene;
      loadedModel = root;
      stateRef.current.model = root;

      let meshes = 0;
      let triangles = 0;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshes++;
          const mesh = obj as THREE.Mesh;
          const geom = mesh.geometry;
          if (geom.index) {
            triangles += Math.round(geom.index.count / 3);
          } else if (geom.attributes.position) {
            triangles += Math.round(geom.attributes.position.count / 3);
          }
        }
      });

      // 自动居中与缩放适配
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 2.2 / maxDim;
      root.scale.setScalar(scale);
      root.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale
      );

      scene.add(root);

      controls.target.set(0, (size.y * scale) / 2, 0);
      camera.position.set(2.8, Math.max(1.8, size.y * scale * 0.9), 2.8);
      controls.update();

      const animNames = gltf.animations.map((a, idx) => a.name || `Clip ${idx + 1}`);
      if (gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(root);
        const action = mixer.clipAction(gltf.animations[0]);
        action.play();
      }

      setStats({ meshes, triangles, animations: animNames });
      setLoading(false);
    };

    const onLoadError = (err: unknown) => {
      if (disposed) return;
      setError(`3D 模型加载失败: ${(err as Error)?.message ?? '格式错误或外部依赖文件缺失'}`);
      setLoading(false);
    };

    const loader = new GLTFLoader();
    const isGltfJson = relPath.toLowerCase().endsWith('.gltf');

    if (isGltfJson) {
      (async () => {
        try {
          const res = await fetch(url);
          const gltfJson = await res.json();

          const uriCache = new Map<string, string>();
          const resolveUri = async (uri: string): Promise<string> => {
            if (uriCache.has(uri)) return uriCache.get(uri)!;
            const targetRelPath = resolveRelativePath(relPath, uri);
            const { url: resBlobUrl } = await readFileAsBlobUrl(dirHandle, targetRelPath);
            if (disposed) {
              URL.revokeObjectURL(resBlobUrl);
              return resBlobUrl;
            }
            extraBlobUrls.push(resBlobUrl);
            uriCache.set(uri, resBlobUrl);
            return resBlobUrl;
          };

          if (Array.isArray(gltfJson.buffers)) {
            for (const buf of gltfJson.buffers) {
              if (isExternalRelativeUri(buf.uri)) {
                buf.uri = await resolveUri(buf.uri);
              }
            }
          }

          if (Array.isArray(gltfJson.images)) {
            for (const img of gltfJson.images) {
              if (isExternalRelativeUri(img.uri)) {
                try {
                  img.uri = await resolveUri(img.uri);
                } catch {
                  // 贴图缺失时不中断网格渲染
                }
              }
            }
          }

          if (disposed) return;
          loader.parse(JSON.stringify(gltfJson), '', onLoaded, onLoadError);
        } catch (err) {
          onLoadError(err);
        }
      })();
    } else {
      loader.load(url, onLoaded, undefined, onLoadError);
    }

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      if (mixer && stateRef.current.playing) {
        mixer.update(delta);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      if (loadedModel) {
        loadedModel.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              for (const val of Object.values(m)) {
                if (val && typeof val === 'object' && 'isTexture' in val) {
                  (val as THREE.Texture).dispose();
                }
              }
              m.dispose();
            });
          }
        });
      }
      renderer.dispose();
      for (const extraUrl of extraBlobUrls) {
        URL.revokeObjectURL(extraUrl);
      }
      stateRef.current.model = undefined;
      stateRef.current.grid = undefined;
    };
  }, [url, dirHandle, relPath]);

  return (
    <div className="relative w-full h-60 rounded-md overflow-hidden border border-gray-200 bg-gray-100">
      <div ref={containerRef} className="w-full h-full" />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs text-gray-600">
          正在加载 3D 模型...
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/95 p-4 text-xs text-red-600 text-center">
          {error}
        </div>
      )}

      <div className="absolute top-2 right-2 flex items-center gap-1">
        <button
          type="button"
          title="切换线框"
          onClick={() => setWireframe((v) => !v)}
          className={`p-1.5 rounded text-xs border cursor-pointer ${
            wireframe
              ? 'bg-blue-600 border-blue-600 text-white'
              : 'bg-white/90 border-gray-300 text-gray-700 hover:bg-white'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="切换网格"
          onClick={() => setShowGrid((v) => !v)}
          className={`p-1.5 rounded text-xs border cursor-pointer ${
            showGrid
              ? 'bg-blue-600 border-blue-600 text-white'
              : 'bg-white/90 border-gray-300 text-gray-700 hover:bg-white'
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
        </button>
        {stats && stats.animations.length > 0 && (
          <button
            type="button"
            title={playing ? '暂停动画' : '播放动画'}
            onClick={() => setPlaying((v) => !v)}
            className="p-1.5 rounded text-xs border bg-white/90 border-gray-300 text-gray-700 hover:bg-white cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {stats && (
        <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-white/90 border border-gray-200 text-[11px] text-gray-600 font-mono">
          网格 {stats.meshes} · 三角面 {stats.triangles.toLocaleString()}
          {stats.animations.length > 0 ? ` · 动画 ${stats.animations.length}` : ''}
        </div>
      )}
    </div>
  );
}
