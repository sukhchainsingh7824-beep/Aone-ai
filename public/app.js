document.getElementById("leadForm").addEventListener("submit",async e=>{e.preventDefault();const b=document.getElementById("submit"),r=document.getElementById("result");b.disabled=true;r.textContent="Submitting...";try{const data=Object.fromEntries(new FormData(e.target).entries());const response=await fetch("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});const out=await response.json();if(!response.ok)throw new Error(out.error||"Could not submit");e.target.reset();r.textContent="Thank you! Request #"+out.leadId+" received. Our team will contact you."}catch(err){r.textContent=err.message}finally{b.disabled=false}});
const chatToggle=document.getElementById("chatToggle");
const chatPanel=document.getElementById("chatPanel");
const chatClose=document.getElementById("chatClose");
const chatForm=document.getElementById("chatForm");
const chatInput=document.getElementById("chatInput");
const chatMessages=document.getElementById("chatMessages");
const chatSend=document.getElementById("chatSend");
const chatHistory=[];
function addChatBubble(text,who){
 const el=document.createElement("div");
 el.className=who==="user"?"user-bubble":"bot-bubble";
 el.textContent=text;
 chatMessages.appendChild(el);
 chatMessages.scrollTop=chatMessages.scrollHeight;
}
chatToggle.addEventListener("click",()=>{chatPanel.hidden=false;chatInput.focus()});
chatClose.addEventListener("click",()=>{chatPanel.hidden=true});
chatForm.addEventListener("submit",async e=>{
 e.preventDefault();
 const message=chatInput.value.trim();
 if(!message)return;
 chatInput.value="";
 addChatBubble(message,"user");
 chatHistory.push({role:"user",content:message});
 chatSend.disabled=true;
 try{
  const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:chatHistory})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"Chat unavailable");
  const reply=data.reply||"ਧੰਨਵਾਦ ਜੀ।";
  addChatBubble(reply,"assistant");
  chatHistory.push({role:"assistant",content:reply});
  if(data.leadId)addChatBubble("ਤੁਹਾਡੀ service request ਦਰਜ ਹੋ ਗਈ ਹੈ। Reference #"+data.leadId,"assistant");
 }catch(err){addChatBubble(err.message+" You can also submit the booking form below.","assistant")}
 finally{chatSend.disabled=false;chatInput.focus()}
});
