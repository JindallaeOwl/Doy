// node tools/bake.js  → assets/weapon/*.png 다시 굽기
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),F={idle:{},fire0:{recoil:.55,flash:1},fire1:{recoil:1,flash:.6},recover:{recoil:.4},
 load0:{load:.35,yaw:-.36,pit:.22,roll:.95,away:.1,lift:.08},load1:{load:.92,yaw:-.38,pit:.22,roll:1,away:.1,lift:.075},load2:{load:1.25,shells:1,yaw:-.4,pit:.32,roll:1.05,away:.08,lift:.1},load3:{load:.8,shells:1,yaw:-.36,pit:.24,roll:.96,away:.1,lift:.08},
 pk0:{yaw:-.3,pit:.1,roll:.12,away:.06,lift:.02},pk1:{pump:1,trav:.09,yaw:-.52,pit:.26,roll:.3,away:.12,lift:.03},pk2:{pump:.92,trav:.09,yaw:-.46,pit:.18,roll:.24,away:.12,lift:.01},pk3:{pump:.1,yaw:-.36,pit:.3,roll:.05,away:.1,lift:.06},
 sawi0:{saw:1,roll:.12},sawi1:{saw:1,roll:.13,chain:.45,lift:.003},sawr0:{saw:1,roll:.05,thrust:1,lift:.03},sawr1:{saw:1,roll:.03,thrust:1,lift:.034,chain:.34},sawr2:{saw:1,roll:.07,thrust:1,lift:.028,chain:.67},
 naili:{nail:1},nailf0:{nail:1,recoil:.35,flash:.55},nailf1:{nail:1,recoil:.55,chain:.33},nailf2:{nail:1,recoil:.2,chain:.67},
 didle:{dbl:1,shells:1},dfire0:{dbl:1,shells:1,recoil:.7,flash:1.45},dfire1:{dbl:1,shells:1,recoil:1.6,flash:.9,lift:-.02},drec:{dbl:1,shells:1,recoil:.8,roll:-.05},
 dopen2:{dbl:1,brk:.82,roll:.13,lift:-.03},dseat:{dbl:1,shells:1,brk:.62,roll:.1,lift:-.01},dflk0:{dbl:1,shells:1,load:-1,brk:.64,roll:.15,lift:-.02},dflk1:{dbl:1,shells:1,load:-1,brk:.8,roll:.26,lift:-.075,recoil:-.5},
 dflk2:{dbl:1,shells:1,load:-1,brk:.52,roll:.06,lift:.035},dflk3:{dbl:1,shells:1,load:-1,brk:.2,roll:-.08,lift:.075,recoil:.3},dflk4:{dbl:1,shells:1,load:-1,roll:-.16,lift:.07,recoil:.9},
 dopen0:{dbl:1,shells:1,brk:.28,roll:.06,lift:.0},dopen1:{dbl:1,brk:.62,roll:.1,lift:-.01},dload0:{dbl:1,brk:.62,roll:.1,lift:-.01,load:.2},dload1:{dbl:1,brk:.62,roll:.1,lift:0,load:1}};
const s=http.createServer((q,r)=>{const f=path.join(root,q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('js')?'text/javascript':'text/html'});r.end(fs.readFileSync(f))}).listen(+(process.env.PORT||8123),async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('http://localhost:'+(process.env.PORT||8123)+'/tools/bake.html');await p.waitForFunction('window.ready');
 for(const k in F){if(process.argv[2]&&!k.startsWith(process.argv[2]))continue;const u=await p.evaluate(f=>bake(f),F[k]);fs.writeFileSync(root+`/assets/weapon/${k}.png`,Buffer.from(u.split(',')[1],'base64'))}
 await b.close();s.close()});
