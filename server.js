require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb",verify:(req,res,buf)=>{req.rawBody=Buffer.from(buf);}}));
app.use(express.static(path.join(__dirname,"public")));

const dbPath = process.env.DB_PATH || "./data/aone-leads.sqlite";
fs.mkdirSync(path.dirname(dbPath),{recursive:true});
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.exec(`CREATE TABLE IF NOT EXISTS leads (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL,
 service TEXT NOT NULL, address TEXT DEFAULT '', city TEXT DEFAULT '',
 message TEXT DEFAULT '', source TEXT DEFAULT 'website', language TEXT DEFAULT 'Punjabi',
 status TEXT DEFAULT 'New', assigned_to TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS whatsapp_messages (
 message_id TEXT PRIMARY KEY, wa_id TEXT NOT NULL, customer_name TEXT DEFAULT '',
 message_text TEXT DEFAULT '', received_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);

const statuses = ["New","Contacted","Booked","Assigned","Completed","Lost"];
const clean = (v,n=500)=>String(v||"").trim().slice(0,n);
const validPhone = v => { const d=String(v||"").replace(/\\D/g,""); return d.length>=10&&d.length<=15; };

function auth(req,res,next){
 const h=req.headers.authorization||"";
 const raw=h.startsWith("Basic ")?Buffer.from(h.slice(6),"base64").toString():"";
 const i=raw.indexOf(":");
 if(i>=0&&raw.slice(0,i)===(process.env.ADMIN_USER||"admin")&&raw.slice(i+1)===(process.env.ADMIN_PASSWORD||"CHANGE_THIS_STRONG_PASSWORD")) return next();
 res.set("WWW-Authenticate",'Basic realm="AONE AI Admin"'); return res.status(401).json({error:"Admin login required"});
}

async function sendWhatsAppText(to, body){
 const token=process.env.WHATSAPP_TOKEN;
 const phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID;
 const version=process.env.WHATSAPP_API_VERSION;
 if(!token||!phoneId||!version) throw new Error("WhatsApp Cloud API credentials are not configured");
 const response=await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`,{
  method:"POST",
  headers:{"Authorization":`Bearer ${token}`,"Content-Type":"application/json"},
  body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to,type:"text",text:{preview_url:false,body}})
 });
 const data=await response.json();
 if(!response.ok) throw new Error(data.error?.message||"WhatsApp API send failed");
 return data;
}

function makeAutoReply(message){
 const m=clean(message,1000).toLowerCase();
 if(/^(hi|hello|hey|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|sat sri akal|namaste|ਨਮਸਤੇ)/i.test(m)){
  return "ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ! 🙏 Aone Refrigeration ਵਿੱਚ ਤੁਹਾਡਾ ਸਵਾਗਤ ਹੈ।\nਕਿਹੜੀ ਸਰਵਿਸ ਚਾਹੀਦੀ ਹੈ?\n1️⃣ AC Repair / Service\n2️⃣ Fridge Repair\n3️⃣ Washing Machine Repair\n4️⃣ ਹੋਰ ਸਰਵਿਸ\n\nਕਿਰਪਾ ਕਰਕੇ 1, 2, 3 ਜਾਂ 4 ਭੇਜੋ।";
 }
 if(/^(1|ac|air.?condition)/.test(m)) return "ਜੀ, AC Repair / Service ਲਈ ਤੁਹਾਡੀ ਬੇਨਤੀ ਮਿਲ ਗਈ। ਆਪਣਾ ਇਲਾਕਾ/ਪਿੰਡ ਅਤੇ AC ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।";
 if(/^(2|fridge|refrigerator)/.test(m)) return "ਜੀ, Fridge Repair ਲਈ ਆਪਣਾ ਇਲਾਕਾ/ਪਿੰਡ ਅਤੇ ਫ੍ਰਿਜ ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।";
 if(/^(3|washing|washer)/.test(m)) return "ਜੀ, Washing Machine Repair ਲਈ ਆਪਣਾ ਇਲਾਕਾ/ਪਿੰਡ ਅਤੇ ਮਸ਼ੀਨ ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।";
 if(/^(4|other|ਹੋਰ)/.test(m)) return "ਜੀ, ਕਿਹੜੀ ਮਸ਼ੀਨ ਜਾਂ ਸਰਵਿਸ ਦੀ ਲੋੜ ਹੈ? ਆਪਣੀ ਸਮੱਸਿਆ ਅਤੇ ਇਲਾਕਾ ਦੱਸੋ ਜੀ।";
 return "ਧੰਨਵਾਦ ਜੀ! 🙏 Aone Refrigeration ਨੇ ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਪ੍ਰਾਪਤ ਕਰ ਲਿਆ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਮਸ਼ੀਨ ਦਾ ਨਾਮ, ਸਮੱਸਿਆ ਅਤੇ ਆਪਣਾ ਇਲਾਕਾ/ਪਿੰਡ ਭੇਜੋ। ਸਾਡੀ ਟੀਮ ਜਲਦੀ ਜਵਾਬ ਦੇਵੇਗੀ।";
}

app.get("/api/health",(_q,s)=>s.json({ok:true,app:"AONE AI Lead System"}));

// Website AI receptionist. Keep the provider key on the server, never in browser code.
app.post("/api/chat",async(req,res)=>{
 const messages=Array.isArray(req.body?.messages)?req.body.messages.slice(-12):[];
 const safeMessages=messages.filter(m=>m&&["user","assistant"].includes(m.role)&&typeof m.content==="string")
  .map(m=>({role:m.role,content:clean(m.content,1500)}));
 if(!safeMessages.length) return res.status(400).json({error:"Please enter a message"});
 const apiKey=process.env.AI_API_KEY;
 if(!apiKey){
  const last=safeMessages.filter(m=>m.role==="user").slice(-1)[0]?.content||"";
  return res.json({reply:makeAutoReply(last),mode:"basic"});
 }
 const system=`You are AONE AI, the helpful receptionist for Aone Refrigeration in Sultanpur Lodhi, Punjab, India.
Reply in the language the customer uses: Punjabi, Hindi, or English. Be warm, concise, and clear.
Services: AC repair/service, refrigerator repair, washing-machine repair, installation, and general refrigeration/PCB repair enquiries.
Your job: understand the appliance and problem; ask one useful question at a time; collect customer's name, phone number, village/city, service needed, and a short problem description for a booking.
Do not invent prices, technician arrival times, warranties, or confirmed appointments. Say the team will confirm availability and price.
Do not claim a booking is confirmed until all required details are collected and saved.
When enough details are provided, respond with a JSON object exactly matching:
{"reply":"customer-facing reply","lead":{"name":"...","phone":"...","service":"...","city":"...","address":"...","message":"...","language":"Punjabi|Hindi|English"}}
If details are incomplete, return:
{"reply":"customer-facing reply","lead":null}
Only create a lead when name, valid phone, service and city/village are all present. If a field is unknown, ask for it. No markdown fences.`;
 try{
  const upstream=await fetch(process.env.AI_BASE_URL||"https://api.openai.com/v1/chat/completions",{
   method:"POST",
   headers:{"Authorization":`Bearer ${apiKey}`,"Content-Type":"application/json"},
   body:JSON.stringify({
    model:process.env.AI_MODEL||"gpt-4o-mini",
    temperature:0.3,
    response_format:{type:"json_object"},
    messages:[{role:"system",content:system},...safeMessages]
   })
  });
  const payload=await upstream.json();
  if(!upstream.ok) throw new Error(payload.error?.message||"AI provider request failed");
  const raw=payload.choices?.[0]?.message?.content||"{}";
  const parsed=JSON.parse(raw);
  let leadId=null;
  const l=parsed.lead;
  if(l&&clean(l.name,100)&&validPhone(l.phone)&&clean(l.service,80)&&clean(l.city,100)){
   const info=db.prepare("INSERT INTO leads(name,phone,service,address,city,message,source,language) VALUES(?,?,?,?,?,?,?,?)")
    .run(clean(l.name,100),clean(l.phone,30),clean(l.service,80),clean(l.address,250),clean(l.city,100),clean(l.message,1000),"website",clean(l.language,30)||"Punjabi");
   leadId=info.lastInsertRowid;
  }
  res.json({reply:clean(parsed.reply,2000)||"ਧੰਨਵਾਦ ਜੀ। ਕਿਰਪਾ ਕਰਕੇ ਆਪਣੀ ਲੋੜ ਦੱਸੋ।",leadId,mode:"ai"});
 }catch(err){
  console.error("AI chat error:",err.message);
  res.status(502).json({error:"AI assistant is temporarily unavailable. Please use the booking form or WhatsApp."});
 }
});
app.post("/api/leads",async(req,res)=>{
 const b=req.body||{}, name=clean(b.name,100), phone=clean(b.phone,30), service=clean(b.service,80);
 if(!name||!validPhone(phone)||!service) return res.status(400).json({error:"Name, valid phone and service are required"});
 const allowedSources=["facebook","instagram","google","whatsapp","website","android"];
 const requestedSource=clean(b.source,20).toLowerCase();
 const source=allowedSources.includes(requestedSource)?requestedSource:"website";
 const info=db.prepare("INSERT INTO leads(name,phone,service,address,city,message,source,language) VALUES(?,?,?,?,?,?,?,?)")
 .run(name,phone,service,clean(b.address,250),clean(b.city,100),clean(b.message,1000),source,clean(b.language,30)||"Punjabi");
 res.status(201).json({ok:true,leadId:info.lastInsertRowid});
});
app.get("/api/leads",auth,(req,res)=>{
 let sql="SELECT * FROM leads WHERE 1=1",args=[];
 const status=clean(req.query.status,30),source=clean(req.query.source,20);
 if(status&&statuses.includes(status)){sql+=" AND status=?";args.push(status);}
 if(["facebook","instagram","google","whatsapp","website","android"].includes(source)){sql+=" AND source=?";args.push(source);}
 res.json(db.prepare(sql+" ORDER BY id DESC LIMIT 500").all(...args));
});
app.get("/api/stats",auth,(_q,res)=>{
 const total=db.prepare("SELECT COUNT(*) n FROM leads").get().n;
 const byStatus=db.prepare("SELECT status,COUNT(*) n FROM leads GROUP BY status").all();
 res.json({total,byStatus});
});
app.patch("/api/leads/:id",auth,(req,res)=>{
 const status=clean(req.body.status,30), assigned=clean(req.body.assigned_to,100);
 if(!statuses.includes(status)) return res.status(400).json({error:"Invalid status"});
 const r=db.prepare("UPDATE leads SET status=?,assigned_to=? WHERE id=?").run(status,assigned,Number(req.params.id));
 if(!r.changes) return res.status(404).json({error:"Lead not found"});
 res.json({ok:true});
});
app.get("/api/export.csv",auth,(_q,res)=>{
 const cols=["id","name","phone","service","address","city","message","source","language","status","assigned_to","created_at"];
 const rows=db.prepare("SELECT * FROM leads ORDER BY id DESC").all();
 const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 res.setHeader("Content-Type","text/csv; charset=utf-8");
 res.setHeader("Content-Disposition",'attachment; filename="aone-leads.csv"');
 res.send("\uFEFF"+[cols.join(","),...rows.map(r=>cols.map(c=>q(r[c])).join(","))].join("\n"));
});

// Meta webhook verification for WhatsApp and Facebook integrations.
app.get("/webhooks/whatsapp",(req,res)=>{
 if(req.query["hub.mode"]==="subscribe"&&req.query["hub.verify_token"]===process.env.WHATSAPP_VERIFY_TOKEN) return res.status(200).send(req.query["hub.challenge"]);
 res.sendStatus(403);
});
app.post("/webhooks/whatsapp",async(req,res)=>{
 const appSecret=process.env.META_APP_SECRET;
 if(appSecret){
  const signature=req.get("x-hub-signature-256")||"";
  const expected="sha256="+crypto.createHmac("sha256",appSecret).update(req.rawBody||Buffer.from("")).digest("hex");
  const a=Buffer.from(signature), b=Buffer.from(expected);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) return res.sendStatus(401);
 }
 // Acknowledge Meta quickly; process messages after response.
 const entries=req.body?.entry||[];
 res.sendStatus(200);
 for(const entry of entries) for(const change of (entry.changes||[])){
  if(change.field!=="messages") continue;
  const value=change.value||{};
  for(const msg of (value.messages||[])){
   if(!msg.id||!msg.from||msg.type!=="text") continue;
   const inserted=db.prepare("INSERT OR IGNORE INTO whatsapp_messages(message_id,wa_id,customer_name,message_text) VALUES(?,?,?,?)")
    .run(msg.id,msg.from,clean(value.contacts?.[0]?.profile?.name,100),clean(msg.text?.body,1000));
   if(!inserted.changes) continue;
   try{ await sendWhatsAppText(msg.from,makeAutoReply(msg.text?.body||"")); }
   catch(err){ console.error("WhatsApp auto-reply failed:",err.message); }
  }
 }
});

app.get("/webhooks/meta",(req,res)=>{
 if(req.query["hub.mode"]==="subscribe"&&req.query["hub.verify_token"]===process.env.META_VERIFY_TOKEN) return res.status(200).send(req.query["hub.challenge"]);
 res.sendStatus(403);
});
app.post("/webhooks/meta",(req,res)=>{
 for(const e of (req.body.entry||[])) for(const c of (e.changes||[])) if(c.field==="leadgen") console.log("Meta lead event",c.value?.leadgen_id);
 res.sendStatus(200);
});

const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log("AONE AI running on port "+port));
