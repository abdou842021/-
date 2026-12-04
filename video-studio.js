const $ = (id) => document.getElementById(id);

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || "").split(/\s+/);
  let line = "", lines = [];
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line); line = word;
      if (lines.length >= maxLines) break;
    } else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[lines.length - 1];
    while (last.length && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = last + "…";
  }
  lines.forEach((value, i) => ctx.fillText(value, x, y + i * lineHeight));
  return lines.length;
}

function drawScene(ctx, canvas, deckTitle, slide, index, total, progress) {
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = "#102d32"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#173e43"; ctx.fillRect(0, 0, w, 13);
  ctx.fillStyle = "#d6b878"; ctx.fillRect(0, 0, Math.max(0, w * progress), 13);
  ctx.fillStyle = "#c6d7cf"; ctx.font = "500 18px Arial";
  ctx.fillText("LECTURECRAFT  /  " + String(index + 1).padStart(2, "0") + " — " + total, 58, 58);
  ctx.fillStyle = "#a7c4bd"; ctx.font = "16px Arial";
  ctx.fillText(String(deckTitle || "LECTURE").slice(0, 76).toUpperCase(), 58, 88);
  const cardX = 54, cardY = 126, cardW = w - 108, cardH = h - 184;
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.94 + progress * 0.06);
  roundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = "#f7f4e9"; ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#39747a"; roundedRect(ctx, cardX + 30, cardY + 30, 9, 66, 5); ctx.fill();
  ctx.fillStyle = "#173e43"; ctx.font = "bold 35px Arial";
  const titleLines = wrapText(ctx, slide.title, cardX + 62, cardY + 61, cardW - 120, 44, 2);
  let y = cardY + 95 + titleLines * 42;
  ctx.fillStyle = "#4e6261"; ctx.font = "24px Arial";
  const bullets = (slide.bullets || []).slice(0, 4);
  // Turn teaching points into a connected concept board instead of a plain bullet list.
  const rootW = Math.min(390, cardW - 100), rootH = 48;
  const rootX = (w - rootW) / 2, rootY = cardY + 112;
  ctx.fillStyle = "#245e5a"; roundedRect(ctx, rootX, rootY, rootW, rootH, 12); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 20px Arial"; ctx.textAlign = "center";
  wrapText(ctx, slide.title, w / 2, rootY + 29, rootW - 24, 23, 1);
  const gap = 18, nodeW = (cardW - 92 - gap) / 2, nodeH = 54;
  const startX = cardX + 38, startY = rootY + 76;
  bullets.forEach((bullet, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const nx = startX + col * (nodeW + gap), ny = startY + row * 67;
    ctx.strokeStyle = "#b78c4d"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w / 2, rootY + rootH); ctx.lineTo(w / 2, startY - 12); ctx.lineTo(nx + nodeW / 2, startY - 12); ctx.lineTo(nx + nodeW / 2, ny); ctx.stroke();
    roundedRect(ctx, nx, ny, nodeW, nodeH, 10);
    ctx.fillStyle = "#e8f1eb"; ctx.fill();
    ctx.strokeStyle = "#c9ddd1"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#2c5550"; ctx.font = "bold 17px Arial"; ctx.textAlign = "left";
    wrapText(ctx, bullet, nx + 13, ny + 22, nodeW - 26, 19, 2);
  });
  ctx.textAlign = "left";
  if (slide.narration) {
    ctx.fillStyle = "#71817b"; ctx.font = "italic 17px Arial";
    wrapText(ctx, slide.narration, cardX + 62, cardY + cardH - 54, cardW - 124, 22, 2);
  }
  ctx.fillStyle = "#d4c49d"; ctx.font = "16px Arial";
  ctx.fillText("KEY IDEA  •  LEARN  •  REVIEW", 58, h - 30);
  ctx.fillStyle = "#d4c49d"; ctx.textAlign = "right";
  ctx.fillText(String(Math.round(progress * 100)) + "%", w - 58, h - 30);
  ctx.textAlign = "left";
}

export async function renderVideoStudio(deck, sections, output, toast) {
  if (!deck?.slides?.length) throw new Error("Create a slide deck first.");
  const endpoint = sessionStorage.getItem("lecturecraft-ai-endpoint");
  if (!endpoint) throw new Error("Connect the Gemini Worker in the AI Companion first.");
  output.innerHTML = '<div class="output-kicker">SMART EXPLAINER VIDEO</div><h3>Prepare your narrated lesson</h3><p class="output-help">Generate a voice track for each slide, then animate the cards and record them into one WebM video. Keep this tab open while exporting.</p><div class="audio-settings"><label>Voice<select id="videoVoice"><option value="en-US-AriaNeural">English US · Aria</option><option value="en-US-GuyNeural">English US · Guy</option><option value="en-GB-SoniaNeural">English UK · Sonia</option><option value="ar-SA-ZariyahNeural">Arabic · Zariyah</option><option value="ar-EG-SalmaNeural">Arabic · Salma</option></select></label><label>Teaching style<select id="videoStyle"><option value="Clear educational narration, measured pace, articulate pronunciation.">Clear educational</option><option value="Calm audiobook narration, natural pauses, steady pace.">Calm narration</option><option value="Engaging, lively teaching narration, expressive but clear, natural pace.">Engaging teacher</option></select></label></div><div class="tool-controls"><button class="primary" id="makeLectureVideo">Generate narrated video</button></div><p class="audio-progress" id="videoProgress" aria-live="polite">Ready. The video will use your existing AI slide deck.</p><div id="videoResult"></div><p class="studio-note">Video rendering runs in this browser. The export format is WebM where supported. Long lectures may take time and use device memory; keep the screen awake until export finishes.</p>';
  $("makeLectureVideo").addEventListener("click", async () => {
    const button = $("makeLectureVideo"), progress = $("videoProgress"), result = $("videoResult");
    if (button.disabled) return;
    const voice = $("videoVoice").value, style = $("videoStyle").value;
    const slides = deck.slides.slice(0, 18);
    const audioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioContextClass || !HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) {
      progress.textContent = "This browser does not support in-browser video recording. Try a recent version of Chrome.";
      return;
    }
    button.disabled = true; result.innerHTML = "";
    let audioContext;
    try {
      progress.textContent = "Checking the audio service…";
      const health = await fetch(endpoint + "/health", { signal: AbortSignal.timeout(15000) });
      const healthData = await health.json().catch(() => ({}));
      if (!health.ok || !healthData.audioReady) throw new Error("No audio provider is configured on the Worker.");
      audioContext = new audioContextClass();
      await audioContext.resume();
      const canvas = document.createElement("canvas");
      canvas.width = 854; canvas.height = 480;
      const ctx = canvas.getContext("2d");
      const canvasStream = canvas.captureStream(25);
      const destination = audioContext.createMediaStreamDestination();
      const stream = new MediaStream([...canvasStream.getVideoTracks(), ...destination.stream.getAudioTracks()]);
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(x => MediaRecorder.isTypeSupported(x));
      if (!mime) throw new Error("This browser cannot encode WebM video.");
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1800000, audioBitsPerSecond: 128000 });
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      const stopped = new Promise((resolve, reject) => {
        recorder.onstop = resolve;
        recorder.onerror = () => reject(new Error("The browser video recorder failed."));
      });
      let totalSeconds = 0;
      drawScene(ctx, canvas, deck.title, slides[0], 0, slides.length, 0);
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const narration = String(slide.narration || [slide.title, ...(slide.bullets || [])].join(". ")).trim().slice(0, 3000);
        if (narration.length < 2) continue;
        if (recorder.state === "recording") recorder.pause();
        progress.textContent = "Generating narration " + (i + 1) + " of " + slides.length + "…";
        let response = await fetch(endpoint + "/audio", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: narration, voice, style }),
          signal: AbortSignal.timeout(150000)
        });
        let data = await response.json().catch(() => ({}));
        if (!response.ok || !data.audioBase64) throw new Error(data.error || "Audio generation failed on slide " + (i + 1) + ".");
        const bytes = base64ToBytes(data.audioBase64);
        const audioBuffer = await audioContext.decodeAudioData(bytes.buffer.slice(0));
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer; source.connect(destination);
        const startAt = audioContext.currentTime + 0.08;
        const duration = audioBuffer.duration;
        if (recorder.state === "inactive") recorder.start(1000);
        else if (recorder.state === "paused") recorder.resume();
        const startedAt = performance.now();
        source.start(startAt);
        await new Promise(resolve => {
          const frame = () => {
            const elapsed = (performance.now() - startedAt) / 1000;
            const p = Math.min(1, elapsed / duration);
            drawScene(ctx, canvas, deck.title, slide, i, slides.length, p);
            progress.textContent = "Recording scene " + (i + 1) + " of " + slides.length + " · " + Math.floor(totalSeconds + Math.min(duration, elapsed)) + " sec";
            if (elapsed < duration + 0.12) requestAnimationFrame(frame);
            else resolve();
          };
          requestAnimationFrame(frame);
        });
        totalSeconds += duration;
        source.disconnect();
      }
      await new Promise(resolve => setTimeout(resolve, 500));
      recorder.stop();
      await stopped;
      stream.getTracks().forEach(track => track.stop());
      const blob = new Blob(chunks, { type: mime });
      if (!blob.size) throw new Error("The video export is empty.");
      const url = URL.createObjectURL(blob);
      const name = (String(deck.title || "lecture").replace(/[^a-z0-9_-]+/gi, "-").slice(0, 50) || "lecture") + "-explainer.webm";
      result.innerHTML = '<video controls playsinline style="width:100%;max-width:760px;border-radius:14px;background:#102d32" src="' + url + '"></video><p><a id="downloadLectureVideo" download="' + name + '" href="' + url + '">Download narrated video (' + (blob.size / 1048576).toFixed(1) + ' MB)</a></p>';
      progress.textContent = "Video ready · " + slides.length + " scenes · approximately " + Math.round(totalSeconds) + " seconds.";
      toast("The narrated video is ready.");
    } catch (error) {
      progress.textContent = error?.message || "Video generation failed. Try again with fewer slides.";
      toast(progress.textContent);
    } finally {
      if (audioContext) await audioContext.close().catch(() => {});
      button.disabled = false;
    }
  });
}
