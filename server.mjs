import http from 'node:http';
import {workspace} from './workspace.mjs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
const base=new URL('./web/',import.meta.url);
const ollama=process.env.OLLAMA_URL||'http://127.0.0.1:11434';
const model=process.env.OLLAMA_MODEL||'qwen2.5-coder:3b';
const jobs=new Map();
export function createServer(options={}){
const handleWorkspace=workspace(options.workspace);
return http.createServer(async(req,res)=>{
const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
try{
const path=new URL(req.url,'http://localhost').pathname;
if(!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host||''))return json(403,{error:'Local host required'});
if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return json(403,{error:'Cross-origin requests denied'});
if(req.headers['sec-fetch-site']==='cross-site'&&path.startsWith('/api/'))return json(403,{error:'Cross-site request denied'});
if(await handleWorkspace(req,res,path,json))return;
if(req.method==='GET'&&path==='/api/health') {let ready=false;try{ready=(await fetch(ollama+'/api/tags',{signal:AbortSignal.timeout(2000)})).ok}catch{}return json(200,{ok:true,ollamaReady:ready,model});}
if(req.method==='GET'&&path==='/api/jobs')return json(200,[...jobs.values()].reverse());
if(req.method==='POST'&&path==='/api/jobs'){
if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return json(403,{error:'Cross-origin requests denied'});
if(!String(req.headers['content-type']).startsWith('application/json'))return json(415,{error:'JSON required'});
let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)return json(413,{error:'Request too large'});}
let body;try{body=JSON.parse(raw)}catch{return json(400,{error:'Invalid JSON'});}
if(typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>12000||!['chat','scan','fix','build'].includes(body.mode))return json(400,{error:'Invalid task'});
if([...jobs.values()].some(j=>j.status==='running'))return json(429,{error:'One local task at a time'});
if(jobs.size>=50)jobs.delete(jobs.keys().next().value);
const job={id:randomUUID(),mode:body.mode,status:'running',created:new Date().toISOString(),output:''};jobs.set(job.id,job);json(202,job);
(async()=>{try{const r=await fetch(ollama+'/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt:'You are a software engineering assistant. Mode: '+body.mode+'\nReturn code or analysis for review. Do not claim to have executed changes.\n'+body.prompt,stream:false}),signal:AbortSignal.timeout(600000)});if(!r.ok)throw Error('Ollama HTTP '+r.status);const data=await r.json();job.output=data.response||'';job.status='complete';}catch(e){job.status='failed';job.output=e.message;}})();return;
}
if(req.method==='GET'&&['/','/app.js','/style.css'].includes(path)){const file=path==='/'?'index.html':path.slice(1);res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'"});return res.end(await readFile(new URL(file,base)));}
return json(404,{error:'Not found'});
}catch(e){if(!res.headersSent)json(500,{error:'Internal error'});else res.end();}
});}
if(process.argv[1]===fileURLToPath(import.meta.url))createServer().listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('OrahAI Developer: http://127.0.0.1:'+(process.env.PORT||3000)));
