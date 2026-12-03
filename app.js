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
make.addEventListener("click",async()=>{
  if(!state.file)return;
  make.disabled=true;$("status").textContent="Preparing document…";
  try{
    const result=await extractText(state.file);
    if(!result.text||!result.text.trim()) throw new Error("No selectable text was found. This PDF may be a scanned image; OCR support is not included yet.");
    state.text=result.text;state.pageCount=result.pages??"—";
    const parsed=splitSections(result.text);state.title=parsed.title;state.sections=parsed.sections;
    render();$("stats").classList.remove("hidden");$("searchbar").classList.remove("hidden");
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
