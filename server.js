// শাহজাদির অগ্নি পরীক্ষা — zero-dependency exam server (Node 18+)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000,ADMIN=process.env.ADMIN_PASSWORD||"admin123";
const DUR=(+process.env.EXAM_MINUTES||30)*60e3,GRACE=15e3;
const DBF=process.env.DB_FILE||path.join(__dirname,"data.json");
const Q=JSON.parse(fs.readFileSync(path.join(__dirname,"questions.json"),"utf8"));
let db={attempts:{}};try{db=JSON.parse(fs.readFileSync(DBF,"utf8"))}catch(e){}
const save=()=>{fs.writeFileSync(DBF+".tmp",JSON.stringify(db));fs.renameSync(DBF+".tmp",DBF)};
const pub=Q.map(({q,o})=>({q,o}));
const norm=s=>String(s||"").trim().replace(/\s+/g," ").slice(0,60);
const send=(r,c,o,h={})=>{r.writeHead(c,{"Content-Type":"application/json; charset=utf-8",...h});r.end(JSON.stringify(o))};
const body=r=>new Promise(res=>{let b="";r.on("data",d=>{b+=d;if(b.length>1e5)r.destroy()});r.on("end",()=>{try{res(JSON.parse(b||"{}"))}catch(e){res({})}})});
function grade(a){a.status="done";a.finishedAt=Math.min(Date.now(),a.startedAt+DUR);a.score=a.ans.reduce((t,x,i)=>t+(x===Q[i].a?1:0),0);save()}
const review=a=>({score:a.score,total:Q.length,items:Q.map((q,i)=>({...q,mine:a.ans[i]}))});
const expire=a=>{if(a.status==="started"&&Date.now()>a.startedAt+DUR+GRACE)grade(a)};
const adminOk=r=>{const k=(r.headers.authorization||"").replace("Bearer ","");const x=Buffer.from(k),y=Buffer.from(ADMIN);return x.length===y.length&&crypto.timingSafeEqual(x,y)};
const csv=()=>"Roll,Name,Score,Total,Status,Started,Finished\n"+Object.values(db.attempts).map(a=>[a.roll,a.name,a.score??"",Q.length,a.status,new Date(a.startedAt).toISOString(),a.finishedAt?new Date(a.finishedAt).toISOString():""].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://x"),p=u.pathname;
 try{
 if(req.method==="POST"&&p==="/api/start"){const b=await body(req),roll=norm(b.roll),name=norm(b.name);
  if(!roll||!name)return send(res,400,{error:"নাম ও রোল দুটোই লিখতে হবে।"});
  const key=roll.toLowerCase();let a=db.attempts[key];if(a)expire(a);
  if(a){ if(a.status==="done")return send(res,409,{error:"এই রোল দিয়ে পরীক্ষা আগেই দেওয়া হয়েছে।",done:true,...review(a)});
   if(b.token&&b.token===a.token)return send(res,200,{token:a.token,name:a.name,questions:pub,ans:a.ans,left:a.startedAt+DUR-Date.now()});
   return send(res,409,{error:"এই রোল দিয়ে পরীক্ষা শুরু হয়ে গেছে (অন্য ডিভাইসে)।"})}
  a=db.attempts[key]={roll,name,token:crypto.randomBytes(16).toString("hex"),startedAt:Date.now(),ans:Array(Q.length).fill(-1),status:"started"};save();
  return send(res,200,{token:a.token,name,questions:pub,ans:a.ans,left:DUR})}
 if(req.method==="POST"&&(p==="/api/save"||p==="/api/submit")){const b=await body(req);
  const a=Object.values(db.attempts).find(x=>x.token===b.token);if(!a)return send(res,401,{error:"অবৈধ সেশন"});
  expire(a);if(a.status==="done")return send(res,200,{done:true,...review(a)});
  if(Array.isArray(b.ans)&&b.ans.length===Q.length)a.ans=b.ans.map(x=>Number.isInteger(x)&&x>=0&&x<4?x:-1);
  if(p==="/api/submit"){grade(a);return send(res,200,{done:true,...review(a)})}
  save();return send(res,200,{ok:true})}
 if(p.startsWith("/api/admin/")){if(!adminOk(req)&&u.searchParams.get("k")!==ADMIN)return send(res,401,{error:"পাসওয়ার্ড ভুল"});
  Object.values(db.attempts).forEach(expire);
  if(p==="/api/admin/results")return send(res,200,Object.values(db.attempts).map(({token,ans,...r})=>r));
  if(p==="/api/admin/results.csv"){res.writeHead(200,{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=results.csv"});return res.end("\ufeff"+csv())}
  if(req.method==="POST"&&p==="/api/admin/reset"){const b=await body(req);delete db.attempts[norm(b.roll).toLowerCase()];save();return send(res,200,{ok:true})}}
 const f=p==="/admin"?"admin.html":p==="/"?"index.html":null;
 if(f){const fp=[path.join(__dirname,"public",f),path.join(__dirname,f)].find(x=>fs.existsSync(x));
  if(!fp)return send(res,500,{error:"ফাইল পাওয়া যায়নি: "+f+" (public ফোল্ডার আপলোড হয়েছে কি?)"});
  res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return res.end(fs.readFileSync(fp))}
 send(res,404,{error:"not found"})
 }catch(e){console.error(e);if(!res.headersSent)send(res,500,{error:"server error"});else res.end()}
}).listen(PORT,()=>console.log("Exam server on http://localhost:"+PORT+"  (admin password: "+(process.env.ADMIN_PASSWORD?"set":"admin123 — change it!")+")"));
