import {mkdir,readdir,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawn} from 'node:child_process';
const limit=128*1024;
const seeds={'index.html':'<!doctype html><html><head><meta charset="utf-8"><title>My app</title></head><body><h1>Hello OrahAI</h1><p>Edit your project and refresh preview.</p></body></html>','style.css':'body { font: 20px system-ui; padding: 40px; background: #101510; color: #9affb5; }','app.js':'console.log("Hello OrahAI");\n'};
const valid=n=>typeof n==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(n)&&/\.(html|css|js|mjs|json|md|txt|ts|py)$/i.test(n);
export function workspace(root=resolve(process.env.ORAH_WORKSPACE||'.orahai-workspace')){
let init;
const ready=()=>init??=(async()=>{await mkdir(root,{recursive:true,mode:0o700});for(const [name,data] of Object.entries(seeds)){try{const f=await open(join(root,name),'wx',0o600);try{await f.writeFile(data)}finally{await f.close()}}catch(e){if(e.code!=='EEXIST')throw e}}})();
const read=async name=>{if(!valid(name))throw Error('Invalid filename');await ready();const f=await open(join(root,name),constants.O_RDONLY|constants.O_NOFOLLOW);try{const s=await f.stat();if(!s.isFile()||s.size>limit)throw Error('Invalid file');return await f.readFile('utf8')}finally{await f.close()}};
const save=async(name,data)=>{if(!valid(name)||typeof data!=='string'||Buffer.byteLength(data)>limit)throw Error('Invalid filename or content');await ready();const f=await open(join(root,name),constants.O_WRONLY|constants.O_CREAT|constants.O_NOFOLLOW,0o600);try{if(!(await f.stat()).isFile())throw Error('Invalid file');await f.truncate(0);await f.writeFile(data)}finally{await f.close()}};
const list=async()=>{await ready();return (await readdir(root,{withFileTypes:true})).filter(f=>f.isFile()&&valid(f.name)).map(f=>f.name).sort()};
return async(req,res,path,json)=>{
if(!path.startsWith('/api/workspace'))return false;
try{
const url=new URL(req.url,'http://localhost');
if(req.method==='GET'&&path==='/api/workspace/files'){json(200,await list());return true}
if(req.method==='GET'&&path==='/api/workspace/file'){json(200,{content:await read(url.searchParams.get('name'))});return true}
if(req.method==='GET'&&path==='/api/workspace/preview'){
const html=await read('index.html'),css=await read('style.css'),js=await read('app.js');
res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"});
res.end('<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>'+html+'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>');return true}
if(req.method==='POST'&&['/api/workspace/file','/api/workspace/console'].includes(path)){
if(!String(req.headers['content-type']).startsWith('application/json')){json(415,{error:'JSON required'});return true}
let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>800000){json(413,{error:'Too large'});return true}}
const body=JSON.parse(raw);
if(path.endsWith('/file')){await save(body.name,body.content);json(200,{ok:true});return true}
const cmd=String(body.command||'').trim();
if(cmd==='help'){json(200,{output:'Available: help, ls, pwd, check <filename.js> (syntax only)'});return true}
if(cmd==='ls'){json(200,{output:(await list()).join('\n')});return true}
if(cmd==='pwd'){json(200,{output:root});return true}
const m=/^check ([a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}\.(?:js|mjs))$/.exec(cmd);
if(m){const source=await read(m[1]);const result=await new Promise((done,reject)=>{const p=spawn(process.execPath,['--input-type=module','--check'],{stdio:['pipe','pipe','pipe'],timeout:5000,env:{PATH:process.env.PATH||''}});let output='';p.stdout.on('data',d=>output+=d);p.stderr.on('data',d=>output+=d);p.on('error',reject);p.on('close',code=>done({output:output||'Syntax check passed',exitCode:code}));p.stdin.on('error',()=>{});p.stdin.end(source)});json(200,result);return true}
json(400,{error:'Command not allowed. Type help.'});return true}
json(404,{error:'Unknown workspace route'});return true;
}catch(e){json(400,{error:e.code==='ENOENT'?'File not found':e.message});return true}
};}
