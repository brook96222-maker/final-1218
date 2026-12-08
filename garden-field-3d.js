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
  container.innerHTML = '<canvas class="flower-field-canvas" aria-hidden="true"></canvas><div class="flower-field-hit-layer" aria-label="花田種植位置"></div><div class="flower-field-controls"><span>拖曳農地旋轉視角 · 滾輪縮放</span><button class="flower-field-reset" type="button" aria-label="重設農地視角">重設視角</button></div>';
  const canvas = container.querySelector("canvas");
  const hitLayer = container.querySelector(".flower-field-hit-layer");
  const resetButton = container.querySelector(".flower-field-reset");
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color("#dcecf0");
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor, 27, 58);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  let cameraYaw = 0.42;
  let cameraElevation = 0.74;
  let cameraRadius = 28;
  const target = new THREE.Vector3(0, 0.1, 0);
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
      return '<button class="flower-plot-hit" type="button" data-plot-cell="' + index + '" aria-label="第 ' + (index + 1) + ' 塊土壤，點擊選擇花種"><span>' + String(index + 1).padStart(2, "0") + '</span></button>';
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

  const grassTexture = makeTexture("#637d43", ["#8d9b59", "#425e34", "#a09d5f", "#74814b"], 31, 6, 5);
  const soilTexture = makeTexture("#71452c", ["#a5754b", "#533722", "#bd9061", "#815431"], 817, 2.4, 1);
  const pathTexture = makeTexture("#b89a72", ["#d3b88c", "#957858", "#e2c99f", "#aa8965"], 419, 2, 1);
  const woodTexture = makeTexture("#76503a", ["#a1754f", "#593b2d", "#c08a5a"], 76, 2, 3);
  const grassMaterial = standardMaterial("#ffffff", { map: grassTexture });
  const soilMaterial = standardMaterial("#ffffff", { map: soilTexture });
  const pathMaterial = standardMaterial("#ffffff", { map: pathTexture });
  const woodMaterial = standardMaterial("#ffffff", { map: woodTexture });
  const greenLeaf = standardMaterial("#79994c");
  const foliageMaterials = [standardMaterial("#526f3b"), standardMaterial("#6e8848"), standardMaterial("#435f35"), standardMaterial("#849852")];
  const bedMeshes = [];
  const plantGroups = [];
  const sharedPlantMaterials = new Set([greenLeaf]);
  const groundGeometry = new THREE.PlaneGeometry(33, 29, 48, 42);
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
    button.setAttribute("aria-label", "第 " + (index + 1) + " 塊空土壤，點擊選擇花種並種植");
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
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
    updateHitPositions();
  }

  function update(plot, destinations, transactionCount) {
    clearPlants();
    plot.forEach(function(cell, index) {
      if (!cell) return;
      const flower = destinations[cell.flowerIndex];
      if (!flower) return;
      const growth = Math.min(3, Math.max(0, transactionCount - cell.plantedAtCount));
      addPlant(index, flower, growth);
    });
    hitButtons.forEach(function(item, index) {
      const cell = plot[index];
      const flower = cell && destinations[cell.flowerIndex];
      const stageNames = ["剛種下", "成長中", "花苞", "盛開"];
      const growth = flower ? Math.min(3, Math.max(0, transactionCount - cell.plantedAtCount)) : -1;
      item.button.classList.toggle("is-planted", Boolean(flower));
      item.button.setAttribute("aria-label", flower
        ? "第 " + (index + 1) + " 塊土壤，已種「" + flower.flowerName + "」，" + stageNames[growth] + "，點擊查看或更換花種"
        : "第 " + (index + 1) + " 塊空土壤，點擊挑選花種並立即種植");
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
    cameraRadius = Math.max(20, Math.min(37, cameraRadius + Math.sign(event.deltaY) * 1.45));
    updateCamera();
    renderer.render(scene, camera);
    updateHitPositions();
  }, { passive: false });
  resetButton.addEventListener("click", function() {
    cameraYaw = 0.42;
    cameraElevation = 0.74;
    cameraRadius = 28;
    updateCamera();
    resize();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  return { update: update, render: resize };
}
