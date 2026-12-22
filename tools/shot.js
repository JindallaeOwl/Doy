// node tools/shot.js <url path> <out> [js to eval]
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),MT={'.js':'text/javascript','.html':'text/html','.png':'image/png'};
module.exports=(port)=>http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MT[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))}).listen(port);
if(require.main===module)(async()=>{const s=module.exports(8124),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(let i=2;i<process.argv.length;i+=2){const p=await b.newPage({viewport:{width:1440,height:810}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/error|warn/.test(m.type())&&console.log(m.text().slice(0,1500)));await p.goto('http://localhost:8124/'+process.argv[i]);await p.waitForFunction('window.ready',{timeout:90000}).catch(e=>console.log(e.message));console.log(await p.evaluate('JSON.stringify(window.info||0)'));await p.screenshot({path:process.argv[i+1]});await p.close()}
 await b.close();s.close()})();
