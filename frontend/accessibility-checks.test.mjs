import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {auditPage} from './accessibility-checks.mjs';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
try {
 const page=await browser.newPage({viewport:{width:320,height:600}});
 await page.setContent('<html lang="pt-BR"><head><title>Fixture</title></head><body><button>OK</button><label for="email">Email</label><input id="email" type="text"><img alt="" src="data:,"></body></html>');
 assert.deepEqual(await auditPage(page),{overflow:false,violations:[]});
 await page.setContent('<html><head><title></title></head><body><button></button><input type="text"><span id="x"></span><span id="x"></span><div style="width:700px">Wide</div></body></html>');
 const bad=await auditPage(page);
 assert.equal(bad.overflow,true);
 for(const id of ['missing-accessible-name','missing-document-language','missing-document-title','duplicate-id']) assert.ok(bad.violations.some(v=>v.id===id),id);
 assert.ok(bad.violations.some(v=>v.role==='button'));
 assert.ok(bad.violations.some(v=>v.role==='textbox'));
 console.log('PASS: accessible-name, structural and overflow positive/negative fixtures');
} finally {await browser.close();}
