PUTERI SARIPU - ANIMATION FIX

Replace these files in your existing website repository:
- viewer.html
- js/viewer.js
- js/ar.js
- js/animation-helper.js (NEW FILE)

IMPORTANT:
1. The model URL in the supplied files is the same placeholder found in the Cloudflare-ready project ZIP:
   https://PUT-YOUR-R2-MODEL-URL-HERE/scene1-garden.glb
2. Replace that placeholder in BOTH js/viewer.js (SCENE_MODELS[1]) and js/ar.js (MODEL_URL)
   with your actual public Cloudflare R2 object URL. Use exactly the same URL in both files.
3. Keep the existing libs/loader.js and libs/three.js-r132 folders.
4. Keep assets/targets/scene1.mind in place.
5. The viewer imports Three.js r132 and OrbitControls from the existing libs folder.
6. After replacing the files, test locally over a local web server (VS Code Live Server), then push to GitHub to trigger Cloudflare Pages deployment.

Scene 1's animation clips are mapped separately:
- mixamo.com -> Armature
- mixamo.com.001 -> SmartRigArmature
