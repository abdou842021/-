import { inspectVideoScenes } from "./video-quality.js";
import { loadVideoDraft, saveVideoDraft } from "./video-drafts.js";
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const endpoint = () => (sessionStorage.getItem("lecturecraft-ai-endpoint") || "").replace(/\/+$/, "");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function renderScriptVideoStudio(output, toast) {
  output.innerHTML = `
    <div class="output-kicker">SCRIPT TO VIDEO STUDIO</div>
    <h3>Turn a script into a narrated video</h3>
    <p class="output-help">Paste a script, generate a scene plan, search free media libraries, review each scene, then render a narrated WebM video. Your script is split into short voice segments for more reliable generation.</p>
    <label class="script-label" for="scriptVideoText">Your script</label>
    <textarea id="scriptVideoText" class="script-text" maxlength="18000" placeholder="Paste your complete narration or educational script here…"></textarea>
    <div class="script-toolbar"><span id="scriptCount">0 / 18,000 characters</span><select id="scriptVideoLanguage"><option value="en">English narration</option><option value="ar">Arabic narration</option></select><button class="quiet" type="button" id="saveScriptVideoDraft" disabled>Save draft</button><button class="quiet" type="button" id="restoreScriptVideoDraft">Restore draft</button><button class="primary" id="planScriptVideo">Analyze script & find scenes</button></div>
    <div id="scriptVideoStatus" class="audio-progress" aria-live="polite">Connect the Gemini Worker in the AI Companion first. Media search uses configured free libraries.</div>
    <div id="scriptSceneList"></div>
    <div id="scriptVideoExport"></div>`;
  const input=$("scriptVideoText"), count=$("scriptCount"), status=$("scriptVideoStatus"), list=$("scriptSceneList"), exportHost=$("scriptVideoExport");
  let scenes=[];
  input.addEventListener("input",()=>count.textContent=input.value.length.toLocaleString()+" / 18,000 characters");
  const saveDraftButton=$("saveScriptVideoDraft"),restoreDraftButton=$("restoreScriptVideoDraft");
  saveDraftButton.addEventListener("click",()=>{
    const result=saveVideoDraft({script:input.value,language:$("scriptVideoLanguage").value,scenes});
    status.textContent=result.saved
      ? "Storyboard draft saved on this device."+(result.omittedGeneratedImages?" "+result.omittedGeneratedImages+" generated illustration(s) were left out and can be regenerated after restoring.":"")
      : result.error;
  });
  restoreDraftButton.addEventListener("click",()=>{
    const draft=loadVideoDraft();
    if(!draft){status.textContent="No valid saved storyboard draft was found on this device.";return;}
    input.value=draft.script;
    $("scriptVideoLanguage").value=draft.language;
    count.textContent=input.value.length.toLocaleString()+" / 18,000 characters";
    scenes=draft.scenes.map((scene,i)=>({...scene,id:i,candidates:scene.media?[scene.media]:[]}));
    renderScenes();
    renderExport();
    saveDraftButton.disabled=false;
    status.textContent="Draft restored from this device. Recheck media availability and source credits before exporting.";
  });
  $("planScriptVideo").addEventListener("click",async()=>{
    const api=endpoint(),script=input.value.trim();
    if(!api){toast("Connect your Gemini Worker in the AI Companion first.");return;}
    if(script.length<80){toast("Enter a script of at least 80 characters.");return;}
    const button=$("planScriptVideo");button.disabled=true;list.innerHTML="";exportHost.innerHTML="";
    try{
      status.textContent="Gemini is analyzing the script and building a scene-by-scene storyboard…";
      const response=await fetch(api+"/script-scenes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({script,language:$("scriptVideoLanguage").value}),signal:AbortSignal.timeout(90000)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||!Array.isArray(data.scenes))throw new Error(data.error||"Could not create the storyboard.");
      scenes=data.scenes.slice(0,24).map((s,i)=>({...s,id:i,media:null,candidates:[],imagePrompt:s.searchQuery||s.title}));
      status.textContent="Storyboard ready. Searching free stock media for each scene…";
      renderScenes();
      for(let i=0;i<scenes.length;i++){
        status.textContent="Searching media for scene "+(i+1)+" of "+scenes.length+"…";
        try{
          const q=encodeURIComponent(scenes[i].searchQuery||scenes[i].title);
          const found=await fetch(api+"/media-search?q="+q+"&type=video",{signal:AbortSignal.timeout(30000)});
          const result=await found.json().catch(()=>({}));
          let media=Array.isArray(result.results)?result.results:[];
          if(!media.length){
            const photos=await fetch(api+"/media-search?q="+q+"&type=photo",{signal:AbortSignal.timeout(30000)});
            const photoData=await photos.json().catch(()=>({}));media=Array.isArray(photoData.results)?photoData.results:[];
          }
          scenes[i].candidates=media.slice(0,8);
          scenes[i].media=scenes[i].candidates[0]||null;
        }catch(error){scenes[i].searchError=error.message;}
        renderScenes();
      }
      status.textContent="Scene plan ready. Review the selected visuals, change any scene, then create your video.";
      saveDraftButton.disabled=false;
      renderExport();
    }catch(error){status.textContent=error.message||"Script analysis failed.";}
    finally{button.disabled=false;}
  });
  function renderScenes(){
    list.innerHTML=scenes.map((s,i)=>`
      <article class="script-scene">
        <div class="script-scene-head"><span>SCENE ${i+1} · ${esc((s.visualType||"concept").toUpperCase())}</span><b>${esc(s.title)}</b></div>
        <p>${esc(s.narration)}</p>
        <small class="script-search">Media search: ${esc(s.searchQuery||s.title)}</small>
        <label class="script-label">AI illustration description</label><input class="script-overlay-input" data-image-prompt="${i}" value="${esc(s.imagePrompt||s.searchQuery||s.title)}" maxlength="1800">
        <button type="button" class="quiet" data-generate-image="${i}">Generate AI illustration · about $0.034</button>
        <div class="script-media-row">
          ${s.media? (s.media.type==="video"?'<video muted playsinline preload="metadata" src="'+esc(s.media.previewUrl||s.media.url)+'"></video>':'<img loading="lazy" src="'+esc(s.media.previewUrl||s.media.url)+'" alt="">'):'<div class="script-media-empty">No matching stock media yet. A generated graphic scene will be used.</div>'}
          <div class="script-media-info">${s.media?'<b>'+esc(s.media.provider)+' · '+esc(s.media.type)+'</b><small>'+esc(s.media.author||"Contributor")+'</small>'+(s.media.isGenerated?'<small>AI-generated illustration</small>':'<a href="'+esc(s.media.pageUrl||"#")+'" target="_blank" rel="noopener">Source & license details</a>'):'<b>Graphic fallback</b><small>Uses animated typography and shapes.</small>'}
          <select data-media-scene="${i}"><option value="-1">Use graphic scene</option>${s.candidates.map((m,j)=>'<option value="'+j+'" '+(s.media===m?'selected':'')+'>'+esc(m.provider+' · '+m.type+' · '+(m.author||'Contributor'))+'</option>').join("")}</select>
          <button type="button" class="quiet" data-retry-media="${i}">Search again</button></div>
        </div>
        <label class="script-label">Visual layout</label><select class="script-overlay-input" data-layout-scene="${i}"><option value="editorial" ${(!s.layout||s.layout==="editorial")?"selected":""}>Editorial</option><option value="flashcard" ${s.layout==="flashcard"?"selected":""}>Vocabulary flashcard</option><option value="comparison" ${s.layout==="comparison"?"selected":""}>Two-column comparison</option><option value="quiz" ${s.layout==="quiz"?"selected":""}>Question card</option><option value="mindmap" ${s.layout==="mindmap"?"selected":""}>Mini mind map</option></select><label class="script-label">On-screen text</label><input class="script-overlay-input" data-overlay-scene="${i}" value="${esc(s.onScreenText||s.title)}" maxlength="140">
      </article>`).join("");
    list.querySelectorAll("[data-media-scene]").forEach(el=>el.addEventListener("change",()=>{const i=Number(el.dataset.mediaScene),n=Number(el.value);scenes[i].media=n<0?null:scenes[i].candidates[n];renderScenes();}));
    list.querySelectorAll("[data-overlay-scene]").forEach(el=>el.addEventListener("change",()=>{scenes[Number(el.dataset.overlayScene)].onScreenText=el.value;}));
    list.querySelectorAll("[data-layout-scene]").forEach(el=>el.addEventListener("change",()=>{scenes[Number(el.dataset.layoutScene)].layout=el.value;}));
    list.querySelectorAll("[data-image-prompt]").forEach(el=>el.addEventListener("change",()=>{scenes[Number(el.dataset.imagePrompt)].imagePrompt=el.value;}));
    list.querySelectorAll("[data-generate-image]").forEach(el=>el.addEventListener("click",()=>generateSceneImage(Number(el.dataset.generateImage),el)));
    list.querySelectorAll("[data-retry-media]").forEach(el=>el.addEventListener("click",async()=>{const i=Number(el.dataset.retryMedia);try{const r=await fetch(endpoint()+"/media-search?q="+encodeURIComponent(scenes[i].searchQuery||scenes[i].title)+"&type=video");const d=await r.json();scenes[i].candidates=d.results||[];scenes[i].media=scenes[i].candidates[0]||null;renderScenes();}catch(e){toast("Media search is temporarily unavailable.");}}));
  }
  async function generateSceneImage(index,button){
    const scene=scenes[index],api=endpoint();
    if(!api){toast("Connect the Gemini Worker first.");return;}
    const prompt=String(scene.imagePrompt||scene.searchQuery||scene.title||"").trim();
    if(prompt.length<8){toast("Add a more detailed image description first.");return;}
    button.disabled=true;button.textContent="Generating illustration…";
    status.textContent="Generating an AI illustration for scene "+(index+1)+". This is an optional paid API request.";
    try{
      const response=await fetch(api+"/generate-image",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt,title:scene.title,narration:scene.narration,aspectRatio:"16:9"}),
        signal:AbortSignal.timeout(100000)
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok||!data.imageBase64)throw new Error(data.error||"Image generation failed.");
      const media={type:"photo",url:"data:"+data.mimeType+";base64,"+data.imageBase64,previewUrl:"data:"+data.mimeType+";base64,"+data.imageBase64,provider:"AI generated",author:"Gemini",pageUrl:"",isGenerated:true};
      scene.media=media;scene.candidates=[media,...scene.candidates.filter(item=>!item.isGenerated)].slice(0,8);
      status.textContent="AI illustration created for scene "+(index+1)+". It will be included in the rendered video.";
      renderScenes();
    }catch(error){
      status.textContent=error.message||"Could not generate the illustration.";
      button.disabled=false;button.textContent="Generate AI illustration · about $0.034";
    }
  }
  function renderExport(){
    exportHost.innerHTML='<div class="script-export-panel"><label>Voice<select id="scriptVideoVoice"><option value="en-US-AriaNeural">English US · Aria</option><option value="en-US-GuyNeural">English US · Guy</option><option value="en-GB-SoniaNeural">English UK · Sonia</option><option value="ar-SA-ZariyahNeural">Arabic · Zariyah</option><option value="ar-EG-SalmaNeural">Arabic · Salma</option></select></label><label>Aspect ratio<select id="scriptVideoRatio"><option value="16:9">Landscape · 16:9</option><option value="9:16">Portrait · 9:16</option><option value="1:1">Square · 1:1</option></select></label><button type="button" class="quiet" id="checkScriptVideoQuality">Check scene quality</button><div id="scriptVideoQuality" class="studio-note" aria-live="polite"></div><button class="primary" id="renderScriptVideo">Generate narrated video</button><p class="audio-progress">AI images are generated only when you press a scene button. Gemini image generation has no free API tier; estimated cost is about $0.034 per 1K image, subject to provider pricing and billing.</p><p id="scriptRenderStatus" class="audio-progress">Selected media will be combined with scene narration and source credits.</p><div id="scriptRenderResult"></div></div>';
    $("scriptVideoVoice").value = $("scriptVideoLanguage").value === "ar" ? "ar-SA-ZariyahNeural" : "en-US-AriaNeural";
    $("checkScriptVideoQuality").addEventListener("click",()=>renderQualityReport(inspectVideoScenes(scenes)));
    renderQualityReport(inspectVideoScenes(scenes));
    $("renderScriptVideo").addEventListener("click",()=>renderVideo());
  }
  function renderQualityReport(report){
    const host=$("scriptVideoQuality");
    if(!host)return;
    const errors=report.errors.map(item=>"<li>"+esc(item)+"</li>").join("");
    const warnings=report.warnings.map(item=>"<li>"+esc(item)+"</li>").join("");
    host.innerHTML="<b>Pre-export review · "+report.sceneCount+" scenes</b><p>"+report.wordCount+" spoken words · estimated narration "+report.estimatedNarrationSeconds+" seconds</p>"+
      (errors?"<p><b>Must fix</b></p><ul>"+errors+"</ul>":"<p>No blocking scene errors found.</p>")+
      (warnings?"<p><b>Review these points</b></p><ul>"+warnings+"</ul>":"<p>No additional warnings.</p>");
  }
  async function renderVideo(){
    const button=$("renderScriptVideo"),progress=$("scriptRenderStatus"),result=$("scriptRenderResult"),api=endpoint();
    if(button.disabled)return;
    const quality=inspectVideoScenes(scenes);
    renderQualityReport(quality);
    if(quality.errors.length){progress.textContent="Fix the blocking scene issues shown in the quality review before exporting.";return;}
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){progress.textContent="Your browser does not support video recording. Try an updated Chrome browser.";return;}
    button.disabled=true;result.innerHTML="";
    let audioContext,stream,recorder;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("Web Audio is not supported in this browser.");
      audioContext=new AC();await audioContext.resume();
      const ratio=$("scriptVideoRatio").value,canvas=document.createElement("canvas");
      canvas.width=ratio==="9:16"?540:ratio==="1:1"?720:960;canvas.height=ratio==="9:16"?960:ratio==="1:1"?720:540;
      const ctx=canvas.getContext("2d"),canvasStream=canvas.captureStream(25),dest=audioContext.createMediaStreamDestination();
      stream=new MediaStream([...canvasStream.getVideoTracks(),...dest.stream.getAudioTracks()]);
      const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));
      if(!mime)throw new Error("WebM encoding is not supported by this browser.");
      recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2200000,audioBitsPerSecond:128000});
      const chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error("Video recording failed."));});
      recorder.start(1000);
      for(let i=0;i<scenes.length;i++){
        const scene=scenes[i];progress.textContent="Generating voice and rendering scene "+(i+1)+" of "+scenes.length+"…";
        const narration=String(scene.narration||scene.title).slice(0,3200);
        const response=await fetch(api+"/audio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:narration,voice:$("scriptVideoVoice").value,style:"Clear educational narration, measured pace, articulate pronunciation."}),signal:AbortSignal.timeout(150000)});
        const audioData=await response.json().catch(()=>({}));if(!response.ok||!audioData.audioBase64)throw new Error(audioData.error||"Voice generation failed in scene "+(i+1)+".");
        const bytes=Uint8Array.from(atob(audioData.audioBase64),c=>c.charCodeAt(0));
        const buffer=await audioContext.decodeAudioData(bytes.buffer.slice(0)),source=audioContext.createBufferSource();source.buffer=buffer;source.connect(dest);
        const visual=await loadVisual(scene.media);
        const start=audioContext.currentTime+0.12,duration=buffer.duration;
        source.start(start);
        await animateScene(ctx,canvas,scene,visual,duration,i,scenes.length,start,audioContext);
        if(visual?.video){visual.video.pause();visual.video.remove();}
      }
      recorder.stop();await stopped;
      const blob=new Blob(chunks,{type:mime}),url=URL.createObjectURL(blob),name="lecturecraft-script-video.webm";
      result.innerHTML='<video class="script-final-video" controls playsinline src="'+url+'"></video><a class="primary script-download" download="'+name+'" href="'+url+'">Download video (.webm)</a><p class="studio-note">Media credits are listed below and are also shown briefly in each scene.</p>'+creditsHtml(scenes);
      progress.textContent="Video created. Play it here or download the WebM file.";
    }catch(error){progress.textContent=error.message||"Video export failed.";}
    finally{button.disabled=false;if(recorder&&recorder.state!=="inactive")recorder.stop();if(stream)stream.getTracks().forEach(t=>t.stop());if(audioContext)await audioContext.close().catch(()=>{});}
  }
  function creditsHtml(items){const unique=[...new Map(items.filter(s=>s.media&&!s.media.isGenerated&&s.media.pageUrl).map(s=>[s.media.pageUrl,s.media])).values()];return unique.map(m=>'<p class="script-credit">'+esc(m.provider)+' · '+esc(m.author||"Contributor")+' · <a href="'+esc(m.pageUrl||"#")+'" target="_blank" rel="noopener">Source</a></p>').join("");}
}
async function loadVisual(media){
  if(!media)return null;
  if(media.type==="video"){
    const video=document.createElement("video");video.crossOrigin="anonymous";video.muted=true;video.loop=true;video.playsInline=true;video.preload="auto";video.src=media.url;
    await new Promise(resolve=>{video.onloadeddata=resolve;video.onerror=resolve;setTimeout(resolve,12000);});
    if(video.readyState>=2){await video.play().catch(()=>{});return {video};}
    video.remove();return null;
  }
  const image=new Image();image.crossOrigin="anonymous";
  await new Promise(resolve=>{image.onload=resolve;image.onerror=resolve;image.src=media.url;setTimeout(resolve,10000);});
  return image.complete&&image.naturalWidth?{image}:null;
}
async function animateScene(ctx,canvas,scene,visual,duration,index,total,start,audioContext){
  const w=canvas.width,h=canvas.height,begin=performance.now(),end=begin+duration*1000;
  return new Promise(resolve=>{
    const frame=()=>{
      const elapsed=(performance.now()-begin)/1000,p=Math.min(1,elapsed/duration);
      ctx.fillStyle="#102d32";ctx.fillRect(0,0,w,h);
      const media=visual?.video||visual?.image;
      if(media){const sw=media.videoWidth||media.naturalWidth,sh=media.videoHeight||media.naturalHeight;if(sw&&sh){const scale=Math.max(w/sw,h/sh)*(1+p*.045),dw=sw*scale,dh=sh*scale;ctx.drawImage(media,(w-dw)/2,(h-dh)/2,dw,dh);}}
      else drawGraphic(ctx,w,h,scene,p);
      const gradient=ctx.createLinearGradient(0,h*.35,0,h);gradient.addColorStop(0,"rgba(8,22,28,.08)");gradient.addColorStop(1,"rgba(8,22,28,.92)");ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      if(media)drawMediaLayoutOverlay(ctx,w,h,scene,p);
      ctx.fillStyle="#d7b77b";ctx.font="bold "+Math.max(13,w*.018)+"px Arial";ctx.fillText("LECTURECRAFT  ·  "+(index+1)+"/"+total,w*.055,h*.08);
      ctx.fillStyle="#fff";ctx.font="bold "+Math.max(25,w*.045)+"px Arial";wrap(ctx,scene.onScreenText||scene.title,w*.06,h*.72,w*.86,Math.max(30,w*.052),3);
      ctx.fillStyle="#e1e8e4";ctx.font=Math.max(13,w*.018)+"px Arial";wrap(ctx,scene.title,w*.06,h*.9,w*.8,Math.max(18,w*.024),1);
      if(scene.media?.provider){ctx.fillStyle="rgba(255,255,255,.78)";ctx.font=Math.max(10,w*.012)+"px Arial";ctx.fillText("Visual: "+scene.media.provider+" · "+(scene.media.author||"Contributor"),w*.06,h*.96);}
      if(performance.now()<end)requestAnimationFrame(frame);else resolve();
    };frame();
  });
}

function drawMediaLayoutOverlay(ctx,w,h,scene,p){
  const layout=["editorial","flashcard","comparison","quiz","mindmap"].includes(scene.layout)?scene.layout:"editorial";
  const t=Math.max(0,Math.min(1,(p-.12)/.42)),ease=1-Math.pow(1-t,3);
  const x=w*.06,y=h*.49,bw=w*.88,bh=h*.18;
  ctx.save();ctx.globalAlpha=.94*ease;
  ctx.fillStyle="rgba(13,30,35,.88)";ctx.fillRect(x,y,bw,bh);
  ctx.strokeStyle="rgba(215,183,123,.9)";ctx.lineWidth=Math.max(2,w*.002);ctx.strokeRect(x,y,bw,bh);
  const title=String(scene.onScreenText||scene.title||"").trim();
  ctx.fillStyle="#d7b77b";ctx.font="bold "+Math.max(12,w*.018)+"px Arial";
  const labels={editorial:"KEY IDEA",flashcard:"VOCABULARY",comparison:"COMPARE",quiz:"QUICK CHECK",mindmap:"CONCEPT MAP"};
  ctx.fillText(labels[layout],x+w*.025,y+bh*.28);
  ctx.fillStyle="#fff";ctx.font="bold "+Math.max(18,w*.032)+"px Arial";
  if(layout==="comparison"){
    const parts=title.split(/\s+(?:vs\.?|versus)\s+/i),left=parts[0]||title,right=parts[1]||"Compare";
    ctx.fillStyle="#bce8f4";ctx.fillRect(x+bw*.04,y+bh*.48,bw*.38,bh*.34);
    ctx.fillStyle="#f4c9dc";ctx.fillRect(x+bw*.56,y+bh*.48,bw*.38,bh*.34);
    ctx.fillStyle="#172f38";ctx.font="bold "+Math.max(13,w*.019)+"px Arial";
    wrap(ctx,left,x+bw*.06,y+bh*.7,bw*.34,Math.max(15,w*.023),1);
    wrap(ctx,right,x+bw*.58,y+bh*.7,bw*.34,Math.max(15,w*.023),1);
  }else if(layout==="mindmap"){
    const cx=x+bw*.5,cy=y+bh*.68;ctx.strokeStyle="#d7b77b";ctx.lineWidth=2;
    for(let i=0;i<3;i++){const nx=x+bw*(.18+i*.32);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(nx,y+bh*.45);ctx.stroke();ctx.fillStyle=["#bce8f4","#f4c9dc","#c9efdf"][i];ctx.beginPath();ctx.arc(nx,y+bh*.45,Math.max(5,w*.009),0,Math.PI*2);ctx.fill();}
    ctx.fillStyle="#fff";ctx.font="bold "+Math.max(13,w*.02)+"px Arial";wrap(ctx,title,x+bw*.06,y+bh*.31,bw*.88,Math.max(15,w*.023),1);
  }else{
    ctx.fillStyle="#fff";wrap(ctx,title,x+bw*.04,y+bh*.72,bw*.92,Math.max(20,w*.032),2);
    if(layout==="quiz"){ctx.fillStyle="#f6d48b";ctx.fillRect(x+bw*.78,y+bh*.12,bw*.16,bh*.12);}
    if(layout==="flashcard"){ctx.fillStyle="#bce8f4";ctx.fillRect(x+bw*.82,y+bh*.12,bw*.12,bh*.12);}
  }
  ctx.restore();
}

function drawGraphic(ctx,w,h,scene,p){
  const layout=["editorial","flashcard","comparison","quiz","mindmap"].includes(scene.layout)?scene.layout:"editorial";
  const title=String(scene.onScreenText||scene.title||"").trim(),subtitle=String(scene.title||"").trim();
  const narration=String(scene.narration||"").trim();
  const cream="#fff8e9",ink="#24212a",burgundy="#702b38",blue="#bce8f4",pink="#f4c9dc",yellow="#f6d48b",mint="#c9efdf";
  const ease=t=>{const x=Math.max(0,Math.min(1,t));return 1-Math.pow(1-x,3);};
  const reveal=(text,max)=>String(text||"").slice(0,Math.max(0,Math.floor(String(text||"").length*Math.min(1,max))));
  const panel=(x,y,bw,bh,color,alpha=1)=>{ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.fillRect(x,y,bw,bh);ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1,w*.0025);ctx.strokeRect(x,y,bw,bh);ctx.restore();};
  ctx.clearRect(0,0,w,h);
  if(layout==="flashcard"){
    ctx.fillStyle=cream;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=burgundy;ctx.font="bold "+Math.max(13,w*.022)+"px Arial";ctx.fillText("KEY TERM",w*.08,h*.12);
    const t=ease((p-.08)/.55),cw=w*.76,ch=h*.42,x=(w-cw)/2,y=h*.27+(1-t)*h*.16;
    ctx.save();ctx.globalAlpha=t;ctx.translate(w/2,0);ctx.scale(.88+.12*t,1);ctx.translate(-w/2,0);
    panel(x,y,cw,ch,p>.62?pink:blue);
    ctx.fillStyle=ink;ctx.font="bold "+Math.max(28,w*.064)+"px Arial";wrap(ctx,reveal(title,p>.3?1:(p-.12)/.18),x+w*.05,y+ch*.48,cw*.9,Math.max(34,w*.075),2);
    ctx.restore();
    const st=ease((p-.52)/.3);ctx.save();ctx.globalAlpha=st;ctx.fillStyle=burgundy;ctx.font="bold "+Math.max(15,w*.024)+"px Arial";wrap(ctx,subtitle,w*.12,h*.82,w*.76,Math.max(22,w*.032),2);ctx.restore();
    ctx.fillStyle="#d9c8aa";ctx.fillRect(w*.12,h*.91,w*.76,h*.008);ctx.fillStyle=burgundy;ctx.fillRect(w*.12,h*.91,w*.76*Math.min(1,p),h*.008);return;
  }
  if(layout==="comparison"){
    ctx.fillStyle=cream;ctx.fillRect(0,0,w,h);
    const gap=w*.045,cw=(w*.84-gap)/2,ch=h*.43,y=h*.25,left=w*.08;
    const parts=title.split(/\s+(?:vs\.?|versus)\s+/i),labels=[parts[0]||subtitle,parts[1]||"Compare the key idea"];
    const t1=ease((p-.05)/.42),t2=ease((p-.3)/.42);
    [[left,blue,labels[0],t1,-1],[left+cw+gap,pink,labels[1],t2,1]].forEach(([x,color,label,t,direction])=>{
      ctx.save();ctx.globalAlpha=t;ctx.translate(direction*(1-t)*w*.18,0);panel(x,y,cw,ch,color,t);
      ctx.fillStyle=ink;ctx.font="bold "+Math.max(22,w*.042)+"px Arial";wrap(ctx,reveal(label,t),x+w*.025,y+ch*.43,cw-w*.05,Math.max(28,w*.05),4);ctx.restore();
    });
    const vs=ease((p-.55)/.2);ctx.save();ctx.globalAlpha=vs;ctx.fillStyle=burgundy;ctx.font="bold "+Math.max(18,w*.035)+"px Arial";ctx.textAlign="center";ctx.fillText("VS",w/2,h*.79);ctx.textAlign="start";ctx.restore();
    ctx.fillStyle="#d9c8aa";ctx.fillRect(w*.12,h*.88,w*.76,h*.009);ctx.fillStyle=burgundy;ctx.fillRect(w*.12,h*.88,w*.76*Math.min(1,p),h*.009);return;
  }
  if(layout==="quiz"){
    ctx.fillStyle="#f8efd9";ctx.fillRect(0,0,w,h);ctx.fillStyle=burgundy;ctx.fillRect(0,0,w,h*.18);
    ctx.fillStyle="#fff";ctx.font="bold "+Math.max(14,w*.024)+"px Arial";ctx.fillText("THINK IT THROUGH",w*.07,h*.115);
    const q=ease((p-.08)/.42);ctx.save();ctx.globalAlpha=q;ctx.fillStyle=ink;ctx.font="bold "+Math.max(27,w*.052)+"px Arial";wrap(ctx,reveal(title,q),w*.09,h*.39,w*.82,Math.max(34,w*.065),4);ctx.restore();
    const answer=ease((p-.62)/.25);ctx.save();ctx.globalAlpha=answer;panel(w*.12,h*.69,w*.76,h*.14,yellow,answer);ctx.fillStyle=ink;ctx.font="bold "+Math.max(15,w*.026)+"px Arial";wrap(ctx,subtitle,w*.16,h*.77,w*.68,Math.max(20,w*.034),2);ctx.restore();return;
  }
  if(layout==="mindmap"){
    ctx.fillStyle="#fbf5e9";ctx.fillRect(0,0,w,h);
    const cx=w/2,cy=h*.48,r=Math.min(w,h)*.12;
    const labels=narration.split(/[.!?;]+/).map(x=>x.trim()).filter(Boolean).slice(0,4),colors=[blue,pink,yellow,mint];
    labels.forEach((label,i)=>{
      const a=-Math.PI/2+i*Math.PI/2,dx=Math.cos(a)*w*.29,dy=Math.sin(a)*h*.27,t=ease((p-.12-i*.13)/.34);
      ctx.save();ctx.globalAlpha=t;ctx.strokeStyle="#887d73";ctx.lineWidth=Math.max(2,w*.003);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+dx*t,cy+dy*t);ctx.stroke();
      if(t>.15){panel(cx+dx-w*.13,cy+dy-h*.065,w*.26,h*.13,colors[i],t);ctx.fillStyle=ink;ctx.font="bold "+Math.max(12,w*.019)+"px Arial";wrap(ctx,reveal(label,t),cx+dx-w*.115,cy+dy-h*.012,w*.23,Math.max(15,w*.023),3);}ctx.restore();
    });
    const center=ease((p-.02)/.32);ctx.save();ctx.globalAlpha=center;ctx.fillStyle=burgundy;ctx.beginPath();ctx.arc(cx,cy,r*center,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.font="bold "+Math.max(16,w*.026)+"px Arial";wrap(ctx,reveal(title,center),cx-r*.78,cy+6,r*1.56,Math.max(19,w*.03),3);ctx.restore();return;
  }
  ctx.fillStyle="#173e43";ctx.fillRect(0,0,w,h);
  const cx=w/2,cy=h*.43,r=Math.min(w,h)*(.12+ease(p)*.025);
  ctx.strokeStyle="#b78c4d";ctx.lineWidth=Math.max(2,w*.003);
  for(let i=0;i<5;i++){const t=ease((p-i*.09)/.28),a=i*Math.PI*2/5;ctx.beginPath();ctx.arc(cx+Math.cos(a)*r*1.8,cy+Math.sin(a)*r*1.4,r*.45*t,0,Math.PI*2);ctx.stroke();}
  const titleAlpha=ease((p-.22)/.4);ctx.save();ctx.globalAlpha=titleAlpha;ctx.fillStyle="#f7f4e9";ctx.font="bold "+Math.max(24,w*.04)+"px Arial";wrap(ctx,reveal(subtitle,titleAlpha),cx-w*.38,cy+Math.min(h*.22,r*2.5),w*.76,Math.max(30,w*.05),3);ctx.restore();
  const progressW=w*.58;ctx.fillStyle="rgba(255,255,255,.22)";ctx.fillRect((w-progressW)/2,h*.82,progressW,h*.009);ctx.fillStyle="#d7b77b";ctx.fillRect((w-progressW)/2,h*.82,progressW*Math.min(1,p),h*.009);
}
function wrap(ctx,text,x,y,maxWidth,lineHeight,maxLines){
  const words=String(text||"").split(/\s+/);let line="",lines=[];
  for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;if(lines.length>=maxLines)break;}else line=test;}
  if(line&&lines.length<maxLines)lines.push(line);lines.forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));
}
