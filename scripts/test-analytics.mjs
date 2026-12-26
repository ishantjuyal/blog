import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { AuditElement, documentFrom } from './audit-dom.mjs';

const bundle = async entry => (await build({entryPoints: [entry], bundle: true, write: false, format: 'iife', platform: 'browser'})).outputFiles[0].text;
const analytics = await bundle('src/scripts/analytics.ts');
const game = await bundle('src/scripts/fun-world.ts');
const storyChoices = await bundle('src/scripts/story-choices.ts');
const scan = async dir => (await Promise.all((await readdir(dir, {withFileTypes:true})).map(e => e.isDirectory() ? scan(join(dir,e.name)) : [join(dir,e.name)]))).flat();
const files = (await scan('dist')).filter(path => path.endsWith('.html'));

function create(html, path = '/', overrides = {}, hostname = 'www.ishantjuyal.com') {
  const document = documentFrom(html);
  const node = document.querySelector('#site-analytics-config');
  const config = { ...JSON.parse(node.textContent), mixpanelToken: 'test-token-never-sent', ...overrides };
  node.textContent = JSON.stringify(config);
  const mp = []; const initializations = []; const storage = new Map(); const logs = []; const windowListeners = new Map();
  const sandbox = {
    document, location: new URL(`https://${hostname}${path}`), URL, Element: AuditElement,
    console: {info: (...args) => logs.push(args)}, setTimeout, clearTimeout,
    sessionStorage: {getItem:k=>storage.get(k)||null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)},
    matchMedia: () => ({matches:true}), addEventListener:(type,callback)=>{if(!windowListeners.has(type))windowListeners.set(type,[]);windowListeners.get(type).push(callback);},
    mixpanel: {__SV:1.2, init:(token, config)=>initializations.push(config), register() {}, track:(name, properties, options, callback)=>{mp.push({name, properties}); callback?.({status:1});}},
  };
  sandbox.window=sandbox;
  const context=vm.createContext(sandbox);
  const run=()=>vm.runInContext(analytics,context);
  run();
  const ga=()=>Array.from(sandbox.dataLayer || []).filter(args=>args[0]==='event').map(args=>({name:args[1],properties:args[2]}));
  const clear=()=>{mp.length=0;if(sandbox.dataLayer)sandbox.dataLayer.length=0;};
  return {document, sandbox, context, mp, ga, initializations, run, clear, logs, windowListeners};
}
function expected(anchor, path) {
  const href=anchor.getAttribute('href');
  if(anchor.dataset.analyticsIgnore==='true'||!href||href.startsWith('#'))return null;
  if(href.startsWith('mailto:')||href.startsWith('tel:'))return 'contact_link_clicked';
  const url=new URL(href,`https://www.ishantjuyal.com${path}`);
  if(!['https:','http:'].includes(url.protocol))return null;
  if(anchor.closest('[data-project-code]')||url.pathname.startsWith('/projects/'))return 'project_opened';
  if(url.pathname.startsWith('/notes/')&&url.hostname==='www.ishantjuyal.com')return 'note_opened';
  if(url.hostname.endsWith('substack.com'))return 'newsletter_opened';
  if(['www.linkedin.com','github.com','x.com'].includes(url.hostname))return 'social_link_clicked';
  return ['www.ishantjuyal.com','ishantjuyal.com'].includes(url.hostname)?'navigation_clicked':'outbound_link_clicked';
}
let pageCount=0, linkCount=0, redirectCount=0;
const rows=[];
for(const file of files) {
  const html=await readFile(file,'utf8');
  if(!html.includes('site-analytics-config')) {assert.match(html,/http-equiv="refresh"/);redirectCount++;continue;}
  const path=file.replace(/^dist/,'').replace(/\/index.html$/,'/') .replace(/\.html$/,'');
  const env=create(html,path);
  assert.equal(env.mp.length,1,file);assert.equal(env.mp[0].name,'page_viewed');
  assert.equal(env.ga().length,1,file);assert.equal(env.ga()[0].name,'page_view');
  env.run();assert.equal(env.mp.length,1,'duplicate Mixpanel initializer');assert.equal(env.ga().length,1,'duplicate GA initializer');
  assert.equal(env.initializations.length,1);
  assert.equal(env.initializations[0].autocapture,false);assert.equal(env.initializations[0].track_pageview,false);
  const names=new Set();
  for(const anchor of env.document.querySelectorAll('a[href]')) {
    env.clear(); anchor.dispatch('click');
    const name=expected(anchor,path);
    assert.equal(env.mp.length,name?1:0,`${file} ${anchor.getAttribute('href')}`);
    assert.equal(env.ga().length,name?1:0,`${file} GA ${anchor.getAttribute('href')}`);
    if(name) {
      assert.equal(env.mp[0].name,name);assert.equal(env.ga()[0].name,name);names.add(name);
      const props=env.mp[0].properties;
      assert.ok(!Object.values(props).some(v=>v===null||v===undefined),'empty property');
      if(name==='contact_link_clicked') {assert.ok(!('link_text' in props));assert.ok(!('destination_path' in props));}
      if(anchor.dataset.contactIntent) {
        assert.ok(['role','question','feedback'].includes(anchor.dataset.contactIntent));
        assert.equal(props.contact_intent,anchor.dataset.contactIntent);
        assert.equal(env.ga()[0].properties.contact_intent,anchor.dataset.contactIntent);
        const channel=name==='contact_link_clicked'?'email':new URL(anchor.getAttribute('href')).hostname==='x.com'?'x':'linkedin';
        assert.equal(props.contact_channel,channel);
        assert.equal(env.ga()[0].properties.contact_channel,channel);
        assert.equal(props.link_context,'contact_invitation');
        assert.equal(env.ga()[0].properties.link_context,'contact_invitation');
        assert.ok(['contact_link_clicked','social_link_clicked'].includes(name));
        assert.ok(!JSON.stringify(props).includes('ishantnit@gmail.com'),'email address must stay out of analytics');
        assert.ok(!JSON.stringify(props).includes('Found you here'),'draft body must stay out of analytics');
        if(name==='contact_link_clicked') {
          const draft=new URL(anchor.getAttribute('href'));
          assert.equal(draft.pathname,'ishantnit@gmail.com');
          assert.ok(draft.searchParams.get('subject')?.includes('via ishantjuyal.com'));
          assert.ok(draft.searchParams.get('body')?.includes(`Found you here: https://www.ishantjuyal.com${path.replace(/\/$/,'')||'/'}`));
        }
      } else assert.ok(!('contact_intent' in props),'generic links must not invent a visitor intent');
      if(name==='project_opened') {assert.ok(props.project_name&&props.project_slug&&props.project_code);assert.equal(props.project_action,anchor.getAttribute('href').startsWith('https:')?'visit':'details');}
      if(anchor.closest('footer'))assert.equal(props.link_context,'footer');
    }
    linkCount++;
  }
  rows.push({page:path,events:[...names].sort()});pageCount++;
}
const home=await readFile('dist/index.html','utf8');
for(const [file,intents] of [
  ['dist/index.html',['role','question']],
  ['dist/work/index.html',['role','role']],
  ['dist/life/index.html',['question','question','question']],
  ['dist/notes/books/index.html',['feedback','feedback','feedback']],
  ['dist/notes/how-to-un-fry-my-brain/index.html',['feedback','feedback','feedback']],
]) {
  const document=documentFrom(await readFile(file,'utf8'));
  assert.deepEqual(document.querySelectorAll('[data-contact-intent]').map(a=>a.dataset.contactIntent),intents,`contact channels: ${file}`);
}
for(const host of ['localhost','127.0.0.1','blog-preview.vercel.app','unexpected.ishantjuyal.com','ishantjuyal.com.evil.test']) {
  const env=create(home,'/?analytics_debug=1',{},host);assert.equal(env.mp.length,0);assert.equal(env.ga().length,0);assert.equal(env.document.inserted.length,0);
}
let env=create(home,'/',{mixpanelToken:''});assert.equal(env.mp.length,0);assert.equal(env.ga().length,1,'GA must work without Mixpanel');
env=create(home,'/',{gaMeasurementId:'disabled'});assert.equal(env.mp.length,1);assert.equal(env.ga().length,0);
env=create(home);env.clear();env.sandbox.mixpanel.track=()=>{throw Error('blocked')};env.document.querySelector('a[href="/projects"]').dispatch('click');assert.equal(env.ga().length,1,'Mixpanel failure must not block GA');
env=create(home);env.clear();
// Use a known anchor without descendant CSS support in the small fixture.
const anchor=env.document.querySelectorAll('a').find(a=>a.getAttribute('href')==='/projects/pm-quest');
anchor.dispatch('auxclick',{button:1});assert.equal(env.mp.length,1);assert.equal(env.ga().length,1);
env.clear();anchor.dispatch('auxclick',{button:2});assert.equal(env.mp.length,0);
const work=create(await readFile('dist/work/index.html','utf8'),'/work');work.clear();
assert.doesNotMatch(home, /PICKUP Coffee|DesignOps|reducing-order-cancellations|data-story-choices/i, 'Home keeps individual Shuru assignments under Work');
assert.equal(work.document.querySelector('.career-list').querySelectorAll('details, summary').length,0,'career history must be readable without expanding a disclosure');
assert.equal(work.document.querySelectorAll('.job').length,4);
for(const job of work.document.querySelectorAll('.job')) job.querySelector('h3').dispatch('click');
assert.equal(work.mp.length,0,'static career headings must not send interaction events');
assert.equal(work.ga().length,0,'static career headings must stay silent in both providers');
for (const [page, initial, panels] of [
  [work, null, ['preparing-only', 'both-updates', 'manual-updates']],
  [create(await readFile('dist/work/reducing-order-cancellations/index.html','utf8'), '/work/reducing-order-cancellations'),
    'coffee-brews', ['order-arrives', 'coffee-brews', 'ready-for-pickup']],
]) {
  page.clear();
  const controls = page.document.querySelector('[data-story-choices]');
  assert.ok(controls.hidden, 'inactive controls stay hidden until their script loads');
  const buttons = controls.querySelectorAll('button');
  assert.deepEqual(buttons.map(button => button.getAttribute('aria-controls')), panels);
  vm.runInContext(storyChoices, page.context);
  assert.equal(controls.hidden, false);
  if (controls.dataset.storyChoices === 'question') {
    const invitation = controls.closest('details');
    assert.ok(invitation && !invitation.open, 'Work starts with the coffee question closed');
    const selectedWork = invitation.closest('#selected-work');
    const story = selectedWork.querySelector('a[href="/work/reducing-order-cancellations"]');
    assert.ok(story && !story.closest('details'), 'the full story is accessible without opening the question');
    // The fixture has no native summary activation. Simulate both disclosure events.
    for (const open of [true, false, true]) {
      invitation.querySelector('summary').click();
      invitation.open = open;
      invitation.dispatch('toggle');
    }
  }
  function checkSelection(selected) {
    for (const button of buttons) {
      const id = button.getAttribute('aria-controls');
      assert.equal(button.getAttribute('aria-pressed'), String(id === selected), id);
      assert.equal(page.document.querySelector('#' + id).hidden, id !== selected, id);
    }
  }
  checkSelection(initial);
  for (const button of buttons) {
    const id = button.getAttribute('aria-controls');
    button.click();
    checkSelection(id);
    button.click();
    checkSelection(initial === null ? null : id);
  }
  assert.equal(page.mp.length, 0, 'story choices stay silent in Mixpanel');
  assert.equal(page.ga().length, 0, 'story choices stay silent in GA4');
}
// Retain interaction coverage for a future return of Fun mode.
if(documentFrom(home).querySelector('#mode-toggle')) {
env=create(home);env.clear();vm.runInContext(game,env.context);assert.equal(env.mp.length,0,'restoring mode must not count as interaction');
env.document.querySelector('#mode-toggle').dispatch('click');assert.equal(env.mp.at(-1).name,'mode_changed');assert.equal(env.mp.at(-1).properties.mode,'fun');
for(const button of env.document.querySelectorAll('[data-stop]'))button.dispatch('click');
assert.equal(env.mp.filter(e=>e.name==='world_place_discovered').length,6);
assert.equal(env.mp.filter(e=>e.name==='world_completed').length,1);
env.document.querySelector('[data-stop]').dispatch('click');assert.equal(env.mp.filter(e=>e.name==='world_place_discovered').length,6,'revisits must not double-count discovery');
env.document.querySelector('#world-reset').dispatch('click');assert.equal(env.mp.at(-1).name,'world_restarted');
env.document.querySelector('#world-board').dispatch('keydown',{key:'Escape'});assert.equal(env.mp.at(-1).name,'mode_changed');assert.equal(env.mp.at(-1).properties.mode,'simple');
assert.equal(env.ga().length,env.mp.length,'providers must receive matching game events');
for(const method of ['keyboard','controls']) {
  env=create(home);env.clear();vm.runInContext(game,env.context);
  env.document.querySelector('#mode-toggle').dispatch('click');env.clear();
  for(let step=0;step<3;step++) {
    if(method==='keyboard')env.document.querySelector('#world-board').dispatch('keydown',{key:'ArrowUp'});
    else env.document.querySelector('[data-direction="up"]').dispatch('click');
  }
  assert.equal(env.mp.length,1,'walking only emits an event when discovering a place');
  assert.equal(env.mp[0].name,'world_place_discovered');
  assert.equal(env.mp[0].properties.input_method,method);
  assert.equal(env.mp[0].properties.place_id,'secret-santa');
}
const gameStops=JSON.parse(documentFrom(home).querySelector('#world-board').dataset.stops);
for(const stop of gameStops) {
  env=create(home);vm.runInContext(game,env.context);
  const board=env.document.querySelector('#world-board');
  env.document.querySelector('#mode-toggle').click();env.clear();
  board.dispatch('keydown',{key:'Enter'});
  assert.equal(env.mp.length,0,'Enter between places must not navigate');
  let playerX=12,playerY=8;
  const walkTo=(targetX,targetY)=>{
    while(playerX!==targetX){const dx=Math.sign(targetX-playerX);board.dispatch('keydown',{key:dx>0?'ArrowRight':'ArrowLeft'});playerX+=dx;}
    while(playerY!==targetY){const dy=Math.sign(targetY-playerY);board.dispatch('keydown',{key:dy>0?'ArrowDown':'ArrowUp'});playerY+=dy;}
  };
  walkTo(stop.x,stop.y-2);env.clear();
  assert.ok(env.document.querySelector('#world-hint').textContent.includes(`Enter to explore ${stop.name}`));
  const clicked=[];
  env.document.addEventListener('click',event=>{if(event.target.tagName==='A')clicked.push(event.target.getAttribute('href'));});
  board.dispatch('keydown',{key:'Enter'});
  assert.deepEqual(clicked,[stop.href],`Enter must activate the correct destination: ${stop.name}`);
  assert.equal(env.mp.length,1);assert.equal(env.ga().length,1);
  assert.equal(env.mp[0].name,stop.href.startsWith('/projects/')?'project_opened':'navigation_clicked');
  assert.equal(env.mp[0].properties.destination_path,stop.href);
  assert.equal(env.mp[0].properties.link_context,'fun_mode');
  env.clear();
  board.dispatch('keydown',{key:'Enter',repeat:true});
  board.dispatch('keydown',{key:'Enter',ctrlKey:true});
  env.document.querySelector('[data-stop]').dispatch('keydown',{key:'Enter',preventDefault(){assert.fail('preserve native landmark button activation');}});
  assert.equal(env.mp.length,0,'repeats, shortcuts, and focused buttons must not enter a place');
  env.document.querySelector('#mode-toggle').click();env.clear();
  board.dispatch('keydown',{key:'Enter'});assert.equal(env.mp.length,0,'Simple mode must not enter a hidden place');
  env.document.querySelector('#mode-toggle').click();
  walkTo(12,8);env.clear();
  board.dispatch('keydown',{key:'Enter'});
  assert.equal(env.mp.length,0,'walking away must not enter the last discovered place');
  assert.deepEqual(clicked,[stop.href],'a place should only open once');
}
} else {
  env=create(home);env.clear();
  env.sandbox.sessionStorage.setItem('ishant-little-world-v1',JSON.stringify({enabled:true}));
  vm.runInContext(game,env.context);
  assert.equal(env.document.querySelector('#fun-world'),null,'disabled game must not be rendered');
  assert.equal(env.document.querySelector('#home-content').hidden,false,'saved Fun mode must not hide Home');
  assert.equal(env.mp.length,0);assert.equal(env.ga().length,0);
}
env=create(home);env.clear();
for(const callback of env.windowListeners.get('pageshow'))callback({persisted:false});
assert.equal(env.mp.length,0,'normal pageshow must not duplicate the initial page view');
for(const callback of env.windowListeners.get('pageshow'))callback({persisted:true});
assert.equal(env.mp.length,1,'back-forward cache restoration counts as a visit');
assert.equal(env.ga()[0].name,'page_view');
const cases = [
  ['https://example.com/article?email=private@example.com', 'outbound_link_clicked'],
  ['https://pmquest.ishantjuyal.com/', 'outbound_link_clicked'],
  ['https://github.com.evil.test/path', 'outbound_link_clicked'],
  ['https://example.com/notes/a', 'outbound_link_clicked'],
  ['tel:+1234567890', 'contact_link_clicked'],
  ['javascript:alert(1)', null],
  ['#main', null],
];
for(const [href,name] of cases) {
  env.clear();const link=env.document.createElement('a');link.setAttribute('href',href);link.textContent='Test link';link.dispatch('click');
  assert.equal(env.mp.length,name?1:0,href);if(name){assert.equal(env.mp[0].name,name);assert.ok(!JSON.stringify(env.mp[0].properties).includes('private@example.com'));}
}
env=create(home,'/?email=private@example.com&utm_source=newsletter&utm_campaign=launch&analytics_debug=1');
assert.equal(env.mp[0].properties.utm_source,'newsletter');
assert.ok(!env.mp[0].properties.$current_url.includes('email='));
assert.ok(!env.mp[0].properties.$current_url.includes('analytics_debug='));
console.log(JSON.stringify({status:'passed',pages:pageCount,links:linkCount,silentRedirects:redirectCount,checks:['one page view per provider','all link categories and project actions','exact production hosts only','independent provider failures','middle click','static career content stays silent','story choices switch panels without tracking','game disabled without restoring saved mode'],pageEvents:rows},null,2));
