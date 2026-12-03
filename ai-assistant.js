const $ai=id=>document.getElementById(id);
const messages=[];let pendingAction=null,busy=false,verifiedEndpoint=null;

function addMessage(role,text,sources=[]){
 const el=document.createElement("div");el.className="ai-msg "+(role==="user"?"user":"assistant");
 const label=document.createElement("small");label.textContent=role==="user"?"YOU":"LECTURECRAFT AI";
 el.append(label,document.createTextNode(text));
 if(role!=="user"&&Array.isArray(sources)&&sources.length){
  const evidence=document.createElement("div");evidence.className="ai-sources";
  const heading=document.createElement("b");heading.textContent="Verified lecture sources";evidence.append(heading);
  sources.forEach((source,index)=>{
   const item=document.createElement("div");item.className="ai-source";
   const title=document.createElement("small");title.textContent="["+String(index+1)+"] "+String(source.sectionTitle||"Lecture section");
   const quote=document.createElement("p");quote.textContent="“"+String(source.quote||"")+"”";
   item.append(title,quote);evidence.append(item);
  });
  el.append(evidence);
 }
 $ai("aiMessages").append(el);$ai("aiMessages").scrollTop=$ai("aiMessages").scrollHeight;
}
function showProposal(action){
 pendingAction=action;$ai("aiProposalHost").innerHTML="";if(!action)return;
 const box=document.createElement("div");box.className="ai-proposal";
 const title=document.createElement("b");title.textContent="Proposed change — review before applying";
 const descriptions={
  set_design:"Update the document design and vocabulary display settings.",
  rewrite_section:"Rewrite section "+(Number(action.sectionIndex)+1)+" of the current lecture.",
  create_study_pack:"Create a source-grounded study pack with "+(action.flashcards?.length||0)+" flashcards and "+(action.quiz?.length||0)+" quiz questions.",
  create_diagram:"Create a "+action.diagramType+" diagram from section "+(Number(action.sectionIndex)+1)+".",
  create_slides:"Create a "+(action.slides?.length||0)+"-slide presentation with source evidence."
 };
 const detail=document.createElement("p");detail.textContent=descriptions[action.type]||"Apply the proposed change.";
 box.append(title,detail);
 const preview=document.createElement("div");preview.className="ai-proposal-preview";
 if(action.type==="rewrite_section"){
  const heading=document.createElement("b");heading.textContent=String(action.heading||"Rewritten section");preview.append(heading);
  (Array.isArray(action.body)?action.body.slice(0,5):[]).forEach(line=>{const p=document.createElement("p");p.textContent=String(line);preview.append(p);});
  const evidence=document.createElement("small");evidence.textContent="Source evidence: "+String(action.sourceQuote||"");preview.append(evidence);
 }else if(action.type==="create_study_pack"){
  const summary=document.createElement("p");summary.textContent=String(action.summary||"Study pack preview");preview.append(summary);
  (Array.isArray(action.keyPoints)?action.keyPoints.slice(0,5):[]).forEach(point=>{const p=document.createElement("p");p.textContent="• "+String(point);preview.append(p);});
 }else if(action.type==="create_diagram"){
  const heading=document.createElement("b");heading.textContent=String(action.title||"Lecture diagram");preview.append(heading);
  const evidence=document.createElement("p");evidence.textContent="Based on: "+String(action.sourceQuote||"");preview.append(evidence);
 }else if(action.type==="create_slides"){
  (Array.isArray(action.slides)?action.slides.slice(0,4):[]).forEach((slide,index)=>{const heading=document.createElement("b");heading.textContent=(index+1)+". "+String(slide.title||"Slide");preview.append(heading);(Array.isArray(slide.bullets)?slide.bullets.slice(0,3):[]).forEach(point=>{const p=document.createElement("p");p.textContent=String(point);preview.append(p);});const evidence=document.createElement("small");evidence.textContent="Source: "+String(slide.sourceQuote||"");preview.append(evidence);});
 }else if(action.type==="set_design"){
  const p=document.createElement("p");p.textContent="Selected style: "+String(action.style||"");preview.append(p);
 }
 if(preview.childNodes.length)box.append(preview);
 const yes=document.createElement("button");yes.textContent="Approve and apply";
 yes.onclick=()=>{try{const result=window.LectureCraftAPI.applyAction(pendingAction);addMessage("assistant",result);$ai("aiProposalHost").innerHTML="";pendingAction=null;}catch(e){addMessage("assistant",e.message);}};
 const no=document.createElement("button");no.className="reject";no.textContent="Not now";
 no.onclick=()=>{$ai("aiProposalHost").innerHTML="";pendingAction=null;};
 box.append(yes,no);$ai("aiProposalHost").append(box);
}
async function send(){
 if(busy)return;
 const input=$ai("aiInput"),text=input.value.trim();if(!text)return;
 const endpoint=$ai("aiEndpoint").value.trim().replace(/\/$/,"");
 if(!endpoint||endpoint!==verifiedEndpoint){addMessage("assistant","Connect and verify this Gemini Worker URL before sending lecture content.");return;}
 busy=true;$ai("aiSend").disabled=true;input.value="";addMessage("user",text);
 messages.push({role:"user",parts:[{text}]});
 const context=window.LectureCraftAPI?.getContext?.(text)||null;
 try{
  const response=await fetch(endpoint+"/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:messages.slice(-16),context,responseStyle:$ai("aiLanguage").value}),signal:AbortSignal.timeout(50000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||("AI service returned "+response.status));
  if(typeof data.reply!=="string")throw new Error("The AI service returned an unexpected response.");
  addMessage("assistant",data.reply,data.sources||[]);messages.push({role:"model",parts:[{text:JSON.stringify(data)}]});
  showProposal(data.action||null);$ai("aiState").textContent="Gemini connected";
 }catch(error){
  addMessage("assistant","I could not complete the request. Check the Worker connection and try again. ("+error.message+")");
  messages.pop();$ai("aiState").textContent="Connection error";
 }finally{busy=false;$ai("aiSend").disabled=false;input.focus();}
}
$ai("aiSend").addEventListener("click",send);
$ai("aiInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
$ai("aiConnect").addEventListener("click",async()=>{
 const raw=$ai("aiEndpoint").value.trim().replace(/\/$/,"");
 let v;
 try{const parsed=new URL(raw);if(parsed.protocol!=="https:"||parsed.pathname!=="/"||parsed.search||parsed.hash)throw new Error("Use the root HTTPS URL of your Gemini Worker.");v=parsed.origin;}
 catch(error){addMessage("assistant",error.message||"Enter a valid HTTPS URL for your Gemini Worker.");return;}
 const button=$ai("aiConnect");button.disabled=true;$ai("aiState").textContent="Checking connection…";
 try{
  const response=await fetch(v+"/health",{method:"GET"});
  const health=await response.json().catch(()=>({}));
  if(!response.ok||!health.ok)throw new Error("Worker health check failed.");
  if(health.provider!=="Gemini"||!health.configured)throw new Error("The Worker is reachable, but GEMINI_API_KEY is not configured.");
  if(health.originConfigured===false)throw new Error("The Worker is missing ALLOWED_ORIGIN. Set it to the exact published LectureCraft website origin, then redeploy the Worker.");
  sessionStorage.setItem("lecturecraft-ai-endpoint",v);verifiedEndpoint=v;$ai("aiState").textContent="Gemini connected";
  addMessage("assistant","Gemini connection verified. You can now discuss the lecture and request source-grounded study tools.");
 }catch(error){
  verifiedEndpoint=null;$ai("aiState").textContent="Connection failed";
  addMessage("assistant","I could not verify the Gemini Worker. Check its URL and GEMINI_API_KEY secret. ("+error.message+")");
 }finally{button.disabled=false;}
});
$ai("aiClear").addEventListener("click",()=>{
 messages.length=0;pendingAction=null;$ai("aiMessages").innerHTML="";$ai("aiProposalHost").innerHTML="";
 addMessage("assistant","Conversation cleared. What would you like to discuss?");
});
const saved=sessionStorage.getItem("lecturecraft-ai-endpoint");
if(saved){$ai("aiEndpoint").value=saved;$ai("aiState").textContent="Saved URL — verify before use";}
