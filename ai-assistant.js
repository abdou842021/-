const $ai=id=>document.getElementById(id);
const messages=[];let pendingAction=null,busy=false;

function addMessage(role,text){
 const el=document.createElement("div");el.className="ai-msg "+(role==="user"?"user":"assistant");
 const label=document.createElement("small");label.textContent=role==="user"?"YOU":"LECTURECRAFT AI";
 el.append(label,document.createTextNode(text));$ai("aiMessages").append(el);$ai("aiMessages").scrollTop=$ai("aiMessages").scrollHeight;
}
function showProposal(action){
 pendingAction=action;$ai("aiProposalHost").innerHTML="";if(!action)return;
 const box=document.createElement("div");box.className="ai-proposal";
 const title=document.createElement("b");title.textContent="Proposed change — review before applying";
 const descriptions={
  set_design:"Update the document design and vocabulary display settings.",
  rewrite_section:"Rewrite section "+(Number(action.sectionIndex)+1)+" of the current lecture.",
  create_study_pack:"Create a source-grounded study pack with "+(action.flashcards?.length||0)+" flashcards and "+(action.quiz?.length||0)+" quiz questions.",
  create_diagram:"Create a "+action.diagramType+" diagram from section "+(Number(action.sectionIndex)+1)+"."
 };
 const detail=document.createElement("p");detail.textContent=descriptions[action.type]||"Apply the proposed change.";
 const yes=document.createElement("button");yes.textContent="Approve and apply";
 yes.onclick=()=>{try{const result=window.LectureCraftAPI.applyAction(pendingAction);addMessage("assistant",result);$ai("aiProposalHost").innerHTML="";pendingAction=null;}catch(e){addMessage("assistant",e.message);}};
 const no=document.createElement("button");no.className="reject";no.textContent="Not now";
 no.onclick=()=>{$ai("aiProposalHost").innerHTML="";pendingAction=null;};
 box.append(title,detail,yes,no);$ai("aiProposalHost").append(box);
}
async function send(){
 if(busy)return;
 const input=$ai("aiInput"),text=input.value.trim();if(!text)return;
 const endpoint=$ai("aiEndpoint").value.trim().replace(/\/$/,"");
 if(!endpoint){addMessage("assistant","Connect your Gemini Worker URL first.");return;}
 busy=true;$ai("aiSend").disabled=true;input.value="";addMessage("user",text);
 messages.push({role:"user",parts:[{text}]});
 const context=window.LectureCraftAPI?.getContext?.(text)||null;
 try{
  const response=await fetch(endpoint+"/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:messages.slice(-16),context})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||("AI service returned "+response.status));
  if(typeof data.reply!=="string")throw new Error("The AI service returned an unexpected response.");
  addMessage("assistant",data.reply);messages.push({role:"model",parts:[{text:JSON.stringify(data)}]});
  showProposal(data.action||null);$ai("aiState").textContent="Gemini connected";
 }catch(error){
  addMessage("assistant","I could not complete the request. Check the Worker connection and try again. ("+error.message+")");
  messages.pop();$ai("aiState").textContent="Connection error";
 }finally{busy=false;$ai("aiSend").disabled=false;input.focus();}
}
$ai("aiSend").addEventListener("click",send);
$ai("aiInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
$ai("aiConnect").addEventListener("click",async()=>{
 const v=$ai("aiEndpoint").value.trim().replace(/\/$/,"");
 if(!/^https:\/\//i.test(v)){addMessage("assistant","Enter the HTTPS URL of your deployed Gemini Worker.");return;}
 const button=$ai("aiConnect");button.disabled=true;$ai("aiState").textContent="Checking connection…";
 try{
  const response=await fetch(v+"/health",{method:"GET"});
  const health=await response.json().catch(()=>({}));
  if(!response.ok||!health.ok)throw new Error("Worker health check failed.");
  if(health.provider!=="Gemini"||!health.configured)throw new Error("The Worker is reachable, but GEMINI_API_KEY is not configured.");
  sessionStorage.setItem("lecturecraft-ai-endpoint",v);$ai("aiState").textContent="Gemini connected";
  addMessage("assistant","Gemini connection verified. You can now discuss the lecture and request source-grounded study tools.");
 }catch(error){
  $ai("aiState").textContent="Connection failed";
  addMessage("assistant","I could not verify the Gemini Worker. Check its URL and GEMINI_API_KEY secret. ("+error.message+")");
 }finally{button.disabled=false;}
});
$ai("aiClear").addEventListener("click",()=>{
 messages.length=0;pendingAction=null;$ai("aiMessages").innerHTML="";$ai("aiProposalHost").innerHTML="";
 addMessage("assistant","Conversation cleared. What would you like to discuss?");
});
const saved=sessionStorage.getItem("lecturecraft-ai-endpoint");
if(saved){$ai("aiEndpoint").value=saved;$ai("aiState").textContent="Gemini endpoint saved for this tab";}
