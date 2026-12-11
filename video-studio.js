const $ = (id) => document.getElementById(id);

import { createAudioCacheKey, getCachedAudioSegment, saveCachedAudioSegment } from "./video-production-cache.js";

const combinedSignal = (signal, timeoutMs) => AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : signal;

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
  const palette = { bg:"#102d32", panel:"#f7f4e9", ink:"#173e43", accent:"#b78c4d", node:"#e8f1eb", line:"#9bb9aa", muted:"#71817b" };
  ctx.fillStyle=palette.bg;ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#173e43";ctx.fillRect(0,0,w,12);
  ctx.fillStyle="#d6b878";ctx.fillRect(0,0,w*progress,12);
  ctx.fillStyle="#c6d7cf";ctx.font="500 17px Arial";ctx.fillText("LECTURECRAFT  /  "+String(index+1).padStart(2,"0")+" — "+total,48,48);
  ctx.fillStyle="#a7c4bd";ctx.font="15px Arial";ctx.fillText(String(deckTitle||"LECTURE").slice(0,76).toUpperCase(),48,76);
  const x=42,y=104,cw=w-84,ch=h-148;
  roundedRect(ctx,x,y,cw,ch,22);ctx.fillStyle=palette.panel;ctx.fill();
  ctx.fillStyle=palette.accent;roundedRect(ctx,x+26,y+25,7,55,4);ctx.fill();
  ctx.fillStyle=palette.ink;ctx.font="bold 30px Arial";ctx.textAlign="left";
  const titleLines=wrapText(ctx,slide.title,x+52,y+57,cw-100,37,2);
  const type=slide.visualType||"concept";
  const labels={concept:"CORE IDEA",process:"SEQUENCE",comparison:"COMPARE",timeline:"CHRONOLOGY",cycle:"REPEATING CYCLE",hierarchy:"LEVELS"};
  ctx.fillStyle=palette.muted;ctx.font="bold 13px Arial";ctx.fillText(labels[type]||labels.concept,x+52,y+91+titleLines*30);
  const items=(slide.bullets||[]).slice(0,5);
  const cx=w/2, top=y+130+titleLines*16;
  const node=(label,nx,ny,nw,nh,number=true)=>{
    ctx.save();roundedRect(ctx,nx,ny,nw,nh,11);ctx.fillStyle=palette.node;ctx.fill();
    ctx.strokeStyle="#c9ddd1";ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=palette.ink;ctx.font="bold 16px Arial";ctx.textAlign="left";
    if(number){ctx.fillStyle=palette.accent;ctx.font="bold 13px Arial";ctx.fillText(String(items.indexOf(label)+1).padStart(2,"0"),nx+12,ny+21);}
    wrapText(ctx,label,nx+(number?39:14),ny+25,nw-(number?52:28),18,2);ctx.restore();
  };
  const connector=(x1,y1,x2,y2)=>{ctx.strokeStyle=palette.line;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  if(type==="comparison"&&items.length>=2){
    const gap=20,half=(cw-90-gap)/2,nx=x+35,ny=top+28,nh=Math.min(92,(ch-210)/2);
    const mid=items.length/2,split=Math.ceil(mid);
    const left=items.slice(0,split),right=items.slice(split);
    [left,right].forEach((group,col)=>{const gx=nx+col*(half+gap);roundedRect(ctx,gx,ny,half,35,9);ctx.fillStyle=col?"#dce9ef":"#e9e2cf";ctx.fill();ctx.fillStyle=palette.ink;ctx.font="bold 14px Arial";ctx.textAlign="center";ctx.fillText(col?"GROUP B":"GROUP A",gx+half/2,ny+23);group.forEach((item,i)=>node(item,gx,ny+48+i*(nh+10),half,nh));});
  }else if(type==="timeline"||type==="process"){
    const count=Math.max(1,items.length),gap=12,available=ch-205,stepH=Math.min(57,Math.max(38,(available-(count-1)*gap)/count)),startY=top+14;
    items.forEach((item,i)=>{const ny=startY+i*(stepH+gap),nw=cw-130,nx=x+65;if(i)connector(cx,ny-10,cx,ny);node(item,nx,ny,nw,stepH);});
  }else if(type==="cycle"&&items.length>=3){
    const radius=Math.min(122,Math.max(82,(ch-100)/2)),angles=items.map((_,i)=>-Math.PI/2+i*2*Math.PI/items.length);
    const points=angles.map(angle=>({x:cx+Math.cos(angle)*radius,y:top+105+Math.sin(angle)*radius*.62}));
    points.forEach((p,i)=>{const q=points[(i+1)%points.length];connector(p.x,p.y,q.x,q.y);});
    points.forEach((p,i)=>node(items[i],p.x-100,p.y-24,200,50));
  }else if(type==="hierarchy"&&items.length>=2){
    const rootW=Math.min(390,cw-100),rootX=cx-rootW/2,rootY=top+8;
    roundedRect(ctx,rootX,rootY,rootW,46,10);ctx.fillStyle="#245e5a";ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 16px Arial";ctx.textAlign="center";wrapText(ctx,slide.title,cx,rootY+27,rootW-20,18,1);
    const cols=Math.min(3,items.length),gap=10,nw=(cw-80-(cols-1)*gap)/cols,ny=rootY+90;
    items.forEach((item,i)=>{const col=i%cols,row=Math.floor(i/cols),nx=x+40+col*(nw+gap),yy=ny+row*66;connector(cx,rootY+46,nx+nw/2,yy);node(item,nx,yy,nw,55);});
  }else{
    const rootW=Math.min(370,cw-100),rootX=cx-rootW/2,rootY=top+8;
    roundedRect(ctx,rootX,rootY,rootW,48,12);ctx.fillStyle="#245e5a";ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 17px Arial";ctx.textAlign="center";wrapText(ctx,slide.title,cx,rootY+29,rootW-24,20,1);
    const cols=items.length>3?2:1,gap=14,nw=(cw-90-(cols-1)*gap)/cols,nh=items.length>3?58:64,startY=rootY+76;
    items.forEach((item,i)=>{const col=i%cols,row=Math.floor(i/cols),nx=x+45+col*(nw+gap),ny=startY+row*(nh+12);connector(cx,rootY+48,nx+nw/2,ny);node(item,nx,ny,nw,nh);});
  }
  ctx.textAlign="left";
  if(slide.narration){ctx.fillStyle=palette.muted;ctx.font="italic 14px Arial";wrapText(ctx,slide.narration,x+38,y+ch-45,cw-76,18,2);}
  ctx.fillStyle="#d4c49d";ctx.font="14px Arial";ctx.fillText("SOURCE-GROUNDED TEACHING SCENE",48,h-22);
  ctx.textAlign="right";ctx.fillText(String(Math.round(progress*100))+"%",w-48,h-22);ctx.textAlign="left";
}

export async function renderVideoStudio(deck, sections, output, toast) {
  if (!deck?.slides?.length) throw new Error("Create a slide deck first.");
  const endpoint = sessionStorage.getItem("lecturecraft-ai-endpoint");
  if (!endpoint) throw new Error("Connect the Gemini Worker in the AI Companion first.");
  output.innerHTML = '<div class="output-kicker">SMART EXPLAINER VIDEO</div><h3>Prepare your narrated lesson</h3><p class="output-help">Generate a voice track for each slide, then animate the cards and record them into one WebM video. Keep this tab open while exporting.</p><div class="audio-settings"><label>Voice<select id="videoVoice"><option value="en-US-AriaNeural">English US · Aria</option><option value="en-US-GuyNeural">English US · Guy</option><option value="en-GB-SoniaNeural">English UK · Sonia</option><option value="ar-SA-ZariyahNeural">Arabic · Zariyah</option><option value="ar-EG-SalmaNeural">Arabic · Salma</option></select></label><label>Teaching style<select id="videoStyle"><option value="Clear educational narration, measured pace, articulate pronunciation.">Clear educational</option><option value="Calm audiobook narration, natural pauses, steady pace.">Calm narration</option><option value="Engaging, lively teaching narration, expressive but clear, natural pace.">Engaging teacher</option></select></label></div><div class="tool-controls"><button class="primary" id="makeLectureVideo">Generate narrated video</button><button class="quiet" id="cancelLectureVideo" type="button" hidden>Cancel operation</button></div><p class="audio-progress" id="videoProgress" aria-live="polite">Ready. The video will use your existing AI slide deck.</p><progress id="videoRenderProgress" max="100" value="0" aria-label="Video production progress" style="width:100%;height:10px"></progress><div id="videoResult"></div><p class="studio-note">Video rendering runs in this browser. The export format is WebM where supported. Long lectures may take time and use device memory; keep the screen awake until export finishes.</p>';
  let activeController=null;
  const cancelButton=$("cancelLectureVideo");
  cancelButton.addEventListener("click",()=>activeController?.abort());
  $("makeLectureVideo").addEventListener("click", async () => {
    const button = $("makeLectureVideo"), progress = $("videoProgress"), result = $("videoResult"), progressBar=$("videoRenderProgress");
    if (button.disabled) return;
    const voice = $("videoVoice").value, style = $("videoStyle").value;
    const slides = deck.slides.slice(0, 18);
    const audioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioContextClass || !HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) {
      progress.textContent = "This browser does not support in-browser video recording. Try a recent version of Chrome.";
      return;
    }
    const controller=new AbortController();activeController=controller;cancelButton.hidden=false;
    button.disabled = true; result.innerHTML = "";progressBar.value=0;
    let audioContext,stream,recorder,activeAudioSource,cachedSegments=0,generatedSegments=0;
    try {
      progress.textContent = "Checking the audio service…";
      const health = await fetch(endpoint + "/health", { signal: combinedSignal(controller.signal,15000) });
      const healthData = await health.json().catch(() => ({}));
      if (!health.ok || !healthData.audioReady) throw new Error("No audio provider is configured on the Worker.");
      audioContext = new audioContextClass();
      await audioContext.resume();
      const canvas = document.createElement("canvas");
      canvas.width = 854; canvas.height = 480;
      const ctx = canvas.getContext("2d");
      const canvasStream = canvas.captureStream(25);
      const destination = audioContext.createMediaStreamDestination();
      stream = new MediaStream([...canvasStream.getVideoTracks(), ...destination.stream.getAudioTracks()]);
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(x => MediaRecorder.isTypeSupported(x));
      if (!mime) throw new Error("This browser cannot encode WebM video.");
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1800000, audioBitsPerSecond: 128000 });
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
        if(controller.signal.aborted)throw new DOMException("Operation cancelled.","AbortError");
        const cacheKey=await createAudioCacheKey({text:narration,voice,style});
        let cached=await getCachedAudioSegment(cacheKey),audioBlob;
        if(cached?.blob){audioBlob=cached.blob;cachedSegments++;progress.textContent="Restoring saved narration " + (i + 1) + " of " + slides.length + "…";}
        else{
          progress.textContent = "Generating narration " + (i + 1) + " of " + slides.length + "…";
          const response = await fetch(endpoint + "/audio", {method: "POST", headers: { "Content-Type": "application/json" },body: JSON.stringify({ text: narration, voice, style }),signal: combinedSignal(controller.signal,150000)});
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !data.audioBase64) throw new Error(data.error || "Audio generation failed on slide " + (i + 1) + ".");
          const bytes = base64ToBytes(data.audioBase64);
          audioBlob=new Blob([bytes],{type:data.mimeType||"audio/mpeg"});
          await saveCachedAudioSegment(cacheKey,audioBlob,data.mimeType);
          generatedSegments++;
        }
        if(controller.signal.aborted)throw new DOMException("Operation cancelled.","AbortError");
        const audioBuffer = await audioContext.decodeAudioData(await audioBlob.arrayBuffer());
        const source = audioContext.createBufferSource();activeAudioSource=source;
        source.buffer = audioBuffer; source.connect(destination);
        const startAt = audioContext.currentTime + 0.08;
        const duration = audioBuffer.duration;
        if (recorder.state === "inactive") recorder.start(1000);
        else if (recorder.state === "paused") recorder.resume();
        const startedAt = performance.now();
        source.start(startAt);
        await new Promise((resolve,reject) => {
          const frame = () => {
            if(controller.signal.aborted){reject(new DOMException("Operation cancelled.","AbortError"));return;}
            const elapsed = (performance.now() - startedAt) / 1000;
            const p = Math.min(1, elapsed / duration);
            drawScene(ctx, canvas, deck.title, slide, i, slides.length, p);
            progress.textContent = "Recording scene " + (i + 1) + " of " + slides.length + " · " + Math.floor(totalSeconds + Math.min(duration, elapsed)) + " sec";
            progressBar.value=Math.round(((i+p)/slides.length)*100);
            if (elapsed < duration + 0.12) requestAnimationFrame(frame);
            else resolve();
          };
          requestAnimationFrame(frame);
        });
        totalSeconds += duration;
        source.disconnect();activeAudioSource=null;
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
      progressBar.value=100;
      progress.textContent = "Video ready · " + slides.length + " scenes · approximately " + Math.round(totalSeconds) + " seconds. Narration reused: "+cachedSegments+" segment(s); newly generated: "+generatedSegments+". Cached audio remains on this device for later retries.";
      toast("The narrated video is ready.");
    } catch (error) {
      progress.textContent = error?.name==="AbortError" ? "Video production cancelled. Completed narration segments have been saved locally for the next attempt." : (error?.message || "Video generation failed. Try again with fewer slides.");
      toast(progress.textContent);
    } finally {
      if(activeAudioSource){try{activeAudioSource.stop();}catch{}}
      if(recorder&&recorder.state!=="inactive")recorder.stop();
      if(stream)stream.getTracks().forEach(track=>track.stop());
      if (audioContext) await audioContext.close().catch(() => {});
      if(activeController===controller)activeController=null;
      cancelButton.hidden=true;
      button.disabled = false;
    }
  });
}
