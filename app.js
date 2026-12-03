const $ = (id) => document.getElementById(id);
const state = { file: null, text: "", sections: [], title: "", pageCount: 0, fileName: "" };
const dictionary = {
  "assess":"يُقيِّم","assessment":"تقييم","analyze":"يُحلِّل","analysis":"تحليل","approach":"نهج / مقاربة",
  "archaic":"قديم متقادِم","benevolent":"خَيِّر / مُحسن","commence":"يبدأ / يشرع","concept":"مفهوم",
  "conclude":"يستنتج / يختتم","conclusion":"خاتمة / استنتاج","consequence":"نتيجة / عاقبة","criteria":"معايير",
  "define":"يُعرِّف","definition":"تعريف","demonstrate":"يُوضّح / يُبرهن","derive":"يشتق / يستخلص",
  "evidence":"دليل / أدلة","factor":"عامل","function":"وظيفة","identify":"يُحدّد","illustrate":"يُوضّح بمثال",
  "impact":"تأثير","indicate":"يُشير إلى","interpret":"يُفسّر","interpretation":"تفسير",
  "method":"طريقة / منهج","methodology":"منهجية","objective":"هدف","obtain":"يحصل على",
  "occur":"يحدث / يقع","principle":"مبدأ","process":"عملية","require":"يتطلّب","research":"بحث علمي",
  "significant":"مهم / ذو دلالة","structure":"بنية / هيكل","theory":"نظرية","variable":"متغيّر",
  "abundant":"وفير","accurate":"دقيق","adapt":"يتكيّف / يُعدّل","adequate":"كافٍ / ملائم",
  "altitude":"ارتفاع","aquatic":"مائي","barren":"قاحل / جَدْب","coastline":"خط الساحل",
  "dense":"كثيف","dignity":"كرامة","diverse":"متنوّع","environment":"بيئة",
  "estimate":"يُقدّر / تقدير","expand":"يتوسّع","feature":"سِمة / خاصية","fundamental":"أساسي / جوهري",
  "independent":"مستقل","maintain":"يحافظ على","previous":"سابق","primary":"أولي / رئيسي",
  "relevant":"ذو صلة","resource":"مورد","specific":"محدّد","sufficient":"كافٍ","theoretical":"نظري"
};
const drop = $("drop"), fileInput = $("file"), make = $("make"), paper = $("paper");
function toast(message) { const el=$("toast"); el.textContent=message; el.style.display="block"; clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.style.display="none",3200); }
function loadScript(url) { return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=url;s.onload=resolve;s.onerror=()=>reject(new Error("A document-reading library could not load. Check your connection and try again."));document.head.appendChild(s);}); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function choose(file) {
  if (!file) return;
  const ext=file.name.split(".").pop().toLowerCase();
  if (!["pdf","docx","txt"].includes(ext)) { toast("Please choose a PDF, DOCX or TXT file."); return; }
  if (file.size > 40*1024*1024) { toast("This file is larger than the 40 MB limit."); return; }
  state.file=file; state.fileName=file.name;
  $("filename").textContent=file.name+" · "+(file.size/1024/1024).toFixed(2)+" MB";
  make.disabled=false; $("status").textContent="File selected";
}
drop.addEventListener("click",()=>fileInput.click());
drop.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fileInput.click();}});
drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("over");});
drop.addEventListener("dragleave",()=>drop.classList.remove("over"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("over");choose(e.dataTransfer.files[0]);});
fileInput.addEventListener("change",()=>choose(fileInput.files[0]));
async function extractText(file) {
  const ext=file.name.split(".").pop().toLowerCase();
  if(ext==="txt") return {text:await file.text(),pages:1};
  if(ext==="docx") {
    if(!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.9.0/mammoth.browser.js");
    const result=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
    return {text:result.value,pages:null};
  }
  const pdfjs=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs";
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  const pages=[];
  for(let i=1;i<=pdf.numPages;i++){
    $("status").textContent="Reading PDF page "+i+" of "+pdf.numPages+"…";
    const page=await pdf.getPage(i),content=await page.getTextContent();
    const lines=[]; let line="",lastY=null;
    for(const item of content.items){
      if(!item.str) continue;
      const y=item.transform ? Math.round(item.transform[5]) : null;
      if(lastY!==null && y!==null && Math.abs(y-lastY)>3){if(line.trim())lines.push(line.trim());line="";}
      line+=(line?" ":"")+item.str; lastY=y;
    }
    if(line.trim())lines.push(line.trim());
    pages.push(lines.join("\n"));
  }
  return {text:pages.join("\n\n"),pages:pdf.numPages};
}
function splitSections(text) {
  const lines=text.replace(/\r/g,"").split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const title=(lines[0]||state.fileName.replace(/\.[^.]+$/,"")).slice(0,180);
  const sections=[]; let current={heading:"Introduction",body:[]};
  const isHeading=line=>{
    if(line.length>100||line.length<3) return false;
    if(/^(chapter|unit|lesson|part|section|module|lecture|introduction|conclusion|summary|references|objectives|learning outcomes)\b/i.test(line)) return true;
    if(/^\d+(\.\d+)*[.)]?\s+\S/.test(line)) return true;
    const letters=line.replace(/[^A-Za-z]/g,"");
    return letters.length>4 && line.length<72 && line===line.toUpperCase() && !/[.!?]$/.test(line);
  };
  for(let i=1;i<lines.length;i++){
    const line=lines[i];
    if(isHeading(line) && current.body.length){sections.push(current);current={heading:line,body:[]};}
    else current.body.push(line);
  }
  if(current.body.length) sections.push(current);
  return {title,sections:sections.length?sections:[{heading:"Lecture content",body:lines.slice(1)}]};
}
function currentOptions(){return {keep:$("keepOriginal").checked,highlight:$("highlight").checked,glossary:$("arabicGlossary").checked,inline:$("inlineArabic").checked};}
function findTerms(text){
  const lower=text.toLowerCase(),found=[];
  Object.keys(dictionary).forEach(word=>{const re=new RegExp("\\b"+word.replace(/[.*+?^$()|[\]\\]/g,"\\$&")+"\\b","i");if(re.test(lower))found.push(word);});
  return found.sort((a,b)=>a.localeCompare(b));
}
function annotate(text,opts){
  if(!opts.highlight&&!opts.inline) return escapeHtml(text);
  const keys=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
  const re=new RegExp("\\b("+keys.map(x=>x.replace(/[.*+?^$()|[\]\\]/g,"\\$&")).join("|")+")\\b","gi");
  let out="",last=0,m;
  while((m=re.exec(text))!==null){
    out+=escapeHtml(text.slice(last,m.index));
    const word=m[0],meaning=dictionary[word.toLowerCase()];
    out+=(opts.highlight?'<mark class="term">'+escapeHtml(word)+'</mark>':escapeHtml(word));
    if(opts.inline&&meaning) out+=' <span class="translation">('+escapeHtml(meaning)+')</span>';
    last=m.index+word.length;
  }
  return out+escapeHtml(text.slice(last));
}
function render(){
  const opts=currentOptions(),title=state.title||"Untitled lecture";
  paper.dataset.style=$("style").value;
  const blocks=state.sections.map((s,i)=>{
    const body=opts.keep?s.body:s.body.map(x=>x.replace(/\[[^\]]*\]/g,""));
    const text=body.join("\n\n");
    return '<section class="section"><h2 contenteditable="true" data-heading="'+i+'">'+escapeHtml(s.heading)+'</h2><p contenteditable="true" data-body="'+i+'">'+annotate(text,opts)+'</p></section>';
  }).join("");
  const all=state.sections.map(s=>s.heading+"\n"+s.body.join("\n")).join("\n");
  const terms=opts.glossary?findTerms(all):[];
  const glossary=terms.length?'<aside class="glossary"><h3>Key vocabulary · مفردات أساسية</h3>'+terms.map(w=>'<div class="glossary-item"><b>'+escapeHtml(w)+'</b><span>'+escapeHtml(dictionary[w])+'</span></div>').join("")+'</aside>':"";
  paper.innerHTML='<div class="paper-top"><span>LectureCraft · Study edition</span><span>'+new Date().toLocaleDateString()+'</span></div><h1 class="doc-title" contenteditable="true" id="editableTitle">'+escapeHtml(title)+'</h1><div class="doc-meta">SOURCE: '+escapeHtml(state.fileName.toUpperCase())+' · REVIEW AND EDIT BEFORE EXPORT</div>'+blocks+glossary+'<p class="empty-note">Arabic entries are dictionary suggestions. Verify the intended meaning in context.</p>';
  $("editableTitle").addEventListener("input",e=>state.title=e.currentTarget.innerText.trim());
  paper.querySelectorAll("[data-heading]").forEach(el=>el.addEventListener("input",e=>{state.sections[Number(e.currentTarget.dataset.heading)].heading=e.currentTarget.innerText.trim();}));
  paper.querySelectorAll("[data-body]").forEach(el=>el.addEventListener("input",e=>{const clean=e.currentTarget.cloneNode(true);clean.querySelectorAll(".translation").forEach(n=>n.remove());state.sections[Number(e.currentTarget.dataset.body)].body=clean.innerText.split(/\n+/).map(x=>x.trim()).filter(Boolean);updateStats();}));
  updateStats();
}
function updateStats(){
  const txt=state.sections.map(s=>s.heading+"\n"+s.body.join("\n")).join("\n");
  $("words").textContent="Words "+(txt.match(/\b[\w'-]+\b/g)||[]).length;
  $("chars").textContent="Characters "+txt.length.toLocaleString();
  $("pages").textContent="Pages "+(state.pageCount??"—");
}

const studioOutput=$("studioOutput");
function lectureChunks(){
 return state.sections.flatMap((section,index)=>section.body.join(" ").split(/(?<=[.!?])\s+/).filter(x=>x.trim().length>35).map(sentence=>({heading:section.heading,index,text:sentence.trim()})));
}
function selectStudio(tool){
 document.querySelectorAll(".studio-tile").forEach(b=>b.classList.toggle("active",b.dataset.tool===tool));
 if(!state.sections.length){studioOutput.innerHTML='<div class="output-kicker">ADD A SOURCE FIRST</div><h3>Your study tools are waiting</h3><p class="output-help">Upload and prepare a lecture to activate the learning studio.</p>';return;}
 if(tool==="ask"){
  studioOutput.innerHTML='<div class="output-kicker">SOURCE Q&amp;A</div><h3>Ask a question about your lecture</h3><p class="output-help">Search the most relevant passages from the uploaded source. The result includes the section where the evidence was found.</p><div class="ask-row"><input id="question" type="text" placeholder="e.g. What are the main causes discussed?"><button class="primary" id="askButton" style="width:auto;margin:0">Find in source</button></div><div id="answer" class="answer-area"></div>';
  $("askButton").addEventListener("click",answerQuestion);$("question").addEventListener("keydown",e=>{if(e.key==="Enter")answerQuestion();});
 }
 if(tool==="map")renderMindMap();
 if(tool==="cards")renderFlashcards();
 if(tool==="quiz")renderQuiz();
 if(tool==="guide")renderGuide();
 if(tool==="listen")renderListen();
}
function answerQuestion(){
 const input=$("question"),target=$("answer");if(!input||!target)return;
 const query=input.value.trim().toLowerCase();if(!query){toast("Write a question or a few keywords first.");return;}
 const terms=query.split(/[^a-z0-9]+/).filter(w=>w.length>2);
 const ranked=lectureChunks().map(chunk=>({...chunk,score:terms.reduce((n,t)=>n+(chunk.text.toLowerCase().includes(t)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,4);
 if(!ranked.length){target.innerHTML='<p class="output-help">I could not find a close passage for those words in this lecture. Try using the exact terminology from the source.</p>';return;}
 target.innerHTML='<div class="output-kicker">MATCHED SOURCE PASSAGES</div>'+ranked.map((x,i)=>'<div class="evidence"><small>Evidence '+(i+1)+' · '+escapeHtml(x.heading)+'</small><p>'+escapeHtml(x.text)+'</p></div>').join("")+'<p class="studio-note">These are retrieved excerpts, not an AI-generated conclusion. Compare the passages and draw your answer from the original lecture.</p>';
}
function renderMindMap(){
 studioOutput.innerHTML='<div class="output-kicker">CONCEPT MAP</div><h3>'+escapeHtml(state.title)+'</h3><p class="output-help">A structural map built from the headings and opening ideas in your source.</p>'+state.sections.map(s=>'<div class="mind-branch"><b>'+escapeHtml(s.heading)+'</b>'+s.body.slice(0,2).map(p=>'<p>↳ '+escapeHtml(p.slice(0,220))+'</p>').join("")+'</div>').join("")+'<p class="studio-note">This map reflects the document structure; it does not infer relationships that are not stated in the source.</p>';
}
let cardIndex=0,cardFlipped=false,cardSet=[];
function renderFlashcards(){
 const terms=findTerms(editedText());
 cardSet=terms.map(word=>({front:word,back:dictionary[word],source:"Vocabulary"}));
 lectureChunks().slice(0,12).forEach(c=>{const key=c.text.split(/\s+/).slice(0,5).join(" ");if(key.length>8&&!cardSet.some(x=>x.front===key))cardSet.push({front:key+"…",back:c.text,source:c.heading});});
 cardIndex=0;cardFlipped=false;
 if(!cardSet.length){studioOutput.innerHTML='<h3>No suitable cards found</h3><p class="output-help">This short lecture did not contain enough recognizable terms or sentences.</p>';return;}
 drawCard();
}
function drawCard(){
 const c=cardSet[cardIndex];
 studioOutput.innerHTML='<div class="output-kicker">FLASHCARDS · '+(cardIndex+1)+' / '+cardSet.length+'</div><h3>Recall before you reveal</h3><div class="flashcard" id="flashcard"><div class="'+(cardFlipped?"back":"front")+'">'+escapeHtml(cardFlipped?c.back:c.front)+'</div><small>'+escapeHtml(cardFlipped?c.source:"Tap the card to reveal")+'</small></div><div class="tool-controls"><button id="cardPrev">Previous</button><button id="cardFlip">Reveal / hide</button><button id="cardNext">Next</button></div><p class="studio-note">Cards are created from recognized vocabulary and sentences in your uploaded source. Review their context.</p>';
 $("flashcard").addEventListener("click",()=>{cardFlipped=!cardFlipped;drawCard();});
 $("cardFlip").addEventListener("click",()=>{cardFlipped=!cardFlipped;drawCard();});
 $("cardPrev").addEventListener("click",()=>{cardIndex=(cardIndex-1+cardSet.length)%cardSet.length;cardFlipped=false;drawCard();});
 $("cardNext").addEventListener("click",()=>{cardIndex=(cardIndex+1)%cardSet.length;cardFlipped=false;drawCard();});
}
function renderQuiz(){
 const terms=findTerms(editedText()).slice(0,8);
 if(!terms.length){studioOutput.innerHTML='<h3>No vocabulary quiz available</h3><p class="output-help">The built-in quiz currently uses the starter academic dictionary. This lecture did not contain matching terms.</p>';return;}
 const questions=terms.map(word=>{const wrong=Object.keys(dictionary).filter(w=>w!==word).sort(()=>0.5-Math.random()).slice(0,3).map(w=>dictionary[w]);const options=[dictionary[word],...wrong].sort(()=>0.5-Math.random());return {word,options,answer:dictionary[word]};});
 studioOutput.innerHTML='<div class="output-kicker">QUICK QUIZ</div><h3>Check your vocabulary</h3><p class="output-help">Choose the closest Arabic meaning for each word.</p>'+questions.map((q,i)=>'<div class="quiz-question" data-q="'+i+'"><b>'+(i+1)+'. '+escapeHtml(q.word)+'</b>'+q.options.map(o=>'<label class="quiz-option"><input type="radio" name="q'+i+'" value="'+escapeHtml(o)+'"> '+escapeHtml(o)+'</label>').join("")+'<div class="quiz-feedback" id="feedback'+i+'"></div></div>').join("")+'<div class="tool-controls"><button id="gradeQuiz">Check answers</button></div><p class="studio-note">This vocabulary check uses the built-in dictionary, not an AI interpretation of the full lecture.</p>';
 $("gradeQuiz").addEventListener("click",()=>{let score=0;questions.forEach((q,i)=>{const chosen=studioOutput.querySelector('input[name="q'+i+'"]:checked');const ok=chosen&&chosen.value===q.answer;if(ok)score++;$("feedback"+i).textContent=ok?"Correct.":"Suggested meaning: "+q.answer;});toast("Score: "+score+" / "+questions.length);});
}
function renderGuide(){
 studioOutput.innerHTML='<div class="output-kicker">STUDY GUIDE</div><h3>'+escapeHtml(state.title)+'</h3><p class="output-help">A structured revision outline based on the lecture’s own sections and opening statements.</p>'+state.sections.map((s,i)=>'<div class="guide-item"><b>'+(i+1)+'. '+escapeHtml(s.heading)+'</b><p>'+escapeHtml(s.body.slice(0,2).join(" ").slice(0,520)||"No paragraph text was extracted for this section.")+'</p></div>').join("")+'<div class="guide-item"><b>Review vocabulary</b><p>'+findTerms(editedText()).map(escapeHtml).join(" · ")+'</p></div><p class="studio-note">This is an outline of extracted source text, not a generated summary. Verify against the original lecture.</p>';
}
function renderListen(){
 const text=state.sections.map(s=>s.heading+". "+s.body.join(" ")).join(". ");
 studioOutput.innerHTML='<div class="output-kicker">READ ALOUD</div><h3>Listen to your lecture</h3><p class="output-help">Use your device’s built-in speech synthesis. Voice availability and pronunciation depend on the browser and installed voices.</p><div class="tool-controls"><button id="speakLecture">▶ Play lecture</button><button id="pauseLecture">Pause / resume</button><button id="stopLecture">Stop</button></div><p class="studio-note">Audio is generated by your browser and is not an AI podcast. For long lectures, playback may be split by the browser.</p>';
 $("speakLecture").addEventListener("click",()=>{if(!("speechSynthesis" in window)){toast("Speech synthesis is not available in this browser.");return;}speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text.slice(0,12000));utterance.rate=.92;speechSynthesis.speak(utterance);});
 $("pauseLecture").addEventListener("click",()=>{if(speechSynthesis.speaking){speechSynthesis.paused?speechSynthesis.resume():speechSynthesis.pause();}});
 $("stopLecture").addEventListener("click",()=>speechSynthesis.cancel());
}
document.querySelectorAll(".studio-tile").forEach(button=>button.addEventListener("click",()=>selectStudio(button.dataset.tool)));

make.addEventListener("click",async()=>{
  if(!state.file)return;
  make.disabled=true;$("status").textContent="Preparing document…";
  try{
    const result=await extractText(state.file);
    if(!result.text||!result.text.trim()) throw new Error("No selectable text was found. This PDF may be a scanned image; OCR support is not included yet.");
    state.text=result.text;state.pageCount=result.pages??"—";
    const parsed=splitSections(result.text);state.title=parsed.title;state.sections=parsed.sections;
    render();$("stats").classList.remove("hidden");$("searchbar").classList.remove("hidden");selectStudio("ask");
    ["reset","downloadTxt","downloadDocx","printPdf"].forEach(id=>$(id).disabled=false);
    $("status").textContent="Preview ready";toast("Your lecture is ready. Review the text before exporting.");
  }catch(err){$("status").textContent="Could not read file";toast(err.message||"Could not read this document.");}
  finally{make.disabled=false;}
});
function editedText(){return state.sections.map(s=>s.heading+"\n"+s.body.join("\n")).join("\n\n");}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);}
function safeName(){return (state.fileName||"lecture").replace(/\.[^.]+$/,"").replace(/[^\w-]+/g,"-").slice(0,70)||"lecture";}
$("downloadTxt").addEventListener("click",()=>download(new Blob([state.title+"\n\n"+editedText()],{type:"text/plain;charset=utf-8"}),safeName()+".txt"));
$("printPdf").addEventListener("click",()=>window.print());
$("downloadDocx").addEventListener("click",async()=>{
  try{
    if(!window.docx) await loadScript("https://cdn.jsdelivr.net/npm/docx@9.5.1/dist/index.iife.js");
    const d=window.docx;
    if(!d||!d.Document||!d.Packer) throw new Error("Word export library did not load. Please refresh and retry.");
    const children=[new d.Paragraph({text:state.title,heading:d.HeadingLevel.TITLE,spacing:{after:300}})];
    state.sections.forEach(s=>{
      children.push(new d.Paragraph({text:s.heading,heading:d.HeadingLevel.HEADING_1,spacing:{before:240,after:120}}));
      s.body.forEach(p=>children.push(new d.Paragraph({text:p,spacing:{after:140,line:360}})));
    });
    if($("arabicGlossary").checked){
      const terms=findTerms(editedText());
      if(terms.length){children.push(new d.Paragraph({text:"Key vocabulary / المفردات الأساسية",heading:d.HeadingLevel.HEADING_1}));terms.forEach(w=>children.push(new d.Paragraph({children:[new d.TextRun({text:w+": ",bold:true}),new d.TextRun({text:dictionary[w],rightToLeft:true})]})));}
    }
    const doc=new d.Document({sections:[{properties:{},children}]});
    const blob=await d.Packer.toBlob(doc);download(blob,safeName()+".docx");toast("Word document exported.");
  }catch(err){toast(err.message||"Word export failed.");}
});
$("reset").addEventListener("click",()=>{
  state.file=null;state.text="";state.sections=[];state.title="";state.pageCount=0;fileInput.value="";$("filename").textContent="";
  make.disabled=true;["reset","downloadTxt","downloadDocx","printPdf"].forEach(id=>$(id).disabled=true);
  $("stats").classList.add("hidden");$("searchbar").classList.add("hidden");$("status").textContent="Waiting for a file";
  paper.innerHTML='<div class="paper-top"><span>LectureCraft · Study edition</span><span>Preview</span></div><div class="placeholder"><div class="book">✧</div><h3>Your lecture, refined.</h3><p>Upload a PDF, Word document or text file. Its structured, editable study preview will appear here.</p></div>';
});
$("style").addEventListener("change",()=>{if(state.sections.length)render();});
["highlight","arabicGlossary","inlineArabic","keepOriginal"].forEach(id=>$(id).addEventListener("change",()=>{if(state.sections.length)render();}));
$("find").addEventListener("click",()=>{
  const q=$("search").value.trim();if(!q){$("searchCount").textContent="";return;}
  const text=editedText().toLowerCase(),count=text.split(q.toLowerCase()).length-1;
  $("searchCount").textContent=count+" match"+(count===1?"":"es");
});
$("search").addEventListener("keydown",e=>{if(e.key==="Enter")$("find").click();});

$("reset").addEventListener("click",()=>{
 if("speechSynthesis" in window) speechSynthesis.cancel();
 selectStudio("ask");
});

// Public, narrow interface for the AI companion. The model cannot directly execute arbitrary JavaScript.
window.LectureCraftAPI = {
 getContext(){ return {title:state.title,fileName:state.fileName,sections:state.sections.map(s=>({heading:s.heading,body:s.body.slice(0,8)})),style:$("style").value}; },
 applyAction(action){
  if(!action||typeof action!=="object") throw new Error("No valid action was supplied.");
  if(action.type==="set_design"){
   if(["manuscript","modern","study"].includes(action.style)) $("style").value=action.style;
   if(action.highlight!==undefined) $("highlight").checked=!!action.highlight;
   if(action.glossary!==undefined) $("arabicGlossary").checked=!!action.glossary;
   if(action.inlineArabic!==undefined) $("inlineArabic").checked=!!action.inlineArabic;
   if(state.sections.length) render();
   return "The document design settings were updated.";
  }
  if(action.type==="rewrite_section"){
   const i=Number(action.sectionIndex);
   if(!Number.isInteger(i)||i<0||i>=state.sections.length) throw new Error("The requested section does not exist.");
   if(typeof action.heading==="string"&&action.heading.length<=180) state.sections[i].heading=action.heading;
   if(Array.isArray(action.body)&&action.body.length<=80&&action.body.every(x=>typeof x==="string"&&x.length<=3000)) state.sections[i].body=action.body;
   render(); return "The selected section was updated. Review it before exporting.";
  }
  throw new Error("This action is not supported yet.");
 }
};
