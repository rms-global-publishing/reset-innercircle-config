// Angelea McCullough, Founder of RMS Global Publishing.
// Read-only route/UI checks; no real account, checkout, Discord post or generation.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),runtime=process.env.RMS_CREATOR_QA_RUNTIME;
const {chromium}=runtime?require(path.join(runtime,'node_modules/playwright')):require('playwright');
const root=fileURLToPath(new URL('../site/',import.meta.url));
const out=process.env.RMS_HELP_EVIDENCE||path.join(process.cwd(),'certification/help');fs.mkdirSync(out,{recursive:true});
let server,base=process.env.RMS_HELP_BASE_URL;
if(!base){server=http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(['/help','/help/'].includes(pathname)){res.writeHead(302,{Location:'/helpstudio'});res.end();return;}
 const name=pathname==='/'?'index.html':/^\/helpstudio\/?$/.test(pathname)?'helpstudio.html':/^\/booking\/?$/.test(pathname)?'booking.html':/^\/membership\/?$/.test(pathname)?'membership.html':pathname.slice(1);
 const file=path.resolve(root,name);const ok=file.startsWith(root)&&fs.existsSync(file)&&fs.statSync(file).isFile();
 const target=ok?file:path.join(root,'404.html');const ext=path.extname(target);res.writeHead(ok?200:404,{'Content-Type':({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'})[ext]||'application/octet-stream','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'",'X-Content-Type-Options':'nosniff'});if(req.method==='HEAD')res.end();else fs.createReadStream(target).pipe(res);
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;}
const report={checkedAt:new Date().toISOString(),base,mode:server?'isolated static/CSP fixture, NOT Netlify routing acceptance':'live deployed public routes',checks:[],failures:[]};
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
const record=(name,details={})=>report.checks.push({name,...details});
try{
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1365,height:900}]){
  const page=await browser.newPage({viewport});const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.method()+' '+r.url());});
  const res=await page.goto(base+'/helpstudio',{waitUntil:'domcontentloaded',timeout:30000});assert.equal(res.status(),200);await page.getByRole('heading',{name:'Your next move. Made clear.'}).waitFor();await page.locator('.entry-card img').count();await page.evaluate(()=>document.fonts.ready);
  const metrics=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('a,button,summary')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left< -2||r.right>innerWidth+2);}).map(e=>e.textContent.trim())}));
  assert.equal(metrics.width,viewport.width);assert.equal(metrics.height,viewport.height);assert.ok(metrics.scroll<=metrics.width+2,JSON.stringify(metrics));assert.deepEqual(metrics.overflow,[]);
  await page.getByRole('link',{name:'I cannot hear the music',exact:false}).click();
  await page.waitForFunction(()=>{const area=document.querySelector('#audio');return location.hash==='#audio'&&Math.abs(area.getBoundingClientRect().top-parseFloat(getComputedStyle(area).scrollMarginTop))<=3;});
  const audioDetail=page.locator('#audio details').first();await audioDetail.locator('summary').click();assert.equal(await audioDetail.getAttribute('open'),'');await audioDetail.getByText('For a stream, open the',{exact:false}).waitFor();
  await page.screenshot({path:path.join(out,'help-'+viewport.width+'.png'),fullPage:true});
  const discord=await page.getByRole('link',{name:'Open RESET Sound Stage',exact:false}).getAttribute('href');assert.equal(discord,'https://discord.com/channels/1429398855681573038/1431964592421998684');
  assert.equal(await page.getByRole('link',{name:'Open my assistance',exact:true}).getAttribute('href'),'https://creators.rmsglobalpublishing.com/creator/assistance');
  assert.equal(await page.getByRole('link',{name:'Open private support',exact:true}).getAttribute('href'),'https://creators.rmsglobalpublishing.com/creator/support');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('permission denied');}}}));await page.getByRole('button',{name:'Copy /helpstudio command',exact:true}).click();await page.getByText('Copy manually: /helpstudio.',{exact:false}).waitFor();
  await page.evaluate(()=>{window.__copied='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text)=>{window.__copied=text;}}});});await page.getByRole('button',{name:'Copy /helpstudio command',exact:true}).click();assert.equal(await page.evaluate(()=>window.__copied),'/helpstudio');await page.getByText('Copied. In Discord, paste',{exact:false}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);record('Help renders, expands, routes, copies/falls back, and issues no writes',metrics);await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});
 for(const route of ['/helpstudio/','/helpstudio?next=https://example.invalid/&message=%3Cscript%3E','/help']){const r=await page.goto(base+route,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);await page.locator('body[data-page="studio-help"]').waitFor();assert.equal(new URL(page.url()).origin,new URL(base).origin);record('Direct/reload/query-safe help route',{route,status:r.status(),finalPath:new URL(page.url()).pathname});}
 const missing=await page.goto(base+'/route-that-does-not-exist-help-acceptance',{waitUntil:'domcontentloaded'});assert.equal(missing.status(),404);await page.getByRole('heading',{name:"This path is missing. Your next step isn't."}).waitFor();assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);await page.screenshot({path:path.join(out,'404-mobile.png'),fullPage:true});await page.getByRole('link',{name:'Open Studio Help',exact:true}).click();await page.locator('body[data-page="studio-help"]').waitFor();record('Real 404 retains HTTP 404 and offers working recovery');
 await page.goto(base+'/booking?service=mix#choose',{waitUntil:'domcontentloaded'});await page.getByRole('link',{name:'Studio Help',exact:true}).waitFor();assert.equal(await page.locator('#service-choice').inputValue(),'mix');record('Production option preserves existing mix selection');await page.close();
 for(const width of [320,390]){const m=await browser.newPage({viewport:{width,height:844}});assert.equal((await m.goto(base+'/membership',{waitUntil:'domcontentloaded'})).status(),200);await m.evaluate(()=>document.fonts.ready);const sizing=await m.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(sizing.scroll<=width+2,JSON.stringify(sizing));record('Existing membership layout has no mobile decorative overhang',sizing);await m.close();}
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});const nojs=await ctx.newPage();assert.equal((await nojs.goto(base+'/helpstudio')).status(),200);await nojs.getByRole('link',{name:'Open my assistance',exact:true}).waitFor();await nojs.getByText('I cannot hear anything in Discord',{exact:true}).click();assert.equal(await nojs.locator('#audio details').nth(1).getAttribute('open'),'');assert.equal(await nojs.getByRole('button',{name:'Copy /helpstudio command'}).count(),0);record('Core navigation and native troubleshooting work without JavaScript');await ctx.close();
}catch(error){report.failures.push(error.stack||error.message);}finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.failures.length)process.exitCode=1;}
