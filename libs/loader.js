import { GLTFLoader } from "./three.js-r132/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./three.js-r132/examples/jsm/loaders/DRACOLoader.js";

const draco = new DRACOLoader();
draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.4.1/");
draco.preload();

const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

export function loadGLTF(path) {
  return loader.loadAsync(path);
}
