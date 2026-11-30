// Original, deliberately limited checks; not a WCAG conformance audit.
export async function auditPage(page) {
  const violations = [];
  // Playwright resolves accessible names according to its accessibility model.
  for (const role of ['button','link','textbox','combobox','checkbox','radio','slider','spinbutton','switch','img']) {
    const count = await page.getByRole(role, {name:'', exact:true}).count();
    if (count) violations.push({id:'missing-accessible-name',role,count});
  }
  const structural = await page.evaluate(() => {
    const issues=[];
    if (!document.documentElement.lang.trim()) issues.push({id:'missing-document-language'});
    if (!document.title.trim()) issues.push({id:'missing-document-title'});
    const counts=new Map();
    for(const el of document.querySelectorAll('[id]')) {
      if (el.id) counts.set(el.id,(counts.get(el.id)??0)+1);
    }
    for(const [id,count] of counts) if(count>1) issues.push({id:'duplicate-id',target:id,count});
    for(const el of document.querySelectorAll('img:not([alt]):not([aria-label]):not([aria-labelledby])')) {
      if(el.getClientRects().length && el.getAttribute('aria-hidden')!=='true') issues.push({id:'image-without-text-alternative'});
    }
    return {overflow:document.documentElement.scrollWidth>innerWidth,issues};
  });
  return {overflow:structural.overflow,violations:[...violations,...structural.issues]};
}
