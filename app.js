import { renderVideoStudio } from "./video-studio.js";
import { renderScriptVideoStudio } from "./script-video-studio.js";
const $ = (id) => document.getElementById(id);
const state = { file: null, text: "", sections: [], title: "", pageCount: 0, fileName: "", docKey: "", notes: {}, review: {}, studyPack: null, diagram: null, slides: null, importId: 0 };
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
function hashText(value){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function localKey(kind){return "lecturecraft:"+kind+":"+state.docKey;}
function loadLocalStudyData(){try{state.notes=JSON.parse(localStorage.getItem(localKey("notes"))||"{}")||{};}catch{state.notes={};}try{state.review=JSON.parse(localStorage.getItem(localKey("review"))||"{}")||{};}catch{state.review={};}}
function saveLocalStudyData(kind,value){try{localStorage.setItem(localKey(kind),JSON.stringify(value));}catch{toast("Local storage is full or unavailable. Export your notes to keep a copy.");}}
function loadScript(url) { return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=url;s.onload=resolve;s.onerror=()=>reject(new Error("A document-reading library could not load. Check your connection and try again."));document.head.appendChild(s);}); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function choose(file) {
  if (!file) return;
  const ext=file.name.split(".").pop().toLowerCase();
  if (!["pdf","docx","txt"].includes(ext)) { toast("Please choose a PDF, DOCX or TXT file."); return; }
  if (file.size > 40*1024*1024) { toast("This file is larger than the 40 MB limit."); return; }
  state.importId++;state.file=file; state.fileName=file.name;
  state.text="";state.sections=[];state.title="";state.pageCount=0;state.studyPack=null;state.diagram=null;state.slides=null;state.docKey="";state.notes={};state.review={};
  ["reset","downloadTxt","downloadDocx","printPdf"].forEach(id=>$(id).disabled=true);
  $("stats").classList.add("hidden");$("searchbar").classList.add("hidden");
  paper.innerHTML='<div class="paper-top"><span>LectureCraft · Study edition</span><span>Preview</span></div><div class="placeholder"><div class="book">✧</div><h3>Your new lecture is selected.</h3><p>Prepare this file to build a fresh document. The previous lecture is no longer shown.</p></div>';
  $("filename").textContent=file.name+" · "+(file.size/1024/1024).toFixed(2)+" MB";
  make.disabled=false; $("status").textContent="File selected";selectStudio("ask");
}
drop.addEventListener("click",()=>fileInput.click());
drop.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fileInput.click();}});
drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("over");});
drop.addEventListener("dragleave",()=>drop.classList.remove("over"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("over");choose(e.dataTransfer.files[0]);});
fileInput.addEventListener("change",()=>choose(fileInput.files[0]));
async function extractText(file) {
  const ext=file.name.split(".").pop().toLowerCase();
  const maxChars=2500000;
  if(ext==="txt"){const text=await file.text();if(text.length>maxChars)throw new Error("This text file is too large to prepare in one pass. Split it into smaller parts.");return {text,pages:1};}
  if(ext==="docx") {
    if(!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.9.0/mammoth.browser.js");
    const result=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
    if(result.value.length>maxChars)throw new Error("This Word document is too large to prepare in one pass. Split it into smaller parts.");
    return {text:result.value,pages:null};
  }
  const pdfjs=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs";
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  if(pdf.numPages>300)throw new Error("This PDF has more than 300 pages. Split it into smaller files for a reliable import.");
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
    if(pages.reduce((n,p)=>n+p.length,0)>maxChars)throw new Error("This PDF contains too much extracted text for one pass. Split it into smaller files.");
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
function buildReviewCards(){
 const chunks=lectureChunks(),cards=[];
 findTerms(editedText()).forEach(word=>{
  const source=chunks.find(c=>c.text.toLowerCase().includes(word.toLowerCase()));
  const front=source?source.text.replace(new RegExp("\\b"+word+"\\b","i"),"________"):("What does “"+word+"” mean in this lecture?");
  cards.push({id:"term:"+word,front,back:word+" — "+dictionary[word],source:source?.heading||"Key vocabulary",sectionIndex:source?.index??-1});
 });
 return cards;
}
function scheduleReview(card,rating){
 const previous=state.review[card.id]||{reps:0},days={again:1/144,hard:1,good:3,easy:7}[rating]||1;
 state.review[card.id]={reps:previous.reps+1,due:Date.now()+days*86400000,lastRating:rating};
 saveLocalStudyData("review",state.review);
}
function selectStudio(tool){
 document.querySelectorAll(".studio-tile").forEach(b=>b.classList.toggle("active",b.dataset.tool===tool));
 if(!state.sections.length){studioOutput.innerHTML='<div class="output-kicker">ADD A SOURCE FIRST</div><h3>Your study tools are waiting</h3><p class="output-help">Upload and prepare a lecture to activate the learning studio.</p>';return;}
 if(tool==="ask"){
  studioOutput.innerHTML='<div class="output-kicker">SOURCE SEARCH</div><h3>Find evidence in your lecture</h3><p class="output-help">Search for words or concepts and inspect matching passages. This tool retrieves source text; it does not generate an AI answer.</p><div class="ask-row"><input id="question" type="text" placeholder="Search for a term or concept in this lecture…"><button class="primary" id="askButton" style="width:auto;margin:0">Find passages</button></div><div id="answer" class="answer-area"></div>';
  $("askButton").addEventListener("click",answerQuestion);$("question").addEventListener("keydown",e=>{if(e.key==="Enter")answerQuestion();});
 }
 if(tool==="map")renderMindMap();
 if(tool==="diagram")renderDiagram();
 if(tool==="cards")renderFlashcards();
 if(tool==="quiz")renderQuiz();
 if(tool==="guide")renderGuide();
 if(tool==="listen")renderListen();
 if(tool==="audio")renderLectureAudio();
  if(tool==="review")renderDueReview();
  if(tool==="notes")renderNotes();
  if(tool==="focus")renderFocusReader();
  if(tool==="pack")renderStudyPack();
 if(tool==="slides")renderSlides();
 if(tool==="scriptVideo")renderScriptVideoStudio(studioOutput,toast);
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
 studioOutput.innerHTML='<div class="output-kicker">LECTURE OUTLINE</div><h3>'+escapeHtml(state.title)+'</h3><p class="output-help">A structural map built from the headings and opening ideas in your source.</p>'+state.sections.map(s=>'<div class="mind-branch"><b>'+escapeHtml(s.heading)+'</b>'+s.body.slice(0,2).map(p=>'<p>↳ '+escapeHtml(p.slice(0,220))+'</p>').join("")+'</div>').join("")+'<p class="studio-note">This map reflects the document structure; it does not infer relationships that are not stated in the source.</p>';
}

async function renderDiagram(){
 const diagram=state.diagram;
 if(!diagram){
  studioOutput.innerHTML='<div class="output-kicker">AI DIAGRAM BUILDER</div><h3>Turn ideas into a clear diagram</h3><p class="output-help">Ask the Gemini companion to create a flowchart or mind map from a specific section. The diagram will be shown here after you approve it.</p>';
  return;
 }
 studioOutput.innerHTML='<div class="output-kicker">SOURCE-GROUNDED DIAGRAM</div><h3>'+escapeHtml(diagram.title)+'</h3><p class="output-help">Based on section '+(diagram.sectionIndex+1)+': '+escapeHtml(state.sections[diagram.sectionIndex]?.heading||"Lecture")+'</p><div class="diagram-actions"><button id="downloadDiagramSvg">Download SVG</button><button id="downloadDiagramSource">Download Mermaid source</button></div><div class="diagram-frame" id="diagramFrame" role="img" aria-label="'+escapeHtml(diagram.title)+' diagram"><p class="output-help">Preparing diagram…</p></div><p class="studio-note">Check the relationships against the lecture. This diagram is an AI-generated study aid, not a substitute for the source.</p>';
 try{
  if(!window.mermaid)await loadScript("https://cdn.jsdelivr.net/npm/mermaid@11.12.2/dist/mermaid.min.js");
  if(!window.mermaid)throw new Error("The diagram library did not load.");
  window.mermaid.initialize({startOnLoad:false,securityLevel:"strict",theme:"neutral",flowchart:{htmlLabels:false,useMaxWidth:true}});
  const rendered=await window.mermaid.render("lecturecraft-diagram-"+Date.now(),diagram.mermaid);
  const frame=$("diagramFrame");if(!frame)return;
  frame.innerHTML=rendered.svg;
  const svg=frame.querySelector("svg");if(svg){svg.removeAttribute("height");svg.style.maxWidth="100%";svg.style.height="auto";}
  $("downloadDiagramSvg").addEventListener("click",()=>download(new Blob([rendered.svg],{type:"image/svg+xml;charset=utf-8"}),safeName()+"-diagram.svg"));
  $("downloadDiagramSource").addEventListener("click",()=>download(new Blob([diagram.mermaid],{type:"text/plain;charset=utf-8"}),safeName()+"-diagram.mmd"));
 }catch(error){
  const frame=$("diagramFrame");if(frame)frame.textContent="The diagram could not be rendered. Ask the AI companion to simplify it and try again. "+(error.message||"");
 }
}
let cardIndex=0,cardFlipped=false,cardSet=[],reviewQueue=[],reviewIndex=0,reviewFlipped=false;
function renderFlashcards(){
 cardSet=buildReviewCards();cardIndex=0;cardFlipped=false;
 if(!cardSet.length){studioOutput.innerHTML='<h3>No vocabulary cards found</h3><p class="output-help">The built-in deck uses recognized terms from the starter dictionary. Ask the AI companion for a broader source-based study pack.</p>';return;}
 drawCard();
}
function drawCard(){
 const c=cardSet[cardIndex],saved=state.review[c.id],due=saved?.due?new Date(saved.due).toLocaleDateString():"Not reviewed yet";
 studioOutput.innerHTML='<div class="output-kicker">FLASHCARDS · '+(cardIndex+1)+' / '+cardSet.length+'</div><h3>Recall before you reveal</h3><div class="flashcard" id="flashcard"><div class="'+(cardFlipped?"back":"front")+'">'+escapeHtml(cardFlipped?c.back:c.front)+'</div><small>'+escapeHtml(cardFlipped?c.source:"Tap the card to reveal")+'</small></div><p class="studio-note">Next scheduled review: '+escapeHtml(due)+'. Rate the card after revealing its answer.</p><div class="rating-row">'+(cardFlipped?'<button data-rate="again">Again · 10 min</button><button data-rate="hard">Hard · 1 day</button><button data-rate="good">Good · 3 days</button><button data-rate="easy">Easy · 7 days</button>':'')+'</div><div class="tool-controls"><button id="cardPrev">Previous</button><button id="cardFlip">Reveal / hide</button><button id="cardNext">Next</button><button id="goReview">Due review</button></div>';
 $("flashcard").addEventListener("click",()=>{cardFlipped=!cardFlipped;drawCard();});
 $("cardFlip").addEventListener("click",()=>{cardFlipped=!cardFlipped;drawCard();});
 $("cardPrev").addEventListener("click",()=>{cardIndex=(cardIndex-1+cardSet.length)%cardSet.length;cardFlipped=false;drawCard();});
 $("cardNext").addEventListener("click",()=>{cardIndex=(cardIndex+1)%cardSet.length;cardFlipped=false;drawCard();});
 $("goReview").addEventListener("click",()=>selectStudio("review"));
 studioOutput.querySelectorAll("[data-rate]").forEach(b=>b.addEventListener("click",()=>{scheduleReview(c,b.dataset.rate);cardIndex=(cardIndex+1)%cardSet.length;cardFlipped=false;drawCard();}));
}
function renderDueReview(){
 const all=buildReviewCards(),now=Date.now();reviewQueue=all.filter(c=>(state.review[c.id]?.due||0)<=now);reviewIndex=0;
 if(!reviewQueue.length){const next=all.map(c=>state.review[c.id]?.due||0).filter(t=>t>now).sort((a,b)=>a-b)[0];studioOutput.innerHTML='<div class="output-kicker">SPACED REPETITION</div><h3>No cards due right now</h3><p class="output-help">'+(next?'Your next scheduled review is '+new Date(next).toLocaleString()+'.':'Open Flashcards to begin your first review.')+'</p><div class="tool-controls"><button id="openCards">Open flashcards</button></div>';$("openCards").addEventListener("click",()=>selectStudio("cards"));return;}drawDueReview();
}
function drawDueReview(){
 const c=reviewQueue[reviewIndex];
 if(!c){studioOutput.innerHTML='<div class="output-kicker">REVIEW COMPLETE</div><h3>Session complete</h3><p class="output-help">You reviewed '+reviewQueue.length+' due cards. Your next session will be scheduled automatically.</p>';return;}
 studioOutput.innerHTML='<div class="output-kicker">DUE REVIEW · '+(reviewIndex+1)+' / '+reviewQueue.length+'</div><h3>Try to remember before revealing</h3><div class="flashcard" id="dueCard"><div class="'+(reviewFlipped?"back":"front")+'">'+escapeHtml(reviewFlipped?c.back:c.front)+'</div><small>'+escapeHtml(reviewFlipped?c.source:"Tap to reveal the answer")+'</small></div><div class="rating-row">'+(reviewFlipped?'<button data-due-rate="again">Again · 10 min</button><button data-due-rate="hard">Hard · 1 day</button><button data-due-rate="good">Good · 3 days</button><button data-due-rate="easy">Easy · 7 days</button>':'')+'</div><p class="studio-note">Your ratings are saved only in this browser on this device.</p>';
 $("dueCard").addEventListener("click",()=>{reviewFlipped=!reviewFlipped;drawDueReview();});
 studioOutput.querySelectorAll("[data-due-rate]").forEach(b=>b.addEventListener("click",()=>{scheduleReview(c,b.dataset.dueRate);reviewIndex++;reviewFlipped=false;drawDueReview();}));
}
function renderNotes(){
 studioOutput.innerHTML='<div class="output-kicker">PERSONAL NOTES</div><h3>Your notes, section by section</h3><p class="output-help">Notes are saved locally in this browser for this lecture. They are not sent to the AI service unless you copy them into the chat.</p>'+state.sections.map((s,i)=>'<div class="note-section"><b>'+escapeHtml(s.heading)+'</b><textarea data-note-index="'+i+'" placeholder="Write your own explanation, questions or examples…">'+escapeHtml(state.notes[i]||"")+'</textarea></div>').join("")+'<div class="tool-controls"><button id="exportNotes">Export notes as TXT</button></div>';
 studioOutput.querySelectorAll("[data-note-index]").forEach(area=>area.addEventListener("input",e=>{state.notes[e.currentTarget.dataset.noteIndex]=e.currentTarget.value;saveLocalStudyData("notes",state.notes);}));
 $("exportNotes").addEventListener("click",()=>{const text=state.sections.map((s,i)=>s.heading+"\n"+(state.notes[i]||"")).join("\n\n");download(new Blob([state.title+" — Personal notes\n\n"+text],{type:"text/plain;charset=utf-8"}),safeName()+"-notes.txt");});
}
function renderFocusReader(){
 let size=15,line=1.9;
 studioOutput.innerHTML='<div class="output-kicker">FOCUS READER</div><h3>Read without visual clutter</h3><p class="output-help">Adjust text size and spacing. Tap a paragraph to focus it; tap again to remove focus.</p><div class="reader-controls"><button id="fontDown">A−</button><button id="fontUp">A+</button><button id="lineDown">Tighter lines</button><button id="lineUp">Wider lines</button><span id="readerSettings" class="studio-note">15 px · 1.9 line spacing</span></div><div class="reader-text" id="readerText">'+state.sections.map(s=>'<h3>'+escapeHtml(s.heading)+'</h3>'+s.body.map(p=>'<p>'+escapeHtml(p)+'</p>').join("")).join("")+'</div>';
 const reader=$("readerText"),settings=$("readerSettings"),update=()=>{reader.style.fontSize=size+"px";reader.style.lineHeight=line;settings.textContent=size+" px · "+line.toFixed(1)+" line spacing";};
 $("fontDown").addEventListener("click",()=>{size=Math.max(12,size-1);update();});$("fontUp").addEventListener("click",()=>{size=Math.min(22,size+1);update();});
 $("lineDown").addEventListener("click",()=>{line=Math.max(1.4,line-.1);update();});$("lineUp").addEventListener("click",()=>{line=Math.min(2.5,line+.1);update();});
 reader.querySelectorAll("p").forEach(p=>p.addEventListener("click",()=>p.classList.toggle("focused-line")));update();
}
function renderSlides(){
 const deck=state.slides;
 if(!deck){studioOutput.innerHTML='<div class="output-kicker">AI SLIDE DECK</div><h3>Turn the lecture into a teaching presentation</h3><p class="output-help">Ask the AI companion: “Create a slide deck from this lecture.” Each slide will include concise teaching points and a visual concept map.</p>';return;}
 let active=0;
 const render=()=>{
  const s=deck.slides[active],bullets=(s.bullets||[]).slice(0,5),visualNames={concept:"Concept map",process:"Step-by-step process",comparison:"Comparison",timeline:"Timeline",cycle:"Cycle",hierarchy:"Hierarchy"};
  const nodes=bullets.map((x,i)=>'<div class="visual-node"><span class="visual-node-num">'+(i+1)+'</span><span>'+escapeHtml(x)+'</span></div>').join('<div class="visual-connector" aria-hidden="true">↓</div>');
  studioOutput.innerHTML='<div class="output-kicker">AI-GENERATED · VISUAL LECTURE</div><h3>'+escapeHtml(deck.title)+'</h3><p class="output-help">Navigate one teaching card at a time. Visual structure: '+escapeHtml(visualNames[s.visualType]||visualNames.concept)+'. Each card includes a spoken explanation and its source passage.</p><div class="slide-actions tool-controls"><button id="printSlides">Print / Save as PDF</button><button id="readSlides">Read narration aloud</button><button id="stopSlides">Stop reading</button><button id="downloadSlidesHtml">Download HTML</button><button id="createLectureVideo">Create narrated video</button></div><div class="visual-slide-stage"><article class="slide-card visual-slide-card"><div class="slide-number">LECTURECRAFT · '+String(active+1).padStart(2,"0")+' / '+deck.slides.length+'</div><div class="slide-symbol" aria-hidden="true">✦</div><h2>'+escapeHtml(s.title)+'</h2><div class="visual-map"><div class="visual-root">'+escapeHtml(s.title)+'</div>'+nodes+'</div>'+(s.narration?'<p class="slide-narration">'+escapeHtml(s.narration)+'</p>':'')+'<div class="slide-source"><b>Source · '+escapeHtml(state.sections[s.sectionIndex]?.heading||"Lecture")+'</b><p>“'+escapeHtml(s.sourceQuote||"")+'”</p></div></article></div><div class="slide-navigation"><button id="slidePrev" '+(active===0?'disabled':'')+'>← Previous</button><span>Card '+(active+1)+' of '+deck.slides.length+'</span><button id="slideNext" '+(active===deck.slides.length-1?'disabled':'')+'>Next →</button></div><div class="slide-dots">'+deck.slides.map((_,i)=>'<button data-slide="'+i+'" aria-label="Go to card '+(i+1)+'" class="'+(i===active?'active':'')+'">'+(i+1)+'</button>').join('')+'</div><p class="studio-note">Visual blocks are arranged from the AI-generated teaching points. Verify the relationships against the original lecture.</p>';
  $("slidePrev").addEventListener("click",()=>{if(active>0){active--;render();}});
  $("slideNext").addEventListener("click",()=>{if(active<deck.slides.length-1){active++;render();}});
  studioOutput.querySelectorAll("[data-slide]").forEach(b=>b.addEventListener("click",()=>{active=Number(b.dataset.slide);render();}));
  $("createLectureVideo").addEventListener("click",()=>{try{renderVideoStudio(deck,state.sections,studioOutput,toast);}catch(error){toast(error.message||"Could not open video studio.");}});
  $("printSlides").addEventListener("click",()=>{document.body.classList.add("print-slides");window.print();document.body.classList.remove("print-slides");});
  $("readSlides").addEventListener("click",()=>{if(!("speechSynthesis" in window)){toast("Speech synthesis is unavailable in this browser.");return;}speechSynthesis.cancel();const narration=deck.slides.map(s=>[s.title,...(s.bullets||[]),s.narration||""].filter(Boolean).join(". "));narration.forEach((line,i)=>{const utterance=new SpeechSynthesisUtterance(line);utterance.rate=0.92;if(i===narration.length-1)utterance.onend=()=>toast("Slide narration finished.");speechSynthesis.speak(utterance);});});
  $("stopSlides").addEventListener("click",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();});
  $("downloadSlidesHtml").addEventListener("click",()=>{const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+escapeHtml(deck.title)+'</title><style>body{font:16px/1.6 Arial,sans-serif;color:#203840;background:#f1f5f2;margin:0;padding:24px}.slide{max-width:900px;min-height:80vh;margin:20px auto;padding:48px;background:white;border:1px solid #dce5df;border-radius:16px;page-break-after:always}.slide h1{font-size:2rem;color:#285e60}.slide li{margin:12px 0}.node{padding:12px;background:#e9f2ed;border-radius:10px;margin:10px 0;text-align:center}.source{margin-top:32px;padding:14px;background:#f3f6f2;border-left:3px solid #b78c4d}@media print{body{background:white;padding:0}.slide{border:0;border-radius:0;margin:0;min-height:90vh;break-after:page}}</style><body><h1>'+escapeHtml(deck.title)+'</h1>'+deck.slides.map((x,i)=>'<section class="slide"><small>SLIDE '+(i+1)+' / '+deck.slides.length+'</small><h1>'+escapeHtml(x.title)+'</h1>'+x.bullets.map((b,j)=>'<div class="node">'+(j+1)+'. '+escapeHtml(b)+'</div>').join('')+'<div class="source"><b>'+escapeHtml(state.sections[x.sectionIndex]?.heading||"Lecture")+'</b><p>'+escapeHtml(x.sourceQuote||"")+'</p></div></section>').join('')+'</body></html>';download(new Blob([html],{type:"text/html;charset=utf-8"}),safeName()+"-slides.html");});
 };
 render();
}
function renderStudyPack(){
 const pack=state.studyPack;if(!pack){studioOutput.innerHTML='<div class="output-kicker">AI STUDY PACK</div><h3>Build a complete study pack</h3><p class="output-help">Ask the AI companion to create a study pack from this lecture. It can prepare a concise summary, key points, flashcards and a quiz. Review its proposal before approving it.</p>';return;}
 const cards=pack.flashcards.map((c,i)=>'<details class="study-pack-card"><summary>'+(i+1)+'. '+escapeHtml(c.question)+'</summary><p>'+escapeHtml(c.answer)+'</p><div class="source">Source: '+escapeHtml(state.sections[c.sectionIndex]?.heading||"Lecture")+(c.sourceQuote?' · “'+escapeHtml(c.sourceQuote)+'”':'')+'</div></details>').join("");
 const quiz=pack.quiz.map((q,i)=>'<div class="study-pack-quiz"><b>'+(i+1)+'. '+escapeHtml(q.question)+'</b>'+q.options.map((o,j)=>'<label><input type="radio" name="packq'+i+'" value="'+j+'"> '+escapeHtml(o)+'</label>').join("")+'<div class="quiz-feedback" id="packFeedback'+i+'"></div><div class="source">'+escapeHtml(state.sections[q.sectionIndex]?.heading||"Lecture")+(q.sourceQuote?' · “'+escapeHtml(q.sourceQuote)+'”':'')+'</div></div>').join("");
 studioOutput.innerHTML='<div class="output-kicker">AI-GENERATED · GROUNDED IN YOUR LECTURE</div><h3>'+escapeHtml(pack.title||"Your study pack")+'</h3><p class="output-help">'+escapeHtml(pack.summary||"")+'</p><h3>Key points</h3><ul>'+pack.keyPoints.map(x=>'<li>'+escapeHtml(x)+'</li>').join("")+'</ul><h3>Flashcards</h3>'+cards+'<h3>Practice quiz</h3>'+quiz+'<div class="tool-controls"><button id="gradePackQuiz">Check quiz answers</button><button id="downloadStudyPack">Download study pack (.md)</button></div><p class="studio-note">AI-generated material can contain errors. Verify important details against the original lecture.</p>';
 $("gradePackQuiz").addEventListener("click",()=>{let score=0;pack.quiz.forEach((q,i)=>{const selected=studioOutput.querySelector('input[name="packq'+i+'"]:checked'),ok=selected&&Number(selected.value)===q.answerIndex;if(ok)score++;$("packFeedback"+i).textContent=ok?"Correct. "+q.explanation:"Review: "+q.explanation;});toast("Study-pack quiz: "+score+" / "+pack.quiz.length);});
 $("downloadStudyPack").addEventListener("click",()=>{
  const lines=["# "+pack.title,"",pack.summary,"","## Key points",...pack.keyPoints.map(x=>"- "+x),"","## Flashcards"];
  pack.flashcards.forEach((card,i)=>{lines.push("### "+(i+1)+". "+card.question,"",card.answer,"","Source: "+(state.sections[card.sectionIndex]?.heading||"Lecture"),card.sourceQuote?"Quote: "+card.sourceQuote:"","");});
  lines.push("## Practice quiz");
  pack.quiz.forEach((q,i)=>{lines.push("### "+(i+1)+". "+q.question,...q.options.map((o,j)=>(j===q.answerIndex?"[Correct] ":"[ ] ")+o),"Explanation: "+q.explanation,"Source: "+(state.sections[q.sectionIndex]?.heading||"Lecture"),q.sourceQuote?"Quote: "+q.sourceQuote:"","");});
  download(new Blob([lines.join("\n")],{type:"text/markdown;charset=utf-8"}),safeName()+"-study-pack.md");
 });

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

let lectureAudioUrls=[];
function splitAudioText(value,limit=1400){
 const text=String(value||"").replace(/\s+/g," ").trim(),parts=[];let start=0;
 while(start<text.length){
  let end=Math.min(start+limit,text.length);
  if(end<text.length){
   const slice=text.slice(start,end),boundary=Math.max(slice.lastIndexOf(". "),slice.lastIndexOf("? "),slice.lastIndexOf("! "),slice.lastIndexOf("؟ "),slice.lastIndexOf("; "),slice.lastIndexOf(", "));
   if(boundary>limit*.55)end=start+boundary+1;
   else {const space=text.lastIndexOf(" ",end);if(space>start+limit*.55)end=space;}
  }
  const part=text.slice(start,end).trim();if(part)parts.push(part);start=end;
 }
 return parts;
}
function base64Bytes(value){
 const raw=atob(value),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
function extractWavPcm(bytes){
 if(bytes.length<44||String.fromCharCode(...bytes.slice(0,4))!=="RIFF"||String.fromCharCode(...bytes.slice(8,12))!=="WAVE")throw new Error("The speech service returned an invalid WAV file.");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let offset=12;
 while(offset+8<=bytes.length){
  const id=String.fromCharCode(...bytes.slice(offset,offset+4)),size=view.getUint32(offset+4,true);
  if(id==="data")return bytes.slice(offset+8,Math.min(offset+8+size,bytes.length));
  offset+=8+size+(size%2);
 }
 throw new Error("The generated WAV file has no audio data.");
}
async function decodeAudioPcm16(bytes,context){
 const copy=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 const decoded=await context.decodeAudioData(copy);
 const targetRate=24000,ratio=decoded.sampleRate/targetRate,frames=Math.max(1,Math.floor(decoded.length/ratio));
 const pcm=new Uint8Array(frames*2),view=new DataView(pcm.buffer);
 const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i));
 for(let i=0;i<frames;i++){
  const source=i*ratio,lo=Math.floor(source),hi=Math.min(lo+1,decoded.length-1),mix=source-lo;
  let sample=0;
  for(const channel of channels)sample+=(channel[lo]*(1-mix)+channel[hi]*mix)/channels.length;
  const value=Math.max(-1,Math.min(1,sample));
  view.setInt16(i*2,value<0?value*32768:value*32767,true);
 }
 return pcm;
}
function makeLectureWav(pcmParts){
 const total=pcmParts.reduce((n,p)=>n+p.length,0);
 if(!total||total>0xffffffff-44)throw new Error("The generated audio is empty or too large to export as one WAV file.");
 const header=new Uint8Array(44),v=new DataView(header.buffer);
 const write=(at,s)=>{for(let i=0;i<s.length;i++)header[at+i]=s.charCodeAt(i);};
 write(0,"RIFF");v.setUint32(4,36+total,true);write(8,"WAVE");write(12,"fmt ");v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
 write(36,"data");v.setUint32(40,total,true);
 return new Blob([header,...pcmParts],{type:"audio/wav"});
}
function renderLectureAudio(){
 lectureAudioUrls.forEach(url=>URL.revokeObjectURL(url));lectureAudioUrls=[];
 const options=state.sections.map((s,i)=>'<option value="'+i+'">'+(i+1)+'. '+escapeHtml(s.heading.slice(0,100))+'</option>').join("");
 studioOutput.innerHTML='<div class="output-kicker">LECTURE AUDIO STUDIO</div><h3>Turn this lecture into an audio lesson</h3><p class="output-help">The app tries Edge neural voices first, then automatically falls back to Gemini when available. If both services are unavailable, use Listen for playback through your device voice.</p><div class="audio-settings"><label>Content<select id="audioScope"><option value="all">Entire lecture · all chapters</option>'+options+'</select></label><label>Narrator voice<select id="audioVoice"><option value="en-US-AriaNeural">English US · Aria</option><option value="en-US-GuyNeural">English US · Guy</option><option value="en-GB-SoniaNeural">English UK · Sonia</option><option value="en-GB-RyanNeural">English UK · Ryan</option><option value="ar-SA-ZariyahNeural">Arabic · Zariyah</option><option value="ar-EG-SalmaNeural">Arabic · Salma</option><option value="ar-SA-HamedNeural">Arabic · Hamed</option></select></label><label>Narration style<select id="audioStyle"><option value="lesson">Clear educational narration</option><option value="audiobook">Calm audiobook narration</option><option value="engaging">Engaging, lively teaching</option></select></label></div><div class="audio-warning">Primary: Edge neural speech through the optional Edge TTS service. Backup: Gemini TTS, subject to its free-tier quota. Final fallback: device speech in the Listen tool (playback only; no downloadable file). Edge TTS uses Microsoft’s online speech service, so text sent for narration leaves this device. Do not submit confidential material.</div><div class="tool-controls"><button id="generateLectureAudio">Generate lecture audio</button><button id="stopLectureAudio">Stop device reading</button></div><p class="audio-progress" id="audioProgress" aria-live="polite">Ready. Choose a chapter or the entire lecture.</p><div id="lectureAudioResults"></div><p class="studio-note">Each generated segment is normalized to 24 kHz mono WAV before chapters are assembled. Generation limits depend on the selected service and available resources.</p>';
 $("generateLectureAudio").addEventListener("click",generateLectureAudio);
 $("stopLectureAudio").addEventListener("click",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();});
}
async function generateLectureAudio(){
 const button=$("generateLectureAudio"),progress=$("audioProgress"),results=$("lectureAudioResults");
 if(!button||button.disabled)return;
 const endpoint=sessionStorage.getItem("lecturecraft-ai-endpoint");
 if(!endpoint){progress.textContent="Connect the LectureCraft Worker in the AI Companion first.";return;}
 const scope=$("audioScope").value;
 const chosen=scope==="all"?state.sections.map((s,i)=>({section:s,index:i})): [{section:state.sections[Number(scope)],index:Number(scope)}];
 const prepared=chosen.filter(x=>x.section).map(({section,index})=>({title:section.heading,index,chunks:splitAudioText(section.heading+". "+section.body.join(" "))})).filter(x=>x.chunks.length);
 const totalChars=prepared.reduce((n,x)=>n+x.chunks.join(" ").length,0),totalChunks=prepared.reduce((n,x)=>n+x.chunks.length,0);
 if(!prepared.length){progress.textContent="There is no readable text in the selected section.";return;}
 if(totalChars>30000||totalChunks>24){progress.textContent="This selection exceeds the mobile-safe limit (30,000 characters / 24 short segments). Split it into smaller parts.";return;}
 button.disabled=true;results.innerHTML="";
 lectureAudioUrls.forEach(url=>URL.revokeObjectURL(url));lectureAudioUrls=[];
 const voice=$("audioVoice").value,styles={lesson:"Clear educational narration, measured pace, articulate pronunciation.",audiobook:"Calm audiobook narration, natural pauses, steady pace.",engaging:"Engaging teacher-style narration, expressive but clear, natural pace."};
 const allPcm=[];let completed=0,edgeCount=0,geminiCount=0,audioContext=null;
 const estimatedMinutes=Math.max(1,Math.round(prepared.reduce((n,x)=>n+x.chunks.join(" ").split(/\s+/).filter(Boolean).length,0)/135));
 try{
  const healthResponse=await fetch(endpoint+"/health",{signal:AbortSignal.timeout(15000)});
  const health=await healthResponse.json().catch(()=>({}));
  if(!healthResponse.ok||!health.audioReady){throw new Error("No audio provider is configured on the Worker. Configure Edge TTS or Gemini TTS first.");}
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(AudioContextClass)audioContext=new AudioContextClass();
  if(!audioContext){throw new Error("This browser cannot combine downloadable audio. Use the Listen tool for device playback.");}
  await audioContext.resume();
  for(const chapter of prepared){
   const chapterPcm=[];
   for(const chunk of chapter.chunks){
    completed++;progress.textContent="Generating audio · "+completed+" of "+totalChunks+" segments · "+chapter.title;
    let data=null,lastError=null;
    for(let attempt=1;attempt<=3;attempt++){
     try{
      const response=await fetch(endpoint+"/audio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:chunk,voice,style:styles[$("audioStyle").value]}),signal:AbortSignal.timeout(150000)});
      data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||("Audio service returned "+response.status));
      if(typeof data.audioBase64!=="string"||!["audio/wav","audio/mpeg"].includes(data.mimeType))throw new Error("The audio service returned an unsupported audio file.");
      lastError=null;break;
     }catch(error){
      lastError=error;
      if(attempt<3){progress.textContent="Retrying segment "+completed+" of "+totalChunks+" · attempt "+(attempt+1)+" of 3";await new Promise(resolve=>setTimeout(resolve,1200*attempt));}
     }
    }
    if(lastError)throw new Error("Segment "+completed+" failed after 3 attempts: "+(lastError.message||"unknown error"));
    const pcm=await decodeAudioPcm16(base64Bytes(data.audioBase64),audioContext);
    chapterPcm.push(pcm);allPcm.push(pcm);
    if(data.provider==="Edge TTS")edgeCount++;else geminiCount++;
    progress.textContent="Generated "+completed+" of "+totalChunks+" segments · "+(data.provider||"Audio provider")+" · "+chapter.title;
   }
   const chapterBlob=makeLectureWav(chapterPcm),url=URL.createObjectURL(chapterBlob);lectureAudioUrls.push(url);
   const card=document.createElement("section");card.className="audio-result";
   const heading=document.createElement("h4");heading.textContent="Chapter "+(chapter.index+1)+" · "+chapter.title;
   const player=document.createElement("audio");player.controls=true;player.preload="none";player.src=url;
   const link=document.createElement("a");link.href=url;link.download=safeName()+"-chapter-"+(chapter.index+1)+".wav";link.textContent="Download this chapter (WAV)";
   card.append(heading,player,link);results.append(card);
  }
  const fullBlob=makeLectureWav(allPcm),fullUrl=URL.createObjectURL(fullBlob);lectureAudioUrls.push(fullUrl);
  const full=document.createElement("section");full.className="audio-result";
  const title=document.createElement("h4");title.textContent="Complete lecture audio";
  const player=document.createElement("audio");player.controls=true;player.preload="metadata";player.src=fullUrl;
  const link=document.createElement("a");link.href=fullUrl;link.download=safeName()+"-complete-lecture.wav";link.textContent="Download complete lecture (WAV)";
  full.append(title,player,link);results.prepend(full);
  progress.textContent="Audio ready · estimated "+estimatedMinutes+" minutes · "+edgeCount+" Edge TTS segment(s) · "+geminiCount+" Gemini fallback segment(s).";
 }catch(error){
  progress.textContent="Audio generation stopped: "+(error.message||"Please try again.")+" You can still use the Listen tool for device playback.";
 }finally{
  if(audioContext){try{await audioContext.close();}catch{}}
  button.disabled=false;
 }
}

function renderListen(){
 const text=state.sections.map(s=>s.heading+". "+s.body.join(" ")).join(". ");
 const chunks=splitAudioText(text,2200);let current=0,stopped=true;
 studioOutput.innerHTML='<div class="output-kicker">DEVICE VOICE · FALLBACK</div><h3>Listen to your lecture</h3><p class="output-help">Reads the complete lecture in short passages through voices installed on your device. This is playback only; it does not create a downloadable audio file.</p><div class="tool-controls"><button id="speakLecture">▶ Play lecture</button><button id="pauseLecture">Pause / resume</button><button id="stopLecture">Stop</button></div><p class="audio-progress" id="deviceSpeechProgress" aria-live="polite">Ready · '+chunks.length+' passages.</p><p class="studio-note">Voice quality, language availability and pronunciation depend on your browser and installed device voices.</p>';
 const progress=$("deviceSpeechProgress");
 function speakNext(){
  if(stopped||current>=chunks.length){if(current>=chunks.length){progress.textContent="Lecture playback finished.";stopped=true;}return;}
  const utterance=new SpeechSynthesisUtterance(chunks[current]);utterance.rate=.92;
  utterance.onend=()=>{current++;progress.textContent="Reading passage "+Math.min(current+1,chunks.length)+" of "+chunks.length; speakNext();};
  utterance.onerror=()=>{stopped=true;progress.textContent="Device speech stopped. Try again or check the installed voices.";};
  speechSynthesis.speak(utterance);
 }
 $("speakLecture").addEventListener("click",()=>{
  if(!("speechSynthesis" in window)){progress.textContent="Speech synthesis is unavailable in this browser.";return;}
  speechSynthesis.cancel();current=0;stopped=false;progress.textContent="Reading passage 1 of "+chunks.length;speakNext();
 });
 $("pauseLecture").addEventListener("click",()=>{if(!("speechSynthesis" in window))return;if(speechSynthesis.speaking){speechSynthesis.paused?speechSynthesis.resume():speechSynthesis.pause();}});
 $("stopLecture").addEventListener("click",()=>{stopped=true;if("speechSynthesis" in window)speechSynthesis.cancel();progress.textContent="Playback stopped.";});
}

document.querySelectorAll(".studio-tile").forEach(button=>button.addEventListener("click",()=>selectStudio(button.dataset.tool)));

make.addEventListener("click",async()=>{
  if(!state.file)return;
  const importId=++state.importId,file=state.file;
  make.disabled=true;$("status").textContent="Preparing document…";
  try{
    const result=await extractText(file);
    if(importId!==state.importId||file!==state.file)return;
    if(!result.text||!result.text.trim()) throw new Error("No selectable text was found. This PDF may be a scanned image; OCR support is not included yet.");
    state.text=result.text;state.pageCount=result.pages??"—";
    const parsed=splitSections(result.text);state.title=parsed.title;state.sections=parsed.sections;state.docKey=hashText(result.text);state.studyPack=null;state.diagram=null;loadLocalStudyData();
    render();$("stats").classList.remove("hidden");$("searchbar").classList.remove("hidden");selectStudio("ask");
    ["reset","downloadTxt","downloadDocx","printPdf"].forEach(id=>$(id).disabled=false);
    $("status").textContent="Preview ready";toast("Your lecture is ready. Review the text before exporting.");
  }catch(err){if(importId===state.importId&&file===state.file){$("status").textContent="Could not read file";toast(err.message||"Could not read this document.");}}
  finally{if(importId===state.importId&&file===state.file)make.disabled=false;}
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
  state.importId++;if("speechSynthesis" in window)speechSynthesis.cancel();
  state.file=null;state.text="";state.sections=[];state.title="";state.pageCount=0;state.studyPack=null;state.diagram=null;state.slides=null;state.docKey="";state.notes={};state.review={};fileInput.value="";$("filename").textContent="";
  make.disabled=true;["reset","downloadTxt","downloadDocx","printPdf"].forEach(id=>$(id).disabled=true);
  $("stats").classList.add("hidden");$("searchbar").classList.add("hidden");$("status").textContent="Waiting for a file";
  paper.innerHTML='<div class="paper-top"><span>LectureCraft · Study edition</span><span>Preview</span></div><div class="placeholder"><div class="book">✧</div><h3>Your lecture, refined.</h3><p>Upload a PDF, Word document or text file. Its structured, editable study preview will appear here.</p></div>';
  selectStudio("ask");
});
$("style").addEventListener("change",()=>{if(state.sections.length)render();});
["highlight","arabicGlossary","inlineArabic","keepOriginal"].forEach(id=>$(id).addEventListener("change",()=>{if(state.sections.length)render();}));
$("find").addEventListener("click",()=>{
  const q=$("search").value.trim().toLocaleLowerCase();
  paper.querySelectorAll("mark.search-hit").forEach(mark=>mark.replaceWith(document.createTextNode(mark.textContent)));
  paper.normalize();
  if(!q){$("searchCount").textContent="";return;}
  const walker=document.createTreeWalker(paper,NodeFilter.SHOW_TEXT,{acceptNode(node){
   if(!node.nodeValue.trim()||node.parentElement?.closest(".translation,.paper-top,.doc-meta"))return NodeFilter.FILTER_REJECT;
   return NodeFilter.FILTER_ACCEPT;
  }});
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  let count=0,first=null;
  for(const node of nodes){
   const value=node.nodeValue,lower=value.toLocaleLowerCase(),positions=[];
   let at=0;while((at=lower.indexOf(q,at))!==-1){positions.push(at);at+=q.length;}
   for(const start of positions.reverse()){
    const range=document.createRange();range.setStart(node,start);range.setEnd(node,start+q.length);
    const mark=document.createElement("mark");mark.className="search-hit";
    try{range.surroundContents(mark);if(!first)first=mark;count++;}catch{}
   }
  }
  $("searchCount").textContent=count+" match"+(count===1?"":"es");
  if(first)first.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
});
$("search").addEventListener("keydown",e=>{if(e.key==="Enter")$("find").click();});



// Public, narrow interface for the AI companion. The model cannot directly execute arbitrary JavaScript.
window.LectureCraftAPI = {
 getContext(query=""){
  const q=String(query||"").toLocaleLowerCase();
  const stop=new Set(["the","and","for","with","that","this","from","what","when","where","which","who","why","how","into","about","please","explain","tell","make","create","can","you","are","was","were","have","has","does","did","من","في","على","إلى","عن","ما","ماذا","كيف","لماذا","هل","هذا","هذه","ذلك","التي","الذي","مع","ثم","كان","كانت","هو","هي","لي","منها","فيها","أريد","اريد","اشرح","اعطني","اعطيني","لو","سمحت"]);
  const terms=[...new Set((q.match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(t=>!stop.has(t)))].slice(0,32);
  const broad=/study pack|flashcard|quiz|diagram|mind map|summary|summari[sz]e|key points|revision|ملخص|تلخيص|مخطط|خريطة|بطاقات|اختبار|أسئلة|اسئلة|راجع|مراجعة/.test(q);
  const docs=state.sections.flatMap((section,index)=>section.body.map((text,pos)=>({index,pos,heading:section.heading,text:String(text||"").trim()}))).filter(x=>x.text);
  const tokenise=value=>(String(value||"").toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[]);
  const documentFrequency=new Map();
  const tokenDocs=docs.map(d=>{const tokens=tokenise(d.text),unique=new Set(tokens);unique.forEach(t=>documentFrequency.set(t,(documentFrequency.get(t)||0)+1));return {doc:d,tokens,counts:tokens.reduce((m,t)=>(m[t]=(m[t]||0)+1,m),{})};});
  const total=Math.max(1,docs.length);
  const ranked=tokenDocs.map(({doc,tokens,counts})=>{
   let score=0;
   for(const term of terms){
    const tf=counts[term]||0,df=documentFrequency.get(term)||0;
    if(tf)score+=(1+Math.log(tf))*Math.log(1+(total-df+0.5)/(df+0.5));
    if(doc.heading.toLocaleLowerCase().includes(term))score+=2.5;
   }
   if(q.length>7&&doc.text.toLocaleLowerCase().includes(q))score+=5;
   return {...doc,score};
  });
  let chosen=[];
  if(broad||!terms.length){
   const bySection=state.sections.map((_,i)=>ranked.filter(x=>x.doc.index===i));
   for(let round=0;round<4;round++){
    for(const group of bySection){
     if(round===0&&group.length)chosen.push(group[0]);
     else if(round===1&&group.length>2)chosen.push(group[Math.floor((group.length-1)/2)]);
     else if(round===2&&group.length>1)chosen.push(group[group.length-1]);
     else if(round===3&&group.length>3)chosen.push(group[Math.floor(group.length/3)]);
    }
   }
  }else{
   chosen=ranked.filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,18);
  }
  if(!chosen.length)chosen=ranked.filter(x=>x.doc.text.trim()).slice(0,Math.min(12,ranked.length));
  const bySection=state.sections.map(()=>[]);
  let budget=14500;
  for(const item of chosen){
   if(budget<=0)break;
   const text=item.doc.text.slice(0,Math.min(1500,budget));
   if(text.trim()){bySection[item.doc.index].push(text);budget-=text.length;}
  }
  return {title:state.title,fileName:state.fileName,style:$("style").value,sections:state.sections.map((s,i)=>({heading:s.heading,body:bySection[i]}))};
 },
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
  if(action.type==="create_diagram"){
   const i=Number(action.sectionIndex),code=String(action.mermaid||"").trim(),quote=String(action.sourceQuote||"").trim();
   if(!Number.isInteger(i)||i<0||i>=state.sections.length)throw new Error("The diagram source section does not exist.");
   if(!quote||quote.length<12||!state.sections[i].body.join("\n").toLowerCase().includes(quote.toLowerCase()))throw new Error("The diagram needs a verifiable quotation from its source section.");
   if(code.length<20||code.length>9000||/(%%\s*\{|\bclick\b|\bcallback\b|javascript:|<\s*script|<\s*iframe|\bhref\b)/i.test(code))throw new Error("The diagram code did not pass safety checks.");
   if(action.diagramType==="flowchart"?!/^flowchart\s+(TD|TB|LR|RL|BT)\b/i.test(code):action.diagramType==="mindmap"?!/^mindmap\b/i.test(code):true)throw new Error("Only supported flowcharts and mind maps can be rendered.");
   state.diagram={title:String(action.title||"Lecture diagram").slice(0,160),diagramType:action.diagramType,sectionIndex:i,sourceQuote:quote,mermaid:code};
   selectStudio("diagram");return "The diagram is ready. Review its structure and download the SVG or Mermaid source if needed.";
  }
  if(action.type==="create_slides"){
   if(!state.sections.length||!Array.isArray(action.slides))throw new Error("The slide deck is incomplete.");
   const slides=action.slides.slice(0,18).filter(slide=>slide&&typeof slide.title==="string"&&Array.isArray(slide.bullets)&&slide.bullets.length>=2&&slide.bullets.length<=6&&Number.isInteger(slide.sectionIndex)&&slide.sectionIndex>=0&&slide.sectionIndex<state.sections.length&&typeof slide.sourceQuote==="string"&&slide.sourceQuote.trim().length>=12&&state.sections[slide.sectionIndex].body.join("\n").toLocaleLowerCase().includes(slide.sourceQuote.trim().toLocaleLowerCase())).map(slide=>({title:slide.title.slice(0,160),bullets:slide.bullets.filter(x=>typeof x==="string").slice(0,6).map(x=>x.slice(0,400)),narration:String(slide.narration||"").slice(0,1200),sectionIndex:slide.sectionIndex,sourceQuote:slide.sourceQuote.trim().slice(0,500)}));
   if(slides.length<3)throw new Error("The slide deck needs at least three source-verified slides. Ask the AI to regenerate it.");
   state.slides={title:String(action.title||"Lecture presentation").slice(0,180),slides};
   selectStudio("slides");return "The slide deck is ready. Review the slides and their source quotations before printing or reading them aloud.";
  }
  if(action.type==="create_study_pack"){
   if(!state.sections.length)throw new Error("Prepare a lecture before creating a study pack.");
   if(!Array.isArray(action.flashcards)||!Array.isArray(action.quiz)||!Array.isArray(action.keyPoints))throw new Error("The study pack is incomplete.");
   const flashcards=action.flashcards.slice(0,30).filter(c=>c&&typeof c.question==="string"&&typeof c.answer==="string").map(c=>({question:c.question.slice(0,500),answer:c.answer.slice(0,1600),sectionIndex:Number.isInteger(c.sectionIndex)&&c.sectionIndex>=0&&c.sectionIndex<state.sections.length?c.sectionIndex:0,sourceQuote:typeof c.sourceQuote==="string"?c.sourceQuote.slice(0,500):""}));
   const quiz=action.quiz.slice(0,20).filter(q=>q&&typeof q.question==="string"&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=5&&Number.isInteger(q.answerIndex)&&q.answerIndex>=0&&q.answerIndex<q.options.length).map(q=>({question:q.question.slice(0,500),options:q.options.map(x=>String(x).slice(0,400)),answerIndex:q.answerIndex,explanation:String(q.explanation||"").slice(0,1000),sectionIndex:Number.isInteger(q.sectionIndex)&&q.sectionIndex>=0&&q.sectionIndex<state.sections.length?q.sectionIndex:0,sourceQuote:typeof q.sourceQuote==="string"?q.sourceQuote.slice(0,500):""}));
   if(!flashcards.length||!quiz.length)throw new Error("The AI study pack did not contain enough valid cards and questions.");
   state.studyPack={title:String(action.title||"Lecture study pack").slice(0,160),summary:String(action.summary||"").slice(0,3000),keyPoints:action.keyPoints.slice(0,15).map(x=>String(x).slice(0,500)),flashcards,quiz};
   selectStudio("pack");return "Your AI study pack has been added. Review the summary, flashcards and quiz.";
  }
  throw new Error("This action is not supported yet.");
 }
};
