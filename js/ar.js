

import { loadGLTF } from "../libs/loader.js";

// ============================================
// 1. CONFIGURATION
// ============================================

const TARGET_FILE = "./assets/targets/sariputarget.mind";

const R2_BASE =
  "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/";

const SCENE_MODELS = {
  0: R2_BASE + "scene1.glb",
  1: R2_BASE + "scene2.glb",
  2: R2_BASE + "scene3.glb",
  3: R2_BASE + "scene4.glb",
  4: R2_BASE + "scene5.glb"
};

const MODEL_SCALE = 0.5;
const FADE_DURATION = 0.6;

// ============================================
// 2. HTML ELEMENTS
// ============================================

const container = document.querySelector("#ar-container");
const startButton = document.querySelector("#start-button");
const stopButton = document.querySelector("#stop-button");
const statusText = document.querySelector("#status");

// ============================================
// NARRATION LANGUAGE
// ============================================

const languageButtons = document.querySelectorAll(
  ".language-button"
);

let selectedLanguage = "bm";

const narrationAudio = new Audio();
narrationAudio.preload = "auto";

const AUDIO_BASE =
  "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/audio/";

function getNarrationURL(sceneNumber, language) {
  return (
    AUDIO_BASE +
    `scene${sceneNumber}-${language}.mp3`
  );
}

// Check that the required HTML elements exist.
if (!container || !startButton || !stopButton || !statusText) {
  throw new Error("AR HTML elements are missing.");
}

// ============================================
// 3. VARIABLES
// ============================================

let mindarThree = null;
let clock = null;
let isRunning = false;

let THREE = null;
let scene = null;
let renderer = null;

const anchors = [];
const detectedTargets = new Set();

// Cache downloaded models.
const modelCache = new Map();

// Store prepared 3D scenes.
const sceneStates = new Map();

let activeTarget = null;
let requestedTarget = null;

// ============================================
// 4. BUTTON EVENTS
// ============================================

startButton.addEventListener("click", startAR);
stopButton.addEventListener("click", stopAR);
languageButtons.forEach((button) => {

  button.addEventListener("click", () => {

    selectedLanguage = button.dataset.language;

    // Update selected button appearance.
    languageButtons.forEach((item) => {
      item.classList.toggle(
        "active",
        item.dataset.language === selectedLanguage
      );
    });

    console.log("Narration language:", selectedLanguage);

    // Restart narration for the currently displayed page.
    if (
      activeTarget !== null &&
      detectedTargets.has(activeTarget)
    ) {
      playNarration(activeTarget);
    }

  });

});

console.log("AR script loaded successfully!");

// ============================================
// 5. MODEL MATERIAL HELPERS
// ============================================

function prepareModelMaterials(model) {

  model.traverse((object) => {

    if (!object.isMesh || !object.material) return;

    // Clone materials so fading one scene does not
    // affect another scene.
    if (Array.isArray(object.material)) {

      object.material = object.material.map(
        material => material.clone()
      );

    } else {

      object.material = object.material.clone();

    }

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach((material) => {

      material.userData.originalOpacity =
        material.opacity;

      material.userData.originalTransparent =
        material.transparent;

      material.userData.originalDepthWrite =
        material.depthWrite;

    });

  });

}

// ============================================
// 6. CHANGE MODEL OPACITY
// ============================================

function setModelOpacity(model, opacity) {

  model.traverse((object) => {

    if (!object.isMesh || !object.material) return;

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach((material) => {

      const originalOpacity =
        material.userData.originalOpacity ?? 1;

      material.opacity = originalOpacity * opacity;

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

// ============================================
// 7. DOWNLOAD MODEL
// ============================================

function getModel(targetIndex) {

  if (!SCENE_MODELS[targetIndex]) {
    return Promise.reject(
      new Error("No model assigned to target " + targetIndex)
    );
  }

  if (!modelCache.has(targetIndex)) {

    const modelPromise = loadGLTF(
      SCENE_MODELS[targetIndex]
    );

    modelCache.set(targetIndex, modelPromise);

  }

  return modelCache.get(targetIndex);

}

// ============================================
// 8. PREPARE SCENE
// ============================================

async function prepareScene(targetIndex) {

  // Reuse an existing prepared scene.
  if (sceneStates.has(targetIndex)) {
    return sceneStates.get(targetIndex);
  }

  statusText.textContent =
    "Loading Scene " + (targetIndex + 1) + "...";

  const gltf = await getModel(targetIndex);

  const model = gltf.scene;

  model.scale.set(
    MODEL_SCALE,
    MODEL_SCALE,
    MODEL_SCALE
  );

  model.position.set(0, 0, 0);

  prepareModelMaterials(model);

  // Keep the model in a separate root.
  // This allows it to fade out even after
  // MindAR loses the original marker.
  const modelRoot = new THREE.Group();

  modelRoot.matrixAutoUpdate = false;
  modelRoot.add(model);

  // Prepare animation.
  let mixer = null;

  if (gltf.animations && gltf.animations.length > 0) {

    mixer = new THREE.AnimationMixer(model);

    gltf.animations.forEach((clip) => {

      mixer.clipAction(clip).play();

    });

    console.log(
      "Scene " + (targetIndex + 1) +
      " animations:",
      gltf.animations.length
    );

  }

  const state = {
    targetIndex,
    model,
    modelRoot,
    mixer,
    anchor: anchors[targetIndex],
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

// ============================================
// 9. START A FADE TRANSITION
// ============================================

function startFade(state, destinationOpacity) {

  state.fadeFrom = state.opacity;
  state.fadeTo = destinationOpacity;
  state.fadeElapsed = 0;
  state.fading = true;

}

// ============================================
// 10. UPDATE FADE TRANSITIONS
// ============================================

function updateFades(delta) {

  sceneStates.forEach((state) => {

    if (!state.fading) return;

    state.fadeElapsed += delta;

    const progress = Math.min(
      state.fadeElapsed / FADE_DURATION,
      1
    );

    // Smooth ease-in/ease-out transition.
    const easedProgress =
      progress * progress * (3 - 2 * progress);

    state.opacity =
      state.fadeFrom +
      (state.fadeTo - state.fadeFrom) * easedProgress;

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

// ============================================
// 10.1 NARRATION PLAYBACK
// ============================================

function playNarration(targetIndex) {

  const sceneNumber = targetIndex + 1;

  const audioURL = getNarrationURL(
    sceneNumber,
    selectedLanguage
  );

  // Stop previous narration.
  narrationAudio.pause();
  narrationAudio.currentTime = 0;

  // Load the selected language audio.
  narrationAudio.src = audioURL;
  narrationAudio.load();

  narrationAudio.play().catch((error) => {

    console.warn("Narration playback failed:", error);

    statusText.textContent =
      "Scene detected. Tap the screen if narration does not play.";

  });

}

function stopNarration() {

  narrationAudio.pause();
  narrationAudio.currentTime = 0;

}

// ============================================
// 11. SWITCH TO ANOTHER SCENE
// ============================================

async function switchScene(targetIndex) {

  if (requestedTarget === targetIndex &&
      activeTarget === targetIndex) {
    return;
  }

  requestedTarget = targetIndex;

  try {

    const newState = await prepareScene(targetIndex);

    // Another page may have been detected
    // while this model was downloading.
    if (
      requestedTarget !== targetIndex ||
      !detectedTargets.has(targetIndex)
    ) {
      return;
    }

    // Fade out the previous scene.
    if (activeTarget !== null) {

      const oldState = sceneStates.get(activeTarget);

      if (oldState && oldState !== newState) {

        oldState.followTarget = false;

        startFade(oldState, 0);

      }

    }

    // Attach the new model.
    if (!newState.attached) {

      scene.add(newState.modelRoot);

      newState.attached = true;

    }

    // Follow the new target's position.
    newState.followTarget = true;

    // Start the new scene transparent.
    newState.opacity = 0;

    setModelOpacity(newState.model, 0);

    startFade(newState, 1);

    activeTarget = targetIndex;

    // Play narration in the selected language.
    playNarration(targetIndex);

    statusText.textContent =
      "Displaying Scene " + (targetIndex + 1);

    console.log(
      "Switched to Scene " + (targetIndex + 1)
    );

  } catch (error) {

    console.error(
      "Scene loading error:",
      error
    );

    statusText.textContent =
      "Unable to load Scene " + (targetIndex + 1);

  }

}

// ============================================
// 12. HANDLE TARGET DETECTION
// ============================================

function handleTargetFound(targetIndex) {

  console.log(
    "Story page detected:",
    targetIndex + 1
  );

  // Re-inserting makes this the most recently detected page.
  detectedTargets.delete(targetIndex);
  detectedTargets.add(targetIndex);

  switchScene(targetIndex);

}

// ============================================
// 13. HANDLE TARGET LOST
// ============================================

function handleTargetLost(targetIndex) {

  console.log(
    "Story page lost:",
    targetIndex + 1
  );

  detectedTargets.delete(targetIndex);

  // Only change scenes if the lost page
  // is currently being displayed.
  if (activeTarget !== targetIndex) return;

  const remainingTargets = Array.from(detectedTargets);

  if (remainingTargets.length > 0) {

    const latestTarget =
      remainingTargets[remainingTargets.length - 1];

    switchScene(latestTarget);

  } else {

    requestedTarget = null;

    const oldState = sceneStates.get(targetIndex);

    if (oldState) {

      oldState.followTarget = false;

      startFade(oldState, 0);

    }

    stopNarration();
    activeTarget = null;

    statusText.textContent =
      "Point your camera at a story page.";

  }

}

// ============================================
// 14. START AR
// ============================================

async function startAR() {

  if (isRunning || mindarThree) return;

  startButton.disabled = true;
  stopButton.style.display = "none";

  statusText.textContent = "Preparing AR experience...";

  try {

    // Check MindAR.
    if (!window.MINDAR || !window.MINDAR.IMAGE) {
      throw new Error("MindAR library is missing.");
    }

    THREE = window.MINDAR.IMAGE.THREE;

    // Reset previous session data.
    anchors.length = 0;
    detectedTargets.clear();
    sceneStates.clear();
    modelCache.clear();

    activeTarget = null;
    requestedTarget = null;

    // Create MindAR.
    mindarThree = new window.MINDAR.IMAGE.MindARThree({
      container: container,
      imageTargetSrc: TARGET_FILE,
      maxTrack: 5
    });

    renderer = mindarThree.renderer;
    scene = mindarThree.scene;

    // Lighting.
    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      2
    );

    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(
      0xffffff,
      2
    );

    directionalLight.position.set(1, 2, 3);
    scene.add(directionalLight);

    // Create five anchors.
    for (let i = 0; i < 5; i++) {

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

    await mindarThree.start();

    isRunning = true;

    startButton.style.display = "none";
    stopButton.style.display = "inline-block";

    statusText.textContent =
      "Camera ready. Point at any story page.";

    // Render loop.
    renderer.setAnimationLoop(() => {

      const delta = Math.min(
        clock.getDelta(),
        0.05
      );

      // Update target-following model positions.
      scene.updateMatrixWorld(true);

      sceneStates.forEach((state) => {

        if (
          state.followTarget &&
          detectedTargets.has(state.targetIndex)
        ) {

          state.anchor.group.updateWorldMatrix(true, false);

          state.modelRoot.matrix.copy(
            state.anchor.group.matrixWorld
          );

          state.modelRoot.matrixWorldNeedsUpdate = true;

        }

        // Keep animations running for visible/fading models.
        if (
          state.mixer &&
          (state.attached || state.fading)
        ) {

          state.mixer.update(delta);

        }

      });

      updateFades(delta);

      renderer.render(scene, mindarThree.camera);

    });

  } catch (error) {

    console.error("AR ERROR:", error);

    statusText.textContent =
      "Error: " + error.message;

    startButton.disabled = false;
    startButton.style.display = "inline-block";
    stopButton.style.display = "none";

    if (mindarThree) {

      try {

        mindarThree.renderer.setAnimationLoop(null);
        await mindarThree.stop();

      } catch (stopError) {

        console.error(
          "AR cleanup error:",
          stopError
        );

      }

      mindarThree = null;

    }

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

  }

}

// ============================================
// 15. STOP AR
// ============================================

stopNarration();
async function stopAR() {

  statusText.textContent = "Stopping AR...";

  if (mindarThree) {

    try {

      mindarThree.renderer.setAnimationLoop(null);
      await mindarThree.stop();

    } catch (error) {

      console.error("AR stop error:", error);

    }

    mindarThree = null;

  }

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
