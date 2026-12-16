import { GLTFLoader } from "./three.js-r132/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./three.js-r132/examples/jsm/loaders/DRACOLoader.js";

const draco = new DRACOLoader();
// Google's hosted decoder, so you don't need to copy the wasm files yourself.
draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.4.1/");
draco.preload(); // start fetching the decoder before the first model is requested

const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

export function loadGLTF(path) {
  return loader.loadAsync(path);
}

// ======================================================
// 1. CONFIGURATION
// ======================================================

const TARGET_FILE = "./assets/targets/sariputarget.mind";

const MODEL_BASE =
  "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/";

const AUDIO_BASE =
  "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/audio/";

const SCENE_MODELS = {
  0: `${MODEL_BASE}scene1.glb`,
  1: `${MODEL_BASE}scene2.glb`,
  2: `${MODEL_BASE}scene3.glb`,
  3: `${MODEL_BASE}scene4.glb`,
  4: `${MODEL_BASE}scene5.glb`,
  5: `${MODEL_BASE}scene6.glb`,
  6: `${MODEL_BASE}scene7.glb`,
  7: `${MODEL_BASE}scene8.glb`,
  8: `${MODEL_BASE}scene9.glb`,
  9: `${MODEL_BASE}scene10.glb`,
  10: `${MODEL_BASE}scene11.glb`,
  11: `${MODEL_BASE}scene12.glb`
};

const TARGET_COUNT = 12;
const MODEL_SCALE = 0.095;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_SENSITIVITY = 0.003;
const ROTATION_SENSITIVITY = 0.008;
const MIN_TILT = -1.2;
const MAX_TILT = 1.2;
const FADE_DURATION = 0.6;

// If the model is upside down, change this to -Math.PI / 2.
// If the model is already upright, change it to 0.
const INITIAL_MODEL_TILT = Math.PI / 2;

// ======================================================
// 2. HTML ELEMENTS
// ======================================================

const container = document.querySelector("#ar-container");
const startButton = document.querySelector("#start-button");
const stopButton = document.querySelector("#stop-button");
const statusText = document.querySelector("#status");

const languageButtons =
  document.querySelectorAll(".language-button");

if (!container || !startButton || !stopButton || !statusText) {
  throw new Error(
    "AR HTML elements are missing. Check the required element IDs."
  );
}

// ======================================================
// 3. VARIABLES
// ======================================================

let THREE = null;
let mindarThree = null;
let renderer = null;
let scene = null;
let clock = null;

let isRunning = false;
let activeTarget = null;
let requestedTarget = null;
let selectedLanguage = "bm";

const anchors = [];
const detectedTargets = new Set();
const modelCache = new Map();
const sceneStates = new Map();

const narrationAudio = new Audio();
narrationAudio.preload = "auto";
let narrationNeedsTap = false;

// Touch and mouse controls
const activePointers = new Map();
let previousPinchDistance = null;
let ignoreNextPointerMove = false;

// ======================================================
// 4. NARRATION
// ======================================================


function narrationURL(sceneNumber, language) {
  const formattedScene = String(sceneNumber).padStart(2, "0");

  return `${AUDIO_BASE}scene${formattedScene}-${language}.mp3`;
}


function playNarration(targetIndex) {

  narrationAudio.pause();
  narrationAudio.currentTime = 0;

  narrationAudio.src = narrationURL(
    targetIndex + 1,
    selectedLanguage
  );

  narrationAudio.volume =
    selectedLanguage === "dusun" ? 1.0 : 0.8;

  narrationAudio.load();

  narrationAudio.play()
    .then(() => {
      narrationNeedsTap = false;
      console.log("Narration playing:", narrationAudio.src);
    })
    .catch((error) => {
      narrationNeedsTap = true;

      console.warn("Narration requires user interaction:", error);

      statusText.textContent =
        "Scene detected. Tap the screen once to play narration.";
    });
}


function stopNarration() {
  narrationAudio.pause();
  narrationAudio.currentTime = 0;
  narrationNeedsTap = false;
}

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const language = button.dataset.language;

    if (!language) return;

    selectedLanguage = language;

    languageButtons.forEach((item) => {
      item.classList.toggle(
        "active",
        item.dataset.language === selectedLanguage
      );
    });

    if (
      activeTarget !== null &&
      detectedTargets.has(activeTarget)
    ) {
      playNarration(activeTarget);
    }
  });
});

// ======================================================
// 5. MATERIAL HELPERS
// ======================================================

function prepareModelMaterials(model) {
  model.traverse((object) => {
    if (!object.isMesh || !object.material) return;

    object.material = Array.isArray(object.material)
      ? object.material.map((material) => material.clone())
      : object.material.clone();

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach((material) => {
      material.userData.originalOpacity = material.opacity;
      material.userData.originalTransparent = material.transparent;
      material.userData.originalDepthWrite = material.depthWrite;
    });
  });
}

function setModelOpacity(model, opacity) {
  model.traverse((object) => {
    if (!object.isMesh || !object.material) return;

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach((material) => {
      material.opacity =
        (material.userData.originalOpacity ?? 1) * opacity;

      if (opacity < 1) {
        material.transparent = true;
        material.depthWrite = false;
      } else {
        material.transparent =
          material.userData.originalTransparent ?? false;

        material.depthWrite =
          material.userData.originalDepthWrite ?? true;
      }

      material.needsUpdate = true;
    });
  });
}

// ======================================================
// 6. MODEL LOADING
// ======================================================

function getModel(targetIndex) {

  const modelURL = SCENE_MODELS[targetIndex];

  if (!modelURL) {
    return Promise.reject(
      new Error(
        `No model assigned to Scene ${targetIndex + 1}`
      )
    );
  }

  if (!modelCache.has(targetIndex)) {

    console.log(
      `Loading Scene ${targetIndex + 1}:`,
      modelURL
    );

    const promise = loadGLTF(modelURL)
      .then((gltf) => {

        if (!gltf || !gltf.scene) {
          throw new Error(
            `Scene ${targetIndex + 1} contains no valid 3D model.`
          );
        }

        console.log(
          `Scene ${targetIndex + 1} loaded successfully.`
        );

        return gltf;

      })
      .catch((error) => {

        console.error(
          `Failed to load Scene ${targetIndex + 1}:`,
          error
        );

        modelCache.delete(targetIndex);

        throw error;
      });

    modelCache.set(targetIndex, promise);
  }

  return modelCache.get(targetIndex);
}


// ======================================================
// 7. RESET CONTROLS
// ======================================================

function clearPointerState() {
  activePointers.clear();
  previousPinchDistance = null;
  ignoreNextPointerMove = false;
}

function resetModelControls(state) {
  state.controlGroup.rotation.set(0, 0, 0);
  state.zoom = 1;

  state.controlGroup.scale.setScalar(MODEL_SCALE);

  clearPointerState();
}

// ======================================================
// 8. PREPARE SCENE
// ======================================================

async function prepareScene(targetIndex) {
  if (sceneStates.has(targetIndex)) {
    return sceneStates.get(targetIndex);
  }

  statusText.textContent =
    `Loading Scene ${targetIndex + 1}...`;

  const gltf = await getModel(targetIndex);
  const model = gltf.scene;

  model.position.set(0, 0, 0);
  model.scale.set(1, 1, 1);

  prepareModelMaterials(model);

  // This root follows the marker.
  // Do not rotate or scale this group.

  const modelRoot = new THREE.Group();
  modelRoot.matrixAutoUpdate = false;

  // Initial model orientation

  const orientationGroup = new THREE.Group();

  orientationGroup.rotation.x =
    INITIAL_MODEL_TILT;

  modelRoot.add(orientationGroup);

  // User rotation, tilt and zoom

  const controlGroup = new THREE.Group();

  controlGroup.scale.setScalar(MODEL_SCALE);

  orientationGroup.add(controlGroup);
  controlGroup.add(model);

  // Animation

  let mixer = null;

  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);

    gltf.animations.forEach((clip) => {
      mixer.clipAction(clip).play();
    });

    console.log(
      `Scene ${targetIndex + 1}: ${gltf.animations.length} animations loaded.`
    );
  }

  const state = {
    targetIndex,
    model,
    modelRoot,
    controlGroup,
    mixer,
    anchor: anchors[targetIndex],

    zoom: 1,

    opacity: 1,
    fadeFrom: 1,
    fadeTo: 1,
    fadeElapsed: 0,

    fading: false,
    attached: false,
    followTarget: false
  };

  sceneStates.set(targetIndex, state);

  return state;
}

// ======================================================
// 9. FADE TRANSITIONS
// ======================================================

function startFade(state, destinationOpacity) {
  state.fadeFrom = state.opacity;
  state.fadeTo = destinationOpacity;
  state.fadeElapsed = 0;
  state.fading = true;
}

function updateFades(delta) {
  sceneStates.forEach((state) => {
    if (!state.fading) return;

    state.fadeElapsed += delta;

    const progress = Math.min(
      state.fadeElapsed / FADE_DURATION,
      1
    );

    const eased =
      progress * progress * (3 - 2 * progress);

    state.opacity =
      state.fadeFrom +
      (state.fadeTo - state.fadeFrom) * eased;

    setModelOpacity(state.model, state.opacity);

    if (progress >= 1) {
      state.fading = false;
      state.opacity = state.fadeTo;

      if (state.fadeTo === 0) {
        scene.remove(state.modelRoot);
        state.attached = false;
      } else {
        setModelOpacity(state.model, 1);
      }
    }
  });
}

// ======================================================
// 10. SWITCH SCENES
// ======================================================

async function switchScene(targetIndex) {
  if (activeTarget === targetIndex) return;
  if (requestedTarget === targetIndex) return;

  requestedTarget = targetIndex;

  try {
    const nextState = await prepareScene(targetIndex);

    // Check whether the marker is still visible.

    if (
      !isRunning ||
      requestedTarget !== targetIndex ||
      !detectedTargets.has(targetIndex)
    ) {
      return;
    }

    // Fade out previous scene.

    if (
      activeTarget !== null &&
      activeTarget !== targetIndex
    ) {
      const previousState =
        sceneStates.get(activeTarget);

      if (previousState) {
        previousState.followTarget = false;
        startFade(previousState, 0);
      }
    }

    // Attach new model.

    if (!nextState.attached) {
      scene.add(nextState.modelRoot);
      nextState.attached = true;
    }

    // Reset rotation and zoom.

    resetModelControls(nextState);

    nextState.followTarget = true;
    nextState.opacity = 0;

    setModelOpacity(nextState.model, 0);
    startFade(nextState, 1);

    activeTarget = targetIndex;
    requestedTarget = null;

    playNarration(targetIndex);

    statusText.textContent =
      `Displaying Scene ${targetIndex + 1}`;

    console.log(
      `Switched to Scene ${targetIndex + 1}.`
    );

  } catch (error) {
    console.error("Scene loading error:", error);

    if (requestedTarget === targetIndex) {
      requestedTarget = null;
    }

    statusText.textContent =
      `Unable to load Scene ${targetIndex + 1}. Check the model URL and connection.`;
  }
}

// ======================================================
// 11. TARGET DETECTION
// ======================================================


function handleTargetFound(targetIndex) {
  const sceneNumber = targetIndex + 1;
  const modelURL = SCENE_MODELS[targetIndex];

  console.log("--------------------------------");
  console.log("TARGET DETECTED");
  console.log("Target Index:", targetIndex);
  console.log("Expected Story Scene:", sceneNumber);
  console.log("Assigned Model:", modelURL);
  console.log("--------------------------------");

  if (!isRunning) {
    console.warn("AR is not running.");
    return;
  }

  if (!modelURL) {
    console.error("No model assigned to this target.");
    return;
  }

  if (detectedTargets.has(targetIndex)) return;

  detectedTargets.add(targetIndex);

  if (
    activeTarget === targetIndex ||
    requestedTarget === targetIndex
  ) {
    return;
  }

  switchScene(targetIndex);
}

function handleTargetLost(targetIndex) {
  detectedTargets.delete(targetIndex);

  console.log(
    `Story page lost: ${targetIndex + 1}`
  );

  if (
    activeTarget !== targetIndex &&
    requestedTarget !== targetIndex
  ) {
    return;
  }

  if (requestedTarget === targetIndex) {
    requestedTarget = null;
  }

  const previousState =
    sceneStates.get(targetIndex);

  if (previousState) {
    previousState.followTarget = false;
    startFade(previousState, 0);
  }

  if (activeTarget === targetIndex) {
    activeTarget = null;
  }

  stopNarration();
  clearPointerState();

  statusText.textContent =
    "Point your camera at a story page.";
}

// ======================================================
// 12. TOUCH AND MOUSE CONTROLS
// ======================================================

function pointerDistance(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

function getActiveState() {
  if (activeTarget === null) return null;

  return sceneStates.get(activeTarget) ?? null;
}

// Finger / mouse pressed

function onPointerDown(event) {
  if (!isRunning || activeTarget === null) return;

  event.preventDefault();
  // Retry narration after a direct user tap.
  if (narrationNeedsTap && activeTarget !== null) {
    playNarration(activeTarget);
  }

  try {
    container.setPointerCapture(event.pointerId);
  } catch (_) {
    // Continue without pointer capture.
  }

  activePointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY
  });

  if (activePointers.size === 2) {
    const [a, b] =
      Array.from(activePointers.values());

    previousPinchDistance =
      pointerDistance(a, b);
  }
}

// Finger / mouse movement

function onPointerMove(event) {
  if (!activePointers.has(event.pointerId)) return;

  event.preventDefault();

  const previous =
    activePointers.get(event.pointerId);

  const current = {
    x: event.clientX,
    y: event.clientY
  };

  const state = getActiveState();

  if (!state) return;

  // One finger: rotate and tilt.

  if (activePointers.size === 1) {
    if (ignoreNextPointerMove) {
      activePointers.set(event.pointerId, current);
      ignoreNextPointerMove = false;
      return;
    }

    const deltaX = current.x - previous.x;
    const deltaY = current.y - previous.y;

    state.controlGroup.rotation.y -=
      deltaX * ROTATION_SENSITIVITY;

    state.controlGroup.rotation.x =
      THREE.MathUtils.clamp(
        state.controlGroup.rotation.x +
          deltaY * ROTATION_SENSITIVITY,
        MIN_TILT,
        MAX_TILT
      );
  }

  // Two fingers: pinch to zoom.

  else if (activePointers.size === 2) {
    activePointers.set(event.pointerId, current);

    const [a, b] =
      Array.from(activePointers.values());

    const distance = pointerDistance(a, b);

    if (
      previousPinchDistance !== null &&
      previousPinchDistance > 0
    ) {
      const change =
        distance - previousPinchDistance;

      state.zoom = THREE.MathUtils.clamp(
        state.zoom + change * ZOOM_SENSITIVITY,
        MIN_ZOOM,
        MAX_ZOOM
      );

      state.controlGroup.scale.setScalar(
        MODEL_SCALE * state.zoom
      );
    }

    previousPinchDistance = distance;
    return;
  }

  activePointers.set(event.pointerId, current);
}

// Finger / mouse released

function onPointerEnd(event) {
  activePointers.delete(event.pointerId);

  previousPinchDistance = null;

  // Prevent a sudden jump when returning from
  // two-finger zoom to one-finger rotation.

  if (activePointers.size === 1) {
    ignoreNextPointerMove = true;
  }
}

container.addEventListener(
  "pointerdown",
  onPointerDown,
  { passive: false }
);

container.addEventListener(
  "pointermove",
  onPointerMove,
  { passive: false }
);

container.addEventListener(
  "pointerup",
  onPointerEnd
);

container.addEventListener(
  "pointercancel",
  onPointerEnd
);

container.addEventListener(
  "lostpointercapture",
  onPointerEnd
);

// ======================================================
// 13. START AR
// ======================================================

async function startAR() {
  if (isRunning || mindarThree) return;

  startButton.disabled = true;
  stopButton.style.display = "none";

  statusText.textContent =
    "Preparing AR experience...";

  try {
    if (!window.MINDAR || !window.MINDAR.IMAGE) {
      throw new Error(
        "MindAR library is missing. Check the MindAR script in ar.html."
      );
    }

    THREE = window.MINDAR.IMAGE.THREE;

    anchors.length = 0;
    detectedTargets.clear();
    sceneStates.clear();
    modelCache.clear();

    activeTarget = null;
    requestedTarget = null;

    clearPointerState();

    mindarThree =
      new window.MINDAR.IMAGE.MindARThree({
        container: container,
        imageTargetSrc: TARGET_FILE,
        maxTrack: 1
      });

    renderer = mindarThree.renderer;
    scene = mindarThree.scene;

    // Lighting

    const ambientLight =
      new THREE.AmbientLight(0xffffff, 2);

    scene.add(ambientLight);

    const directionalLight =
      new THREE.DirectionalLight(0xffffff, 2);

    directionalLight.position.set(1, 2, 3);

    scene.add(directionalLight);

    // Twelve story-page anchors
    
    for (let i = 0; i < TARGET_COUNT; i++) {
      const anchor = mindarThree.addAnchor(i);
    
      anchor.onTargetFound = () => {
        handleTargetFound(i);
      };
    
      anchor.onTargetLost = () => {
        handleTargetLost(i);
      };
    
      anchors.push(anchor);
    }
    
    clock = new THREE.Clock();

   statusText.textContent = "Opening camera...";

    // Set this before starting the camera so target callbacks
    // are not ignored during startup.
    isRunning = true;
    
    await mindarThree.start();
    
    startButton.style.display = "none";
    stopButton.style.display = "inline-block";
    
    statusText.textContent =
      "Camera ready. Point at a story page.";

    // Render loop

    renderer.setAnimationLoop(() => {
      const delta = Math.min(
        clock.getDelta(),
        0.05
      );

      scene.updateMatrixWorld(true);

      sceneStates.forEach((state) => {
        // Keep model attached to its marker.

        if (
          state.followTarget &&
          detectedTargets.has(state.targetIndex)
        ) {
          state.anchor.group.updateWorldMatrix(
            true,
            false
          );

          state.modelRoot.matrix.copy(
            state.anchor.group.matrixWorld
          );

          state.modelRoot.matrixWorldNeedsUpdate = true;
        }

        // Keep animations running.

        if (
          state.mixer &&
          (state.attached || state.fading)
        ) {
          state.mixer.update(delta);
        }
      });

      updateFades(delta);

      renderer.render(
        scene,
        mindarThree.camera
      );
    });

  } catch (error) {
    console.error("AR ERROR:", error);

    statusText.textContent =
      `Error: ${error.message}`;

    if (mindarThree) {
      try {
        mindarThree.renderer.setAnimationLoop(null);
        await mindarThree.stop();
      } catch (cleanupError) {
        console.error(
          "AR cleanup error:",
          cleanupError
        );
      }
    }

    mindarThree = null;
    isRunning = false;

    renderer = null;
    scene = null;
    clock = null;

    anchors.length = 0;
    detectedTargets.clear();
    sceneStates.clear();
    modelCache.clear();

    activeTarget = null;
    requestedTarget = null;

    clearPointerState();

    startButton.disabled = false;
    startButton.style.display = "inline-block";
    stopButton.style.display = "none";
  }
}

// ======================================================
// 14. STOP AR
// ======================================================

async function stopAR() {
  statusText.textContent = "Stopping AR...";

  stopNarration();
  clearPointerState();

  if (mindarThree) {
    try {
      mindarThree.renderer.setAnimationLoop(null);
      await mindarThree.stop();
    } catch (error) {
      console.error("AR stop error:", error);
    }
  }

  mindarThree = null;
  isRunning = false;

  anchors.length = 0;
  detectedTargets.clear();
  sceneStates.clear();
  modelCache.clear();

  activeTarget = null;
  requestedTarget = null;

  renderer = null;
  scene = null;
  clock = null;

  startButton.disabled = false;
  startButton.style.display = "inline-block";
  stopButton.style.display = "none";

  statusText.textContent =
    "AR stopped. You can start again.";

  console.log("AR stopped.");
}

// ======================================================
// 15. BUTTON EVENTS
// ======================================================

startButton.addEventListener("click", startAR);
stopButton.addEventListener("click", stopAR);

console.log("Puteri Saripu AR script loaded successfully.");
