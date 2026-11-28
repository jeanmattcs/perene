import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const dir=resolve('../local-data/browser-jury');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
try {
 for (const [mode,width] of [['A',1440],['B',390]]) {
  const ctx=await browser.newContext({viewport:{width,height:900}});const page=await ctx.newPage();
  const http=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/api/v1/'))http.push(r.status())});
  const shot=async name=>page.screenshot({path:resolve(dir,mode+'-'+name+'.png'),fullPage:true});
  const checkpoint=page.locator('.jury-checkpoint');
  const title=async s=>checkpoint.getByRole('heading',{name:s}).waitFor({timeout:30000});
  const action=async s=>checkpoint.getByRole('button',{name:s}).click();
  const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(base+'/');await page.getByRole('heading',{name:/Cartório digital Perene/}).waitFor();await fit();await shot('01-home');
  await page.getByRole('button',{name:/Testar passo a passo/}).nth(mode==='A'?0:1).click();
  await title('A vontade já está registrada');await action(/Comunicar o falecimento/);
  await title('Este documento foi adulterado');await checkpoint.getByText(/Falha na verifica..o de integridade/).waitFor();await fit();await shot('02-invalid');
  await action(/Rejeitar e solicitar corre/);
  await title('Agora revise a certidão corrigida');await checkpoint.getByText(/Assinatura e digest conferidos/).waitFor();await shot('03-valid');
  await action(/aprovar documento/);await title('Encontrar quem tem direito');await action(/Testar comunica/);
  await title('O primeiro contato falhou');await action(/Usar canal alternativo/);
  await title('Uma pessoa sozinha não decide');await action(/Registrar confirma/);
  if(mode==='A'){
   await title('Os dois pedidos podem avançar');await action(/Preparar as duas formas/);
   for (let i=0;i<2;i++){
    await title(/Confira a proposta de/);await shot('04-proposal-'+i);await action(/Autorizar esta proposta/);
    await title('A decisão final é do beneficiário');await action(/Confirmar e executar/);
    await title('Comprovante emitido');await action(i===0?/Continuar com o pr.ximo/:/Conferir hist.rico/);
   }
  }else{
   await title('As regras protegem quem precisa');await checkpoint.getByText('Conta supervisionada',{exact:true}).waitFor();await shot('04-protection');await action(/Testar uma contesta/);
   await title('Contestação registrada: processo bloqueado');await shot('05-blocked');await action(/Conferir hist.rico/);
  }
  await page.getByRole('heading',{name:'Você acompanhou a sucessão'}).waitFor({timeout:30000});
  await page.getByText(/Hist.rico verificado/).waitFor();
  const links=page.getByRole('link',{name:'Abrir comprovante verificável'});assert.equal(await links.count(),mode==='A'?6:4);
  await fit();await shot('06-done');
  assert.deepEqual(errors,[]);assert.deepEqual(http.filter(x=>x>=400),[]);
  console.log(JSON.stringify({mode,width,apiResponses:http.length,errors:0,completed:true}));
  await ctx.close();
 }
} finally{await browser.close()}
