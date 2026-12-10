/* Beginner-first navigation layer (9 Dec 2026).
   Re-renders the home screen, tool catalogue, subject pages, rule pages, last-minute memory and
   lesson extras. Calculation logic, question data and search ranking stay in the existing files. */
(function(){
"use strict";
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const L=v=>Array.isArray(v)?v:(v&&typeof v==="object"?Object.values(v):[]);
const SUBJ={
 IP:{name:"Intellectual Property",short:"IP",tag:"IP",what:"Trade marks, patents, copyright, designs, confidential information and IP deals"},
 MA:{name:"Mergers & Acquisitions",short:"M&A",tag:"M&A",what:"Buying companies, sale agreements, joint ventures and public takeovers"},
 COMP:{name:"Competition Law",short:"Competition",tag:"COMP",what:"Anti-competitive agreements, abuse of dominance, mergers and penalties"},
 TAX:{name:"Taxation",short:"Tax",tag:"TAX",what:"Income tax, deductions, GST, stamp duty and tax on deals"}
};
const CAT=()=>window.SILE_TOOLCAT||{categories:{},tools:{}};
const toolMeta=id=>CAT().tools?.[id]||null;
const toolTitle=id=>toolMeta(id)?.name||id;
const subjectsList=()=>typeof DATA!=="undefined"&&DATA?DATA.subjects.filter(s=>s.paper===paper):[];
const allQuestions=()=>subjectsList().flatMap(s=>L(s.questions));
const findQuestion=id=>allQuestions().find(q=>q.id===id);
const subjectOf=code=>subjectsList().find(s=>s.code===code);
const beginner=r=>r&&r.beginner20261209||null;
const ruleById=id=>{for(const s of subjectsList()){const r=L(s.rules).find(x=>x.id===id);if(r)return [r,s];}return [null,null];};
const screenEl=()=>document.getElementById("screen");

function subjectBadge(code){const m=SUBJ[code];return m?'<span class="subjBadge subj-'+code+'">'+E(m.tag)+'</span>':"";}
function goSubject(code,tab){
 subject=code;activeTab=tab||"overview";referenceCategory="RULE";
 document.body.classList.remove("focusMode","navOpen");
 renderSubjects();updateContext();renderSubjectDashboard();
}
function runSearch(text){
 document.body.classList.remove("focusMode","navOpen");
 window.SILEFIND.render();
 const box=document.getElementById("findQuery");
 if(box&&text){box.value=text;box.dispatchEvent(new Event("input"));document.getElementById("findNow")?.click();}
 else box?.focus({preventScroll:true});
}
/* Return-path helper: re-open the current view and restore the old Back action. */
function captureReturn(rerender){
 const scroll=screenEl().scrollTop, backBtn=document.getElementById("backBtn"), prior=backBtn?backBtn.onclick:null;
 return ()=>{rerender();const b=document.getElementById("backBtn");if(b&&prior)b.onclick=prior;screenEl().scrollTop=scroll;};
}
function openTool(id,returnFn,question){
 if(!window.SILESIM)return;
 window.SILESIM.open(id,returnFn,question);
}
function bindJumps(root,rerender){
 root.querySelectorAll("[data-ux-q]").forEach(b=>b.onclick=()=>{
  const q=findQuestion(b.dataset.uxQ);if(!q)return;
  const back=captureReturn(rerender);
  openQuestion(q);
  const btn=document.getElementById("backBtn");if(btn){btn.onclick=back;const lab=document.getElementById("questionBackLabel");if(lab)lab.textContent="Back";}
 });
 root.querySelectorAll("[data-ux-tool]").forEach(b=>b.onclick=()=>openTool(b.dataset.uxTool,captureReturn(rerender)));
 root.querySelectorAll("[data-ux-rule]").forEach(b=>b.onclick=()=>{const [r,s]=ruleById(b.dataset.uxRule);if(r){const back=captureReturn(rerender);subject=s.code;openRule(r);const btn=document.getElementById("backBtn");if(btn)btn.onclick=back;}});
 root.querySelectorAll("[data-ux-lesson]").forEach(b=>b.onclick=()=>{const [code,id]=b.dataset.uxLesson.split("|");const back=captureReturn(rerender);subject=code;openLesson(id);const btn=document.getElementById("backBtn");if(btn)btn.onclick=back;});
}
const qButtons=ids=>L(ids).filter(id=>findQuestion(id)).map(id=>'<button class="chipButton" data-ux-q="'+E(id)+'">'+E(id)+'</button>').join("");
const toolButtons=ids=>L(ids).filter(id=>toolMeta(id)||window.SILESIM?.paperTwoToolIds?.().includes(id)).map(id=>'<button class="toolChip" data-ux-tool="'+E(id)+'"><strong>'+E(toolTitle(id))+'</strong>'+(toolMeta(id)?.answers?'<small>'+E(toolMeta(id).answers)+'</small>':'')+'</button>').join("");

/* ---------- Glossary: define terms that appear in a text ---------- */
let glossCache=null;
function glossary(){
 if(glossCache)return glossCache;
 glossCache=[];
 for(const s of subjectsList())for(const g of L(s.teach?.glossary)){
  const names=[g.term,...String(g.term).split(/[()\/]/)].map(x=>x.trim()).filter(x=>x.length>=2);
  glossCache.push({term:g.term,plain:g.plain,names:[...new Set(names)],code:s.code});
 }
 return glossCache;
}
function termsIn(text,code,extra){
 const found=new Map();
 for(const [t,p] of L(extra))found.set(String(t).toLowerCase(),{term:t,plain:p});
 const hay=" "+String(text).toLowerCase()+" ";
 for(const g of glossary()){
  if(g.code!==code)continue;
  if(g.names.some(n=>{const k=n.toLowerCase();return k.length<=4?new RegExp("[^a-z0-9]"+k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[^a-z0-9]","i").test(hay):hay.includes(k);})&&![...found.values()].some(f=>f.term===g.term))found.set(g.term.toLowerCase(),{term:g.term,plain:g.plain});
 }
 return [...found.values()].slice(0,14);
}
function termsBox(terms){
 return terms.length?'<section class="readSection wordsBox"><h2>Words used here — in plain English</h2><dl class="termList">'+terms.map(t=>'<dt>'+E(t.term)+'</dt><dd>'+E(t.plain)+'</dd>').join("")+'</dl></section>':"";
}

/* ---------- Home ---------- */
const originalPaperDashboard=window.renderPaperDashboard;
window.renderPaperDashboard=function(){
 if(typeof DATA==="undefined"||!DATA)return renderSetup();
 subject="";
 const subs=subjectsList();
 const counts=s=>({q:L(s.questions).length,r:L(s.rules).length,t:Object.values(CAT().tools||{}).filter(t=>t.subject===s.code).length});
 setScreen('<div class="homeV2">'+
  '<h1 class="pageTitle">What do you need to do?</h1>'+
  '<form id="homeSearchForm" class="homeSearch" role="search"><label for="homeQuery" class="findLabel">Search everything — questions, answer options, explanations, rules, tools and formulas</label>'+
  '<div class="homeSearchRow"><input id="homeQuery" type="search" autocomplete="off" placeholder="e.g. working capital adjustment, 30% takeover, trade mark non-use"><button class="primaryButton" type="submit">Search</button></div>'+
  '<p class="hint">You do not need to choose a subject first. Type a few words from the question.</p></form>'+
  '<div class="intentGrid">'+
   '<button class="intentCard" data-intent="find"><span class="intentNum">1</span><strong>Find an answer or a similar question</strong><small>Paste words from the question. You get the matching past question, the rule behind it and the right tool.</small></button>'+
   '<button class="intentCard" data-intent="calc"><span class="intentNum">2</span><strong>Calculate an answer</strong><small>Tools grouped by the problem you need to solve — prices, deadlines, thresholds, penalties, tax.</small></button>'+
   '<button class="intentCard" data-intent="learn"><span class="intentNum">3</span><strong>Understand a legal concept</strong><small>Plain-English explanations from scratch: what it means, why it exists, how to apply it.</small></button>'+
   (typeof DATA!=="undefined"&&DATA&&DATA.simulationPerformance20261210?'<button class="intentCard intentWeak" data-intent="weak"><span class="intentNum">5</span><strong>My weak areas — previously incorrect</strong><small>The '+L(DATA.simulationPerformance20261210.incorrect).length+' questions you got wrong in the 10 Dec simulation, by subject, with the bank question and tool for each.</small></button>':'')+
   '<button class="intentCard" data-intent="practise"><span class="intentNum">4</span><strong>Practise questions</strong><small>All '+subs.reduce((n,s)=>n+counts(s).q,0)+' questions with full explanations and a tool for each one.</small></button>'+
  '</div>'+
  '<h2 class="sectionTitle">Or start from a subject</h2><div class="subjectGrid subjectGridV2">'+subs.map(s=>{const c=counts(s),m=SUBJ[s.code]||{};
   return '<button class="subjectCard subjectCardV2 subj-'+E(s.code)+'" data-subject="'+E(s.code)+'">'+subjectBadge(s.code)+'<div class="subjectCardTitle">'+E(s.subject)+'</div><div class="subjectCardMeta">'+E(m.what||"")+'</div><div class="subjectCardMeta">'+c.r+' rules explained · '+c.t+' tools · '+c.q+' questions</div></button>';}).join("")+'</div>'+
  '<details class="settingsBox"><summary>Settings, offline data and progress</summary><div class="dataActions"><button class="secondaryButton" id="homeData">Offline data and backup</button><button class="secondaryButton" id="homeProgress">My revision progress</button></div></details>'+
 '</div>');
 document.getElementById("homeSearchForm").onsubmit=e=>{e.preventDefault();runSearch(document.getElementById("homeQuery").value.trim());};
 document.querySelectorAll("[data-intent]").forEach(b=>b.onclick=()=>{
  const k=b.dataset.intent;
  if(k==="find")runSearch(document.getElementById("homeQuery").value.trim());
  if(k==="calc"){subject="";renderTools();}
  if(k==="learn")renderConcepts();
  if(k==="weak")renderWeak();
 if(k==="practise"){document.body.classList.remove("focusMode","navOpen");window.SILEFIND.openQuestionBank();}
 });
 document.querySelectorAll(".subjectCard[data-subject]").forEach(b=>b.onclick=()=>goSubject(b.dataset.subject));
 document.getElementById("homeData").onclick=()=>renderData();
 document.getElementById("homeProgress").onclick=()=>renderProgress();
};


/* ---------- My weak areas (10 Dec 2026 simulation) ---------- */
function renderWeak(code){
 document.body.classList.remove("focusMode","navOpen");
 const P=(typeof DATA!=="undefined"&&DATA&&DATA.simulationPerformance20261210)||null;
 if(!P){setScreen('<div class="reader"><h1 class="pageTitle">My weak areas</h1><p>No simulation record is loaded.</p></div>');return;}
 const pick=code||"";
 const OOS=window.SILE_OUT_OF_SYLLABUS?.sim||{};
 const recs=L(P.records).map(r=>Object.hasOwn(OOS,String(r.number))&&!r.outOfSyllabus?{...r,outOfSyllabus:true,outOfSyllabusReason:OOS[r.number],canonicalIds:[],tools:[]}:r);
 const rows=recs.filter(r=>r.correct===false&&(!pick||r.subject===pick));
 const all=recs.filter(r=>r.correct===false);
 const by=P.bySubject||{};
 const tab=(c,lab)=>'<button class="'+(c===pick?"active ":"")+(c?"subj-"+E(c):"")+'" data-weak-subject="'+E(c)+'">'+E(lab)+' ('+all.filter(r=>!c||r.subject===c).length+')</button>';
 const qb=ids=>L(ids).map(id=>{const q=findQuestion(id);return q?'<button class="chipButton" data-ux-q="'+E(id)+'">Open '+E(id)+'</button>':'';}).join("");
 const relName={"same":"Same as bank question","semantic-variant":"Variant of bank question","new":"New practice question","related-unresolved":"Wording not retained — practise the related bank questions"};
 setScreen('<div class="reader weakPage"><h1 class="pageTitle">My weak areas — previously incorrect questions</h1>'+
  '<p class="pageLead">From your 10 Dec 2026 Paper 2 simulation. Overall '+E(P.overall.correct)+'/'+E(P.overall.answered)+' ('+E(P.overall.pct)+'%). '+L(all).filter(r=>!r.remedial).length+' of the 60 main questions were answered incorrectly'+(all.some(r=>r.remedial)?', plus '+all.filter(r=>r.remedial).length+' remedial questions':'')+'. Your answers are kept separately from the question bank.</p>'+
  '<div class="coachingTable"><table><thead><tr><th>Subject</th><th>Score</th><th>%</th><th>Wrong (of the 60)</th></tr></thead><tbody>'+["COMP","MA","IP","TAX"].map(c=>{const b=by[c]||{};return '<tr><td>'+E(SUBJ[c]?.name||c)+'</td><td>'+E(b.correct)+'/'+E(b.answered)+'</td><td>'+E(b.pct)+'%</td><td>'+all.filter(r=>r.subject===c&&!r.remedial).length+'</td></tr>';}).join("")+'</tbody></table></div>'+
  '<div class="subjectTabs">'+tab("","All")+tab("IP","IP")+tab("MA","M&A")+tab("COMP","Competition")+tab("TAX","Tax")+'</div>'+
  '<div class="weakList">'+rows.map(r=>'<article class="conceptCard weakCard"><h2>Simulation Q'+E(r.number)+(r.remedial?' (remedial question)':'')+' · '+subjectBadge(r.subject)+' '+E(r.topic||"")+'</h2>'+
   '<p>You answered <strong>'+E(r.userAnswer)+'</strong>; the simulation key was <strong>'+E(r.simKey)+'</strong>. <span class="hint">'+(r.outOfSyllabus?'Outside the SILE syllabus — removed from the app'+(r.outOfSyllabusReason?' ('+E(r.outOfSyllabusReason)+')':'')+'. No need to revise it.':E(relName[r.relation]||r.relation))+'</span></p>'+
   '<div class="dataActions">'+qb(r.canonicalIds)+L(r.tools).filter(id=>toolMeta(id)||window.SILESIM?.paperTwoToolIds?.().includes(id)).map(id=>'<button class="toolChip" data-ux-tool="'+E(id)+'"><strong>'+E(toolTitle(id))+'</strong></button>').join("")+'</div></article>').join("")+'</div>'+
  '<h2 class="sectionTitle">Weak topics</h2><ul class="bulletList">'+L(P.weakTopics).filter(t=>!recs.some(r=>r.outOfSyllabus&&r.topic===t)).map(t=>'<li>'+E(t)+'</li>').join("")+'</ul></div>');
 document.querySelectorAll("[data-weak-subject]").forEach(b=>b.onclick=()=>renderWeak(b.dataset.weakSubject));
 bindJumps(screenEl(),()=>renderWeak(pick));
}
window.SILEWEAK={open:renderWeak};
/* ---------- Concept browser ---------- */
function renderConcepts(code){
 document.body.classList.remove("focusMode","navOpen");
 const subs=subjectsList(), pick=code||subs[0]?.code;
 const s=subjectOf(pick);
 const rulesByTopic=t=>L(s.rules).filter(r=>r.topic===t.id);
 setScreen('<div class="conceptPage"><h1 class="pageTitle">Understand a legal concept</h1>'+
  '<p class="pageLead">Every topic starts with an everyday explanation. Open a lesson to learn the topic from scratch, or open a rule for a step-by-step explanation with an example.</p>'+
  '<div class="subjectTabs">'+subs.map(x=>'<button class="'+(x.code===pick?"active ":"")+'subj-'+E(x.code)+'" data-concept-subject="'+E(x.code)+'">'+E(SUBJ[x.code]?.short||x.subject)+'</button>').join("")+'</div>'+
  '<div class="conceptSearch"><input id="conceptQuery" type="search" placeholder="Type a term, e.g. concert parties, tipping basket, CR3, novelty"></div><div id="conceptResults"></div>'+
  L(s.topics).filter(t=>!/MASTERCLASS/.test(t.id)).map(t=>{
   const lesson=s.teach?.topics?.[t.id]||{}, rules=rulesByTopic(t);
   return '<section class="topicBlock"><h2>'+E(t.name)+'</h2>'+(lesson.big_picture?'<p>'+E(lesson.big_picture)+'</p>':'')+
    '<div class="dataActions"><button class="primaryButton" data-ux-lesson="'+E(s.code+"|"+t.id)+'">Learn this topic from scratch</button></div>'+
    (rules.length?'<details class="rulesFold"><summary>'+rules.length+' rules in this topic, explained step by step</summary><div class="ruleRows">'+rules.map(r=>ruleRow(r,s)).join("")+'</div></details>':'')+'</section>';
  }).join("")+'</div>');
 document.querySelectorAll("[data-concept-subject]").forEach(b=>b.onclick=()=>renderConcepts(b.dataset.conceptSubject));
 const q=document.getElementById("conceptQuery");
 q.oninput=()=>{const v=q.value.trim().toLowerCase(),box=document.getElementById("conceptResults");if(v.length<2){box.innerHTML="";return;}
  const hits=[];
  for(const g of glossary())if(g.names.some(n=>n.toLowerCase().includes(v))||String(g.plain).toLowerCase().includes(v))hits.push(g);
  const rules=subjectsList().flatMap(x=>L(x.rules).map(r=>[r,x])).filter(([r])=>(r.title+" "+(r.keywords||[]).join(" ")+" "+(beginner(r)?.plain||"")).toLowerCase().includes(v)).slice(0,8);
  box.innerHTML=(hits.length?'<section class="readSection"><h2>Meaning</h2><dl class="termList">'+hits.slice(0,6).map(g=>'<dt>'+subjectBadge(g.code)+' '+E(g.term)+'</dt><dd>'+E(g.plain)+'</dd>').join("")+'</dl></section>':'')+
   (rules.length?'<section class="readSection"><h2>Rules that use it</h2><div class="ruleRows">'+rules.map(([r,x])=>ruleRow(r,x)).join("")+'</div></section>':'')+
   (!hits.length&&!rules.length?'<p class="hint">Nothing found here. Try the main search, which also covers questions and tools.</p>':'');
  bindJumps(box,()=>{renderConcepts(pick);const qq=document.getElementById("conceptQuery");qq.value=v;qq.dispatchEvent(new Event("input"));});
 };
 bindJumps(screenEl(),()=>renderConcepts(pick));
}
function ruleRow(r,s){
 const b=beginner(r), plain=b?.plain||s.teach?.rules?.[r.id]?.in_simple_terms||r.rule;
 return '<button class="ruleRow" data-ux-rule="'+E(r.id)+'"><span class="ruleRowTitle">'+E(r.title)+'</span><span class="ruleRowPlain">'+E(plain)+'</span></button>';
}

/* ---------- Rule page (A–K) ---------- */
window.openRule=function(r){
 const [, s0]=ruleById(r.id); const s=s0||currentSubject();
 const b=beginner(r), t=s?.teach?.rules?.[r.id]||{}, topic=L(s?.topics).find(x=>x.id===r.topic);
 enterFocus();
 const sec=(h,body,cls)=>body?'<section class="readSection akSection'+(cls?" "+cls:"")+'"><h2>'+h+'</h2>'+body+'</section>':"";
 const p=v=>v?'<p>'+E(v)+'</p>':"";
 const ol=a=>L(a).length?'<ol class="numberedList">'+L(a).map(x=>'<li>'+E(x)+'</li>').join("")+'</ol>':"";
 const ul=a=>L(a).length?'<ul class="bulletList">'+L(a).map(x=>'<li>'+E(x)+'</li>').join("")+'</ul>':"";
 const traps=[...L(b?.traps)];
 if(!b){if(r.exception)traps.push("Exception: "+r.exception);if(r.trap)traps.push(r.trap);}
 const qids=[...new Set([...L(b?.questions),...L(s?.cs).filter(c=>c.topic===r.topic).flatMap(c=>L(c.related_q)).filter(()=>false)])];
 const allText=[r.rule,b?.plain,b?.why,L(b?.requirements).join(" "),b?.example].join(" ");
 const body=
  '<div class="readerMeta">'+subjectBadge(s?.code)+' '+E(topic?.name||r.topic||"")+'</div><h1 class="pageTitle">'+E(r.title||r.id)+'</h1>'+
  (b?'':'<p class="hint">A full beginner explanation is not available for this rule yet; the original rule and its notes are shown.</p>')+
  (b&&b.checked===false?'<p class="sourceWarning"><strong>Source check:</strong> part of this rule could not be confirmed in the SILE materials supplied. '+E(b.note||"")+'</p>':'')+
  sec("A. What does this mean in plain English?",p(b?.plain||t.in_simple_terms),"akPlain")+
  sec("B. Why does this rule exist?",p(b?.why||t.why_it_matters))+
  sec("C. When does it apply?",p(b?.when||r.when))+
  sec("D. The legal requirements",L(b?.requirements).length?ol(b.requirements):p(r.rule),"rule")+
  sec("E. How to recognise this issue in a question",L(b?.recognise).length?ul(b.recognise):p(r.triggers))+
  sec("F. A simple example",p(b?.example))+
  sec("G. How to apply the rule, step by step",ol(b?.steps))+
  sec("H. Exceptions and examiner traps",ul(traps),"trap")+
  sec("I. Interactive tools for this rule",L(b?.tools).length?'<div class="toolChipGrid">'+toolButtons(b.tools)+'</div>':"")+
  sec("J. Past questions and sources",(qids.length?'<p><strong>Questions that test this rule:</strong></p><div class="chipRow">'+qButtons(qids)+'</div>':'')+
     '<p class="sourceMeta">'+E([r.source,...L(b?.sources)].filter(Boolean).join(" · "))+'</p>'+(r.verify?'<p class="sourceMeta">Verification note: '+E(r.verify)+'</p>':''))+
  sec("K. Memory summary",'<p class="memoryLine">'+E(b?.memory||r.rule)+'</p>'+(b?'<details><summary>Original exam rule wording</summary><p>'+E(r.rule)+'</p>'+(r.detail?'<p>'+E(r.detail)+'</p>':'')+'</details>':''),"memory")+
  termsBox(termsIn(allText,s?.code,b?.terms));
 setScreen('<div class="reader ruleReader">'+focusHeader()+body+'</div>');
 bindBack();
 bindJumps(screenEl(),()=>window.openRule(r));
};

/* ---------- Subject page ---------- */
window.renderSubjectDashboard=function(){
 const s=currentSubject();if(!s)return window.renderPaperDashboard();
 const tabs=[["overview","Start here"],["learn","Lessons"],["rules","Rules explained"],["tools","Tools"],["questions","Questions"],["reference","Deadlines, procedures & traps"]];
 if(!tabs.some(t=>t[0]===activeTab))activeTab=activeTab==="deadlines"||activeTab==="procedures"||activeTab==="traps"?"reference":"overview";
 let body="";
 if(activeTab==="overview")body=subjectStart(s);
 if(activeTab==="learn")body=renderLearnList(s);
 if(activeTab==="rules")body=rulesTab(s);
 if(activeTab==="tools")body=toolFinder(s.code,true);
 if(activeTab==="questions")body='<div class="modeIntro quickMode"><button class="primaryButton" id="subjectSearchNow">Find a question by keyword</button><p>Type a few words from the question or an answer choice.</p></div>'+renderQuestionList(s);
 if(activeTab==="reference")body=renderReferenceHub(s);
 setScreen('<div class="subjectHeader subj-'+E(s.code)+'"><div class="readerMeta"><button class="linkButton" id="uxHome">Home</button> › '+E(s.subject)+'</div>'+
  '<h1 class="pageTitle">'+subjectBadge(s.code)+' '+E(s.subject)+'</h1><p class="pageLead">'+E(SUBJ[s.code]?.what||"")+'</p>'+
  '<div class="tabBar tabBarWrap" role="navigation" aria-label="Subject sections">'+tabs.map(t=>'<button data-tab="'+t[0]+'" class="'+(activeTab===t[0]?"active":"")+'" aria-current="'+(activeTab===t[0]?"page":"false")+'">'+t[1]+'</button>').join("")+'</div></div>'+body);
 document.getElementById("uxHome").onclick=()=>{subject="";renderSubjects();updateContext();window.renderPaperDashboard();};
 document.querySelectorAll(".tabBar button").forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;window.renderSubjectDashboard();});
 document.querySelectorAll("[data-nav-tab]").forEach(b=>b.onclick=()=>{activeTab=b.dataset.navTab;window.renderSubjectDashboard();});
 document.querySelectorAll("[data-ref-category]").forEach(b=>b.onclick=()=>{referenceCategory=b.dataset.refCategory;window.renderSubjectDashboard();});
 const rs=document.getElementById("subjectSearchNow");if(rs)rs.onclick=()=>window.SILEFIND.findSubjectQuestions();
 bindRows();
 if(activeTab==="tools")bindToolFinder(s.code,true);
 bindJumps(screenEl(),()=>window.renderSubjectDashboard());
};
function rulesTab(s){
 return '<p class="pageLead">Each rule opens a full explanation: what it means, why it exists, when it applies, the requirements, how to spot it, an example, step-by-step application, traps, tools and past questions.</p>'+
  L(s.topics).filter(t=>!/MASTERCLASS/.test(t.id)).map(t=>{const rs=L(s.rules).filter(r=>r.topic===t.id);return rs.length?'<section class="topicBlock"><h2>'+E(t.name)+'</h2><div class="ruleRows">'+rs.map(r=>ruleRow(r,s)).join("")+'</div></section>':"";}).join("");
}
function lastMinute(s){
 const links=s.lastMinuteLinks20261209||{};
 return '<section class="readSection lastMinute"><h2>Last-minute memory</h2><p class="hint">Short reminders. Tap “Full explanation” for the beginner explanation behind each point.</p>'+
  L(s.lastminute).map((entry,i)=>{
   const title=L(s.topics).find(t=>t.id===entry.topic)?.name||entry.topic||"Revision notes";
   return '<details class="memoryCard"'+(i===0?" open":"")+'><summary>'+E(title)+' <span class="sourceMeta">'+L(entry.points).length+' points</span></summary><ol class="memoryList">'+
    L(entry.points).map((pt,j)=>{const ln=links[i+":"+j]||{};return '<li><p>'+E(ln.expanded||pt)+'</p>'+(ln.expanded&&ln.expanded!==pt?'<p class="sourceMeta">Short form: '+E(pt)+'</p>':'')+
     (ln.rule&&ruleById(ln.rule)[0]?'<button class="linkButton" data-ux-rule="'+E(ln.rule)+'">Full explanation: '+E(ruleById(ln.rule)[0].title)+' →</button>':'<button class="linkButton" data-ux-lesson="'+E(s.code+"|"+entry.topic)+'">Open the lesson →</button>')+'</li>';}).join("")+'</ol></details>';
  }).join("")+'</section>';
}
function subjectStart(s){
 return '<div class="startGrid">'+
  '<button class="intentCard" data-nav-tab="learn"><strong>New to this subject?</strong><small>Start with the lessons: plain English first, then the rule, an example and questions.</small></button>'+
  '<button class="intentCard" data-nav-tab="tools"><strong>Need to calculate something?</strong><small>Tools grouped by the problem you need to solve.</small></button>'+
  '<button class="intentCard" data-nav-tab="rules"><strong>Look up a rule</strong><small>Every rule explained step by step with an example.</small></button>'+
  '<button class="intentCard" data-nav-tab="questions"><strong>Practise</strong><small>'+L(s.questions).length+' questions with full explanations.</small></button></div>'+lastMinute(s);
}

/* ---------- Tool finder (problem-based catalogue) ---------- */
let toolDocs=null;
const STOP=new Set("the and for which following statements statement are is of to in a an or on with that this by be as at from its their it not any all following correct incorrect true false".split(" "));
function toolDocIndex(){
 if(toolDocs)return toolDocs;
 toolDocs=new Map();
 const byId=new Map(allQuestions().map(q=>[q.id,q]));
 for(const [id,qids] of Object.entries(window.SILE_TOOLQ||{})){
  const bag=new Map();
  for(const qid of qids){const q=byId.get(qid);if(!q)continue;
   const words=new Set((L(q.keywords).join(" ")+" "+q.stem).toLowerCase().split(/[^a-z0-9%]+/).filter(w=>w.length>3&&!STOP.has(w)));
   for(const w of words)bag.set(w,(bag.get(w)||0)+1);}
  toolDocs.set(id,bag);
 }
 return toolDocs;
}
function rankTools(query,code){
 const q=String(query||"").toLowerCase().trim();if(!q)return [];
 const words=q.split(/[^a-z0-9%.]+/).filter(w=>w.length>2);
 const base=window.SILESIM?.keysFor(query)||[];
 const scores=new Map(base.map((id,i)=>[id,20-i]));
 for(const [id,m] of Object.entries(CAT().tools||{})){
  if(code&&m.subject!==code&&!L(m.alsoIn).includes(code))continue;
  const hay=[m.name,m.legal,m.answers,m.when,...L(m.keywords),...L(m.synonyms)].join(" ").toLowerCase();
  let sc=0;if(hay.includes(q))sc+=15;for(const w of words)if(hay.includes(w))sc+=3;
  for(const k of [...L(m.keywords),...L(m.synonyms)])if(q.includes(String(k).toLowerCase()))sc+=8;
  const bag=toolDocIndex().get(id);
  if(bag){let hits=0;for(const w of new Set(words.filter(w=>w.length>3&&!STOP.has(w))))if(bag.has(w))hits+=Math.min(3,bag.get(w));sc+=hits;}
  if(sc)scores.set(id,(scores.get(id)||0)+sc);
 }
 return [...scores.entries()].filter(([id])=>!code||(toolMeta(id)?.subject===code||L(toolMeta(id)?.alsoIn).includes(code)||!toolMeta(id))).sort((a,b)=>b[1]-a[1]).map(([id])=>id).slice(0,6);
}
function toolCard(id){
 const m=toolMeta(id)||{name:id};
 const qs=(window.SILE_TOOLQ||{})[id]||[];
 return '<div class="toolCardV2"><div class="toolCardHead"><h3>'+E(m.name)+'</h3>'+(m.legal?'<p class="toolLegalName">'+E(m.legal)+'</p>':'')+'</div>'+
  (m.answers?'<p><strong>Answers:</strong> '+E(m.answers)+'</p>':'')+
  (m.when?'<p><strong>Use it when:</strong> '+E(m.when)+'</p>':'')+
  (L(m.keywords).length?'<p><strong>Look for:</strong> '+E(L(m.keywords).join(" · "))+'</p>':'')+
  (m.needs?'<p><strong>You enter:</strong> '+E(m.needs)+'</p>':'')+
  (m.gives?'<p><strong>You get:</strong> '+E(m.gives)+'</p>':'')+
  (qs.length?'<p class="relatedQs"><strong>Past questions:</strong> '+qButtons(qs.slice(0,8))+(qs.length>8?' <span class="sourceMeta">+'+(qs.length-8)+' more</span>':'')+'</p>':'')+
  '<button class="primaryButton" data-simulation-topic="'+E(id)+'">Open this tool</button></div>';
}
function toolFinder(code,embedded){
 const cats=CAT().categories||{};
 const codes=code?[code]:subjectsList().map(s=>s.code);
 const cross=code?Object.entries(CAT().tools||{}).filter(([,m])=>L(m.alsoIn).includes(code)).map(([id])=>id):[];
 return '<div class="toolFinder">'+(embedded?'':'<h1 class="pageTitle">Calculate an answer</h1>')+
  '<p class="pageLead">Describe the problem in your own words, or pick the problem you need to solve below. Each tool explains what to enter, shows every step and gives the answer.</p>'+
  '<div class="conceptSearch"><input id="toolFinderQuery" type="search" placeholder="e.g. working capital, 30% takeover, penalty, renewal date, GST"></div><div id="toolFinderResults"></div>'+
  (embedded?'':'<div class="subjectTabs">'+subjectsList().map(s=>'<button data-tool-subject="'+E(s.code)+'" class="subj-'+E(s.code)+'">'+E(SUBJ[s.code]?.short||s.subject)+'</button>').join("")+'</div>')+
  codes.map(c=>'<section class="toolSubject" id="tools-'+E(c)+'">'+(code?'':'<h2 class="sectionTitle">'+subjectBadge(c)+' '+E(SUBJ[c]?.name||c)+'</h2>')+
   L(cats[c]).map((g,i)=>'<details class="toolCategory"'+(code&&i===0?" open":"")+'><summary><span class="catTitle">'+E(g.title)+'</span><span class="catLead">'+E(g.lead||"")+'</span><span class="catCount">'+L(g.tools).length+' tool'+(L(g.tools).length===1?"":"s")+'</span></summary><div class="toolCards">'+L(g.tools).map(toolCard).join("")+'</div></details>').join("")+
   (code&&cross.length?'<details class="toolCategory"><summary><span class="catTitle">Also useful here (from other subjects)</span><span class="catCount">'+cross.length+'</span></summary><div class="toolCards">'+cross.map(toolCard).join("")+'</div></details>':'')+
  '</section>').join("")+'</div>';
}
function bindToolFinder(code,embedded){
 const rerender=()=>{if(embedded){activeTab="tools";window.renderSubjectDashboard();}else window.renderTools();};
 const back=(position,button)=>{
  const open=[...document.querySelectorAll(".toolCategory")].map(d=>d.open), q=document.getElementById("toolFinderQuery")?.value||"";
  rerender();
  document.querySelectorAll(".toolCategory").forEach((d,i)=>d.open=!!open[i]);
  const qi=document.getElementById("toolFinderQuery");if(qi&&q){qi.value=q;qi.dispatchEvent(new Event("input"));}
  screenEl().scrollTop=position;
 };
 const root=document.querySelector(".toolFinder");if(!root)return;
 window.SILESIM?.bind(root,back);
 bindJumps(root,rerender);
 root.querySelectorAll("[data-tool-subject]").forEach(b=>b.onclick=()=>document.getElementById("tools-"+b.dataset.toolSubject)?.scrollIntoView({block:"start"}));
 const qi=document.getElementById("toolFinderQuery");
 qi.oninput=()=>{const box=document.getElementById("toolFinderResults"),ids=rankTools(qi.value,code);
  box.innerHTML=qi.value.trim().length<2?"":ids.length?'<section class="readSection"><h2>Best matching tools</h2><div class="toolCards">'+ids.slice(0,4).map(toolCard).join("")+'</div></section>':'<p class="hint">No tool matched. Try other words from the question, or browse the problems below.</p>';
  window.SILESIM?.bind(box,back);bindJumps(box,rerender);};
}
window.renderTools=function(){
 if(typeof DATA==="undefined"||!DATA)return;
 const s=currentSubject();if(s){activeTab="tools";window.renderSubjectDashboard();return;}
 document.body.classList.remove("focusMode","navOpen");
 setScreen(toolFinder(null,false));
 bindToolFinder(null,false);
};
window.renderToolsContent=s=>toolFinder(s.code,true);

/* ---------- Lessons: masterclass extras ---------- */
const originalOpenLesson=window.openLesson;
window.openLesson=function(topicId){
 originalOpenLesson(topicId);
 const s=currentSubject(), x=s?.masterclass20261209?.[topicId];
 const reader=document.querySelector("#screen .reader");if(!reader)return;
 const rules=L(s?.rules).filter(r=>r.topic===topicId);
 const traps=L(s?.traps).filter(t=>t.topic===topicId).slice(0,4);
 let html='<section class="readSection lessonExtra"><h2>Decision tree — how to work through a question on this topic</h2>'+(L(x?.decision).length?'<ol class="numberedList decisionTree">'+L(x.decision).map(d=>'<li>'+E(d)+'</li>').join("")+'</ol>':'<p class="hint">Use the step-by-step part of the lesson above.</p>')+'</section>';
 if(x?.worked)html+='<section class="readSection lessonExtra"><h2>A harder worked example</h2><p>'+E(x.worked.facts)+'</p>'+(L(x.worked.steps).length?'<ol class="numberedList">'+L(x.worked.steps).map(d=>'<li>'+E(d)+'</li>').join("")+'</ol>':'')+'<p class="workedAnswer"><strong>Answer:</strong> '+E(x.worked.answer)+'</p></section>';
 L(x?.foundations).forEach(f=>{html+='<section class="readSection lessonExtra foundation"><h2>'+E(f.title)+'</h2>'+(f.note?'<p class="sourceMeta">'+E(f.note)+'</p>':'')+
  L(f.sections).map(sec=>'<h3>'+E(sec.heading)+'</h3>'+(sec.text?'<p>'+E(sec.text)+'</p>':'')+
   (sec.table?'<div class="coachingTable"><table><thead><tr>'+L(sec.table.headers).map(h=>'<th>'+E(h)+'</th>').join("")+'</tr></thead><tbody>'+L(sec.table.rows).map(r=>'<tr>'+L(r).map(c=>'<td>'+E(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':'')+
   (L(sec.flow).length?'<ol class="numberedList decisionTree">'+L(sec.flow).map(d=>'<li>'+E(d)+'</li>').join("")+'</ol>':'')+
   (L(sec.steps).length?'<ol class="numberedList">'+L(sec.steps).map(d=>'<li>'+E(d)+'</li>').join("")+'</ol>':'')+
   (sec.status?'<p class="sourceMeta"><strong>Source check:</strong> '+E(sec.status)+'</p>':'')).join("")+'</section>';});
 const tools=[...new Set([...L(x?.tools),...rules.flatMap(r=>L(beginner(r)?.tools))])].slice(0,6);
 if(tools.length)html+='<section class="readSection lessonExtra"><h2>Calculators and checklists for this topic</h2><div class="toolChipGrid">'+toolButtons(tools)+'</div></section>';
 if(rules.length)html+='<section class="readSection lessonExtra"><h2>The rules in this topic, explained step by step</h2><div class="ruleRows">'+rules.map(r=>ruleRow(r,s)).join("")+'</div></section>';
 if(traps.length)html+='<section class="readSection lessonExtra trap"><h2>Common examiner traps</h2><ul class="bulletList">'+traps.map(t=>'<li><strong>'+E(t.trap)+'.</strong> '+E(t.rule||t.spot||"")+'</li>').join("")+'</ul></section>';
 const qids=L(x?.questions).length?L(x.questions):L(s?.questions).filter(q=>q.topic===topicId).map(q=>q.id);
 if(qids.length)html+='<section class="readSection lessonExtra"><h2>Similar past questions</h2><div class="chipRow">'+qButtons(qids)+'</div></section>';
 const wrap=document.createElement("div");wrap.className="lessonExtras";wrap.innerHTML=html;
 reader.appendChild(wrap);
 bindJumps(wrap,()=>window.openLesson(topicId));
};

/* ---------- Search overview (concept + tool + questions) ---------- */
function searchOverview(text,matches){
 const box=document.getElementById("searchOverview");if(!box)return;
 const q=String(text||"").trim();
 if(q.length<3){box.innerHTML="";return;}
 const rec=L(matches);
 const concept=rec.find(x=>x.type==="RULE")||null, lesson=rec.find(x=>x.type==="LESSON")||null;
 const lower=q.toLowerCase();
 const term=glossary().find(g=>g.names.some(n=>n.toLowerCase()===lower))||glossary().find(g=>g.names.some(n=>n.length>4&&lower.includes(n.toLowerCase())));
 const qs=rec.filter(x=>x.type==="QUESTION").slice(0,3);
 const fromQ=qs[0]?Object.keys(qs[0].obj.toolPrefill20261209||{}).slice(0,1):[];
 const tools=[...new Set([...fromQ,...rankTools(q,null)])].slice(0,2);
 if(!concept&&!lesson&&!term&&!tools.length&&!qs.length){box.innerHTML="";return;}
 const cr=concept?.obj, b=beginner(cr);
 box.innerHTML='<section class="overviewPanel"><h2>At a glance</h2><div class="overviewGrid">'+
  '<div class="overviewCol"><h3>What it means</h3>'+(term?'<p><strong>'+E(term.term)+':</strong> '+E(term.plain)+'</p>':'')+
   (cr?'<p><strong>'+E(cr.title)+'</strong> — '+E(b?.plain||cr.rule)+'</p><button class="secondaryButton" data-ux-rule="'+E(cr.id)+'">Full explanation</button>':'')+
   (lesson?'<button class="linkButton" data-ux-lesson="'+E(lesson.code+"|"+lesson.topicId)+'">Lesson: '+E(lesson.title)+' →</button>':'')+
   (!term&&!cr&&!lesson?'<p class="hint">No concept matched exactly.</p>':'')+'</div>'+
  '<div class="overviewCol"><h3>Tool to use</h3>'+(tools.length?tools.map(id=>(fromQ.includes(id)?'<p class="sourceMeta">Tool used for the closest question ('+E(qs[0].obj.id)+'):</p>':'')+'<p><strong>'+E(toolTitle(id))+'</strong>'+(toolMeta(id)?.answers?' — '+E(toolMeta(id).answers):'')+'</p><button class="secondaryButton" data-simulation-topic="'+E(id)+'">Open tool</button>').join(""):'<p class="hint">No calculator needed — use the rule.</p>')+'</div>'+
  '<div class="overviewCol"><h3>Similar questions</h3>'+(qs.length?qs.map(x=>'<button class="chipButton" data-ux-q="'+E(x.obj.id)+'">'+E(x.obj.id)+'</button><p class="sourceMeta">'+E(String(x.obj.stem||"").slice(0,110))+'…</p>').join(""):'<p class="hint">See the full results below.</p>')+'</div>'+
  (cr?'<div class="overviewCol"><h3>Legal reference</h3><p class="sourceMeta">'+E(cr.source||"")+'</p></div>':'')+
 '</div></section>';
 const rerender=()=>{window.SILEFIND.render(true);};
 window.SILESIM?.bind(box,(position)=>{rerender();screenEl().scrollTop=position;});
 bindJumps(box,rerender);
}

/* ---------- Question stem: keep statement numbers with their text ---------- */
function mergeStatementLabels(root){
 root.querySelectorAll("ul").forEach(ul=>{
  const items=[...ul.children].filter(li=>li.tagName==="LI");
  for(let i=0;i<items.length-1;i++){
   const t=items[i].textContent.trim();
   if(/^(?:[ivx]{1,4}|[IVX]{1,4}|\d{1,2}|[a-d])[.)]$/.test(t)&&items[i+1]){
    items[i+1].insertAdjacentHTML("afterbegin",'<strong class="stmtLabel">'+E(t)+'</strong> ');items[i].remove();
   }
  }
 });
}
function relatedRules(q){
 const s=subjectsList().find(x=>L(x.questions).some(y=>y.id===q.id));if(!s)return [null,[]];
 const direct=L(s.rules).filter(r=>L(beginner(r)?.questions).includes(q.id));
 const hay=(q.stem+" "+Object.values(q.options||{}).join(" ")+" "+L(q.keywords).join(" ")).toLowerCase();
 const scored=L(s.rules).filter(r=>!direct.includes(r)).map(r=>{let sc=r.topic===q.topic?2:0;for(const k of L(r.keywords))if(k&&hay.includes(String(k).toLowerCase()))sc+=3;return [r,sc];}).filter(x=>x[1]>=5).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
 return [s,[...direct,...scored].slice(0,4)];
}
function formatFormulas(root){
 root.querySelectorAll(".readSection p, .readSection li").forEach(el=>{
  if(el.closest(".formulaBlock")||el.children.length)return;
  const t=el.textContent;
  if(/\d[\d,.]*\s*[−\-+×x÷\/]\s*\d[\d,.]*/.test(t)&&/=/.test(t)&&t.length<600){
   el.classList.add("formulaBlock");
   el.innerHTML=t.split(/(?<=\.)\s+(?=[A-Z])|;\s+/).map(x=>E(x)).join("<br>");
  }
 });
}
const originalOpenQuestion=window.openQuestion;
window.openQuestion=function(q){
 const r=originalOpenQuestion.apply(this,arguments);
 const scr=document.getElementById("screen");
 try{mergeStatementLabels(scr);}catch(_){}
 try{formatFormulas(scr);}catch(_){}
 try{
  const [s,rules]=relatedRules(q);
  if(s&&(rules.length||q.topic)){
   const topic=L(s.topics).find(t=>t.id===q.topic);
   const box=document.createElement("section");box.className="readSection lawBehind";
   box.innerHTML='<h2>Understand the law behind this question</h2><p class="hint">Plain-English explanations of the rules this question tests, with examples.</p>'+
    (rules.length?'<div class="ruleRows">'+rules.map(x=>ruleRow(x,s)).join("")+'</div>':'')+
    (topic?'<button class="linkButton" data-ux-lesson="'+E(s.code+"|"+topic.id)+'">Lesson: '+E(topic.name)+' →</button>':'');
   const anchor=[...scr.querySelectorAll("details")].find(d=>/A–J/.test(d.querySelector("summary")?.textContent||""));
   (anchor?anchor.parentNode:scr.querySelector(".reader,.screenInner")||scr).insertBefore(box,anchor?anchor.nextSibling:null);
   bindJumps(box,()=>window.openQuestion(q));
  }
 }catch(err){console.error(err);}
 return r;
};

window.updateContext=function(){const s=currentSubject();const el=document.getElementById("contextLabel");if(el)el.textContent=s?"Paper 2 · "+s.subject:"Paper 2 · all subjects";};
window.SILEUX2={toolMeta,searchOverview,rankTools,renderConcepts,subjects:SUBJ};
function wireHeader(){
 const home=()=>{document.body.classList.remove("focusMode","navOpen");subject="";activeTab="overview";renderSubjects();updateContext();window.renderPaperDashboard();};
 const hb=document.getElementById("homeBtn");if(hb)hb.onclick=home;
 const bb=document.querySelector(".brandBlock");if(bb)bb.onclick=home;
 const tb=document.getElementById("headerToolsBtn");if(tb)tb.onclick=()=>{document.body.classList.remove("focusMode","navOpen");subject="";renderSubjects();updateContext();window.renderTools();};
 const t2=document.getElementById("toolsBtn");if(t2)t2.onclick=()=>{document.body.classList.remove("focusMode","navOpen");window.renderTools();};
}
wireHeader();
if(typeof DATA!=="undefined"&&DATA&&!subject&&document.querySelector(".rapidHome,.learnHome"))window.renderPaperDashboard();
})();
