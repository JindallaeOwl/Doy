// 결정적 장면 테스트: node tools/play.js <port> <outdir> <scene...>
const {chromium}=require('playwright');const srv=require('./shot.js');const port=+process.argv[2],out=process.argv[3],want=process.argv.slice(4);
const SC=require('./scenes.js');(async()=>{const s=srv(port),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const k of want){const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(k,'ERR',e.stack.slice(0,900)));p.on('console',m=>/error/.test(m.type())&&console.log(k,m.text().slice(0,1200)));await p.goto(`http://localhost:${port}/index.html?test=1`);await p.waitForFunction('window.ready',{timeout:60000}).catch(e=>console.log(k,'not ready'));
 await p.evaluate(()=>{window.step=(n)=>{for(let i=0;i<n;i++)__g.sim(1/60)};window.aim=(x,y,z)=>{const e=__g.P.eye,d=[x-e.x,y-e.y,z-e.z];__g.P.yaw=Math.atan2(-d[0],-d[2]);__g.P.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))}});
 let i=0;const cap=async()=>{await p.evaluate(()=>__g.draw(1/60));await p.screenshot({path:`${out}/${k}${i++}.png`})};try{const r=await SC[k](p,cap);if(r!==undefined)console.log(k,JSON.stringify(r))}catch(e){console.log(k,e.message.slice(0,900))}await p.close()}
await b.close();s.close()})();
