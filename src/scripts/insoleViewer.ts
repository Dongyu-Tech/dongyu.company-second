// 銀足鞋墊 3D 檢視:一雙慢慢自轉,不互動。
// data-stage 時是首頁開場:鋪滿一屏,鞋墊放在讓開文字的位置。
// 模型只有外觀(public/models/silversole-insole.glb),不含內部結構與開孔。
import {
  ACESFilmicToneMapping,
  Box3,
  BufferAttribute,
  CanvasTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const SPEED = 0.12; // 每秒弧度,約 52 秒一圈
// 往觀看者這邊斜的角度:近的一側低、遠的一側高,左右不歪。越小越平
const TILT = 0.54;

// 貼圖座標:x 0~1 是腳寬方向,y 0~2.8 由鞋尖到腳跟(1 = 10 公分)
const TEX = { w: 1024, h: 2048, tall: 2.8 };

/** 短毛布料:深淺不一的細點,同時當顏色和凹凸 */
function fabricNoise(size: number, base: number, spread: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = base + (Math.random() + Math.random() - 1) * spread;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v * 1.03;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // 疊一層放大的自己,細點才會成簇、像毛絨
  g.globalAlpha = 0.5;
  g.drawImage(c, 0, 0, size / 2, size / 2, 0, 0, size, size);
  return c;
}

/** 鞋面:布料底色、腳跟的 SilverSole 字樣、充電小蓋(照正式產品圖) */
function topTexture(mirror: boolean) {
  const c = document.createElement("canvas");
  c.width = TEX.w;
  c.height = TEX.h;
  const g = c.getContext("2d")!;
  g.fillStyle = g.createPattern(fabricNoise(256, 62, 44), "repeat")!;
  g.fillRect(0, 0, c.width, c.height);
  g.scale(TEX.w, TEX.h / TEX.tall);

  // 充電小蓋,蓋上的樣子
  const [cx, cy, w, h] = [0.5, 2.6, 0.17, 0.14];
  g.beginPath();
  g.roundRect(cx - w / 2, cy - h / 2, w, h, 0.03);
  g.fillStyle = "#1d1f23";
  g.fill();
  g.lineWidth = 0.007;
  g.strokeStyle = "#0b0c0e";
  g.stroke();

  g.translate(0.5, 2.18);
  // 左腳是鏡射的網格,字要先反過來畫才會是正的
  if (mirror) g.scale(-1, 1);
  g.rotate(mirror ? Math.PI / 2 : -Math.PI / 2);
  g.font = '500 0.1px "Space Grotesk", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#e9ecef";
  g.fillText("SilverSole", 0, 0);

  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function mountInsole(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!;
  const stage = root.closest<HTMLElement>("[data-stage]");

  const gltf = await new GLTFLoader().loadAsync(root.dataset.model!);
  if (!root.isConnected) return;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2));
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  // 黑底灰鞋墊:一盞主光,加左後、右後兩盞白光把輪廓帶出來
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-4, 2.1, -1.6);
  scene.add(key);
  for (const x of [-5, 5]) {
    const rim = new DirectionalLight(0xffffff, 1.1);
    rim.position.set(x, 1.6, -4);
    scene.add(rim);
  }

  let source: Mesh | undefined;
  gltf.scene.traverse((o) => {
    if ((o as Mesh).isMesh) source = o as Mesh;
  });
  const geo = source!.geometry;
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) + 0.5;
    uv[i * 2 + 1] = 1 - (pos.getZ(i) + 1.4) / TEX.tall;
  }
  geo.setAttribute("uv", new BufferAttribute(uv, 2));

  await document.fonts.load('500 40px "Space Grotesk"').catch(() => {});
  const nap = new CanvasTexture(fabricNoise(256, 128, 120));
  nap.wrapS = nap.wrapT = RepeatWrapping;
  nap.repeat.set(3, 3 * TEX.tall);
  nap.anisotropy = 8;
  const material = new MeshStandardMaterial({
    map: topTexture(false),
    roughness: 0.95,
    metalness: 0,
    bumpMap: nap,
    bumpScale: 1.2,
  });
  // 側壁也是同一種絨布。鞋面的貼圖是由上往下投影,到側壁會拉成直條,
  // 所以側壁改用側面投影取布紋
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nap = { value: nap };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;",
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvObj = position;\nvObjN = objectNormal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D nap;\nvarying vec3 vObj;\nvarying vec3 vObjN;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 n3 = normalize(vObjN);
        float wall = smoothstep(0.35, 0.8, 1.0 - abs(n3.y));
        float fz = texture2D(nap, vObj.zy * 3.0).r;
        float fx = texture2D(nap, vObj.xy * 3.0).r;
        float fuzz = mix(fz, fx, smoothstep(0.3, 0.7, abs(n3.z))) - 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.046 + 0.06 * fuzz), wall);
        vec3 smoothN = normalize(vNormal);
        normal = normalize(mix(normal, normalize(smoothN + 0.35 * fuzz), wall));
        // 絨毛邊緣的淡淡反光,中性灰
        float grazing = pow(1.0 - abs(dot(smoothN, normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += vec3(0.09) * grazing;`,
      );
  };
  const leftMaterial = material.clone();
  leftMaterial.map = topTexture(true);
  leftMaterial.onBeforeCompile = material.onBeforeCompile;
  const right = new Mesh(geo, material);
  const left = new Mesh(geo, leftMaterial);
  left.scale.x = -1; // 左腳是右腳鏡射
  const half = new Box3().setFromObject(right).getSize(new Vector3()).x / 2;
  right.position.x = half + 0.12;
  left.position.x = -half - 0.12;
  right.rotation.y = -0.05;
  left.rotation.y = 0.05;
  const pair = new Group();
  pair.add(right, left);
  scene.add(pair);

  const camera = new PerspectiveCamera(26, 1, 0.1, 50);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let spin = -0.6;
  let slow = 0;
  let visible = true;
  let frame = 0;
  let last = 0;

  const draw = () => {
    let d = 7.2 / Math.min(1, camera.aspect); // 轉到最寬時離邊還有一點空隙
    if (stage) {
      // 斷點跟首頁文字的 sm: 一致:以上左右並排,以下上下排
      const narrow = innerWidth < 640;
      const mid = !narrow && innerWidth < 1024;
      // 並排時鞋墊佔半邊,留的空間要夠它轉到最寬的角度;上下排時佔滿寬,高度留在上半部不壓到字
      d = narrow
        ? Math.max(15.8, 6.6 / camera.aspect)
        : Math.max(7, 6.6 / (camera.aspect * 0.5)) * (mid ? 1.14 : 1.3);
      const ox = narrow ? 0 : mid ? 0.248 : 0.23;
      const oy = narrow ? -0.18 : 0.07;
      const { clientWidth: w, clientHeight: h } = root;
      camera.setViewOffset(w, h, -ox * w, -oy * h, w, h);
    }
    pair.rotation.y = spin;
    camera.position.set(0, Math.sin(TILT) * d, Math.cos(TILT) * d);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  const loop = (now: number) => {
    frame = 0;
    // wake() 設的 last 可能比這一幀的時間還晚,差值不能是負的
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    // 連續掉幀就降解析度,舊手機也轉得動
    slow = now - last > 40 ? slow + 1 : 0;
    if (slow > 20 && renderer.getPixelRatio() > 1) {
      renderer.setPixelRatio(1);
      slow = 0;
    }
    last = now;
    spin += SPEED * dt;
    draw();
    schedule();
  };
  const schedule = () => {
    if (!frame && visible && !document.hidden && !still)
      frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    last = performance.now();
    schedule();
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = root;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  });
  io.observe(root);

  document.addEventListener("visibilitychange", wake);

  // ClientRouter 換頁時釋放 WebGL,來回切頁才不會累積
  document.addEventListener(
    "astro:before-swap",
    () => {
      cancelAnimationFrame(frame);
      visible = false;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );

  resize();
  root.dataset.ready = "true";
  wake();
}
