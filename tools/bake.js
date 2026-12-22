// node tools/bake.js  → assets/weapon/*.png 다시 굽기
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),F={idle:{},fire0:{recoil:.55,flash:1},fire1:{recoil:1,flash:.6},recover:{recoil:.4},
 pump0:{pump:.45,roll:.05,lift:.01},pump1:{pump:1,roll:.1,lift:.018},pump2:{pump:.4,roll:.05,lift:.008},
 load0:{load:.25,roll:.35,lift:.03},load1:{load:.65,roll:.4,lift:.036},load2:{load:.97,roll:.38,lift:.045},
 sawi0:{saw:1,roll:.12},sawi1:{saw:1,roll:.13,chain:.45,lift:.003},sawr0:{saw:1,roll:.05,thrust:1,lift:.03},sawr1:{saw:1,roll:.03,thrust:1,lift:.034,chain:.34},sawr2:{saw:1,roll:.07,thrust:1,lift:.028,chain:.67},
 naili:{nail:1},nailf0:{nail:1,recoil:.35,flash:.55},nailf1:{nail:1,recoil:.55,chain:.33},nailf2:{nail:1,recoil:.2,chain:.67}};
const s=http.createServer((q,r)=>{const f=path.join(root,q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('js')?'text/javascript':'text/html'});r.end(fs.readFileSync(f))}).listen(8123,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('http://localhost:8123/tools/bake.html');await p.waitForFunction('window.ready');
 for(const k in F){if(process.argv[2]&&!k.startsWith(process.argv[2]))continue;const u=await p.evaluate(f=>bake(f),F[k]);fs.writeFileSync(root+`/assets/weapon/${k}.png`,Buffer.from(u.split(',')[1],'base64'))}
 await b.close();s.close()});
