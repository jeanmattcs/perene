import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const scenario=process.argv[2]??'A';
const dir=resolve('../local-data/browser-evidence-'+scenario);
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const context=await browser.newContext({viewport:scenario==='A'?{width:1440,height:1000}:{width:390,height:844},isMobile:scenario==='B',deviceScaleFactor:1,hasTouch:scenario==='B'});
const page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
let ctx;
async function call(path,body,status=200){
 const r=await context.request.fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',...(body===undefined?{}:{data:body,headers:{'X-Perene-CSRF':ctx?.csrfToken??''}})});
 assert.equal(r.status(),status,path+' '+await r.text());return r.json();
}
async function switchActor(actor){ctx={...ctx,...await call('/demo/role',{actorId:actor.id})}}
async function shot(name){await page.screenshot({path:resolve(dir,name+'.png'),fullPage:true})}
async function textVisible(text){await page.getByText(text,{exact:false}).first().waitFor({state:'visible',timeout:15000})}
async function panel(name){return page.locator('.settlement .history').filter({has:page.getByText(name,{exact:true})})}
try{
 await page.goto(base);await page.getByRole('button',{name:scenario==='A'?/Família Almeida/:/Família Duarte/}).click();
 await page.getByRole('heading',{name:'Beneficiários e instruções'}).waitFor();
 await shot('01-registro');
 await page.getByRole('button',{name:'Publicar nova versão'}).click();await textVisible('Instrução 1 publicada.');
 await page.getByRole('link',{name:'Acompanhar sucessão'}).click();await page.locator('select').waitFor();
 ctx=await call('/demo/context');
 const op=ctx.actors.find(a=>a.role==='OPERATOR'),advisor=ctx.actors.find(a=>a.role==='ADVISOR'),fin=ctx.actors.find(a=>a.role==='FINANCIAL_AUTHORIZER'),holder=ctx.actors.find(a=>a.role==='HOLDER'),ben=ctx.actors.filter(a=>a.role==='BENEFICIARY'),guards=ctx.actors.filter(a=>a.role==='GUARDIAN'),positionId=ctx.positionId;
 // UI actor switch and event communication.
 await page.locator('select').selectOption(op.id);await page.getByRole('button',{name:'Comunicar evento fictício'}).click();await textVisible('Evento comunicado.');
 ctx=await call('/demo/context');const view=await call('/succession'),casePath='/cases/'+view.caseId,claims=new Map(view.claims.map(c=>[c.beneficiaryId,c.id]));
 // Seed repeated evidence review and guardian steps through the same authenticated HTTP API to keep the browser test concise.
 await switchActor(advisor);const death=await call(casePath+'/evidence',{claimId:null,kind:'DEATH',fixtureId:'VALID_FIXTURE'},201);await switchActor(op);await call('/evidence/'+death.id+'/review',{decision:'APPROVED'});
 for(const actor of ben){
  const cl=claims.get(actor.id);await call(casePath+'/invitations',{claimId:cl},201);await switchActor(actor);const v=await call('/succession');await call('/invitations/claim',{invitationId:v.invitations[0].id});
  const kinds=['IDENTITY','DOCUMENT',...(actor.name.startsWith('Miguel')||actor.name.startsWith('Lia')?['RESIDENCE']:[])];const proofs=[];
  for(const kind of kinds)proofs.push(await call(casePath+'/evidence',{claimId:cl,kind,fixtureId:'VALID_FIXTURE'},201));
  await switchActor(op);for(const e of proofs)await call('/evidence/'+e.id+'/review',{decision:'APPROVED'});
 }
 for(const guardian of guards.slice(0,2)){await switchActor(guardian);const v=await call('/succession');await call(casePath+'/attestations',{expectedSharedRevision:v.sharedRevision,decision:'CONFIRM'})}
 await switchActor(op);const v=await call('/succession');await call(casePath+'/opinions',{expectedVersion:v.version},201);
 const opinions=(await call(casePath+'/opinions')).opinions;
 await page.reload();await textVisible('Parecer jurisdicional');await shot('02-parecer');
 if(scenario==='B'){
  await textVisible('Menor não pode receber diretamente');await textVisible('Recebimento direto vedado');
  assert.equal(await page.getByRole('button',{name:/Iniciar janela de/}).count(),0);
  await page.locator('select').selectOption(holder.id);await page.getByRole('button',{name:'Abrir contestação'}).click();await textVisible('Caso bloqueado por contestação.');
  await shot('03-bloqueio');
  assert.equal(await page.getByRole('button',{name:'Confirmar e executar simulação'}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'mobile overflow');
  console.log('PASS browser B: mobile registration, jurisdiction restrictions and dispute');
 }else{
  console.log('PASS browser A: registration, event and opinion screens; pacing under production-equivalent rate limit');
  if(process.env.PERENE_BROWSER_SECOND_BASE){base=process.env.PERENE_BROWSER_SECOND_BASE;await page.goto(base+'/?view=succession');await textVisible('Parecer jurisdicional');console.log('PASS browser session survives separate API instance');}else await new Promise(resolve=>setTimeout(resolve,65000));
  for(const o of opinions)await call(casePath+'/windows',{claimId:o.claimId,opinionId:o.id},201);
  await page.reload();await textVisible('Contestação e liquidação');
  const clara=ben.find(a=>a.name.startsWith('Clara')),miguel=ben.find(a=>a.name.startsWith('Miguel'));
  await page.locator('select').selectOption(clara.id);await page.getByRole('button',{name:'Portabilidade',exact:true}).click();await textVisible('Escolha registrada.');
  await page.locator('select').selectOption(miguel.id);await page.getByRole('button',{name:'Resgate',exact:true}).click();await textVisible('Escolha registrada.');
  await page.locator('select').selectOption(op.id);await page.getByRole('button',{name:'Avançar até próximo prazo'}).click();await textVisible('Relógio avançado até o próximo prazo.');
  await (await panel(clara.name)).getByRole('button',{name:'Concluir revisão institucional'}).click();await textVisible('Revisão institucional registrada.');
  await page.locator('select').selectOption(clara.id);await page.getByRole('button',{name:'Solicitar cotação'}).click();await textVisible('Não haverá crédito em dinheiro.');await shot('03-cotacao-portabilidade');
  assert.equal(await page.getByRole('button',{name:'Confirmar e executar simulação'}).isDisabled(),true);
  await page.locator('select').selectOption(fin.id);await page.getByRole('button',{name:'Autorizar esta cotação'}).click();await textVisible('Autorização financeira registrada.');
  await page.locator('select').selectOption(clara.id);await page.getByRole('button',{name:'Confirmar e executar simulação'}).waitFor();await textVisible('Autorização financeira registrada.');

  await page.getByRole('button',{name:'Confirmar e executar simulação'}).click();await textVisible('Comprovante de Portabilidade');await shot('04-portabilidade');
  // Remaining repeated operator steps performed via API, then actual quote/confirmation in browser.
  ctx=await call('/demo/context');await switchActor(op);await call('/demo/clock',{step:'NEXT_WINDOW'});await call('/claims/'+claims.get(miguel.id)+'/approve',{});await switchActor(miguel);
  await page.reload();await page.getByRole('button',{name:'Solicitar cotação'}).click();await textVisible('Líquido:');await shot('05-cotacao-resgate');
  assert.equal(await page.getByRole('button',{name:'Confirmar e executar simulação'}).isDisabled(),true);
  // Move to a third identical API instance to avoid exhausting the production-equivalent per-IP limit.
  if(process.env.PERENE_BROWSER_THIRD_BASE){base=process.env.PERENE_BROWSER_THIRD_BASE;await page.goto(base+'/?view=succession');await textVisible('Aguardando autorização financeira independente.')}else await new Promise(resolve=>setTimeout(resolve,65000));
  await page.locator('select').selectOption(fin.id);await page.getByRole('button',{name:'Autorizar esta cotação'}).click();await textVisible('Autorização financeira registrada.');
  await page.locator('select').selectOption(miguel.id);await textVisible('Autorização financeira registrada.');

  await page.getByRole('button',{name:'Confirmar e executar simulação'}).click();await textVisible('Comprovante de Resgate');await shot('06-resgate');
  console.log('PASS browser A: desktop registration, event, choice, approval, quotes and both receipts (evidence setup via API)');
 }
 assert.deepEqual(errors,[],'browser exceptions');console.log('BROWSER VERIFIED '+scenario);
}catch(e){await shot('failure');console.error((await page.locator('body').innerText()).slice(-2500));throw e}finally{await browser.close()}
