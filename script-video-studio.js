import { inspectVideoScenes } from "./video-quality.js";
import { loadVideoDraft, saveVideoDraft } from "./video-drafts.js";
import { createAudioCacheKey, getCachedAudioSegment, saveCachedAudioSegment } from "./video-production-cache.js";
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const endpoint = () => (sessionStorage.getItem("lecturecraft-ai-endpoint") || "").replace(/\/+$/, "");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const combinedSignal = (signal, timeoutMs) => AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : signal;

export function renderScriptVideoStudio(output, toast) {
  output.innerHTML = `
    <div class="output-kicker">SCRIPT TO VIDEO STUDIO</div>
    <h3>Turn a script into a narrated video</h3>
    <p class="output-help">Paste a script, generate a scene plan, search free media libraries, review each scene, then render a narrated WebM video. Your script is split into short voice segments for more reliable generation.</p>
    <label class="script-label" for="scriptVideoText">Your script</label>
    <textarea id="scriptVideoText" class="script-text" maxlength="18000" placeholder="Paste your complete narration or educational script here…"></textarea>
    <div class="script-toolbar"><span id="scriptCount">0 / 18,000 characters</span><select id="scriptVideoLanguage"><option value="en">English narration</option><option value="ar">Arabic narration</option></select><button class="quiet" type="button" id="saveScriptVideoDraft" disabled>Save draft</button><button class="quiet" type="button" id="restoreScriptVideoDraft">Restore draft</button><button class="primary" id="planScriptVideo">Analyze script & find scenes</button><button class="quiet" type="button" id="cancelScriptVideo" hidden>Cancel operation</button></div>
    <div id="scriptVideoStatus" class="audio-progress" aria-live="polite">Connect the Gemini Worker in the AI Companion first. Media search uses configured free libraries.</div>
    <div id="scriptSceneList"></div>
    <div id="scriptVideoExport"></div>`;
  const input=$("scriptVideoText"), count=$("scriptCount"), status=$("scriptVideoStatus"), list=$("scriptSceneList"), exportHost=$("scriptVideoExport");
  let scenes=[];
  let activeController=null;
  const cancelButton=$("cancelScriptVideo");
  cancelButton.addEventListener("click",()=>activeController?.abort());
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
    const button=$("planScriptVideo"),controller=new AbortController();activeController=controller;cancelButton.hidden=false;button.disabled=true;list.innerHTML="";exportHost.innerHTML="";
    try{
      status.textContent="Gemini is analyzing the script and building a scene-by-scene storyboard…";
      const response=await fetch(api+"/script-scenes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({script,language:$("scriptVideoLanguage").value}),signal:combinedSignal(controller.signal,90000)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||!Array.isArray(data.scenes))throw new Error(data.error||"Could not create the storyboard.");
      scenes=data.scenes.slice(0,24).map((s,i)=>({...s,id:i,media:null,candidates:[],imagePrompt:s.searchQuery||s.title}));
      status.textContent="Storyboard ready. Searching free stock media for each scene…";
      renderScenes();
      for(let i=0;i<scenes.length;i++){
        if(controller.signal.aborted)throw new DOMException("Operation cancelled.","AbortError");
        status.textContent="Searching media for scene "+(i+1)+" of "+scenes.length+"…";
        try{
          const q=encodeURIComponent(scenes[i].searchQuery||scenes[i].title);
          const found=await fetch(api+"/media-search?q="+q+"&type=video",{signal:combinedSignal(controller.signal,30000)});
          const result=await found.json().catch(()=>({}));
          let media=Array.isArray(result.results)?result.results:[];
          if(!media.length){
            const photos=await fetch(api+"/media-search?q="+q+"&type=photo",{signal:combinedSignal(controller.signal,30000)});
            const photoData=await photos.json().catch(()=>({}));media=Array.isArray(photoData.results)?photoData.results:[];
          }
          scenes[i].candidates=media.slice(0,8);
          scenes[i].media=scenes[i].candidates[0]||null;
        }catch(error){if(error?.name==="AbortError")throw error;scenes[i].searchError=error.message;}
        renderScenes();
      }
      status.textContent="Scene plan ready. Review the selected visuals, change any scene, then create your video.";
      saveDraftButton.disabled=false;
      renderExport();
    }catch(error){status.textContent=error.message||"Script analysis failed.";}
    finally{button.disabled=false;if(activeController===controller)activeController=null;cancelButton.hidden=true;}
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
    exportHost.innerHTML='<div class="script-export-panel"><label>Voice<select id="scriptVideoVoice"><option value="en-US-AriaNeural">English US · Aria</option><option value="en-US-GuyNeural">English US · Guy</option><option value="en-GB-SoniaNeural">English UK · Sonia</option><option value="ar-SA-ZariyahNeural">Arabic · Zariyah</option><option value="ar-EG-SalmaNeural">Arabic · Salma</option></select></label><label>Aspect ratio<select id="scriptVideoRatio"><option value="16:9">Landscape · 16:9</option><option value="9:16">Portrait · 9:16</option><option value="1:1">Square · 1:1</option></select></label><button type="button" class="quiet" id="checkScriptVideoQuality">Check scene quality</button><div id="scriptVideoQuality" class="studio-note" aria-live="polite"></div><button class="primary" id="renderScriptVideo">Generate narrated video</button><p class="audio-progress">AI images are generated only when you press a scene button. Gemini image generation has no free API tier; estimated cost is about $0.034 per 1K image, subject to provider pricing and billing.</p><p id="scriptRenderStatus" class="audio-progress">Selected media will be combined with scene narration and source credits.</p><progress id="scriptRenderProgress" max="100" value="0" aria-label="Video production progress" style="width:100%;height:10px"></progress><div id="scriptRenderResult"></div></div>';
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
    const controller=new AbortController();activeController=controller;cancelButton.hidden=false;
    button.disabled=true;result.innerHTML="";$("scriptRenderProgress").value=0;
    let audioContext,stream,recorder,activeAudioSource,cachedSegments=0,generatedSegments=0;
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
        if(controller.signal.aborted)throw new DOMException("Operation cancelled.","AbortError");
        const scene=scenes[i],narration=String(scene.narration||scene.title).slice(0,3200);
        const voice=$("scriptVideoVoice").value,style="Clear educational narration, measured pace, articulate pronunciation.";
        const cacheKey=await createAudioCacheKey({text:narration,voice,style});
        let cached=await getCachedAudioSegment(cacheKey),audioBlob;
        if(cached?.blob){audioBlob=cached.blob;cachedSegments++;progress.textContent="Restoring saved narration and rendering scene "+(i+1)+" of "+scenes.length+"…";}
        else{
          progress.textContent="Generating narration "+(i+1)+" of "+scenes.length+"…";
          const response=await fetch(api+"/audio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:narration,voice,style}),signal:combinedSignal(controller.signal,150000)});
          const audioData=await response.json().catch(()=>({}));if(!response.ok||!audioData.audioBase64)throw new Error(audioData.error||"Voice generation failed in scene "+(i+1)+".");
          const bytes=Uint8Array.from(atob(audioData.audioBase64),c=>c.charCodeAt(0));
          audioBlob=new Blob([bytes],{type:audioData.mimeType||"audio/mpeg"});
          await saveCachedAudioSegment(cacheKey,audioBlob,audioData.mimeType);
          generatedSegments++;
        }
        if(controller.signal.aborted)throw new DOMException("Operation cancelled.","AbortError");
        const buffer=await audioContext.decodeAudioData(await audioBlob.arrayBuffer()),source=audioContext.createBufferSource();activeAudioSource=source;source.buffer=buffer;source.connect(dest);
        const visual=await loadVisual(scene.media);
        const start=audioContext.currentTime+0.12,duration=buffer.duration;
        source.start(start);
        await animateScene(ctx,canvas,scene,visual,duration,i,scenes.length,start,audioContext,controller.signal,value=>{$("scriptRenderProgress").value=Math.round(value*100);});
        activeAudioSource=null;
        if(visual?.video){visual.video.pause();visual.video.remove();}
      }
      recorder.stop();await stopped;
      const blob=new Blob(chunks,{type:mime}),url=URL.createObjectURL(blob),name="lecturecraft-script-video.webm";
      result.innerHTML='<video class="script-final-video" controls playsinline src="'+url+'"></video><a class="primary script-download" download="'+name+'" href="'+url+'">Download video (.webm)</a><p class="studio-note">Media credits are listed below and are also shown briefly in each scene.</p>'+creditsHtml(scenes);
      $("scriptRenderProgress").value=100;
      progress.textContent="Video created. Play it here or download the WebM file. Narration reused: "+cachedSegments+" segment(s); newly generated: "+generatedSegments+". Cached audio stays on this device for later retries.";
    }catch(error){progress.textContent=error?.name==="AbortError"?"Video production cancelled. Completed narration segments have been saved locally for the next attempt.":(error.message||"Video export failed.");}
    finally{if(activeAudioSource){try{activeAudioSource.stop();}catch{}}button.disabled=false;if(recorder&&recorder.state!=="inactive")recorder.stop();if(stream)stream.getTracks().forEach(t=>t.stop());if(audioContext)await audioContext.close().catch(()=>{});if(activeController===controller)activeController=null;cancelButton.hidden=true;}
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
async function animateScene(ctx,canvas,scene,visual,duration,index,total,start,audioContext,signal,onProgress){
  const w=canvas.width,h=canvas.height,begin=performance.now(),end=begin+duration*1000;
  return new Promise((resolve,reject)=>{
    const frame=()=>{
      if(signal?.aborted){reject(new DOMException("Operation cancelled.","AbortError"));return;}
      const elapsed=(performance.now()-begin)/1000,p=Math.min(1,elapsed/duration);
      ctx.fillStyle="#102d32";ctx.fillRect(0,0,w,h);
      const media=visual?.video||visual?.image;
      if(media){const sw=media.videoWidth||media.naturalWidth,sh=media.videoHeight||media.naturalHeight;if(sw&&sh){const scale=Math.max(w/sw,h/sh)*(1+p*.045),dw=sw*scale,dh=sh*scale;ctx.drawImage(media,(w-dw)/2,(h-dh)/2,dw,dh);}}
      else drawGraphic(ctx,w,h,scene,p);
      const gradient=ctx.createLinearGradient(0,h*.35,0,h);gradient.addColorStop(0,"rgba(8,22,28,.08)");gradient.addColorStop(1,"rgba(8,22,28,.92)");ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      if(media){
        drawMediaLayoutOverlay(ctx,w,h,scene,p);
      }else{
        // The graphic templates already render their own title and supporting text.
        // Do not paint the generic caption a second time over the template.
        ctx.fillStyle="#d7b77b";ctx.font="bold "+Math.max(13,w*.018)+"px Arial";
        ctx.fillText("LECTURECRAFT  ·  "+(index+1)+"/"+total,w*.055,h*.08);
      }
      if(scene.media?.provider){
        ctx.fillStyle="rgba(255,255,255,.78)";ctx.font=Math.max(10,w*.012)+"px Arial";
        ctx.fillText("Visual: "+scene.media.provider+" · "+(scene.media.author||"Contributor"),w*.06,h*.96);
      }
      onProgress?.((index+p)/total);
      if(performance.now()<end)requestAnimationFrame(frame);else resolve();
    };frame();
  });
}

function getSceneLayoutContent(scene){
  const title=String(scene?.onScreenText||scene?.title||"").trim();
  const narration=String(scene?.narration||"").trim();
  const sentences=narration.split(/(?<=[.!?؟])\s+|[؛;]+|\n+/).map(x=>x.trim()).filter(Boolean);
  const distinct=sentences.filter(x=>x.toLowerCase()!==title.toLowerCase());
  const first=distinct[0]||sentences[0]||"";
  const second=distinct[1]||"";
  const comparisonText=[title,narration].join(" ");
  const compared=comparisonText.match(/(.{2,70}?)\s+(?:vs\.?|versus|compared with|compared to|مقابل|بينما)\s+(.{2,70}?)(?:[.!?؟،;]|$)/i);
  const clauses=first.split(/\s+(?:while|whereas|but|and|بينما|لكن|و)\s+/i).map(x=>x.trim()).filter(Boolean);
  const left=(compared?.[1]||clauses[0]||sentences[0]||title).trim();
  const right=(compared?.[2]||clauses[1]||second||"Key difference").trim();
  const answer=(first&&first.toLowerCase()!==title.toLowerCase()?first:second)||"Review the explanation in the narration.";
  const nodes=(distinct.length?distinct:sentences).slice(0,4);
  return {
    title:title||"Key idea",
    term:title||"Key term",
    definition:first||"A key term explained in this lesson.",
    left:left.slice(0,100),
    right:right.slice(0,100),
    question:/[?؟]$/.test(title)?title:"What should you remember about "+(title||"this topic")+"?",
    answer:answer.slice(0,180),
    nodes:nodes.length?nodes:["Main idea","Important detail","Example"]
  };
}
function drawMediaLayoutOverlay(ctx,w,h,scene,p){
  const layout=["editorial","flashcard","comparison","quiz","mindmap"].includes(scene.layout)?scene.layout:"editorial";
  const data=getSceneLayoutContent(scene);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>{const t=clamp(v);return 1-Math.pow(1-t,3);};
  const appear=ease((p-.08)/.36);
  const x=w*.055,y=h*.43,bw=w*.89,bh=h*.43;
  const rtl=/[\u0600-\u06FF]/.test([data.title,data.definition,data.answer].join(" "));
  ctx.save();
  ctx.globalAlpha=.96*appear;
  ctx.fillStyle="rgba(13,30,35,.92)";ctx.fillRect(x,y,bw,bh);
  ctx.strokeStyle="rgba(215,183,123,.95)";ctx.lineWidth=Math.max(2,w*.002);ctx.strokeRect(x,y,bw,bh);
  ctx.direction=rtl?"rtl":"ltr";ctx.textAlign=rtl?"right":"left";
  const tx=rtl?x+bw*.94:x+bw*.06, max=bw*.82;
  const label={editorial:"KEY IDEA",flashcard:"VOCABULARY",comparison:"COMPARE",quiz:"QUICK CHECK",mindmap:"CONCEPT MAP"}[layout];
  ctx.fillStyle="#d7b77b";ctx.font="bold "+Math.max(12,w*.018)+"px Arial";ctx.fillText(label,tx,y+bh*.17);
  const draw=(text,yy,size,color="#fff",alpha=1,lines=2)=>{
    ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.font="bold "+Math.max(15,w*size)+"px Arial";
    wrap(ctx,String(text||""),tx,yy,max,Math.max(19,w*size*1.18),lines);ctx.restore();
  };
  if(layout==="flashcard"){
    draw(data.term,y+bh*.48,.039,"#bce8f4",ease((p-.18)/.28),2);
    ctx.fillStyle="rgba(188,232,244,.22)";ctx.fillRect(x+bw*.05,y+bh*.57,bw*.9,Math.max(2,h*.003));
    draw(data.definition,y+bh*.78,.021,"#fff",ease((p-.48)/.28),2);
  }else if(layout==="comparison"){
    const gap=bw*.045,cw=(bw-gap)*.5,top=y+bh*.3,ch=bh*.58;
    [[x, data.left,"#bce8f4",ease((p-.15)/.3)],[x+cw+gap,data.right,"#f4c9dc",ease((p-.38)/.3)]].forEach(([px,label,color,a])=>{
      ctx.save();ctx.globalAlpha=a;ctx.fillStyle=color;ctx.fillRect(px,top,cw,ch);ctx.fillStyle="#172f38";ctx.font="bold "+Math.max(12,w*.018)+"px Arial";
      ctx.textAlign=rtl?"right":"left";wrap(ctx,label,rtl?px+cw*.92:px+cw*.08,top+ch*.56,cw*.84,Math.max(15,w*.022),3);ctx.restore();
    });
    ctx.textAlign=rtl?"right":"left";
  }else if(layout==="quiz"){
    draw(data.question,y+bh*.48,.032,"#fff",ease((p-.12)/.3),3);
    const answerT=ease((p-.62)/.22);
    ctx.save();ctx.globalAlpha=answerT;ctx.fillStyle="#f6d48b";ctx.fillRect(x+bw*.045,y+bh*.65,bw*.91,bh*.27);ctx.fillStyle="#24212a";ctx.font="bold "+Math.max(12,w*.018)+"px Arial";
    wrap(ctx,"ANSWER · "+data.answer,rtl?x+bw*.92:x+bw*.08,y+bh*.82,bw*.84,Math.max(15,w*.022),2);ctx.restore();
  }else if(layout==="mindmap"){
    const cx=x+bw*.5,cy=y+bh*.52,rad=Math.min(bw*.12,bh*.18);
    ctx.save();ctx.fillStyle="#702b38";ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff";ctx.font="bold "+Math.max(11,w*.016)+"px Arial";ctx.textAlign="center";wrap(ctx,data.title,cx-rad*.82,cy+4,rad*1.64,Math.max(13,w*.019),2);
    data.nodes.forEach((node,i)=>{const angle=-Math.PI/2+i*Math.PI/2,distX=bw*.34,distY=bh*.32,nx=cx+Math.cos(angle)*distX,ny=cy+Math.sin(angle)*distY,t=ease((p-.22-i*.12)/.24);
      ctx.save();ctx.globalAlpha=t;ctx.strokeStyle="#d7b77b";ctx.lineWidth=Math.max(2,w*.002);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+(nx-cx)*t,cy+(ny-cy)*t);ctx.stroke();
      ctx.fillStyle=["#bce8f4","#f4c9dc","#f6d48b","#c9efdf"][i];ctx.fillRect(nx-bw*.12,ny-bh*.075,bw*.24,bh*.15);
      ctx.fillStyle="#24212a";ctx.font="bold "+Math.max(10,w*.014)+"px Arial";ctx.textAlign="center";wrap(ctx,node,nx-bw*.105,ny+4,bw*.21,Math.max(12,w*.017),2);ctx.restore();
    });ctx.restore();
  }else{
    draw(data.title,y+bh*.48,.036,"#fff",ease((p-.14)/.28),2);
    draw(data.definition,y+bh*.78,.021,"#c9efdf",ease((p-.48)/.25),2);
  }
  ctx.restore();
}
function drawGraphic(ctx,w,h,scene,p){
  const layout=["editorial","flashcard","comparison","quiz","mindmap"].includes(scene.layout)?scene.layout:"editorial";
  const bg=ctx.createLinearGradient(0,0,w,h);
  if(layout==="flashcard"){bg.addColorStop(0,"#173e43");bg.addColorStop(1,"#315c61");}
  else if(layout==="comparison"){bg.addColorStop(0,"#242d43");bg.addColorStop(1,"#4a526a");}
  else if(layout==="quiz"){bg.addColorStop(0,"#442b3a");bg.addColorStop(1,"#754052");}
  else if(layout==="mindmap"){bg.addColorStop(0,"#183d45");bg.addColorStop(1,"#345b59");}
  else{bg.addColorStop(0,"#173e43");bg.addColorStop(1,"#263e55");}
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(w*.5,h*.32,1,w*.5,h*.32,Math.max(w,h)*.55);
  glow.addColorStop(0,"rgba(255,255,255,.12)");glow.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  drawMediaLayoutOverlay(ctx,w,h,scene,p);
}
function wrap(ctx,text,x,y,maxWidth,lineHeight,maxLines){
  const words=String(text||"").split(/\s+/);let line="",lines=[];
  for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;if(lines.length>=maxLines)break;}else line=test;}
  if(line&&lines.length<maxLines)lines.push(line);lines.forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));
}
