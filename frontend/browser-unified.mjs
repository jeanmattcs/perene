import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const scenario=process.argv[2]??'A', guided=process.argv[3]!=='free';
const ctx=await browser.newContext({viewport:{width:scenario==='A'?1440:390,height:900}});
const page=await ctx.newPage();
const failures=[],posts=[],errors=[],times=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.url().includes('/api/v1/')&&r.status()>=400)failures.push([r.status(),r.url()]);});
page.on('request',r=>{if(r.url().includes('/api/v1/')){times.push(Date.now());if(r.method()==='POST')posts.push(new URL(r.url()).pathname);}});
const pace=async()=>{while(times.length&&Date.now()-times[0]>61000)times.shift();if(times.length>=105){await new Promise(r=>setTimeout(r,Math.max(50,61500-(Date.now()-times[0]))));while(times.length&&Date.now()-times[0]>61000)times.shift();}};
const api=async(path)=>{await pace();times.push(Date.now());const r=await ctx.request.get(base+'/api/v1'+path);assert.equal(r.status(),200);return r.json();};
const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
const hint=()=>page.getByRole('region',{name:'Orientação da demonstração'});
const nav=()=>page.getByRole('navigation',{name:'Seções do processo'});
const tab=async(name)=>nav().getByRole('button',{name:new RegExp('^'+name)}).click();
const quiet=async()=>page.locator('#process-content[aria-busy="false"]').waitFor();
const click=async(name,scope=page)=>{await pace();await btn(name,scope).click();await quiet();};
const role=async(actor)=>{if((await api('/demo/context')).actorId===actor.id)return;await pace();await btn('Trocar personagem').click();await page.locator('select').selectOption(actor.id);await btn('Confirmar personagem').click();await page.getByText('Perfil alterado.').waitFor();await quiet();assert.equal((await api('/demo/context')).actorId,actor.id);};
const selectRole=async(r)=>role((await api('/demo/context')).actors.find(a=>a.role===r));
const approve=async(card)=>{await pace();await card.getByText('O que revisar',{exact:true}).click();await card.getByText(/Assinatura e digest conferidos/).waitFor();await card.getByRole('checkbox').check();await click('Aprovar',card);};
try {
 await page.goto(base+'/');
 const family=page.locator('article.service-row').filter({has:page.getByRole('heading',{name:scenario==='A'?'Família Almeida':'Família Duarte',exact:true})});
 if(!guided)await page.getByRole('checkbox',{name:'Mostrar dicas durante a demonstração'}).uncheck();
 await btn('Começar',family).click();
 await btn('Publicar nova versão').waitFor();
 assert.equal(posts.length,1);assert.ok(posts[0].endsWith('/demo/sessions'));
 const start=await api('/demo/context');assert.equal(start.role,'HOLDER');
 const before=await api('/succession');assert.equal(before.caseId,null);assert.equal(before.positionVersion,0);
 assert.equal(await hint().count(),guided?1:0);
 await page.locator('header').getByRole('button',{name:guided?'Desativar orientação':'Ativar orientação'}).click();
 assert.equal(await hint().count(),guided?0:1);
 await page.locator('header').getByRole('button',{name:guided?'Ativar orientação':'Desativar orientação'}).click();
 assert.equal(posts.length,1);
 await btn('Publicar nova versão').click();
 await page.getByText(/Instru..o 1 publicada/).waitFor();
 await page.getByRole('link',{name:'Continuar para o processo sucessório'}).click();await quiet();
 assert.equal(await hint().count(),guided?1:0);
 await selectRole('ADVISOR');await tab('Pessoas');await click('Comunicar evento fictício');
 await tab('Documentos');await page.getByText('Testar documentos inválidos',{exact:true}).click();await click('Enviar prova adulterada');
 await selectRole('OPERATOR');await tab('Documentos');
 let pending=page.locator('aside.panel .history').filter({has:btn('Rejeitar')});
 await pending.getByText('O que revisar',{exact:true}).click();
 await pending.getByText(/Falha na verifica..o de integridade/).waitFor();
 assert.equal(await btn('Aprovar',pending).isDisabled(),true);
 await click('Rejeitar',pending);
 await selectRole('ADVISOR');await tab('Documentos');await click('Enviar comprovante fictício');
 await selectRole('OPERATOR');await tab('Documentos');
 pending=page.locator('aside.panel .history').filter({has:btn('Aprovar')});await approve(pending);
 await tab('Pessoas');
 const actors=(await api('/demo/context')).actors;
 const beneficiaries=actors.filter(a=>a.role==='BENEFICIARY');
 const second=beneficiaries.find(a=>a.name.startsWith(scenario==='A'?'Miguel':'Theo'));
 const personCard=page.locator('.history').filter({has:page.getByText(second.name,{exact:true})});
 await click('Tentar contato principal',personCard);
 for(const a of beneficiaries){const card=page.locator('.history').filter({has:page.getByText(a.name,{exact:true})});await click('Enviar convite',card);}
 for(const a of beneficiaries){await role(a);await tab('Pessoas');await click('Aceitar convite');await click('Enviar identidade fictícia');await click('Enviar documento fictício');await click('Enviar prova de residência fictícia');}
 await selectRole('OPERATOR');await tab('Documentos');
 for(let i=0;i<6;i++)await approve(page.locator('aside.panel .history').filter({has:btn('Aprovar')}).first());
 for(const a of actors.filter(a=>a.role==='GUARDIAN').slice(0,2)){await role(a);await tab('Pessoas');await click('Confirmar evento');}
 if(scenario==='B'){
   await selectRole('ADVISOR');await tab('Pessoas');await click('Registrar representante fictício');
   const c=await api('/demo/context'),v=await api('/succession');
   const rep=v.claims.find(x=>x.representation?.representativeId)?.representation.representativeId;
   await role(c.actors.find(a=>a.id===rep));await tab('Pessoas');
   await click('Apresentar comprovante fictício de representação');await click('Apresentar comprovante fictício de conta supervisionada');
   await selectRole('OPERATOR');await tab('Documentos');
   for(let i=0;i<2;i++)await approve(page.locator('aside.panel .history').filter({has:btn('Aprovar')}).first());
 }
 console.log('PASS manual evidence and confirmations '+scenario);await selectRole('OPERATOR');await tab('Análise do caso');await click('Emitir pareceres');
 const v=await api('/succession');
 const opinions=(await api('/cases/'+v.caseId+'/opinions')).opinions;
 assert.equal(opinions.filter(o=>o.current&&o.decision.outcome==='ELIGIBLE').length,scenario==='A'?2:1);
 if(scenario==='B'){
   assert.ok(opinions.some(o=>o.current&&o.decision.requiredDestination==='SUPERVISED'));
   assert.ok(opinions.some(o=>o.current&&o.decision.outcome==='DENIED'));
   await selectRole('HOLDER');await tab('Recebimento');await click('Abrir contestação');
   assert.equal((await api('/succession')).state,'ON_HOLD');
 }else{
   await tab('Recebimento');
   for(const a of beneficiaries){const card=page.locator('#financial .history').filter({has:page.getByText(a.name,{exact:true})});await pace();await card.getByRole('button',{name:/Iniciar janela de/}).click();await quiet();}
   for(const a of beneficiaries){await role(a);await tab('Recebimento');await click(a.name.startsWith('Clara')?'Portabilidade':'Resgate');}
   await selectRole('OPERATOR');await tab('Recebimento');
   for(let i=0;i<2;i++){const data=await api('/cases/'+v.caseId+'/settlement');if(data.claims.some(r=>Date.parse(r.closesAt)>Date.parse(data.now)))await click('Avançar até próximo prazo');}
   for(const a of beneficiaries){const card=page.locator('#financial .history').filter({has:page.getByText(a.name,{exact:true})});await click('Concluir revisão institucional',card);}
   for(const a of beneficiaries){await role(a);await tab('Recebimento');await pace();await btn('Solicitar cotação').click();await page.getByText('Aguardando autorização financeira independente.').waitFor();}
   await selectRole('FINANCIAL_AUTHORIZER');await tab('Recebimento');
   for(let i=0;i<2;i++){await pace();await btn('Autorizar esta cotação').first().click();await quiet();}
   for(const a of beneficiaries){await role(a);await tab('Recebimento');await pace();await btn('Confirmar e executar simulação').click();await page.getByText(/Comprovante de (Portabilidade|Resgate)/).waitFor();}
   await selectRole('HOLDER');await tab('Visão geral');await page.getByRole('heading',{name:'Recebimento concluído',exact:true}).waitFor();
   assert.equal((await api('/succession')).state,'SETTLED');
 }
 await tab('Histórico');await page.getByRole('heading',{name:'Histórico e comprovantes'}).waitFor();
 const acts=await api('/acts');assert.equal(acts.acts.length,scenario==='A'?6:4);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 console.log(JSON.stringify({scenario,guided,posts:posts.length,acts:acts.acts.length,errors:0,completed:true}));
}catch(e){console.log((await page.locator('body').innerText()).slice(-3500));throw e;}finally{await browser.close();}
