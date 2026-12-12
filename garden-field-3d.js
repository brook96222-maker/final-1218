import * as THREE from "./assets/three.module.js?v=r180-field-scene";

const FIELD_COLUMNS = 6;
const FIELD_ROWS = 6;
const CELL_X = 2.25;
const CELL_Z = 2.12;
const FIELD_ORIGIN_X = -((FIELD_COLUMNS - 1) * CELL_X) / 2;
const FIELD_ORIGIN_Z = -((FIELD_ROWS - 1) * CELL_Z) / 2;
const FIELD_WIDTH = 14.1;
const BED_DEPTH = 1.82;

function makeTexture(baseColor, accents, seed, repeatX, repeatY) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  context.fillStyle = baseColor;
  context.fillRect(0, 0, 512, 512);
  let value = seed >>> 0;
  const random = function() {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
  for (let index = 0; index < 11800; index += 1) {
    const color = accents[Math.floor(random() * accents.length)];
    context.globalAlpha = 0.12 + random() * 0.48;
    context.fillStyle = color;
    const width = 1 + random() * 5;
    const height = 1 + random() * 3;
    context.beginPath();
    context.ellipse(random() * 512, random() * 512, width, height, random() * Math.PI, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function standardMaterial(color, options) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.92 }, options || {}));
}

export function createGardenField3D(container) {
  container.innerHTML = '<canvas class="flower-field-canvas" aria-hidden="true"></canvas><div class="flower-field-hit-layer" aria-label="花園種植位置"></div><div class="flower-field-controls"><span>拖曳旋轉視角 · 滾輪縮放</span><button class="flower-field-reset" type="button" aria-label="重設視角">重設視角</button></div>';
  const canvas = container.querySelector("canvas");
  const hitLayer = container.querySelector(".flower-field-hit-layer");
  const resetButton = container.querySelector(".flower-field-reset");
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color("#dcecf0");
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor, 48, 112);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  let cameraYaw = 0.42;
  let cameraElevation = 0.74;
  let cameraRadius = 24;
  let userAdjustedCamera = false;
  const target = new THREE.Vector3(0, 0.1, 2.4);
  const updateCamera = function() {
    const horizontal = Math.cos(cameraElevation) * cameraRadius;
    camera.position.set(
      Math.sin(cameraYaw) * horizontal,
      Math.sin(cameraElevation) * cameraRadius,
      Math.cos(cameraYaw) * horizontal
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  updateCamera();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  } catch (error) {
    container.classList.add("is-3d-unavailable");
    hitLayer.innerHTML = Array.from({ length: FIELD_COLUMNS * FIELD_ROWS }, function(_, index) {
      return '<button class="flower-plot-hit" type="button" data-plot-cell="' + index + '" aria-label="第 ' + (index + 1) + ' 塊土壤，點選花種"><span>' + String(index + 1).padStart(2, "0") + '</span></button>';
    }).join("");
    return { update: function() {}, render: function() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  scene.add(new THREE.HemisphereLight(0xf6fbff, 0x604733, 1.7));
  const sunlight = new THREE.DirectionalLight(0xfff0d6, 2.55);
  sunlight.position.set(-9, 18, 10);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1536, 1536);
  sunlight.shadow.camera.left = -17;
  sunlight.shadow.camera.right = 17;
  sunlight.shadow.camera.top = 18;
  sunlight.shadow.camera.bottom = -18;
  sunlight.shadow.bias = -0.00035;
  scene.add(sunlight);
  const fillLight = new THREE.DirectionalLight(0xc6dff0, 0.72);
  fillLight.position.set(10, 8, -10);
  scene.add(fillLight);

  const grassTexture = makeTexture("#637d43", ["#8d9b59", "#425e34", "#a09d5f", "#74814b"], 31, 33, 33);
  const soilTexture = makeTexture("#71452c", ["#a5754b", "#533722", "#bd9061", "#815431"], 817, 2.4, 1);
  const pathTexture = makeTexture("#b89a72", ["#d3b88c", "#957858", "#e2c99f", "#aa8965"], 419, 2, 1);
  const woodTexture = makeTexture("#76503a", ["#a1754f", "#593b2d", "#c08a5a"], 76, 2, 3);
  const grassMaterial = standardMaterial("#ffffff", { map: grassTexture });
  const soilMaterial = standardMaterial("#ffffff", { map: soilTexture });
  const pathMaterial = standardMaterial("#ffffff", { map: pathTexture });
  const woodMaterial = standardMaterial("#ffffff", { map: woodTexture });
  const greenLeaf = standardMaterial("#79994c");
  const foliageMaterials = [standardMaterial("#526f3b"), standardMaterial("#6e8848"), standardMaterial("#435f35"), standardMaterial("#849852")];
  const strawMaterial = standardMaterial("#d2ae56");
  const clothMaterial = standardMaterial("#a95157");
  const stoneMaterial = standardMaterial("#877f75");
  const waterMaterial = standardMaterial("#7eb8c1", { roughness: 0.34, metalness: 0.06 });
  const glassMaterial = new THREE.MeshStandardMaterial({ color: "#c5e3df", roughness: 0.24, transparent: true, opacity: 0.38, side: THREE.DoubleSide });
  const bedMeshes = [];
  const plantGroups = [];
  const sharedPlantMaterials = new Set([greenLeaf]);
  const groundGeometry = new THREE.PlaneGeometry(180, 180, 108, 108);
  const groundPositions = groundGeometry.attributes.position;
  for (let index = 0; index < groundPositions.count; index += 1) {
    const x = groundPositions.getX(index);
    const z = groundPositions.getY(index);
    groundPositions.setZ(index, Math.sin(x * 0.3) * 0.055 + Math.cos(z * 0.35) * 0.045);
  }
  groundGeometry.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeometry, grassMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.2;
  ground.receiveShadow = true;
  scene.add(ground);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 1.05), pathMaterial);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, -0.12, 7.38);
  path.receiveShadow = true;
  scene.add(path);
  const entryPath = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.8), pathMaterial);
  entryPath.rotation.x = -Math.PI / 2;
  entryPath.position.set(0, -0.115, 9.45);
  entryPath.receiveShadow = true;
  scene.add(entryPath);

  const gravel = standardMaterial("#b9a078", { roughness: 1 });
  for (let index = 0; index < 58; index += 1) {
    const edge = index < 29 ? -1 : 1;
    const offset = index % 29;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (offset % 3) * 0.018, 0), gravel);
    stone.position.set(edge * (8.2 + Math.sin(offset * 2.4) * 0.22), -0.1, -6.2 + offset * 0.48);
    stone.scale.set(1.3, 0.48, 0.82);
    stone.rotation.y = offset * 0.27;
    stone.receiveShadow = true;
    scene.add(stone);
  }

  function createMoundGeometry(width, depth, row) {
    const crossSection = [
      [-depth * 0.56, -0.16], [-depth * 0.5, 0.03], [-depth * 0.39, 0.25],
      [-depth * 0.22, 0.39], [0, 0.46], [depth * 0.22, 0.39],
      [depth * 0.39, 0.25], [depth * 0.5, 0.03], [depth * 0.56, -0.16]
    ];
    const segments = 56;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let step = 0; step <= segments; step += 1) {
      const along = step / segments;
      const x = -width / 2 + along * width;
      const ripple = Math.sin(along * Math.PI * 22 + row * 0.82) * 0.018 + Math.sin(along * Math.PI * 7 + row) * 0.014;
      crossSection.forEach(function(point, crossIndex) {
        const shoulder = crossIndex >= 2 && crossIndex <= 6 ? 1 : 0.22;
        positions.push(x, point[1] + ripple * shoulder, point[0]);
        uvs.push(along * 9, crossIndex / (crossSection.length - 1) * 2);
      });
    }
    for (let step = 0; step < segments; step += 1) {
      for (let cross = 0; cross < crossSection.length - 1; cross += 1) {
        const a = step * crossSection.length + cross;
        const b = a + crossSection.length;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const rowZPositions = [];
  for (let row = 0; row < FIELD_ROWS; row += 1) {
    const z = FIELD_ORIGIN_Z + row * CELL_Z;
    rowZPositions.push(z);
    const mound = new THREE.Mesh(createMoundGeometry(FIELD_WIDTH, BED_DEPTH, row), soilMaterial);
    mound.position.z = z;
    mound.castShadow = true;
    mound.receiveShadow = true;
    scene.add(mound);
    bedMeshes.push(mound);

    [-0.46, 0.46].forEach(function(offset) {
      const points = [];
      for (let step = 0; step <= 48; step += 1) {
        const x = -FIELD_WIDTH / 2 + step * FIELD_WIDTH / 48;
        const ripple = Math.sin(step * 0.76 + row * 1.8) * 0.016;
        points.push(new THREE.Vector3(x, 0.35 + ripple, z + offset));
      }
      const furrow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, 0.025, 5, false), standardMaterial("#63452e"));
      furrow.receiveShadow = true;
      scene.add(furrow);
      bedMeshes.push(furrow);
    });

    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_WIDTH, 0.35), pathMaterial);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, -0.105, z + CELL_Z / 2);
    walkway.receiveShadow = true;
    scene.add(walkway);
  }

  function addFencePost(x, z, height) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, height, 0.16), woodMaterial);
    post.position.set(x, height / 2 - 0.05, z);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
  }
  for (let index = 0; index <= 9; index += 1) addFencePost(-8.9 + index * 1.98, -7.68, 1.1);
  [0.48, 0.82].forEach(function(height) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.12, 0.12), woodMaterial);
    rail.position.set(0, height, -7.68);
    rail.castShadow = true;
    scene.add(rail);
  });
  [-8.9, 8.9].forEach(function(x) {
    for (let index = 0; index <= 5; index += 1) addFencePost(x, -6.8 + index * 2.95, 1.05);
    [0.48, 0.82].forEach(function(height) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 15.2), woodMaterial);
      rail.position.set(x, height, 0.57);
      rail.castShadow = true;
      scene.add(rail);
    });
  });

  function addTree(x, z, size) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * size, 0.2 * size, 1.9 * size, 9), standardMaterial("#67442f"));
    trunk.position.y = 0.88 * size;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);
    let randomValue = Math.floor((Math.abs(x) * 193 + Math.abs(z) * 53 + size * 71) * 1000) >>> 0;
    const random = function() {
      randomValue = (randomValue * 1664525 + 1013904223) >>> 0;
      return randomValue / 4294967296;
    };
    const leavesGeometry = new THREE.SphereGeometry(0.22, 12, 9);
    foliageMaterials.forEach(function(material, materialIndex) {
      const leaves = new THREE.InstancedMesh(leavesGeometry, material, 18);
      leaves.castShadow = true;
      leaves.receiveShadow = true;
      const matrix = new THREE.Object3D();
      for (let index = 0; index < 18; index += 1) {
        const angle = random() * Math.PI * 2;
        const radius = Math.sqrt(random()) * 0.9 * size;
        const canopyHeight = (1.68 + random() * 1.1) * size;
        const leafSize = (0.48 + random() * 0.45) * size;
        matrix.position.set(Math.cos(angle) * radius, canopyHeight, Math.sin(angle) * radius);
        matrix.rotation.set(random() * 0.5, angle, random() * 0.42);
        matrix.scale.set(leafSize, leafSize * (0.7 + random() * 0.35), leafSize);
        matrix.updateMatrix();
        leaves.setMatrixAt(index, matrix.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
      group.add(leaves);
    });
    group.position.set(x, 0, z);
    scene.add(group);
  }
  addTree(-10.1, -6.7, 1.45);
  addTree(10.0, -6.35, 1.28);
  addTree(-10.3, -2.4, 0.9);
  addTree(10.2, 1.8, 1.0);

  function addShed() {
    const group = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 1.35), standardMaterial("#e6d4b2"));
    walls.position.y = 0.73;
    walls.castShadow = true;
    walls.receiveShadow = true;
    group.add(walls);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.88, 0.05), standardMaterial("#80553b"));
    door.position.set(0, 0.45, 0.7);
    group.add(door);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-1.03, 0);
    roofShape.lineTo(0, 0.82);
    roofShape.lineTo(1.03, 0);
    roofShape.lineTo(-1.03, 0);
    const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: 1.58, bevelEnabled: false });
    const roof = new THREE.Mesh(roofGeometry, standardMaterial("#77533f"));
    roof.position.set(0, 1.45, -0.79);
    roof.castShadow = true;
    group.add(roof);
    group.position.set(8.0, 0, -7.2);
    group.rotation.y = 0.25;
    scene.add(group);
  }
  addShed();

  function makeGardenEmblem() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    context.fillStyle = "#f5ecd8";
    context.fillRect(0, 0, 512, 512);
    context.strokeStyle = "#9b7950";
    context.lineWidth = 9;
    context.strokeRect(17, 17, 478, 478);
    context.strokeStyle = "#d8bc84";
    context.lineWidth = 3;
    context.strokeRect(30, 30, 452, 452);

    const flowerX = 256;
    const flowerY = 137;
    const petalColors = ["#c77d91", "#d69a72", "#a879a4", "#e1bd67", "#b86f83", "#91a16b"];
    petalColors.forEach(function(color, index) {
      const angle = (index / petalColors.length) * Math.PI * 2 - Math.PI / 2;
      context.save();
      context.translate(flowerX + Math.cos(angle) * 28, flowerY + Math.sin(angle) * 28);
      context.rotate(angle);
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(0, -17, 15, 25, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
    context.fillStyle = "#e3bd65";
    context.beginPath();
    context.arc(flowerX, flowerY, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#624b39";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "600 72px 'Noto Serif TC', 'Source Han Serif TC', serif";
    context.fillText("記帳花園", 256, 290);
    context.fillStyle = "#927858";
    context.font = "24px 'Noto Serif TC', 'Source Han Serif TC', serif";
    context.fillText("慢慢記・慢慢長", 256, 350);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const emblem = new THREE.Group();
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.91, 0.12, 48), standardMaterial("#a58a67"));
    stone.position.y = -0.055;
    stone.receiveShadow = true;
    stone.castShadow = true;
    emblem.add(stone);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.79, 48), standardMaterial("#ffffff", { map: texture, roughness: 0.84 }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.008;
    face.receiveShadow = true;
    emblem.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.81, 0.022, 7, 56), standardMaterial("#d4b579", { roughness: 0.72 }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.012;
    emblem.add(rim);
    emblem.position.set(0, 0, 8.7);
    return emblem;
  }

  function addMeadowAccents() {
    let randomValue = 20261209;
    const random = function() {
      randomValue = (randomValue * 1664525 + 1013904223) >>> 0;
      return randomValue / 4294967296;
    };
    const accentSpots = [];
    const nearProps = [
      [-10.1, -6.7, 1.45], [10, -6.35, 1.45], [-10.3, -2.4, 1.1], [10.2, 1.8, 1.2],
      [-7.7, 2.65, 1.35], [-7.55, -2, 1.2], [7.55, 2.5, 1.5], [7.55, -0.9, 1.25],
      [8, -7.2, 2.0], [7.48, -4.8, 1.8], [0, 8.7, 1.45],
      [-4.7, 9.5, 2.2], [3.7, 8.4, 2.25], [-7.05, 8.65, 1.5], [7, 8.68, 1.5],
      [-10.1, 3.8, 1.5], [10.15, -3.8, 1.5]
    ];
    let attempts = 0;
    while (accentSpots.length < 160 && attempts < 2600) {
      attempts += 1;
      let x;
      let z;
      if (accentSpots.length < 42) {
        x = (random() * 2 - 1) * 6.5;
        z = 8.05 + random() * 3.25;
      } else {
        const side = random() < 0.5 ? -1 : 1;
        x = side * (7.7 + random() * 2.3);
        z = -6.8 + random() * 13.1;
      }
      if (Math.abs(x) < 1.55 && z > 7.3 && z < 11.5) continue;
      if (nearProps.some(function(point) { return Math.hypot(x - point[0], z - point[1]) < point[2]; })) continue;
      if (accentSpots.some(function(point) { return Math.hypot(x - point.x, z - point.z) < 0.38; })) continue;
      accentSpots.push({ x: x, z: z, size: 1.08 + random() * 0.65 });
    }

    const bladeGeometry = new THREE.ConeGeometry(0.052, 0.38, 4, 1);
    const bladeMaterial = standardMaterial("#ffffff", { roughness: 0.9, side: THREE.DoubleSide });
    const blades = new THREE.InstancedMesh(bladeGeometry, bladeMaterial, accentSpots.length * 3);
    blades.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const bladeColors = [new THREE.Color("#78904c"), new THREE.Color("#98a65e"), new THREE.Color("#5f7d42")];
    const bladeTransform = new THREE.Object3D();
    let bladeIndex = 0;
    accentSpots.forEach(function(spot) {
      for (let leaf = 0; leaf < 3; leaf += 1) {
        const groundY = -0.2 + Math.sin(spot.x * 0.3) * 0.055 + Math.cos(spot.z * 0.35) * 0.045;
        bladeTransform.position.set(spot.x + (random() - 0.5) * 0.13, groundY + 0.16, spot.z + (random() - 0.5) * 0.13);
        bladeTransform.rotation.set((random() - 0.5) * 0.22, random() * Math.PI, (random() - 0.5) * 0.4);
        bladeTransform.scale.set(0.82 + random() * 0.48, spot.size, 0.82 + random() * 0.48);
        bladeTransform.updateMatrix();
        blades.setMatrixAt(bladeIndex, bladeTransform.matrix);
        blades.setColorAt(bladeIndex, bladeColors[Math.floor(random() * bladeColors.length)]);
        bladeIndex += 1;
      }
    });
    if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
    scene.add(blades);

    const flowerSpots = accentSpots.filter(function(_, index) { return index % 2 === 0; });
    const petalGeometry = new THREE.SphereGeometry(0.07, 8, 6);
    const petalMaterial = standardMaterial("#ffffff", { roughness: 0.78 });
    const petals = new THREE.InstancedMesh(petalGeometry, petalMaterial, flowerSpots.length * 5);
    const flowerCenterGeometry = new THREE.SphereGeometry(0.047, 8, 6);
    const flowerCenterMaterial = standardMaterial("#e4bb5b", { roughness: 0.82 });
    const centers = new THREE.InstancedMesh(flowerCenterGeometry, flowerCenterMaterial, flowerSpots.length);
    const flowerColors = [new THREE.Color("#f4e8d4"), new THREE.Color("#d996aa"), new THREE.Color("#d9bd75"), new THREE.Color("#b8a0c3")];
    let petalIndex = 0;
    flowerSpots.forEach(function(spot, flowerIndex) {
      const groundY = -0.2 + Math.sin(spot.x * 0.3) * 0.055 + Math.cos(spot.z * 0.35) * 0.045;
      const flowerY = groundY + 0.38;
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = (petal / 5) * Math.PI * 2;
        bladeTransform.position.set(spot.x + Math.cos(angle) * 0.09, flowerY, spot.z + Math.sin(angle) * 0.09);
        bladeTransform.rotation.set(0, -angle, 0);
        bladeTransform.scale.set(1.48, 0.44, 1.04);
        bladeTransform.updateMatrix();
        petals.setMatrixAt(petalIndex, bladeTransform.matrix);
        petals.setColorAt(petalIndex, flowerColors[flowerIndex % flowerColors.length]);
        petalIndex += 1;
      }
      bladeTransform.position.set(spot.x, flowerY + 0.012, spot.z);
      bladeTransform.rotation.set(0, 0, 0);
      bladeTransform.scale.set(1, 1, 1);
      bladeTransform.updateMatrix();
      centers.setMatrixAt(flowerIndex, bladeTransform.matrix);
    });
    if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
    scene.add(petals, centers);
    blades.computeBoundingSphere();
    petals.computeBoundingSphere();
    centers.computeBoundingSphere();
  }

  function meadowHeight(x, z) {
    return -0.2 + Math.sin(x * 0.3) * 0.055 + Math.cos(z * 0.35) * 0.045;
  }

  function addRabbit(x, z, size, furColor, facing) {
    const group = new THREE.Group();
    const fur = standardMaterial(furColor, { roughness: 0.94 });
    const cream = standardMaterial("#f4ead8", { roughness: 0.92 });
    const pink = standardMaterial("#c98586", { roughness: 0.8 });
    const dark = standardMaterial("#493c39", { roughness: 0.72 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), fur);
    body.position.set(0, 0.34, -0.03);
    body.scale.set(1.18, 0.9, 1.42);
    body.castShadow = true;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), fur);
    head.position.set(0, 0.59, 0.29);
    head.castShadow = true;
    group.add(head);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), fur);
      ear.position.set(side * 0.13, 0.88, 0.31);
      ear.scale.set(0.64, 1.9, 0.48);
      ear.rotation.z = side * -0.17;
      ear.castShadow = true;
      group.add(ear);
      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), pink);
      innerEar.position.set(side * 0.13, 0.89, 0.35);
      innerEar.scale.set(0.52, 1.55, 0.3);
      innerEar.rotation.z = side * -0.17;
      group.add(innerEar);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), dark);
      eye.position.set(side * 0.17, 0.63, 0.49);
      group.add(eye);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), cream);
      paw.position.set(side * 0.2, 0.1, 0.19);
      paw.scale.set(1, 0.62, 1.28);
      group.add(paw);
    }
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 7), cream);
    muzzle.position.set(0, 0.5, 0.51);
    muzzle.scale.set(1.15, 0.78, 0.72);
    group.add(muzzle);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), pink);
    nose.position.set(0, 0.54, 0.57);
    group.add(nose);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 7), cream);
    tail.position.set(0, 0.38, -0.49);
    group.add(tail);
    group.position.set(x, meadowHeight(x, z), z);
    group.scale.setScalar(size);
    group.rotation.y = facing;
    scene.add(group);
  }

  function addDuck(x, z, size, facing, bodyColor) {
    const group = new THREE.Group();
    const bodyMaterial = standardMaterial(bodyColor, { roughness: 0.84 });
    const wingMaterial = standardMaterial("#f6e6bb", { roughness: 0.88 });
    const beakMaterial = standardMaterial("#d98243", { roughness: 0.72 });
    const eyeMaterial = standardMaterial("#393431", { roughness: 0.72 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10), bodyMaterial);
    body.position.set(0, 0.1, 0);
    body.scale.set(1.25, 0.62, 1.6);
    body.castShadow = true;
    group.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.32, 10), bodyMaterial);
    neck.position.set(0, 0.28, 0.22);
    neck.rotation.x = -0.38;
    group.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9), bodyMaterial);
    head.position.set(0, 0.42, 0.34);
    head.castShadow = true;
    group.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 5), beakMaterial);
    beak.position.set(0, 0.38, 0.53);
    beak.rotation.x = Math.PI / 2;
    group.add(beak);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), wingMaterial);
      wing.position.set(side * 0.22, 0.15, -0.015);
      wing.scale.set(0.46, 0.58, 1.08);
      wing.rotation.y = side * -0.2;
      group.add(wing);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyeMaterial);
      eye.position.set(side * 0.12, 0.45, 0.43);
      group.add(eye);
    }
    group.position.set(x, -0.02, z);
    group.scale.setScalar(size);
    group.rotation.y = facing;
    scene.add(group);
  }

  function addButterfly(x, z, height, color) {
    const group = new THREE.Group();
    const wingMaterial = new THREE.MeshStandardMaterial({ color: color, roughness: 0.64, side: THREE.DoubleSide });
    const bodyMaterial = standardMaterial("#6d5542", { roughness: 0.9 });
    const wingGeometry = new THREE.SphereGeometry(0.095, 10, 8);
    for (const side of [-1, 1]) {
      const upperWing = new THREE.Mesh(wingGeometry, wingMaterial);
      upperWing.position.set(side * 0.09, 0.02, 0);
      upperWing.scale.set(0.9, 1.25, 0.18);
      upperWing.rotation.z = side * -0.3;
      group.add(upperWing);
      const lowerWing = new THREE.Mesh(wingGeometry, wingMaterial);
      lowerWing.position.set(side * 0.075, -0.07, 0.012);
      lowerWing.scale.set(0.64, 0.8, 0.16);
      lowerWing.rotation.z = side * 0.32;
      group.add(lowerWing);
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.27, 6), bodyMaterial);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    group.position.set(x, height, z);
    group.rotation.y = Math.atan2(x, z) * 0.3;
    scene.add(group);
  }

  function addFloweringShrub(x, z, size, flowerColor) {
    const group = new THREE.Group();
    const shrubMaterial = standardMaterial("#70864b", { roughness: 0.96 });
    const bloomMaterial = standardMaterial(flowerColor, { roughness: 0.82 });
    const leafGeometry = new THREE.SphereGeometry(0.34, 10, 8);
    [[0, 0.34, 0, 1.28, 0.82, 1.05], [-0.29, 0.27, 0.05, 1.05, 0.76, 0.96], [0.29, 0.29, 0.02, 1.1, 0.78, 0.98], [-0.11, 0.39, -0.24, 1.04, 0.88, 1.0], [0.16, 0.37, 0.22, 1.02, 0.86, 0.94]].forEach(function(item) {
      const leaf = new THREE.Mesh(leafGeometry, shrubMaterial);
      leaf.position.set(item[0], item[1], item[2]);
      leaf.scale.set(item[3], item[4], item[5]);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      group.add(leaf);
    });
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.085, 9, 7), bloomMaterial);
      bloom.position.set(Math.cos(angle) * 0.39, 0.52 + (index % 2) * 0.1, Math.sin(angle) * 0.36);
      bloom.scale.set(1, 0.68, 0.82);
      bloom.castShadow = true;
      group.add(bloom);
    }
    group.position.set(x, meadowHeight(x, z), z);
    group.scale.setScalar(size);
    scene.add(group);
  }

  function addPondAndWildlife() {
    const pondX = 3.7;
    const pondZ = 8.4;
    const pondBase = new THREE.Mesh(new THREE.CircleGeometry(1.43, 48), standardMaterial("#9d927c", { roughness: 0.94 }));
    pondBase.rotation.x = -Math.PI / 2;
    pondBase.position.set(pondX, -0.115, pondZ);
    pondBase.scale.set(1.0, 0.82, 1);
    pondBase.receiveShadow = true;
    scene.add(pondBase);
    const pondWater = new THREE.Mesh(new THREE.CircleGeometry(1.28, 48), standardMaterial("#78b5bd", { roughness: 0.3, metalness: 0.08 }));
    pondWater.rotation.x = -Math.PI / 2;
    pondWater.position.set(pondX, -0.065, pondZ);
    pondWater.scale.set(1.0, 0.82, 1);
    pondWater.receiveShadow = true;
    scene.add(pondWater);

    const shoreMaterials = [standardMaterial("#aaa08e"), standardMaterial("#c5b99f"), stoneMaterial];
    for (let index = 0; index < 22; index += 1) {
      const angle = (index / 22) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + (index % 3) * 0.025, 0), shoreMaterials[index % shoreMaterials.length]);
      rock.position.set(pondX + Math.cos(angle) * (1.43 + Math.sin(index * 2.4) * 0.07), -0.02 + Math.sin(index * 2.2) * 0.035, pondZ + Math.sin(angle) * (0.98 + Math.cos(index * 1.7) * 0.08));
      rock.scale.set(1.25, 0.56, 0.88);
      rock.rotation.y = angle;
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
    }

    const lilyMaterial = standardMaterial("#7e9f59", { roughness: 0.72, side: THREE.DoubleSide });
    [[2.87, 8.02], [4.38, 8.75], [3.75, 7.52]].forEach(function(position, index) {
      const lily = new THREE.Mesh(new THREE.CircleGeometry(0.2 + (index % 2) * 0.03, 12, 0.2, Math.PI * 1.72), lilyMaterial);
      lily.rotation.x = -Math.PI / 2;
      lily.position.set(position[0], -0.035, position[1]);
      lily.scale.set(1.1, 0.72, 1);
      scene.add(lily);
    });

    const steppingStone = standardMaterial("#b4a389", { roughness: 0.95 });
    [[1.15, 7.28], [2.03, 7.69], [2.92, 8.08]].forEach(function(point, index) {
      const step = new THREE.Mesh(new THREE.DodecahedronGeometry(0.37 + (index % 2) * 0.06, 0), steppingStone);
      step.position.set(point[0], -0.075, point[1]);
      step.scale.set(1.15, 0.2, 0.82);
      step.rotation.y = index * 0.53;
      step.receiveShadow = true;
      scene.add(step);
    });

    addDuck(3.35, 8.28, 0.88, 0.2, "#edc86d");
    addDuck(4.1, 8.5, 0.69, -0.55, "#e9ad51");
    addRabbit(-4.85, 9.15, 0.88, "#e8dfce", Math.PI / 2);
    addRabbit(-3.57, 9.92, 0.7, "#c6ab8d", 0.45);
    addButterfly(-6.7, 8.45, 0.62, "#d88dad");
    addButterfly(6.9, 8.18, 0.78, "#b496c9");
    addButterfly(-2.55, 10.4, 0.72, "#e0ba65");
    addFloweringShrub(-7.05, 8.65, 1.0, "#d995a6");
    addFloweringShrub(7.0, 8.68, 1.04, "#e1bf6b");
    addFloweringShrub(-10.1, 3.8, 1.12, "#b89cca");
    addFloweringShrub(10.15, -3.8, 1.06, "#d995a6");
  }

  function addGardenTrail(points, width) {
    const curve = new THREE.CatmullRomCurve3(points.map(function(point) {
      return new THREE.Vector3(point[0], meadowHeight(point[0], point[1]) + 0.025, point[1]);
    }));
    const segments = 72;
    const vertices = [];
    const uvs = [];
    const indices = [];
    for (let index = 0; index <= segments; index += 1) {
      const t = index / segments;
      const center = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const sideX = -tangent.z;
      const sideZ = tangent.x;
      vertices.push(center.x - sideX * width / 2, center.y, center.z - sideZ * width / 2);
      vertices.push(center.x + sideX * width / 2, center.y, center.z + sideZ * width / 2);
      uvs.push(t * 12, 0, t * 12, 1);
      if (index < segments) {
        const start = index * 2;
        indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const trail = new THREE.Mesh(geometry, pathMaterial);
    trail.receiveShadow = true;
    scene.add(trail);
  }

  function addFlowerBed(x, z, width, depth, count, seed, colors) {
    let value = seed >>> 0;
    const random = function() {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
    const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 36), standardMaterial("#76894d", { roughness: 1 }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(x, meadowHeight(x, z) + 0.008, z);
    bed.scale.set(width / 2, depth / 2, 1);
    bed.receiveShadow = true;
    scene.add(bed);
    const pebble = standardMaterial("#b6a17d", { roughness: 0.98 });
    const edgeCount = Math.round(width * 2.7);
    for (let index = 0; index < edgeCount; index += 1) {
      const angle = index / edgeCount * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + random() * 0.06, 0), pebble);
      const stoneX = x + Math.cos(angle) * width * 0.5;
      const stoneZ = z + Math.sin(angle) * depth * 0.5;
      stone.position.set(stoneX, meadowHeight(stoneX, stoneZ) + 0.035, stoneZ);
      stone.scale.set(1.3, 0.5, 0.85);
      stone.rotation.y = angle;
      stone.castShadow = true;
      scene.add(stone);
    }
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.03, 0.48, 6), standardMaterial("#617e43"), count);
    const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), standardMaterial("#ffffff", { roughness: 0.84 }), count * 5);
    const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), standardMaterial("#e8c46d"), count);
    const palette = colors.map(function(color) { return new THREE.Color(color); });
    const object = new THREE.Object3D();
    let petalIndex = 0;
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random());
      const flowerX = x + Math.cos(angle) * radius * width * 0.38;
      const flowerZ = z + Math.sin(angle) * radius * depth * 0.38;
      const groundY = meadowHeight(flowerX, flowerZ);
      const size = 0.75 + random() * 0.7;
      object.position.set(flowerX, groundY + 0.24 * size, flowerZ);
      object.rotation.set(0, random() * Math.PI, 0);
      object.scale.setScalar(size);
      object.updateMatrix();
      stems.setMatrixAt(index, object.matrix);
      const color = palette[Math.floor(random() * palette.length)];
      for (let petal = 0; petal < 5; petal += 1) {
        const petalAngle = petal / 5 * Math.PI * 2;
        object.position.set(flowerX + Math.cos(petalAngle) * 0.1 * size, groundY + 0.45 * size, flowerZ + Math.sin(petalAngle) * 0.1 * size);
        object.rotation.set(0, -petalAngle, 0);
        object.scale.set(1.3 * size, 0.43 * size, 0.95 * size);
        object.updateMatrix();
        petals.setMatrixAt(petalIndex, object.matrix);
        petals.setColorAt(petalIndex, color);
        petalIndex += 1;
      }
      object.position.set(flowerX, groundY + 0.45 * size, flowerZ);
      object.rotation.set(0, 0, 0);
      object.scale.setScalar(size);
      object.updateMatrix();
      centers.setMatrixAt(index, object.matrix);
    }
    [stems, petals, centers].forEach(function(mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    });
    if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  }

  function addBench(x, z, rotation) {
    const group = new THREE.Group();
    const wood = standardMaterial("#805c40", { roughness: 0.93 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.45), wood);
    seat.position.y = 0.55;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.56, 0.12), wood);
    back.position.set(0, 0.95, -0.18);
    group.add(back);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.4), wood);
      leg.position.set(side * 0.62, 0.28, 0);
      group.add(leg);
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), wood);
      backLeg.position.set(side * 0.72, 0.72, -0.18);
      group.add(backLeg);
    }
    group.position.set(x, -0.16, z);
    group.rotation.y = rotation;
    group.traverse(function(item) { if (item.isMesh) item.castShadow = true; });
    scene.add(group);
  }

  function addFlowerArch(x, z, rotation) {
    const group = new THREE.Group();
    const wood = standardMaterial("#79553b", { roughness: 0.9 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.5, 8), wood);
      post.position.set(side * 1.2, 1.2, 0);
      post.castShadow = true;
      group.add(post);
    }
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.2, 2.4, 0), new THREE.Vector3(-1, 3.0, 0),
      new THREE.Vector3(0, 3.28, 0), new THREE.Vector3(1, 3.0, 0), new THREE.Vector3(1.2, 2.4, 0)
    ]);
    const top = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.1, 7, false), wood);
    top.castShadow = true;
    group.add(top);
    const leaf = standardMaterial("#70884d");
    const blossom = standardMaterial("#d995a6");
    for (let index = 0; index < 22; index += 1) {
      const point = curve.getPointAt(index / 21);
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), index % 4 === 0 ? blossom : leaf);
      bloom.position.set(point.x + Math.sin(index * 1.7) * 0.12, point.y + Math.cos(index * 2.1) * 0.12, (index % 2 ? 1 : -1) * 0.12);
      bloom.scale.set(1.2, 0.8, 0.8);
      group.add(bloom);
    }
    group.position.set(x, -0.12, z);
    group.rotation.y = rotation;
    scene.add(group);
  }

  function addGardenLantern(x, z) {
    const group = new THREE.Group();
    const wood = standardMaterial("#674b37", { roughness: 0.9 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.45, 8), wood);
    post.position.y = 0.68;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.34), standardMaterial("#f5d992", { emissive: "#d99445", emissiveIntensity: 0.26, roughness: 0.4, transparent: true, opacity: 0.86 }));
    glass.position.y = 1.48;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.22, 4), wood);
    cap.position.y = 1.78;
    cap.rotation.y = Math.PI / 4;
    group.add(post, glass, cap);
    group.position.set(x, -0.16, z);
    group.traverse(function(item) { if (item.isMesh) item.castShadow = true; });
    scene.add(group);
  }

  function addWindmill(x, z, scale) {
    const group = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 2.8, 8), standardMaterial("#e8d9bb"));
    wall.position.y = 1.35;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 8), standardMaterial("#8a6344"));
    roof.position.y = 3.05;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), standardMaterial("#d1ad6a"));
    hub.position.set(0, 2.55, 0.45);
    group.add(wall, roof, hub);
    for (let index = 0; index < 4; index += 1) {
      const blade = new THREE.Group();
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.5, 0.08), standardMaterial("#78563d"));
      spar.position.y = 0.76;
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.88, 0.035), standardMaterial(index % 2 ? "#efe1c5" : "#bd7882"));
      sail.position.set(0.12, 1.0, 0.03);
      blade.add(spar, sail);
      blade.position.set(0, 2.55, 0.53);
      blade.rotation.z = index * Math.PI / 2;
      group.add(blade);
    }
    group.position.set(x, -0.16, z);
    group.scale.setScalar(scale);
    group.traverse(function(item) { if (item.isMesh) item.castShadow = true; });
    scene.add(group);
  }

  function addSurroundingGardenLife() {
    addGardenTrail([[0, 10.8], [0.8, 13.5], [3.2, 16.2], [6.6, 18.3], [10.8, 19.5], [15.4, 22.6], [20.8, 24]], 2.15);
    addGardenTrail([[1.1, 14], [-2.6, 16.7], [-7.6, 17.4], [-12.5, 18.6], [-17.8, 22.1]], 1.8);
    addGardenTrail([[-10.8, 17.9], [-12.9, 14.2], [-15.6, 11.2], [-18.9, 9.1]], 1.3);
    addGardenTrail([[12.7, 20.6], [15.8, 17.5], [17.7, 13.2], [19.2, 9.1]], 1.3);

    addFlowerBed(-14.8, -0.5, 8.2, 5.7, 34, 1241, ["#f4e8d4", "#d996aa", "#d9bd75", "#b8a0c3"]);
    addFlowerBed(15.2, -1.1, 8.6, 6.0, 38, 2468, ["#f4e8d4", "#e3bd67", "#d98e92", "#9fae76"]);
    addFlowerBed(-15.6, 9.1, 7.0, 5.1, 30, 3857, ["#f4e8d4", "#b8a0c3", "#d996aa"]);
    addFlowerBed(15.4, 9.4, 7.5, 5.2, 32, 5921, ["#f4e8d4", "#e3bd67", "#d996aa"]);
    addFlowerBed(-11.7, 21.3, 8.5, 5.4, 40, 6634, ["#d996aa", "#e3bd67", "#b8a0c3", "#f4e8d4"]);
    addFlowerBed(12.2, 22.1, 8.8, 5.7, 42, 7927, ["#f4e8d4", "#d996aa", "#e3bd67", "#9fae76"]);
    addFlowerBed(-17.2, -11.6, 8.5, 5.4, 34, 8303, ["#f4e8d4", "#c7839d", "#d9bd75"]);
    addFlowerBed(16.9, -11.2, 8.0, 5.0, 34, 9171, ["#d996aa", "#e3bd67", "#b8a0c3"]);

    [
      [-21, -14, 1.55], [-17, -21, 1.7], [-8, -23, 1.42], [2, -25, 1.65], [13, -22, 1.58], [21, -15, 1.48],
      [-23, -4, 1.15], [23, -4, 1.25], [-22, 9, 1.2], [22, 10, 1.25], [-18, 19, 1.5], [19, 20, 1.55],
      [-5, 24, 1.3], [5, 25, 1.4], [-25, 19, 1.12], [25, 18, 1.14]
    ].forEach(function(tree) { addTree(tree[0], tree[1], tree[2]); });

    addBench(-16.2, 13.1, 0.48);
    addBench(16.6, 13.4, -0.55);
    addFlowerArch(-12.3, 17.7, -0.52);
    addFlowerArch(13.6, 20.2, 0.38);
    addWindmill(20.2, -1.4, 1.05);
    addWindmill(-20.1, -8.5, 0.88);
    addGardenLantern(-2, 14.6);
    addGardenLantern(4.7, 17.3);
    addGardenLantern(-7.8, 17.4);
    addGardenLantern(-15.2, 11.7);
    addGardenLantern(15.4, 16.2);
    addRabbit(-13.3, 12.8, 0.76, "#e8dfce", 0.82);
    addRabbit(13.9, 15.6, 0.68, "#c6ab8d", -0.62);
    addFloweringShrub(-20.4, 14.9, 1.15, "#d995a6");
    addFloweringShrub(19.6, 18.1, 1.1, "#e1bf6b");
    addFloweringShrub(-18.4, -17.2, 0.95, "#b89cca");
    addButterfly(-13.8, 1.3, 1.12, "#e0ba65");
    addButterfly(16.8, 2.5, 1.18, "#d88dad");
    addButterfly(-9.4, 21.8, 1.28, "#b496c9");
    addButterfly(9.2, 22.5, 1.25, "#e0ba65");
  }

  scene.add(makeGardenEmblem());
  addMeadowAccents();
  addPondAndWildlife();
  addSurroundingGardenLife();

  const decorationRoot = new THREE.Group();
  scene.add(decorationRoot);
  let decorationLevel = 1;

  function decorationBox(group, width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function makeSignpost() {
    const group = new THREE.Group();
    const boardCanvas = document.createElement("canvas");
    boardCanvas.width = 512;
    boardCanvas.height = 256;
    const context = boardCanvas.getContext("2d");
    context.fillStyle = "#73513a";
    context.fillRect(0, 0, 512, 256);
    context.strokeStyle = "#d8b978";
    context.lineWidth = 12;
    context.strokeRect(17, 17, 478, 222);
    context.fillStyle = "#fbefd2";
    context.font = "bold 76px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
  context.fillText("我的花園", 256, 134);
    const signTexture = new THREE.CanvasTexture(boardCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const boardMaterial = standardMaterial("#ffffff", { map: signTexture });
    decorationBox(group, 0.13, 1.1, 0.13, woodMaterial, -0.44, 0.54, 0);
    decorationBox(group, 0.13, 1.1, 0.13, woodMaterial, 0.44, 0.54, 0);
    decorationBox(group, 1.32, 0.66, 0.14, boardMaterial, 0, 1.1, 0);
    group.position.set(-7.7, 0, 6.1);
    return group;
  }

  function makeScarecrow() {
    const group = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 2.35, 8), woodMaterial);
    post.position.y = 1.12;
    post.castShadow = true;
    group.add(post);
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.48, 8), woodMaterial);
    arms.position.set(0, 1.75, 0);
    arms.rotation.z = Math.PI / 2;
    arms.castShadow = true;
    group.add(arms);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.32), clothMaterial);
    torso.position.set(0, 1.42, 0);
    torso.castShadow = true;
    group.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), strawMaterial);
    head.position.set(0, 2.02, 0);
    head.castShadow = true;
    group.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 8), woodMaterial);
    hat.position.set(0, 2.37, 0);
    hat.castShadow = true;
    group.add(hat);
    decorationBox(group, 0.42, 0.11, 0.54, strawMaterial, -0.2, 0.28, 0);
    decorationBox(group, 0.42, 0.11, 0.54, strawMaterial, 0.2, 0.28, 0);
    group.position.set(7.55, 0, 2.5);
    return group;
  }

  function makeBench() {
    const group = new THREE.Group();
    for (let index = 0; index < 3; index += 1) {
      decorationBox(group, 1.48, 0.11, 0.13, woodMaterial, 0, 0.57, -0.14 + index * 0.14);
    }
    for (const x of [-0.58, 0.58]) {
      decorationBox(group, 0.13, 0.52, 0.48, woodMaterial, x, 0.31, 0);
      decorationBox(group, 0.13, 0.72, 0.12, woodMaterial, x, 0.87, -0.19);
    }
    decorationBox(group, 1.45, 0.1, 0.12, woodMaterial, 0, 0.98, -0.21);
    decorationBox(group, 1.45, 0.1, 0.12, woodMaterial, 0, 0.78, -0.21);
    group.position.set(-7.65, 0, 2.65);
    group.rotation.y = Math.PI / 2;
    return group;
  }

  function makeFlowerArch() {
    const group = new THREE.Group();
    for (const x of [-1.08, 1.08]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 2.05, 8), woodMaterial);
      post.position.set(x, 1.02, 0);
      post.castShadow = true;
      group.add(post);
    }
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.08, 1.95, 0), new THREE.Vector3(-0.92, 2.4, 0),
      new THREE.Vector3(-0.48, 2.67, 0), new THREE.Vector3(0, 2.75, 0),
      new THREE.Vector3(0.48, 2.67, 0), new THREE.Vector3(0.92, 2.4, 0),
      new THREE.Vector3(1.08, 1.95, 0)
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 36, 0.085, 8, false), archGreenMaterial);
    arch.castShadow = true;
    group.add(arch);
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 8) * Math.PI;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), index % 2 ? flowerDecorationPink : flowerDecorationGold);
      flower.position.set(Math.cos(angle) * 0.96, 2.0 + Math.sin(angle) * 0.58, 0.02);
      flower.scale.set(1.25, 0.82, 0.78);
      group.add(flower);
    }
    group.position.set(0, 0, 6.35);
    return group;
  }

  const archGreenMaterial = standardMaterial("#435e37");
  const flowerDecorationPink = standardMaterial("#d987aa");
  const flowerDecorationGold = standardMaterial("#e5bd59");

  function makeWaterPump() {
    const group = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.42, 0.72, 16), woodMaterial);
    barrel.position.y = 0.36;
    barrel.castShadow = true;
    group.add(barrel);
    for (const y of [0.12, 0.62]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 24), stoneMaterial);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      group.add(band);
    }
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.74, 10), stoneMaterial);
    pump.position.set(0, 0.94, 0);
    pump.castShadow = true;
    group.add(pump);
    const spout = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16, Math.PI), stoneMaterial);
    spout.rotation.z = Math.PI / 2;
    spout.position.set(0, 1.22, 0.14);
    group.add(spout);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.71, 0);
    group.add(water);
    group.position.set(7.55, 0, -0.9);
    return group;
  }

  function makeBirdbath() {
    const group = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 0.28, 14), stoneMaterial);
    base.position.y = 0.14;
    group.add(base);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.72, 14), standardMaterial("#aaa094"));
    column.position.y = 0.62;
    column.castShadow = true;
    group.add(column);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.28, 0.18, 20), stoneMaterial);
    bowl.position.y = 1.08;
    bowl.castShadow = true;
    group.add(bowl);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.49, 24), waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.18;
    group.add(water);
    group.position.set(-7.55, 0, -2.0);
    return group;
  }

  function makeGreenhouse() {
    const group = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.35, 1.34), glassMaterial);
    walls.position.y = 0.68;
    walls.castShadow = true;
    group.add(walls);
    for (const x of [-0.87, 0.87]) {
      for (const z of [-0.68, 0.68]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.5, 0.085), woodMaterial);
        post.position.set(x, 0.73, z);
        post.castShadow = true;
        group.add(post);
      }
    }
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-1.0, 0);
    roofShape.lineTo(0, 0.66);
    roofShape.lineTo(1.0, 0);
    roofShape.lineTo(-1.0, 0);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 1.48, bevelEnabled: false }), glassMaterial);
    roof.position.set(0, 1.42, -0.74);
    roof.castShadow = true;
    group.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.05), standardMaterial("#78905a"));
    door.position.set(0, 0.46, 0.69);
    group.add(door);
    group.position.set(7.48, 0, -4.8);
    return group;
  }

  const decorationBuilders = [null, null, makeSignpost, makeScarecrow, makeBench, makeFlowerArch, makeWaterPump, makeBirdbath, makeGreenhouse];
  function updateFarmDecorations(level) {
    const nextLevel = Math.max(1, Math.min(8, Number(level) || 1));
    if (nextLevel === decorationLevel) return;
    while (decorationRoot.children.length) {
      const child = decorationRoot.children[0];
      decorationRoot.remove(child);
      child.traverse(function(node) {
        if (!node.isMesh) return;
        node.geometry.dispose();
      });
    }
    for (let levelIndex = 2; levelIndex <= nextLevel; levelIndex += 1) {
      const builder = decorationBuilders[levelIndex];
      if (builder) decorationRoot.add(builder());
    }
    decorationLevel = nextLevel;
  }

  for (let index = 0; index < FIELD_COLUMNS * FIELD_ROWS; index += 1) {
    const row = Math.floor(index / FIELD_COLUMNS);
    const column = index % FIELD_COLUMNS;
    const x = FIELD_ORIGIN_X + column * CELL_X;
    const z = rowZPositions[row];
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 10), standardMaterial("#835333"));
    mound.position.set(x, 0.43, z);
    mound.scale.set(1.08, 0.12, 0.7);
    mound.receiveShadow = true;
    scene.add(mound);
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 9), standardMaterial("#b27b4b"));
    center.position.set(x, 0.475, z);
    center.scale.set(1.1, 0.13, 0.76);
    scene.add(center);
    bedMeshes.push(mound, center);
  }

  const hitButtons = [];
  for (let index = 0; index < FIELD_COLUMNS * FIELD_ROWS; index += 1) {
    const row = Math.floor(index / FIELD_COLUMNS);
    const column = index % FIELD_COLUMNS;
    const button = document.createElement("button");
    button.className = "flower-plot-hit";
    button.type = "button";
    button.dataset.plotCell = String(index);
    button.innerHTML = '<span>' + String(index + 1).padStart(2, "0") + '</span>';
    button.setAttribute("aria-label", "第 " + (index + 1) + " 塊空土壤，點選花種並種植");
    hitLayer.appendChild(button);
    hitButtons.push({ button: button, x: FIELD_ORIGIN_X + column * CELL_X, z: rowZPositions[row] });
  }

  function clearPlants() {
    while (plantGroups.length) {
      const group = plantGroups.pop();
      scene.remove(group);
      const ownedMaterials = new Set();
      group.traverse(function(child) {
        if (child.isMesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach(function(material) { if (!sharedPlantMaterials.has(material)) ownedMaterials.add(material); });
          else if (!sharedPlantMaterials.has(child.material)) ownedMaterials.add(child.material);
        }
      });
      ownedMaterials.forEach(function(material) { material.dispose(); });
    }
  }

  function addPlant(index, flower, growth) {
    const row = Math.floor(index / FIELD_COLUMNS);
    const column = index % FIELD_COLUMNS;
    const x = FIELD_ORIGIN_X + column * CELL_X;
    const z = rowZPositions[row];
    const plant = new THREE.Group();
    const height = [0.26, 0.4, 0.56, 0.82][growth];
    const green = standardMaterial(growth < 2 ? "#79a24d" : "#638947", { roughness: 0.76 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.044, height, 7), green);
    stem.position.y = 0.44 + height / 2;
    stem.castShadow = true;
    plant.add(stem);
    const leafCount = growth === 0 ? 2 : growth === 1 ? 4 : 5;
    for (let leafIndex = 0; leafIndex < leafCount; leafIndex += 1) {
      const side = leafIndex % 2 ? 1 : -1;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), greenLeaf);
      leaf.position.set(side * (0.11 + (leafIndex % 3) * 0.025), 0.49 + height * (0.25 + leafIndex * 0.095), (leafIndex % 3 - 1) * 0.045);
      leaf.scale.set(1.4, 0.2, 0.54);
      leaf.rotation.z = side * -0.43;
      leaf.rotation.y = leafIndex * 1.17;
      leaf.castShadow = true;
      plant.add(leaf);
    }
    const headY = 0.44 + height;
    const flowerColor = standardMaterial(flower.flowerColor, { roughness: 0.67 });
    if (growth < 2) {
      const sprout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), greenLeaf);
      sprout.position.set(0, headY, 0);
      sprout.scale.set(0.85, 1.4, 0.82);
      plant.add(sprout);
    } else if (growth === 2) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), flowerColor);
      bud.position.set(0, headY + 0.02, 0);
      bud.scale.set(0.82, 1.25, 0.82);
      bud.castShadow = true;
      plant.add(bud);
    } else {
      const petals = 8;
      for (let petalIndex = 0; petalIndex < petals; petalIndex += 1) {
        const angle = (petalIndex / petals) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), flowerColor);
        petal.position.set(Math.cos(angle) * 0.105, headY, Math.sin(angle) * 0.105);
        petal.scale.set(1.2, 0.42, 0.74);
        petal.rotation.y = -angle;
        petal.castShadow = true;
        plant.add(petal);
      }
      const centerColor = standardMaterial("#e6b84d", { roughness: 0.8 });
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.073, 14, 9), centerColor);
      center.position.set(0, headY + 0.025, 0);
      center.castShadow = true;
      plant.add(center);
    }
    plant.position.set(x, 0, z);
    scene.add(plant);
    plantGroups.push(plant);
  }

  function updateHitPositions() {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    hitButtons.forEach(function(item) {
      const screen = new THREE.Vector3(item.x, 0.88, item.z).project(camera);
      const visible = screen.z > -1 && screen.z < 1;
      item.button.hidden = !visible;
      if (!visible) return;
      item.button.style.left = ((screen.x * 0.5 + 0.5) * rect.width) + "px";
      item.button.style.top = ((-screen.y * 0.5 + 0.5) * rect.height) + "px";
    });
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = width < 620 ? 44 : width < 880 ? 40 : 36;
    if (!userAdjustedCamera) cameraRadius = width < 620 ? 30 : width < 880 ? 26 : 24;
    camera.updateProjectionMatrix();
    updateCamera();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
    updateHitPositions();
  }

  function update(plot, destinations, transactionCount, farmLevel) {
    updateFarmDecorations(farmLevel);
    clearPlants();
    plot.forEach(function(cell, index) {
      if (!cell) return;
      const flower = destinations[cell.flowerIndex];
      if (!flower) return;
      const growth = Math.min(3, Math.max(0, cell.growthCredit + transactionCount - cell.plantedAtTransactionCount));
      addPlant(index, flower, growth);
    });
    hitButtons.forEach(function(item, index) {
      const cell = plot[index];
      const flower = cell && destinations[cell.flowerIndex];
      const stageNames = ["剛種下", "成長中", "花苞", "盛開"];
      const growth = flower ? Math.min(3, Math.max(0, cell.growthCredit + transactionCount - cell.plantedAtTransactionCount)) : -1;
      item.button.classList.toggle("is-planted", Boolean(flower));
      item.button.classList.toggle("is-ready-harvest", Boolean(flower && growth === 3));
      item.button.setAttribute("aria-label", flower
        ? "第 " + (index + 1) + " 塊土壤，已種「" + flower.flowerName + "」，" + stageNames[growth] + (growth === 3 ? "，可以收成" : "") + "，點選查看或更換花種"
        : "第 " + (index + 1) + " 塊空土壤，點選花種即可種下");
      item.button.title = flower ? flower.flowerName + " · " + stageNames[growth] : "空土壤 · 點此種花";
    });
    renderer.render(scene, camera);
    updateHitPositions();
  }

  let drag = null;
  container.addEventListener("pointerdown", function(event) {
    if (event.target.closest(".flower-plot-hit, .flower-field-controls")) return;
    drag = { x: event.clientX, y: event.clientY, moved: false };
    container.setPointerCapture(event.pointerId);
  });
  container.addEventListener("pointermove", function(event) {
    if (!drag) return;
    userAdjustedCamera = true;
    const deltaX = event.clientX - drag.x;
    const deltaY = event.clientY - drag.y;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 2) drag.moved = true;
    cameraYaw -= deltaX * 0.006;
    cameraElevation = Math.max(0.42, Math.min(1.17, cameraElevation + deltaY * 0.004));
    drag.x = event.clientX;
    drag.y = event.clientY;
    updateCamera();
    renderer.render(scene, camera);
    updateHitPositions();
  });
  container.addEventListener("pointerup", function() { drag = null; });
  container.addEventListener("pointercancel", function() { drag = null; });
  container.addEventListener("wheel", function(event) {
    event.preventDefault();
    userAdjustedCamera = true;
    cameraRadius = Math.max(20, Math.min(40, cameraRadius + Math.sign(event.deltaY) * 1.45));
    updateCamera();
    renderer.render(scene, camera);
    updateHitPositions();
  }, { passive: false });
  resetButton.addEventListener("click", function() {
    cameraYaw = 0.42;
    cameraElevation = 0.74;
    userAdjustedCamera = false;
    resize();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  return { update: update, render: resize };
}
