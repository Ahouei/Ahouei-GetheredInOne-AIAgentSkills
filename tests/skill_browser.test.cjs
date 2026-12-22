// Offline DOM-shaped unit test of the embedded browser logic; not a visual browser test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../docs/skill-browser.html'), 'utf8');
const index = html.match(/<script id="index-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const script = html.match(/<script>\s*([\s\S]*?)<\/script><\/body>/)[1];
class Element {
  constructor(tag='div') { this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.textContent='';this.value='';this.checked=false;this.disabled=false; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children=nodes; }
  setAttribute(name,value) { this.attributes[name]=value; }
  addEventListener(name,fn) { this.handlers[name]=fn; }
  fire(name) { if (this.handlers[name]) this.handlers[name](); }
}
const ids=[...html.matchAll(/\bid="([a-z-]+)"/g)].map(m=>m[1]);
const controls=Object.fromEntries(ids.map(id=>[id,new Element()]));controls['index-data'].textContent=index;
const document={getElementById:id=>controls[id],createElement:tag=>new Element(tag)};
vm.runInNewContext(script,{document,console,navigator:{clipboard:{writeText:async()=>{}}}});
const n=JSON.parse(index).skills.length;
assert.equal(controls.total.textContent,n);
assert.equal(controls.cards.children.length,24);
assert.match(controls.result.textContent,new RegExp('^'+n+' matching'));
// In a real browser this is a profile button's click callback.
const aws=controls.profiles.children.find(b=>b.children[0].textContent==='AWS · Kubernetes · SRE');
assert.ok(aws);aws.fire('click');
assert.match(controls.result.textContent,/^10 matching skills/);
const k8s=controls.cards.children.find(c=>c.children[0].children[0].textContent==='kubernetes-specialist');
assert.ok(k8s);const checkbox=k8s.children[0].children[1];checkbox.checked=true;checkbox.fire('change');
assert.match(controls.command.textContent,/kubernetes-specialist/);controls.runtime.value='codex';controls.runtime.fire('change');controls.project.value='/my project';controls.project.fire('input');assert.match(controls.command.textContent,/\/my project\/\.agents\/skills/);assert.equal(controls['selected-count'].textContent,'1 selected');
controls.reset.fire('click');controls.query.value='kubernetes-specialist';controls.query.fire('input');
assert.ok(controls.cards.children.some(c=>c.children[0]?.children[0]?.textContent==='kubernetes-specialist'));
controls.kind.value='integration';controls.kind.fire('change');
assert.match(controls.result.textContent,/^0 matching/);
controls.reset.fire('click');controls.next.fire('click');assert.match(controls.page.textContent,/^Page 2 of /);
controls['clear-selection'].fire('click');assert.equal(controls['selected-count'].textContent,'0 selected');
console.log('PASS: offline catalog logic, counts, profiles, query/filter, paging and command generation. Not a real-browser visual test.');
