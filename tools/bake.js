// node tools/bake.js  → assets/weapon/*.png 다시 굽기
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),F={idle:{},fire0:{recoil:.55,flash:1},fire1:{recoil:1,flash:.6},recover:{recoil:.4},
 load0:{load:.35,yaw:-.36,pit:.22,roll:.95,away:.1,lift:.08},load1:{load:.92,yaw:-.38,pit:.22,roll:1,away:.1,lift:.075},load2:{load:1.25,shells:1,yaw:-.4,pit:.32,roll:1.05,away:.08,lift:.1},load3:{load:.8,shells:1,yaw:-.36,pit:.24,roll:.96,away:.1,lift:.08},
 pk0:{yaw:-.3,pit:.1,roll:.12,away:.06,lift:.02},pk1:{pump:1,trav:.09,yaw:-.52,pit:.26,roll:.3,away:.12,lift:.03},pk2:{pump:.92,trav:.09,yaw:-.46,pit:.18,roll:.24,away:.12,lift:.01},pk3:{pump:.1,yaw:-.36,pit:.3,roll:.05,away:.1,lift:.06},
 ...(()=>{const S={med:1,armv:1,ta:-.42,tb:.12},B={med:2,armv:1,wound:1,ta:.5,tb:.5},I={icon:1,w:112,h:64};return {
 syi:{med:1,capn:1,tx:.14,ty:-.165,tz:-.5,ta:.5,tb:-.25},syc:{med:1,capn:.0,tx:.13,ty:-.15,tz:-.5,ta:.42,tb:-.2},
 sy0:{...S,tx:-.05,ty:-.03,tz:-.55},sy1:{...S,strip:1,tx:-.115,ty:-.075,tz:-.56,ay:-.012},sy2:{...S,strip:1,plug:.5,tx:-.115,ty:-.08,tz:-.56,ay:-.014},sy3:{...S,strip:1,plug:1,tx:-.115,ty:-.085,tz:-.56,ay:-.018},sy4:{...S,plug:1,tx:.07,ty:-.11,tz:-.47,ta:-.75,twist:.25,ay:.01},
 bai:{med:2,tx:.12,ty:-.235,tz:-.5,ta:.35,tb:.5},
 ba0:{...B,tx:.14,ty:-.2,tz:-.5},ba1:{...B,wrapn:.2,strip:1,tx:-.05,ty:-.13,tz:-.5},ba2:{...B,wrapn:.36,strip:1,soak:.35,tx:.02,ty:-.27,tz:-.42,ay:.012},ba3:{...B,wrapn:.52,strip:1,soak:.55,tx:-.02,ty:-.115,tz:-.52},ba4:{...B,wrapn:.68,strip:1,soak:.7,tx:.06,ty:-.25,tz:-.42,ay:.012},ba5:{...B,wrapn:.84,strip:1,soak:.85,tx:.03,ty:-.105,tz:-.54},ba6:{...B,wrapn:1,strip:1,soak:1,tx:.08,ty:-.04,tz:-.42,ay:.02,ta:.2},ba7:{...B,wrapn:1,soak:1,hid:1,ay:.02,ax:.04,twist:.5},
 ...(()=>{const M={med:3,tx:.12,ty:-.17,tz:-.5,ta:.16,tb:.12},L={...M,lh:1,lid:1,tx:.085,ty:-.15,ta:.1,lx:-.125,ly:-.16,lz:-.47,la:-.25},H={...M,rag:1.45,tx:.115,ty:-.2,ta:.12};return{
 moi:M,mo0:{...L,lid:0,lx:-.15,ly:-.21},mo1:{...L,sd:1},mo2:{...L,zip:1,sd:2,lx:-.12},mo3:{...L,zip:1,sd:3.3,rag:.35,lx:.06,ly:-.095,lz:-.43,la:-.45},mo4:{...L,zip:.8,sd:4.1,rag:.8,lx:-.09,ly:-.17,la:-.3},
 moh0:{...H,sd:5},moh1:{...H,sd:6.3,rag:1.6,ty:-.202},moh2:{...H,sd:7.7,rag:1.36},mot0:{...M,rag:1.2,sd:8.2,tx:.2,ty:-.13,tz:-.47,ta:-.5,tb:-.3},mot1:{...M,hid:1,tx:.03,ty:-.12,tz:-.5,ta:-.45,tb:1.7},mot2:{...M,hid:1,tx:-.03,ty:-.225,tz:-.47,ta:-1.1,tb:.75}}})(),
 icshot:{...I,tx:.22,away:.92},icdbl:{...I,dbl:1,shells:1,tx:.14,away:.56},icnail:{...I,nail:1,tx:.27,away:.7},icsaw:{...I,saw:1,tx:.24,away:.62},icsyr:{...I,med:1,capn:1,ta:-.95,tx:-.01,ty:-.11,tz:-.36},icmol:{...I,med:3,ta:.42,tb:.15,tx:.015,ty:-.17,tz:-.46},icban:{...I,med:2,ta:.5,tb:.9,tx:.0,ty:-.077,tz:-.24}}})(),
 sawi0:{saw:1,roll:.12},sawi1:{saw:1,roll:.13,chain:.45,lift:.003},sawr0:{saw:1,roll:.05,thrust:1,lift:.03},sawr1:{saw:1,roll:.03,thrust:1,lift:.034,chain:.34},sawr2:{saw:1,roll:.07,thrust:1,lift:.028,chain:.67},
 naili:{nail:1},nailf0:{nail:1,recoil:.35,flash:.55},nailf1:{nail:1,recoil:.55,chain:.33},nailf2:{nail:1,recoil:.2,chain:.67},
 didle:{dbl:1,shells:1},dfire0:{dbl:1,shells:1,recoil:.7,flash:1.45},dfire1:{dbl:1,shells:1,recoil:1.6,flash:.9,lift:-.02},drec:{dbl:1,shells:1,recoil:.8,roll:-.05},
 dopen2:{dbl:1,brk:.82,roll:.13,lift:-.03},dseat:{dbl:1,shells:1,brk:.62,roll:.1,lift:-.01},dflk0:{dbl:1,shells:1,load:-1,brk:.64,roll:.15,lift:-.02},dflk1:{dbl:1,shells:1,load:-1,brk:.8,roll:.26,lift:-.075,recoil:-.5},
 dflk2:{dbl:1,shells:1,load:-1,brk:.52,roll:.06,lift:.035},dflk3:{dbl:1,shells:1,load:-1,brk:.2,roll:-.08,lift:.075,recoil:.3},dflk4:{dbl:1,shells:1,load:-1,roll:-.16,lift:.07,recoil:.9},
 dopen0:{dbl:1,shells:1,brk:.28,roll:.06,lift:.0},dopen1:{dbl:1,brk:.62,roll:.1,lift:-.01},dload0:{dbl:1,brk:.62,roll:.1,lift:-.01,load:.2},dload1:{dbl:1,brk:.62,roll:.1,lift:0,load:1}};
Object.assign(F,(()=>{const K={med:4,ax:.17,ay:-.86};return{ // 발차기: 무릎을 당겼다가 밑창으로 밀어 찬다
 leg0:{...K,lx:.17,ly:-.33,lz:-.5,tx:.12,ty:-.52,tz:-.66,ta:.25},leg1:{...K,lx:.14,ly:-.36,lz:-.5,tx:.06,ty:-.36,tz:-.82,ta:.12,sd:1},leg2:{...K,lx:.1,ly:-.43,lz:-.5,tx:.0,ty:-.23,tz:-.86,ta:.05,la:-.14,sd:2},leg3:{...K,lx:.16,ly:-.38,lz:-.46,tx:.12,ty:-.46,tz:-.74,ta:-.1,la:.16,sd:3}}})());
for(const k of Object.keys(F))if(F[k].icon)F['s'+k]={...F[k],w:80,h:46}; // 휠에서 고르지 않은 것은 작은 그림
const s=http.createServer((q,r)=>{const f=path.join(root,q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('js')?'text/javascript':'text/html'});r.end(fs.readFileSync(f))}).listen(+(process.env.PORT||8123),async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('http://localhost:'+(process.env.PORT||8123)+'/tools/bake.html');await p.waitForFunction('window.ready');
 for(const k in F){if(process.argv[2]&&!k.startsWith(process.argv[2]))continue;const u=await p.evaluate(f=>bake(f),F[k]);fs.writeFileSync(root+`/assets/weapon/${k}.png`,Buffer.from(u.split(',')[1],'base64'))}
 await b.close();s.close()});
