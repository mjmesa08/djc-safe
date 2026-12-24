/* ======================================================================
   DJC SAFE — face identity engine
   Human (app.js) finds the face; the SFace model here turns it into 128 numbers
   that describe WHO it is. SFace: OpenCV Zoo, Apache 2.0 license.
   ====================================================================== */
const FACE = (() => {
  const MODEL = 'sface1';
  const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
  const URL_ = 'https://huggingface.co/opencv/face_recognition_sface/resolve/3d7082438a6e4551e840c9b2bb60b71e8da4b524/face_recognition_sface_2021dec.onnx';
  const SIZE = 38696353; // exact file size: an incomplete download is never used
  // standard positions of eyes, nose and mouth corners in the 112×112 picture the model was trained on
  const REF = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
  const cv = document.createElement('canvas'); cv.width = cv.height = 112;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  let sess = null, loading = null;

  async function getModel(onProgress) {
    let cache = null;
    try { cache = await caches.open('djc-safe-model'); const hit = await cache.match(URL_); if (hit) { const b = await hit.arrayBuffer(); if (b.byteLength === SIZE) return b; await cache.delete(URL_); } } catch (e) { }
    const res = await fetch(URL_);
    if (!res.ok) throw new Error('Cannot download the face model (' + res.status + '). Check the internet connection.');
    const rd = res.body.getReader(), out = new Uint8Array(SIZE); let n = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      if (n + value.length > SIZE) throw new Error('The downloaded face model is not correct. Try again.');
      out.set(value, n); n += value.length;
      if (onProgress) onProgress(Math.round(n / SIZE * 100));
    }
    if (n !== SIZE) throw new Error('The face model download was interrupted. Check the internet, then try again.');
    try { if (cache) await cache.put(URL_, new Response(out.slice())); } catch (e) { }
    return out.buffer;
  }
  function load(onProgress) {
    if (sess) return Promise.resolve(sess);
    if (!loading) loading = (async () => {
      if (!window.ort) await loadScript(ORT + 'ort.wasm.min.js');
      ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
      sess = await ort.InferenceSession.create(await getModel(onProgress), { executionProviders: ['wasm'], logSeverityLevel: 3 });
      return sess;
    })().catch(e => { loading = null; throw e; });
    return loading;
  }
  /** Rotation + scale + shift that puts the 5 face points on the standard positions. */
  function align(p) {
    let mx = 0, my = 0, tx = 0, ty = 0, a = 0, b = 0, v = 0;
    for (let i = 0; i < 5; i++) { mx += p[i][0] / 5; my += p[i][1] / 5; tx += REF[i][0] / 5; ty += REF[i][1] / 5; }
    for (let i = 0; i < 5; i++) { const x = p[i][0] - mx, y = p[i][1] - my, q = REF[i][0] - tx, w = REF[i][1] - ty; a += x * q + y * w; b += x * w - y * q; v += x * x + y * y; }
    a /= v; b /= v;
    return [a, b, -b, a, tx - a * mx + b * my, ty - b * mx - a * my];
  }
  function norm(e) { let s = 0; for (const x of e) s += x * x; s = Math.sqrt(s) || 1; const o = new Float32Array(e.length); for (let i = 0; i < o.length; i++) o[i] = e[i] / s; return o; }
  /** source: video/canvas/image, f: a face found by Human. Returns 128 numbers (length 1) or null. */
  async function embed(source, f) {
    const m = f.mesh; if (!sess || !m || m.length < 468) return null;
    const mid = (i, j) => [(m[i][0] + m[j][0]) / 2, (m[i][1] + m[j][1]) / 2];
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#000'; cx.fillRect(0, 0, 112, 112);
    cx.setTransform(...align([mid(33, 133), mid(362, 263), m[1], m[61], m[291]]));
    cx.drawImage(source, 0, 0);
    const d = cx.getImageData(0, 0, 112, 112).data, N = 12544, x = new Float32Array(3 * N);
    for (let i = 0; i < N; i++) { x[i] = d[i * 4]; x[i + N] = d[i * 4 + 1]; x[i + 2 * N] = d[i * 4 + 2]; }
    const r = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 112, 112]) });
    return norm(r[sess.outputNames[0]].data);
  }
  /** Similarity of two faces: about 1 = same picture, near 0 = different people. */
  function sim(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  return { MODEL, load, embed, sim, norm };
})();