import { pipeline, env } from './transformers.min.js';
import { alignWords } from './word-align.js';
// The 21 MB WASM exceeds what the hosting Lambda can return, so it comes from the CDN
// (same build as the bundled ort.bundle.min.mjs); the small loader stays local.
env.backends.onnx.wasm.wasmPaths = {
  mjs: '/miniapps/speed-reader/vendor/alignment/ort-wasm-simd-threaded.jsep.mjs',
  wasm: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0-dev.20250409-89f8206ba4/dist/ort-wasm-simd-threaded.jsep.wasm',
};
env.backends.onnx.wasm.numThreads = 1;
let modelPromise;
self.onmessage = async ({data}) => {
  try {
    if (!modelPromise) modelPromise = pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en_timestamped', {
      dtype: 'q8', device: 'wasm',
      progress_callback: event => { if (event.status === 'progress') self.postMessage({type:'progress', message:`Downloading the free speech model · ${Math.round(event.progress || 0)}%`}); },
    }).catch(error => { modelPromise = null; throw error; });
    const transcribe = data.mode === 'transcribe';
    self.postMessage({type:'progress',message:'Loading the local speech model…'});
    const model = await modelPromise;
    self.postMessage({type:'progress',message: transcribe ? 'Transcribing your reading on this device…' : 'Aligning audio with text on this device…'});
    const result = await model(data.samples, { return_timestamps:'word', chunk_length_s:30, stride_length_s:5 });
    // Read-aloud check: return the raw words with their times; the page compares them with the text.
    if (transcribe) { self.postMessage({type:'complete', chunks: result.chunks || [], text: result.text || ''}); return; }
    const aligned = alignWords(data.text, result.chunks || []);
    self.postMessage({type:'complete', ...aligned});
  } catch (error) { self.postMessage({type:'error', message: error?.message || 'Could not align this audio.'}); }
};
