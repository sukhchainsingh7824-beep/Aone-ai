require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");
const app = express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb"}));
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
)`);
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
app.get("/api/health",(_q,s)=>s.json({ok:true,app:"AONE AI Lead System"}));
app.post("/api/leads",(req,res)=>{
 const b=req.body||{}, name=clean(b.name,100), phone=clean(b.phone,30), service=clean(b.service,80);
 if(!name||!validPhone(phone)||!service) return res.status(400).json({error:"Name, valid phone and service are required"});
 const source=["facebook","website","android"].includes(clean(b.source,20).toLowerCase())?clean(b.source,20).toLowerCase():"website";
 const info=db.prepare("INSERT INTO leads(name,phone,service,address,city,message,source,language) VALUES(?,?,?,?,?,?,?,?)")
 .run(name,phone,service,clean(b.address,250),clean(b.city,100),clean(b.message,1000),source,clean(b.language,30)||"Punjabi");
 res.status(201).json({ok:true,leadId:info.lastInsertRowid});
});
app.get("/api/leads",auth,(req,res)=>{
 let sql="SELECT * FROM leads WHERE 1=1",args=[];
 const status=clean(req.query.status,30),source=clean(req.query.source,20);
 if(status&&statuses.includes(status)){sql+=" AND status=?";args.push(status);}
 if(["facebook","website","android"].includes(source)){sql+=" AND source=?";args.push(source);}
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
