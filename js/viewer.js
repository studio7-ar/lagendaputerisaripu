
// =========================================
// THE LEGEND OF PUTERI SARIPU
// INDIVIDUAL 3D SCENE VIEWER
// =========================================

// =========================================
// HTML ELEMENTS
// =========================================

const modelViewer = document.getElementById("sceneModel");
const modelMessage = document.getElementById("modelMessage");
const messageTitle = document.getElementById("messageTitle");
const messageText = document.getElementById("messageText");

const sceneTitle = document.getElementById("sceneTitle");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const sceneBadge = document.getElementById("sceneBadge");

const languageSelect = document.getElementById("languageSelect");

const rotateButton = document.getElementById("rotateButton");
const animationButton = document.getElementById("animationButton");
const resetButton = document.getElementById("resetButton");
const fullscreenButton = document.getElementById("fullscreenButton");

const previousScene = document.getElementById("previousScene");
const nextScene = document.getElementById("nextScene");

// Narration controls
const narrationLanguage = document.getElementById("narrationLanguage");
const playNarrationButton = document.getElementById("playNarration");
const pauseNarrationButton = document.getElementById("pauseNarration");
const stopNarrationButton = document.getElementById("stopNarration");


// =========================================
// SCENE SETTINGS
// =========================================

const params = new URLSearchParams(window.location.search);

const sceneNumber = Math.min(
  12,
  Math.max(1, parseInt(params.get("scene"), 10) || 1)
);

const language = params.get("lang") || "en";

const sceneLabel = String(sceneNumber).padStart(2, "0");

const SCENE_MODELS = {
  1: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene1.glb",
  2: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene2.glb",
  3: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene3.glb",
  4: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene4.glb",
  5: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene5.glb",
  6: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene6.glb",
  7: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene7.glb",
  8: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene8.glb",
  9: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene9.glb",
  10: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene10.glb",
  11: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene11.glb",
  12: "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/models/scene12.glb"
};


// =========================================
// LANGUAGE CONTENT
// =========================================

const languageLabels = {
  en: {
    subtitle: "Explore the scene from every angle.",
    placeholder: "This viewer is ready. Once the scene model link is added, it will appear here for you to rotate and explore."
  },

  ms: {
    subtitle: "Terokai babak ini dari setiap sudut.",
    placeholder: "Paparan ini sudah sedia. Model 3D akan muncul di sini apabila pautannya ditambah."
  },

  kd: {
    subtitle: "Explore the scene from every angle.",
    placeholder: "Model 3D akan dipaparkan di sini apabila pautannya ditambah."
  }
};


// =========================================
// SCENE TITLE AND LABELS
// =========================================

document.title =
  `Scene ${sceneNumber} | The Legend of Puteri Saripu`;

pageTitle.textContent = `Scene ${sceneLabel}`;
sceneTitle.textContent = `Scene ${sceneNumber}`;
sceneBadge.textContent = `SCENE ${sceneLabel} / 12`;


function updateLanguage(selectedLanguage) {

  const copy =
    languageLabels[selectedLanguage] || languageLabels.en;

  pageSubtitle.textContent = copy.subtitle;

  if (!modelViewer.src) {
    messageText.textContent = copy.placeholder;
  }
}


// =========================================
// LANGUAGE SELECTION
// =========================================

languageSelect.value =
  ["en", "ms", "kd"].includes(language) ? language : "en";

updateLanguage(languageSelect.value);


function updateNavigationLinks() {

  const selectedLanguage = languageSelect.value;

  previousScene.href =
    `viewer.html?scene=${Math.max(1, sceneNumber - 1)}&lang=${selectedLanguage}`;

  nextScene.href =
    `viewer.html?scene=${Math.min(12, sceneNumber + 1)}&lang=${selectedLanguage}`;

  previousScene.style.visibility =
    sceneNumber === 1 ? "hidden" : "visible";

  nextScene.style.visibility =
    sceneNumber === 12 ? "hidden" : "visible";
}


languageSelect.addEventListener("change", () => {

  params.set("lang", languageSelect.value);

  const newUrl =
    `${window.location.pathname}?${params.toString()}`;

  window.history.replaceState({}, "", newUrl);

  updateLanguage(languageSelect.value);
  updateNavigationLinks();

});

updateNavigationLinks();


// =========================================
// LOAD 3D MODEL
// =========================================

const modelUrl =
  params.get("model") || SCENE_MODELS[sceneNumber];

if (modelUrl) {

  modelViewer.src = modelUrl;
  modelMessage.classList.add("hidden");

} else {

  messageTitle.textContent = "Scene model not connected yet";

  messageText.textContent =
    "Upload the GLB to Cloudflare R2, then paste its public URL into js/viewer.js.";

}


// =========================================
// MODEL ANIMATION SYSTEM
// Using model-viewer's native animation support
// =========================================

let animationPlaying = false;

// Hide the button until the model is loaded.
animationButton.hidden = true;
animationButton.disabled = true;

function setupAnimations() {
  const animations = modelViewer.availableAnimations || [];

  console.log("Available GLB animations:", animations);

  if (animations.length === 0) {
    animationButton.hidden = false;
    animationButton.disabled = true;
    animationButton.textContent = "No animation available";

    console.warn(
      `Scene ${sceneNumber} has no embedded animations.`
    );

    return;
  }

  animationButton.hidden = false;
  animationButton.disabled = false;
  animationPlaying = false;

  // Select the first animation initially.
  modelViewer.animationName = animations[0];

  // Automatically start all animations.
  modelViewer.play();

  animationPlaying = true;

  animationButton.textContent = "Ⅱ Pause animation";

  console.log(
    `Scene ${sceneNumber}: animation started.`,
    animations
  );
}

// Model successfully loaded.
modelViewer.addEventListener("load", () => {
  console.log("Model loaded:", modelViewer.src);

  modelMessage.classList.add("hidden");

  setupAnimations();
});

// Model failed to load.
modelViewer.addEventListener("error", (event) => {
  console.error("Model loading error:", event);

  modelMessage.classList.remove("hidden");

  messageTitle.textContent = "Unable to load this model";

  messageText.textContent =
    "Check the GLB URL and try again.";

  animationButton.hidden = false;
  animationButton.disabled = true;
  animationButton.textContent = "Animation unavailable";
});

// Play / pause animation.
animationButton.addEventListener("click", () => {
  if (!modelViewer.availableAnimations.length) {
    return;
  }

  if (animationPlaying) {
    modelViewer.pause();

    animationPlaying = false;

    animationButton.textContent = "▶ Play animation";

  } else {
    modelViewer.play();

    animationPlaying = true;

    animationButton.textContent = "Ⅱ Pause animation";
  }
});

// =========================================
// AUTO ROTATION
// =========================================

rotateButton.addEventListener("click", () => {

  modelViewer.autoRotate = !modelViewer.autoRotate;

  rotateButton.classList.toggle(
    "active",
    modelViewer.autoRotate
  );

  rotateButton.textContent =
    modelViewer.autoRotate
      ? "⟳ Auto rotate"
      : "⟳ Rotation off";

});


// =========================================
// RESET CAMERA
// =========================================

resetButton.addEventListener("click", () => {

  modelViewer.cameraOrbit = "auto auto auto";
  modelViewer.cameraTarget = "auto auto auto";
  modelViewer.fieldOfView = "auto";

});


// =========================================
// FULLSCREEN
// =========================================

fullscreenButton.addEventListener("click", async () => {

  const stage =
    document.querySelector(".model-stage");

  try {

    if (!document.fullscreenElement) {

      await stage.requestFullscreen();

    } else {

      await document.exitFullscreen();

    }

  } catch (error) {

    console.error("Fullscreen error:", error);

    fullscreenButton.textContent =
      "Fullscreen unavailable";

  }

});





// =========================================
// NARRATION SYSTEM
// =========================================

const AUDIO_BASE =
  "https://pub-ea13e51270344d87b05bf26bb2ff6b83.r2.dev/audio/";

const narrationAudio = new Audio();
narrationAudio.preload = "auto";

let selectedNarrationLanguage = narrationLanguage.value;

const NARRATION_VOLUME = {
  bm: 0.8,
  bi: 0.8,
  dusun: 1.0
};

function playNarration() {

  const audioSceneNumber =
    String(sceneNumber).padStart(2, "0");

  const audioURL =
    `${AUDIO_BASE}scene${audioSceneNumber}-${selectedNarrationLanguage}.mp3`;

  narrationAudio.pause();
  narrationAudio.currentTime = 0;
  narrationAudio.src = audioURL;

  narrationAudio.volume =
    NARRATION_VOLUME[selectedNarrationLanguage] ?? 0.8;

  narrationAudio.load();

  console.log("Attempting narration:", audioURL);

  narrationAudio.play()
    .then(() => {
      console.log("Narration playing:", audioURL);
    })
    .catch(error => {
      console.error("Narration playback failed:", error);
    });
}

// Change narration language
narrationLanguage.addEventListener("change", () => {

  selectedNarrationLanguage =
    narrationLanguage.value;

  if (!narrationAudio.paused) {
    playNarration();
  }

});

// Play narration
playNarrationButton.addEventListener("click", () => {
  playNarration();
});

// Pause narration
pauseNarrationButton.addEventListener("click", () => {
  narrationAudio.pause();
});

// Stop narration
stopNarrationButton.addEventListener("click", () => {

  narrationAudio.pause();
  narrationAudio.currentTime = 0;

});

// Narration events
narrationAudio.addEventListener("playing", () => {
  console.log("Narration started successfully.");
});

narrationAudio.addEventListener("ended", () => {
  console.log("Narration completed.");
});

narrationAudio.addEventListener("error", () => {

  console.error(
    "Unable to load narration:",
    narrationAudio.src
  );

  console.error(
    "Audio error code:",
    narrationAudio.error?.code
  );

});
