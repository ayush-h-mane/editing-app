import { env, pipeline } from "@huggingface/transformers";
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = import.meta.env.BASE_URL;
env.useBrowserCache = false;
Object.assign(env.backends.onnx.wasm, {
  numThreads: 1,
  wasmPaths: new URL(import.meta.env.BASE_URL + "ort/", self.location.href).href,
});
self.onmessage = async ({ data }) => {
  try {
    const model = await pipeline("automatic-speech-recognition", "speech", {
      device: "wasm",
      dtype: "q8",
    });
    for (let i = 0; i < data.length; i++) {
      const { samples } = data[i];
      self.postMessage({ progress: i + 1 });
      const result = await model(samples, {
        return_timestamps: true,
        chunk_length_s: 25,
        stride_length_s: 4,
      });
      self.postMessage({ i, chunks: result.chunks || [] });
    }
    self.postMessage({ done: true });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
