function runKokoroWorker() {
  const timedModel = 'shawnahmed/Kokoro-82M-v1.0-ONNX-timestamped';
  const standardModel = 'onnx-community/Kokoro-82M-v1.0-ONNX';
  let tts, wordTimingsAvailable;
  const wordPhones = new Map();

  async function loadModel(withTimings) {
    const { KokoroTTS } = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
    tts = await KokoroTTS.from_pretrained(withTimings ? timedModel : standardModel, {
      dtype: 'q8', device: 'wasm',
      progress_callback: info => {
        if (info.status === 'progress') {
          self.postMessage({ status: `Downloading Kokoro · ${Math.round(info.progress || 0)}%` });
        }
      }
    });
    wordTimingsAvailable = withTimings;
  }

  function phoneSequence(ids) {
    const phones = [];
    for (let offset = 1; offset < ids.length - 1; offset++) {
      const id = Number(ids[offset]);
      // Skip punctuation, spaces, and stress or length signs for the comparison.
      // Their durations still count when turning the matched phones into seconds.
      if (id > 16 && id !== 156 && id !== 157 && id !== 158) phones.push({ id, offset });
    }
    return phones;
  }

  async function referencePhones(unit, voice, getInput) {
    const key = voice[0] + ':' + unit;
    if (!wordPhones.has(key)) {
      const input = await getInput.generate(unit, { voice });
      if (wordPhones.size >= 1500) wordPhones.clear();
      wordPhones.set(key, phoneSequence(input.data).map(phone => phone.id));
    }
    return wordPhones.get(key);
  }

  // Align pronunciations in order. eSpeak sometimes joins adjacent words, so a
  // boundary may fall inside a phoneme group rather than on a space.
  function alignPhones(reference, actual, count) {
    const stride = actual.length + 1;
    const costs = new Uint16Array((reference.length + 1) * stride);
    const moves = new Uint8Array(costs.length);
    for (let i = 1; i <= reference.length; i++) {
      costs[i * stride] = i;
      moves[i * stride] = 1;
    }
    for (let j = 1; j < stride; j++) {
      costs[j] = j;
      moves[j] = 2;
    }
    for (let i = 1; i <= reference.length; i++) {
      for (let j = 1; j < stride; j++) {
        const cell = i * stride + j;
        const diagonal = costs[cell - stride - 1] + (reference[i - 1].id === actual[j - 1].id ? 0 : 1);
        const up = costs[cell - stride] + 1;
        const left = costs[cell - 1] + 1;
        const best = Math.min(diagonal, up, left);
        costs[cell] = best;
        moves[cell] = best === diagonal ? 0 : best === up ? 1 : 2;
      }
    }
    if (costs[costs.length - 1] > Math.max(reference.length, actual.length) * .32) return [];
    const matches = Array.from({ length: count }, () => ({ first: -1, last: -1, exact: 0, paired: 0 }));
    let i = reference.length, j = actual.length;
    while (i || j) {
      const move = moves[i * stride + j];
      if (move === 1) i--;
      else if (move === 2) j--;
      else {
        const expected = reference[--i];
        const observed = actual[--j];
        const match = matches[expected.word];
        if (match.last < 0) match.last = observed.offset;
        match.first = observed.offset;
        match.paired++;
        if (expected.id === observed.id) match.exact++;
      }
    }
    return matches;
  }

  async function getTimings(units, voice, input, durations, seconds, getInput) {
    const ids = Array.from(input.data, Number);
    if (!durations || ids.length !== durations.length) return [];
    const frames = [0];
    for (const value of durations) {
      if (!Number.isFinite(value) || value < 0) return [];
      frames.push(frames.at(-1) + value);
    }
    // Kokoro's native timings use 40 frames per second and a small lead-in adjustment.
    if (Math.abs(frames.at(-1) / 40 - seconds) > .075) return [];
    const reference = [];
    const lengths = [];
    for (const [index, unit] of units.entries()) {
      const phones = await referencePhones(unit.text, voice, getInput);
      lengths.push(phones.length);
      for (const id of phones) reference.push({ id, word: index });
    }
    const actual = phoneSequence(ids);
    if (!reference.length || !actual.length || reference.length > 1200) return [];
    const matches = alignPhones(reference, actual, units.length);
    const strong = matches.map((match, i) => match.exact >= Math.max(1, Math.ceil(lengths[i] / 2)));
    const result = [];
    for (const [i, match] of matches.entries()) {
      const weakFunctionWord = /^(?:a|an|the|of|to|and|for|as|at|can|have|has|is|was|are|you|your|or|our)$/i
        .test(units[i].text.replace(/[^a-z]/gi, ''));
      const nextToAnchor = strong[i - 1] || strong[i + 1];
      if (!match.paired || (!strong[i] && !(weakFunctionWord && nextToAnchor && lengths[i] <= 4))) continue;
      let first = match.first, end = match.last + 1;
      if (ids[first - 1] === 156 || ids[first - 1] === 157) first--;
      if (ids[end] === 158) end++;
      const startTime = Math.max(0, (frames[first] - 3) / 40);
      const endTime = Math.min(seconds, (frames[end] - 3) / 40);
      if (endTime > startTime) result.push({ index: units[i].index, start: startTime, end: endTime });
    }
    return result;
  }

  async function synthesize(chunk, voice) {
    const getInput = Object.create(tts);
    getInput.generate_from_ids = input => input;
    const input = await getInput.generate(chunk.text, { voice });
    if (input.data.length >= 510) {
      if (chunk.units.length < 2) throw new Error('One word exceeds Kokoro’s input limit.');
      const middle = Math.floor(chunk.units.length / 2);
      const halves = [chunk.units.slice(0, middle), chunk.units.slice(middle)];
      const result = [];
      for (const units of halves) {
        result.push(...await synthesize({ units, text: units.map(unit => unit.text).join(' ') }, voice));
      }
      return result;
    }
    if (!phoneSequence(input.data).length) return [];
    let durations;
    const capture = Object.create(tts);
    capture.model = async inputs => {
      const raw = await tts.model(inputs);
      durations = raw.pred_dur?.data;
      return raw;
    };
    const audio = await capture.generate_from_ids(input, { voice, speed: 1 });
    const seconds = audio.audio.length / audio.sampling_rate;
    let timings = [];
    if (durations?.length) {
      try {
        timings = await getTimings(chunk.units, voice, input, durations, seconds, getInput);
      } catch {
        // An unsupported pronunciation can still be played without word timing.
      }
    }
    return [{ samples: audio.audio, rate: audio.sampling_rate, timings }];
  }

  function makeRecording(parts) {
    const rate = parts[0].rate;
    const gap = Math.round(rate * .18);
    const total = parts.reduce((n, part) => n + part.samples.length, 0) + (parts.length - 1) * gap;
    const data = new ArrayBuffer(44 + total * 2);
    const wav = new DataView(data);
    const ascii = (offset, text) => {
      for (let i = 0; i < text.length; i++) wav.setUint8(offset + i, text.charCodeAt(i));
    };
    ascii(0, 'RIFF'); wav.setUint32(4, 36 + total * 2, true); ascii(8, 'WAVE');
    ascii(12, 'fmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true);
    wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); ascii(36, 'data');
    wav.setUint32(40, total * 2, true);
    let offset = 0;
    const timings = [];
    for (const part of parts) {
      if (part.rate !== rate) throw new Error('Kokoro returned inconsistent audio rates.');
      for (const [i, sample] of part.samples.entries()) {
        const pcm = Math.max(-1, Math.min(1, sample));
        wav.setInt16(44 + (offset + i) * 2, pcm < 0 ? pcm * 32768 : pcm * 32767, true);
      }
      for (const { index, start, end } of part.timings) {
        timings.push({ index, start: start + offset / rate, end: end + offset / rate });
      }
      offset += part.samples.length + gap;
    }
    return { data, duration: total / rate, timings };
  }

  self.onmessage = async ({ data: { chunks, voice, preview } }) => {
    const parts = [];
    try {
      if (!tts) {
        self.postMessage({ status: 'Loading Kokoro…' });
        try {
          await loadModel(true);
        } catch {
          self.postMessage({ status: 'Loading Kokoro without word timing…' });
          await loadModel(false);
        }
      }
      for (const [index, chunk] of chunks.entries()) {
        self.postMessage({ status: `Generating audio · ${index + 1}/${chunks.length}` });
        const entry = preview ? { ...chunk, units: [], text: chunk.text } : chunk;
        try {
          parts.push(...await synthesize(entry, voice));
        } catch (error) {
          if (!wordTimingsAvailable) throw error;
          self.postMessage({ status: 'Switching to Kokoro without word timing…' });
          await tts.model.dispose?.().catch(() => {});
          await loadModel(false);
          parts.push(...await synthesize(entry, voice));
        }
      }
      if (!parts.length) throw new Error('No spoken audio was generated.');
      const result = makeRecording(parts);
      self.postMessage(result, [result.data]);
    } catch (error) {
      tts = null;
      self.postMessage({ error: error.message || 'Kokoro could not generate audio.' });
    }
  };
}

runKokoroWorker()
