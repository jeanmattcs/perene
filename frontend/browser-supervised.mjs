import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const dir=resolve('../local-data/browser-supervised');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
let base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';let ctx;
async function call(path,body,status=200){const r=await context.request.fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',...(body===undefined?{}:{data:body,headers:{'X-Perene-CSRF':ctx?.csrfToken??''}})});assert.equal(r.status(),status,path+' '+await r.text());return r.json()}
async function sw(actor){ctx={...ctx,...await call('/demo/role',{actorId:actor.id})}}
async function visible(s){await page.getByText(s,{exact:false}).first().waitFor({state:'visible',timeout:15000})}
async function shot(s){await page.screenshot({path:resolve(dir,s+'.png'),fullPage:true})}
async function select(actor){await page.locator('select').selectOption(actor.id);await visible('Perfil alterado.')}
try{
 await page.goto(base);await page.getByRole('button',{name:/Família Duarte/}).click();await page.getByRole('heading',{name:'Beneficiários e instruções'}).waitFor();await page.getByRole('button',{name:'Publicar nova versão'}).click();await visible('Instrução 1 publicada.');await page.getByRole('link',{name:'Acompanhar sucessão'}).click();await page.locator('select').waitFor();
 ctx=await call('/demo/context');const op=ctx.actors.find(x=>x.role==='OPERATOR'),advisor=ctx.actors.find(x=>x.role==='ADVISOR'),fin=ctx.actors.find(x=>x.role==='FINANCIAL_AUTHORIZER'),lia=ctx.actors.find(x=>x.name.startsWith('Lia')),guards=ctx.actors.filter(x=>x.role==='GUARDIAN'),positionId=ctx.positionId;
 await sw(op);const k=await call('/cases',{positionId,expectedVersion:1,eventFixture:'DEATH_REPORTED'},201),cp='/cases/'+k.id,cl=(await call('/succession')).claims.find(x=>x.beneficiaryId===lia.id).id,path='/claims/'+cl;
 await sw(advisor);const death=await call(cp+'/evidence',{claimId:null,kind:'DEATH',fixtureId:'VALID_FIXTURE'},201);
 await sw(op);await call('/evidence/'+death.id+'/review',{decision:'APPROVED'});await call(cp+'/invitations',{claimId:cl},201);
 await sw(lia);const invite=(await call('/succession')).invitations[0];await call('/invitations/claim',{invitationId:invite.id});const ids=[];
 for(const kind of ['IDENTITY','DOCUMENT','RESIDENCE'])ids.push((await call(cp+'/evidence',{claimId:cl,kind,fixtureId:'VALID_FIXTURE'},201)).id);
 await sw(op);for(const id of ids)await call('/evidence/'+id+'/review',{decision:'APPROVED'});
 for(const g of guards.slice(0,2)){await sw(g);const v=await call('/succession');await call(cp+'/attestations',{expectedSharedRevision:v.sharedRevision,decision:'CONFIRM'})}
 await sw(advisor);await page.reload();await page.getByRole('button',{name:'Registrar representante fictício'}).click();await visible('Vínculo fictício registrado.');await shot('01-vinculo');
 ctx=await call('/demo/context');const rep=ctx.actors.find(x=>x.role==='REPRESENTATIVE');
 await select(rep);
 await page.getByRole('button',{name:'Apresentar comprovante fictício de representação'}).click();await visible('Evidência enviada para revisão.');
 await page.getByRole('button',{name:'Apresentar comprovante fictício de conta supervisionada'}).click();await visible('Evidência enviada para revisão.');await shot('02-provas');
 ctx=await call('/demo/context');await sw(op);const pending=(await call('/succession')).evidence.filter(x=>x.claimId===cl&&x.status==='PENDING');assert.equal(pending.length,2);for(const e of pending)await call('/evidence/'+e.id+'/review',{decision:'APPROVED'});
 // New API instance, same session/database; this preserves production-equivalent request limits.
 if(process.env.PERENE_BROWSER_SECOND_BASE){base=process.env.PERENE_BROWSER_SECOND_BASE;await page.goto(base+'/?view=succession')}else{await new Promise(r=>setTimeout(r,65000));await page.reload()}
 await page.getByRole('button',{name:'Emitir pareceres'}).click();await visible('Pareceres emitidos.');await page.getByRole('button',{name:'Iniciar janela de 15 dias'}).click();await visible('Janela iniciada.');
 await select(lia);assert.equal(await page.getByRole('button',{name:'Resgate',exact:true}).count(),0);
 await select(rep);await page.getByRole('button',{name:'Resgate',exact:true}).click();await visible('Escolha registrada.');
 await select(op);await page.getByRole('button',{name:'Avançar até próximo prazo'}).click();await visible('Relógio avançado até o próximo prazo.');await page.getByRole('button',{name:'Concluir revisão institucional'}).click();await visible('Revisão institucional registrada.');
 await select(rep);await page.getByRole('button',{name:'Solicitar cotação'}).click();await visible('conta supervisionada fictícia');await visible('Aguardando autorização financeira independente.');assert.equal(await page.getByRole('button',{name:'Confirmar e executar simulação'}).isDisabled(),true);await shot('03-cotacao');
 if(process.env.PERENE_BROWSER_THIRD_BASE){base=process.env.PERENE_BROWSER_THIRD_BASE;await page.goto(base+'/?view=succession');await visible('Aguardando autorização financeira independente.')}else await new Promise(r=>setTimeout(r,65000));
 await select(fin);await page.getByRole('button',{name:'Autorizar esta cotação'}).click();await visible('Autorização financeira registrada.');
 await select(rep);await visible('Autorização financeira registrada.');await page.getByRole('button',{name:'Confirmar e executar simulação'}).click();await visible('Comprovante de Resgate');await visible('Nenhum crédito pessoal ao representante.');await shot('04-recibo');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);console.log('PASS supervised mobile UI: link, proof, minor denied controls, choice, exact quote approval, receipt, no overflow (initial identity/event setup via API)');
}catch(e){await shot('failure');console.error((await page.locator('body').innerText()).slice(-3000));throw e}finally{await browser.close()}
