const DBNAME='sile-ipad-revision-preview-v1';
const STORE='kv';
let db=null;
let DATA=null;
let sourceBank=null;
let originalPractice=[];
let flat=[];
let paper=2;
let subject='';
let mode='rapid';
let activeTab='overview';
let previousView=null;
let studyProgress={version:1,topics:{},questions:{}};
let referenceCategory='RULE';

const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const asList=v=>Array.isArray(v)?v:(v&&typeof v==='object'?Object.values(v):[]);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DBNAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>{db=r.result;resolve()};r.onerror=()=>reject(r.error)})}
function dbGet(k){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function dbPut(k,v){return dbPutAll([[k,v]])}
function dbPutAll(entries,backupProgress){return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readwrite');
 let nextProgress;
 tx.oncomplete=()=>resolve(nextProgress);
 tx.onabort=()=>reject(tx.error||new Error('Local storage transaction aborted'));
 const store=tx.objectStore(STORE);
 for(const [key,value] of entries)store.put(value,key);
 if(backupProgress){
  const request=store.get('study_progress_v1');
  request.onsuccess=()=>{
   nextProgress=mergeBackupProgress(backupProgress,request.result||studyProgress);
   store.put(nextProgress,'study_progress_v1');
  };
 }
})}
function saveStudyProgress(field,id,update){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite');
  const store=tx.objectStore(STORE);
  const request=store.get('study_progress_v1');
  let next;
  tx.oncomplete=()=>{studyProgress=next;resolve();};
  tx.onabort=()=>reject(tx.error||new Error('Could not save revision progress'));
  request.onsuccess=()=>{
   const previous=request.result||{version:1,topics:{},questions:{}};
   const values=previous[field]||{};
   next={...previous,[field]:{...values,[id]:update(values[id])}};
   store.put(next,'study_progress_v1');
  };
 });
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.style.display='block';setTimeout(()=>t.style.display='none',1800)}
function setScreen(html){
 const bar=$('#questionBar');
 if(!bar.hidden){bar.hidden=true;bar.replaceChildren();document.body.classList.remove('questionMode');}
$('#screen').innerHTML='<div class="screenInner">'+html+'</div>';$('#screen').scrollTop=0;bindSchemeVoting();bindSchemeClasses();bindSchemeStages();bindSchemeMaster();bindExtraTutor()}
function currentSubject(){return DATA?DATA.subjects.find(s=>s.code===subject):null}
function topicMeta(s,id){return asList(s&&s.topics).find(t=>t.id===id)||null}
function questionCount(){return DATA?DATA.subjects.reduce((n,s)=>n+asList(s.questions).length,0):0}
function updateStatus(){$('#statusBtn').textContent=DATA?'Paper 2 · '+questionCount()+' questions':'No local data'}
function updateContext(){const s=currentSubject();const m=mode==='rapid'?'Rapid':'Learn';$('#contextLabel').textContent=s?'Paper '+paper+' - '+s.subject+' - '+m:'Paper '+paper+' - '+m}

function flatten(source=DATA){
 const records=[];
 source.subjects.forEach(s=>{
  const base={paper:s.paper,code:s.code,subject:s.subject};
  const str=v=>Array.isArray(v)?v.join(" "):typeof v==="string"?v:"";
  asList(s.rules).forEach(x=>records.push({...base,type:"RULE",title:x.title||x.id||"Rule",
   text:[x.rule,x.when,x.triggers,x.exception,x.deadline,x.procedure,x.trap,x.source,x.detail].map(str).join(" "),obj:x}));
  asList(s.deadlines).forEach(x=>records.push({...base,type:"DEADLINE",title:x.action||x.title||"Deadline",
   text:[x.deadline,x.action,x.start,x.exception,x.consequence,x.source].map(str).join(" "),obj:x}));
  asList(s.procedures).forEach(x=>records.push({...base,type:"PROCEDURE",title:x.title||"Procedure",
   text:asList(x.steps).map(st=>[st.step,st.party,st.precondition,st.document,st.deadline,st.consequence,st.source].map(str).join(" ")).join(" "),obj:x}));
  asList(s.traps).forEach(x=>records.push({...base,type:"TRAP",title:x.trap||x.title||"Exam trap",
   text:[x.attractive,x.rule,x.spot,x.source].map(str).join(" "),obj:x}));
  asList(s.topics).forEach(meta=>{
   const x=s.teach?.topics?.[meta.id]||{};
   records.push({...base,type:"LESSON",title:meta.name||meta.id||"Lesson",
    text:[meta.common_term,meta.formal_term,x.big_picture,x.who,x.when,x.basic_rule,x.exam_application,x.exam_trap_plain,
      ...asList(x.core_concepts).map(t=>[t.term,t.plain,t.legal].map(str).join(" "))].map(str).join(" "),
    obj:x,topicId:meta.id});
  });
  asList(s.questions).forEach(x=>records.push({...base,type:"QUESTION",title:(x.label||"Question")+(x.qno?" · Q"+x.qno:""),
   text:[x.stem,Object.values(x.options||{}).join(" "),x.explanation,x.tested_rule,x.trap,x.authority,x.course_material,x.tutor?JSON.stringify(x.tutor):''].map(str).join(" "),obj:x}));
 });
 return records;
}

function renderSubjects(){
  const nav=$('#subjects');nav.innerHTML='';
  if(!DATA)return;
  const all=document.createElement('button');
  all.textContent='All Paper '+paper;
  all.className='allSubjects'+(subject===''?' active':'');
  all.onclick=()=>{subject='';activeTab='overview';document.body.classList.remove('focusMode');renderSubjects();updateContext();renderPaperDashboard();document.body.classList.remove('navOpen')};
  nav.appendChild(all);
  DATA.subjects.filter(s=>s.paper===paper).forEach(s=>{
    const b=document.createElement('button');b.textContent=s.subject;b.classList.toggle('active',s.code===subject);
    b.onclick=()=>{subject=s.code;activeTab='overview';document.body.classList.remove('focusMode');renderSubjects();updateContext();renderSubjectDashboard();document.body.classList.remove('navOpen')};
    nav.appendChild(b);
  });
}

function paperStats(subs){return{q:subs.reduce((n,s)=>n+asList(s.questions).length,0),r:subs.reduce((n,s)=>n+asList(s.rules).length,0),d:subs.reduce((n,s)=>n+asList(s.deadlines).length,0),t:subs.reduce((n,s)=>n+asList(s.traps).length,0)}}
function subjectStats(s){return{q:asList(s.questions).length,r:asList(s.rules).length,d:asList(s.deadlines).length,t:asList(s.traps).length,l:asList(s.teach&&s.teach.topics).length}}

function renderPaperDashboard(){
 if(!DATA)return renderSetup();
 const subs=DATA.subjects.filter(s=>s.paper===paper),st=paperStats(subs);
 if(mode==='learn'){
  const totals=subs.reduce((a,s)=>{a.lessons+=asList(s.topics).length;a.done+=asList(s.topics).filter(t=>studyProgress.topics?.[t.id]?.state==='understood').length;return a;},{lessons:0,done:0});
  const cards=subs.map(s=>{
    const t=asList(s.topics),done=t.filter(x=>studyProgress.topics?.[x.id]?.state==='understood').length,
      needs=t.filter(x=>studyProgress.topics?.[x.id]?.state==='needs-review').length;
    const next=t.find(x=>studyProgress.topics?.[x.id]?.state!=='understood');
    return '<button class="subjectCard learningSubjectCard" data-subject="'+esc(s.code)+'"><div class="rowType">STUDY SUBJECT</div>'+
     '<div class="subjectCardTitle">'+esc(s.subject)+'</div><div class="subjectCardMeta">'+done+'/'+t.length+' topics marked understood · '+needs+' to review</div>'+
     (next?'<div class="subjectNext">Next: '+esc(next.name||next.id)+'</div>':'<div class="subjectNext">Review and practise questions</div>')+'</button>';
  }).join('');
  setScreen('<div class="learnHome"><div class="eyebrow">Paper '+paper+' · Study mode</div>'+
   '<h1 class="pageTitle">Learn from the beginning</h1>'+
   '<p class="pageLead">Start with the everyday explanation, learn the legal rule, work through an example, then try practice questions. Study one topic at a time.</p>'+
   '<div class="studyProgressTop"><div><strong>'+totals.done+' / '+totals.lessons+'</strong><span> topics marked understood</span></div>'+
   '<div class="progressTrack" role="progressbar" aria-valuemin="0" aria-valuemax="'+totals.lessons+'" aria-valuenow="'+totals.done+'"><span style="width:'+(totals.lessons?Math.round(totals.done*100/totals.lessons):0)+'%"></span></div></div>'+
   '<h2 class="sectionTitle">Choose your next subject</h2><div class="subjectGrid">'+cards+'</div></div>');
 }else{
  const cards=subs.map(s=>{const x=subjectStats(s);return '<button class="subjectCard" data-subject="'+esc(s.code)+'"><div class="rowType">QUICK REFERENCE</div>'+
   '<div class="subjectCardTitle">'+esc(s.subject)+'</div><div class="subjectCardMeta">'+x.r+' rules · '+x.d+' deadlines · '+x.q+' question records</div></button>'}).join('');
  setScreen('<div class="rapidHome"><div class="eyebrow">Paper '+paper+' · Rapid mode</div>'+
   '<h1 class="pageTitle">Find the rule. Check the deadline.</h1><p class="pageLead">Use concise source material without opening a full lesson. Search by a key phrase or choose a subject for essential rules, deadlines and traps.</p>'+
   '<button id="rapidSearchHome" class="primaryButton quickFind">Search this paper</button>'+
   '<div class="paperStats"><div class="statPill"><strong>'+st.r+'</strong>rules</div>'+
   '<div class="statPill"><strong>'+st.d+'</strong>deadlines</div>'+
   '<div class="statPill"><strong>'+st.t+'</strong>traps</div>'+
   '<div class="statPill"><strong>'+st.q+'</strong>question records</div></div>'+
   '<h2 class="sectionTitle">Jump to a subject</h2><div class="subjectGrid">'+cards+'</div></div>');
  $('#rapidSearchHome').onclick=()=>window.SILEFIND.render();
 }
 $$('.subjectCard[data-subject]').forEach(b=>b.onclick=()=>{
   subject=b.dataset.subject;activeTab='overview';referenceCategory='RULE';
   renderSubjects();updateContext();renderSubjectDashboard();document.body.classList.remove('navOpen');
 });
}
function renderSubjectDashboard(){
 const s=currentSubject();if(!s)return renderPaperDashboard();
 const st=subjectStats(s);
 const rapid=mode==='rapid';
 const tabs=rapid?
 [['overview','Essentials'],['rules','Rules'],['deadlines','Deadlines'],['procedures','Procedures'],['traps','Traps'],['questions','Question lookup'],['tools','Tools']]:
 [['overview','My study plan'],['learn','Lessons'],['questions','Practice'],['reference','Reference'],['tools','Tools']];
 if(s.code==='ICR')tabs.push(['schemeMaster','Scheme masterclass']);
 if(!tabs.some(t=>t[0]===activeTab))activeTab='overview';
 const tabHtml=tabs.map(t=>'<button data-tab="'+t[0]+'" class="'+(activeTab===t[0]?'active':'')+'" aria-current="'+(activeTab===t[0]?'page':'false')+'">'+t[1]+'</button>').join('');
 let body='';
 if(activeTab==='overview')body=rapid?renderRapidEssentials(s):renderLearningPlan(s);
 if(activeTab==='learn')body=renderLearnList(s);
 if(activeTab==='questions')body=renderQuestionList(s);
 if(activeTab==='reference')body=renderReferenceHub(s);
 if(activeTab==='rules')body=renderGenericList(s,'RULE',asList(s.rules));
 if(activeTab==='deadlines')body=renderGenericList(s,'DEADLINE',asList(s.deadlines));
 if(activeTab==='procedures')body=renderGenericList(s,'PROCEDURE',asList(s.procedures));
 if(activeTab==='traps')body=renderGenericList(s,'TRAP',asList(s.traps));
 if(activeTab==='tools')body=renderToolsContent(s);
 if(activeTab==='schemeMaster')body=renderSchemeMaster();
 setScreen('<div class="subjectHeader '+(rapid?'rapidSubject':'learningSubject')+'"><div class="subjectHeaderTop"><div>'+
  '<div class="eyebrow">Paper '+paper+' / '+(rapid?'Fast reference':'Beginner study')+'</div>'+
  '<h1 class="pageTitle">'+esc(s.subject)+'</h1><p class="pageLead">'+
  (rapid?'Find a verified rule or procedure quickly; citations and answer provenance remain visible.':
   'One topic at a time: understand the idea, see the example, check yourself and practise.')+
  '</p></div><div class="subjectStats"><div class="statPill"><strong>'+(rapid?st.r:st.l)+'</strong>'+(rapid?'rules':'lessons')+'</div>'+
  '<div class="statPill"><strong>'+st.q+'</strong>questions</div></div></div>'+
  '<div class="tabBar" role="navigation" aria-label="'+(rapid?'Rapid reference':'Learning')+' sections">'+tabHtml+'</div></div>'+body);
 $$('.tabBar button').forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;renderSubjectDashboard()});
 $$('[data-nav-tab]').forEach(b=>b.onclick=()=>{activeTab=b.dataset.navTab;renderSubjectDashboard()});
 $$('[data-start-lesson]').forEach(b=>b.onclick=()=>openLesson(b.dataset.startLesson));
 $$('[data-ref-category]').forEach(b=>b.onclick=()=>{referenceCategory=b.dataset.refCategory;renderSubjectDashboard()});
 const rs=$('#subjectSearchNow');if(rs)rs.onclick=()=>window.SILEFIND.findSubjectQuestions();
 bindRows();
}

function renderRapidEssentials(s){
 return '<div class="modeIntro quickMode"><button class="primaryButton" id="subjectSearchNow">Find a question by keyword</button>'+
 '<p>Type a few words from the question or an answer choice.</p></div>'+renderSubjectOverview(s);
}
function renderLearningPlan(s){
 const topics=asList(s.topics),done=topics.filter(t=>studyProgress.topics?.[t.id]?.state==='understood'),
 weak=topics.filter(t=>studyProgress.topics?.[t.id]?.state==='needs-review'),
 next=weak[0]||topics.find(t=>studyProgress.topics?.[t.id]?.state!=='understood')||topics[0];
 const count=topics.length,percent=count?Math.round(100*done.length/count):0;
 return '<div class="modeIntro learnMode"><div class="eyebrow">Learn · start from zero</div>'+
 '<h2>Understand → Example → Check yourself → Practise</h2>'+
 '<p>You do not need prior knowledge. Each topic starts with everyday English before introducing legal terms, rules and exam questions.</p>'+
 '<div class="studyProgressTop"><strong>'+done.length+'/'+count+' topics understood</strong>'+
 '<div class="progressTrack" role="progressbar" aria-valuemin="0" aria-valuemax="'+count+'" aria-valuenow="'+done.length+'"><span style="width:'+percent+'%"></span></div>'+
 (weak.length?'<span class="reviewCount">'+weak.length+' topics marked for revision</span>':'')+'</div>'+
 (next?'<div class="nextLesson"><div class="eyebrow">'+(weak.length?'Review this topic':'Start or continue here')+'</div>'+
 '<h3>'+esc(next.name||next.id)+'</h3><p>'+esc(s.teach?.topics?.[next.id]?.big_picture||'Open this topic to start learning from the beginning.')+'</p>'+
 '<button class="primaryButton" data-start-lesson="'+esc(next.id)+'">Start lesson</button></div>':'<p>No lessons in this subject.</p>')+
 '</div><div class="learningShortcuts"><button data-nav-tab="learn" class="learnShortcut"><strong>Study all lessons</strong><small>Plain-English lessons with examples</small></button>'+
 '<button data-nav-tab="questions" class="learnShortcut"><strong>Practice questions</strong><small>Choose an answer, then learn from the explanation</small></button>'+
 '<button data-nav-tab="reference" class="learnShortcut"><strong>Look up the law</strong><small>Rules, deadlines, procedures and traps</small></button></div>';
}
function renderReferenceHub(s){
 const types=[['RULE','Rules',s.rules],['DEADLINE','Deadlines',s.deadlines],['PROCEDURE','Procedures',s.procedures],['TRAP','Exam traps',s.traps]];
 const current=types.find(x=>x[0]===referenceCategory)||types[0];
 return '<div class="listHeader"><div><div class="eyebrow">Learn · Supporting reference</div><h2>Explore the source material</h2></div></div>'+
 '<p class="pageLead">Read the lesson first if the legal terminology is unfamiliar. Use this library to verify specific rules and exceptions.</p>'+
 '<div class="referenceFilters">'+types.map(([key,label,list])=>'<button data-ref-category="'+key+'" class="'+(current[0]===key?'active':'')+'">'+label+' ('+asList(list).length+')</button>').join('')+'</div>'+
 renderGenericList(s,current[0],asList(current[2]));
}

function renderSubjectOverview(s){
  const last=asList(s.lastminute);
  const rules=asList(s.rules).filter(x=>x.priority==='P1').slice(0,4);
  const deadlines=asList(s.deadlines).slice(0,4);
  const traps=asList(s.traps).slice(0,4);
  const memory=last.map((entry,i)=>{
   const title=topicMeta(s,entry.topic)?.name||entry.title||entry.topic||"Revision notes";
   const points=asList(entry.points);
   return '<details class="memoryCard"'+(i===0?' open':'')+'><summary>'+esc(title)+
    '<span class="sourceMeta"> '+points.length+' '+(points.length===1?'point':'points')+'</span></summary><div style="display:grid;gap:12px;margin-top:14px">'+
    points.map((point,j)=>memoryPoint(point,j)).join('')+'</div>'+
    (entry.source?'<p class="sourceMeta">'+esc(entry.source)+'</p>':'')+'</details>';
  }).join('');
  const ruleList=rules.length?rules.map(x=>'<li>'+esc(x.title||x.rule)+'</li>').join(''):'<li>No P1 rules flagged in this subject.</li>';
  const deadlineList=deadlines.length?deadlines.map(x=>'<li><strong>'+esc(x.deadline||'Deadline')+':</strong> '+esc(x.action||x.title||'')+'</li>').join(''):'<li>No deadline entries.</li>';
  const trapList=traps.length?traps.map(x=>'<li>'+esc(x.trap||x.title||'')+'</li>').join(''):'<li>No trap entries.</li>';
  return '<h2 class="sectionTitle">Exam essentials</h2><section class="essentialBlock memorySection"><h3>Last-minute memory</h3><div class="memoryGrid" style="grid-template-columns:minmax(0,1fr)">'+(memory||'<p>See the Rules, Deadlines and Traps tabs.</p>')+'</div></section><div class="essentialsGrid"><section class="essentialBlock"><h3>Priority rules</h3><ul>'+ruleList+'</ul></section><section class="essentialBlock"><h3>Deadlines</h3><ul>'+deadlineList+'</ul></section><section class="essentialBlock"><h3>Common traps</h3><ul>'+trapList+'</ul></section></div>';
}

function renderLearnList(s){
 const metas=asList(s.topics),teach=s.teach&&s.teach.topics?s.teach.topics:{};
 const done=metas.filter(x=>studyProgress.topics[x.id]?.state==="understood").length;
 let cards=metas.map(meta=>{
  const lesson=teach[meta.id]||{},v=studyProgress.topics[meta.id],summary=lesson.big_picture||meta.common_term||"";
  const state=v?.state==="understood"?"✓ Can explain":v?.state==="needs-review"?"↻ Needs revision":"Not studied";
  return '<button class="lessonCard" data-topic="'+esc(meta.id)+'"><div class="lessonPriority">'+esc(meta.priority||"")+'</div>'+
  '<div class="lessonTitle">'+esc(meta.name||meta.id)+'</div><div class="lessonSummary">'+esc(summary).slice(0,240)+'</div>'+
  '<div class="lessonMeta">'+esc(state)+' · '+esc(meta.cs_emphasis||"")+'</div></button>';
 }).join("");
 return '<div class="listHeader"><div><div class="eyebrow">Start from zero · lessons and practice</div><h2>Learn the subject</h2></div>'+
 '<div class="listCount">'+done+' of '+metas.length+' marked understood</div></div>'+
 '<p class="pageLead">Choose one lesson. Learn the idea first, then the words, legal rule, example, exam trap and self-check. No previous knowledge is assumed.</p>'+
 '<div class="learnGrid">'+cards+'</div>';
}
function answerClassification(q){
  const status=String(q.answer_status||'').toUpperCase();let out='';
  if(status==='OFFICIAL')out+='<span class="badge official">OFFICIAL SILE ANSWER</span>';
  else if(status==='DERIVED')out+='<span class="badge derived">DERIVED - NOT OFFICIAL</span>';
  else if(status==='PRACTICE')out+='<span class="badge neutral">ORIGINAL PRACTICE KEY</span>';
  else if(status==='EXCLUDED')out+='<span class="badge unresolved">EXCLUDED</span>';
  else if(status.includes('UNRESOLVED'))out+='<span class="badge unresolved">UNRESOLVED - NOT SCORED</span>';
  return out;
}
function answerProvenance(q){
  let out='';
  if(String(q.answer_basis||'').includes('SOURCE CONFLICT')||String(q.notes||'').includes('SOURCE CONFLICT'))out+='<span class="badge conflict">SOURCE CONFLICT</span>';
  if(q.confidence)out+='<span class="badge neutral">Confidence: '+esc(q.confidence)+'</span>';
  return out;
}

function provenanceBadges(q){return answerClassification(q)+answerProvenance(q)}

function renderQuestionList(s){
  const qs=asList(s.questions);
  let rows=qs.map((q,i)=>'<button class="contentRow" data-kind="question" data-index="'+i+'"><div class="rowTop"><span class="rowType">QUESTION</span><span class="rowMeta">'+esc(q.sitting||q.category||'')+'</span></div><div class="rowTitle">'+esc((q.label||'Question')+(q.qno?' - Q'+q.qno:''))+'</div><div class="rowExcerpt">'+esc(q.stem||'').slice(0,260)+'</div><div class="provenanceStrip">'+provenanceBadges(q)+'</div></button>').join('');
  return '<div class="listHeader"><div><div class="eyebrow">Question bank</div><h2>Questions</h2></div><div class="listCount">'+qs.length+' questions</div></div><div class="contentList">'+rows+'</div>';
}

function renderGenericList(s,type,items){
 const label=type==='RULE'?'Rules':type==='DEADLINE'?'Deadlines':type==='PROCEDURE'?'Procedures':'Exam traps';
 const rows=items.map((x,i)=>{
   let title="",excerpt="";
   if(type==='RULE'){title=x.title||x.id||"Rule";excerpt=x.rule||""}
   if(type==='DEADLINE'){title=x.action||x.title||"Deadline";excerpt=[x.deadline,x.start,x.consequence].filter(Boolean).join(" · ")}
   if(type==='PROCEDURE'){title=x.title||"Procedure";excerpt=window.SILEUX.procedurePreview(x)}
   if(type==='TRAP'){title=x.trap||x.title||"Exam trap";excerpt=x.rule||x.spot||x.attractive||""}
   return '<button class="contentRow" data-kind="'+type.toLowerCase()+'" data-index="'+i+'">'+
     '<div class="rowTop"><span class="rowType">'+type+'</span><span class="rowMeta">'+esc(x.topic||"")+'</span></div>'+
     '<div class="rowTitle">'+esc(title)+'</div><div class="rowExcerpt">'+esc(excerpt).slice(0,320)+'</div></button>';
 }).join("");
 return '<div class="listHeader"><div><div class="eyebrow">'+esc(s.subject)+'</div><h2>'+label+'</h2></div>'+
  '<div class="listCount">'+items.length+' items</div></div><div class="contentList">'+rows+'</div>';
}
function bindRows(){
  $$('.lessonCard').forEach(b=>b.onclick=()=>openLesson(b.dataset.topic));
  $$('.contentRow').forEach(b=>b.onclick=()=>{const s=currentSubject();const i=Number(b.dataset.index);const kind=b.dataset.kind;if(kind==='question')openQuestion(asList(s.questions)[i]);if(kind==='rule')openRule(asList(s.rules)[i]);if(kind==='deadline')openDeadline(asList(s.deadlines)[i]);if(kind==='procedure')openProcedure(asList(s.procedures)[i]);if(kind==='trap')openTrap(asList(s.traps)[i])});
  if(window.SILETOOLS)window.SILETOOLS.bind();
}

function enterFocus(){previousView={subject,activeTab};document.body.classList.add('focusMode')}
function exitFocus(){document.body.classList.remove('focusMode');renderSubjects();updateContext();renderSubjectDashboard()}
function focusHeader(){return '<div class="focusHeader"><button id="backBtn" class="backButton"><- Back</button></div>'}
function bindBack(){$('#backBtn').onclick=exitFocus}
function listingLayout(value){
 const raw=String(value);
 // Only render structured comparisons when all required statements occur in the supplied text.
 if(!/Main\s*board/i.test(raw)||!/Catalist/i.test(raw)||!/S\$10m(?:illion)?\b/i.test(raw)||!/S\$150m(?:illion)?\b/i.test(raw)||!/S\$300m(?:illion)?\b/i.test(raw))return '';
 const split=raw.search(/\bCatalist\s*:/i);if(split<0)return '';
 const main=raw.slice(0,split),cat=raw.slice(split);
 const tests=main.match(/(?:Profits Criteria 1:\s*)?(pre-tax profit[^;|]+?3[- ](?:year|yr)[^;|.)]*)(?:[;|])/i);
 const second=main.match(/(?:Profits Criteria 2:\s*)?(profitable[^;|]+?S\$150m(?:illion)?)(?:[;|])/i);
 const third=main.match(/(?:Market Capitalisation Criteria:\s*)?((?:operating|op\.) revenue[^;|]+?S\$300m(?:illion)?)/i);
 if(!tests||!second||!third)return '';
 const card=(n,amount,label,body)=>'<div style="border:1px solid var(--line);border-radius:10px;padding:14px"><div style="font-size:.85em;font-weight:700">TEST '+n+' — '+esc(label)+'</div><div style="font-size:1.5em;font-weight:800;color:#216b50;margin:5px 0">'+esc(amount)+'</div><div>'+readableInline(body)+'</div></div>';
 const rows=[];
 if(/primary AND secondary listings/i.test(main)&&/primary listings only/i.test(cat))rows.push(['Listing type','Primary and secondary','Primary only']);
 if(/no minimum earnings|no earnings\/track record\/cap test/i.test(cat))rows.push(['Financial entry','One of the three tests','No minimum earnings']);
 if(/no minimum earnings, operational track record or capitalisation|no earnings\/track record\/cap test/i.test(cat)){rows.push(['Track record','Depends on test','No minimum']);rows.push(['Market capitalisation','Depends on test','No minimum']);}
 if(/sponsor/i.test(cat))rows.push(['Assessment','Financial admission tests','Sponsor-supervised']);
 const table=rows.length?'<h3>Key differences</h3><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;table-layout:fixed"><thead><tr>'+['Criteria','Mainboard','Catalist'].map(x=>'<th style="text-align:left;padding:9px;border-bottom:2px solid var(--line)">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((x,i)=>'<td style="vertical-align:top;padding:9px;border-bottom:1px solid var(--line);overflow-wrap:anywhere">'+(i===0?'<strong>'+esc(x)+'</strong>':esc(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'';
 return '<div style="display:grid;gap:12px">'+table+'<h3 style="margin:8px 0 0">Mainboard — meet ONE of these tests</h3>'+card(1,'S$10 million','Profit',tests[1])+card(2,'S$150 million','Profit and market capitalisation',second[1])+card(3,'S$300 million','Market capitalisation',third[1])+'<div style="border:1px solid var(--line);border-radius:10px;padding:14px"><h3 style="margin:0 0 8px">Catalist</h3>'+readableBody(cat.replace(/^Catalist\s*:\s*/i,''),'Catalist')+'</div><section class="readSection" style="margin:0"><h2>Complete original study rule</h2>'+readableBody(raw,'Original study text')+'</section></div>';
}
function structuredPointBody(body){
 const parts=readableParts(body).flatMap(p=>p.split(/(?<=\|)\s+|(?<=→)\s+/u));
 return '<div style="display:grid;gap:8px">'+parts.map((p,i)=>'<div style="display:flex;gap:10px;align-items:baseline;line-height:1.55"><span aria-hidden="true" style="font-weight:700;color:#24608a;flex:none">'+(body.includes('→')?i+1+'.':'•')+'</span><span style="min-width:0;overflow-wrap:anywhere">'+readableInline(p)+'</span></div>').join('')+'</div>';
}
function memoryPoint(point,index){
 const raw=String(point), match=raw.match(/^([^:\n]{2,65}):\s*(.+)$/s);
 const heading=match?match[1]:'Key point '+(index+1), body=match?match[2]:raw;
 const parts=readableParts(body).flatMap(p=>p.split(/(?<=\|)\s+|(?<=→)\s+/u));
 return '<section style="border:1px solid var(--line);border-left:4px solid #24608a;border-radius:8px;padding:14px;min-width:0"><h4 style="margin:0 0 9px;font-size:1.04em">'+esc(heading)+'</h4>'+
 (listingLayout(raw)||structuredPointBody(raw))+'</section>';
}
function readableParts(value){
 const text=String(value);
 // Split only at existing punctuation or line breaks; retain every word and qualifier.
 const parts=[];let start=0,depth=0;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='(')depth++;else if(c===')')depth=Math.max(0,depth-1);
  const rest=text.slice(i+1);
  const boundary=c==='\n'||(c===';'&&(depth===0||/^\s*(?:Profits Criteria|Market Capitalisation Criteria)/i.test(rest)))||(c==='.'&&depth===0&&/^\s+[A-Z]/.test(rest)&&!/\b(?:Mr|Mrs|Ms|Dr|No|Art|Reg|Ltd|Pte|Ch|Vol|Para|U|S|v|e\.g|i\.e)$/i.test(text.slice(start,i)));
  if(boundary){const part=text.slice(start,i+1).trim();if(part)parts.push(part);start=i+1;}
 }
 const tail=text.slice(start).trim();if(tail)parts.push(tail);return parts;
}
function readableInline(value){
 return esc(value).replace(/(?:S\$|\$)\s*\d[\d,.]*(?:\s*(?:million|billion|thousand|m|bn|k)\b)?|\b\d+(?:\s*[-–]\s*\d+)?[\s-]*(?:years?|months?|weeks?|days?|hours?|%)\b|\b(?:ANY ONE|ONE|ONLY|NO|MUST|AND|OR|NOT)\b/g,m=>'<strong>'+m+'</strong>');
}
function readableBody(content,title){
 const values=Array.isArray(content)?content:[content];
 if(/^(Source|Verification note|Related questions)$/i.test(title))return Array.isArray(content)?'<ul class="bulletList">'+values.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(content)+'</p>';
 const parts=values.flatMap(v=>readableParts(v));
 if(parts.length<2)return '<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+readableInline(parts[0]||'')+'</p>';
 return '<ul class="bulletList" style="padding-left:1.25em;margin:0;line-height:1.55">'+parts.map(p=>'<li style="margin:0 0 .65em;overflow-wrap:anywhere;white-space:pre-wrap">'+readableInline(p)+'</li>').join('')+'</ul>';
}
function section(title,content,cls){if(content==null||content===''||(Array.isArray(content)&&!content.length))return'';return '<section class="readSection '+(cls||'')+'"><h2>'+esc(title)+'</h2>'+readableBody(content,title)+'</section>'}

function questionDetails(label,body,id){
 return '<details open class="readSection questionDetails"'+(id?' id="'+id+'"':'')+'><summary>'+label+'</summary>'+
  (body||'<p>No source text recorded for this section.</p>')+'</details>';
}

function questionBar(q){
 const bar=$('#questionBar');
 bar.innerHTML='<button id="backBtn" class="backButton"><span aria-hidden="true">←</span> <span id="questionBackLabel">Back</span></button>'+
  '<div class="questionBarContext"><strong>'+esc(q.id)+'</strong><span>'+(mode==='rapid'?'Rapid':'Learn')+'</span></div>';
 bar.hidden=false;
 document.body.classList.add('questionMode');
}

function reasoningSection(value){
 if(typeof value!=='string'||!value.trim())return section('Recorded reasoning',value);
 // Split at labels from the record, including those that appear halfway through a line.
 const marker=/(?<=\s)(?=(?:Step\s+\d+\s*[-–—:.]|Statement\s+[IVXLCDM]+\s*[:.)–—]|Option\s+[A-D]\s*[:.)–—]|(?:\(?[ivxlcdmIVXLCDM]+[.)]?)\s+(?:TRUE|FALSE)\b|\d+\.\s+(?:Governing rule|Polarity check|Analysis|Application|Conclusion|Result)\b|Answer\s+[A-D](?=[\s.)]|$)|(?:Conclusion|Result|Policy)\s*:))/g;
 const label=/^(Step\s+\d+\s*[-–—:.]\s*[^.!?:]{1,45}[:.]|(?:Statement\s+[IVXLCDM]+|Option\s+[A-D])\s*[:.)–—]|\(?[ivxlcdm]+[.)]?\s+(?:TRUE|FALSE)\s*[.:]?|Answer\s+[A-D](?=[\s.)]|$)|(?:Conclusion|Result|Policy)\s*:)/i;
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'sentence'}):null;
 const blocks=value.split(/\r?\n/).flatMap(line=>line.split(marker)).map(line=>line.trim()).filter(Boolean);
 return '<section id="questionReasoning" class="readSection" tabindex="-1"><h2>Recorded reasoning</h2>'+
  blocks.map(block=>{
   const heading=block.match(label)?.[0]||'';
   const body=block.slice(heading.length);
   const sentences=segmenter&&body.length>310?Array.from(segmenter.segment(body),part=>part.segment):[body];
   const paragraphs=[];
   let paragraph='';
   for(const sentence of sentences){
    if(paragraph.length>=160&&paragraph.length+sentence.length>310){
     paragraphs.push(paragraph);
     paragraph='';
    }
    paragraph+=sentence;
   }
   paragraphs.push(paragraph);
   return paragraphs.map((part,index)=>'<p>'+(index===0&&heading?'<strong>'+esc(heading)+'</strong>':'')+esc(part)+'</p>').join('');
  }).join('')+'</section>';
}

// Structured tutor reader: authored A-J content only; legacy records retain their existing reader.
function evaluateSchemeVoting(n,a,v,b,waived=false){
 // Decimal values are converted to scaled integers to compare exact ratios without rounding errors.
 const count=x=>{const value=String(window.SILENUMBERS?.raw(x)??x).trim();return /^\d{1,12}$/.test(value)?BigInt(value):null;};
 const money=x=>{const m=String(window.SILENUMBERS?.raw(x)??x).trim().match(/^(\d{1,15})(?:\.(\d{1,8}))?$/);return m?BigInt(m[1]+(m[2]||'').padEnd(8,'0')):null;};
 const N=count(n),A=count(a),V=money(v),B=money(b);
 if([N,A,V,B].some(x=>x===null)||N<=0n||V<=0n||A>N||B>V||(A===0n&&B!==0n)||(A===N&&B!==V)||(B===V&&A!==N)||(B===0n&&A!==0n))return null;
 const percent=(x,y)=>Number(x*100000n/y)/1000;
 return {head:percent(A,N),value:percent(B,V),headPass:waived||A*2n>N,valuePass:B*4n>=V*3n,passed:(waived||A*2n>N)&&B*4n>=V*3n,waived};
}
function resetStudyInputs(root, outputs, update){
 const inputs=Array.from(root.querySelectorAll('input,select'));
 const first=inputs.find(input=>input.type!=='checkbox');
 const example=root.querySelector('[data-tool-example]');
 example.onclick=()=>{
  inputs.forEach(input=>{
   if(input.type==='checkbox')input.checked=input.defaultChecked;
   else if(input.tagName==='SELECT')input.selectedIndex=Array.from(input.options).findIndex(option=>option.defaultSelected);
   else input.value=input.hasAttribute?.('data-calculator-number')?window.SILENUMBERS?.format(input.defaultValue)??input.defaultValue:input.defaultValue;
  });
  update();
 };
 return ()=>{
  inputs.forEach(input=>{
   if(input.type==='checkbox')input.checked=false;
   else input.value='';
  });
  outputs.forEach(output=>output.textContent='');
  first?.focus({preventScroll:true});
 };
}
function schemeVotingHTML(){
 return '<div class="conceptCard" data-scheme-voting style="padding:1em;margin:1em 0"><h3>Scheme of arrangement voting calculator</h3><p>One class at a time. Enter only creditors present and voting and their admitted voting debt. Use the same currency unit for both debt fields.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.8em">'+
 [['n','Total creditors voting','10'],['a','Creditors voting in favour','6'],['v','Total voting debt ($m)','10'],['b','Supporting debt ($m)','7.8']].map(([key,label,value])=>'<label style="display:grid;gap:.3em">'+label+'<input data-calculator-number data-scheme-field="'+key+'" inputmode="'+(key==='n'||key==='a'?'numeric':'decimal')+'" type="text" value="'+value+'" style="font-size:1.1em;padding:.6em;width:100%;box-sizing:border-box"></label>').join('')+'</div>'+
 '<label style="display:block;margin:1em 0"><input type="checkbox" data-scheme-waive> Court has dispensed with majority-in-number requirement (assumes no substitute number condition)</label><div data-scheme-output role="status" aria-live="polite"></div><button type="button" data-scheme-reset class="secondaryButton">Reset</button> <button type="button" data-tool-example class="secondaryButton">Load worked example</button><p class="readerMeta">Section 210 ordinary voting tests only. Court sanction, lodgment, class constitution and any other requirements remain separate. Not for cram-down or a bespoke Court-ordered headcount.</p></div>';
}
function bindSchemeVoting(){
 document.querySelectorAll('[data-scheme-voting]').forEach(root=>{
  const field=k=>root.querySelector('[data-scheme-field="'+k+'"]');
  const waive=root.querySelector('[data-scheme-waive]'),output=root.querySelector('[data-scheme-output]');
  const update=()=>{const r=evaluateSchemeVoting(field('n').value,field('a').value,field('v').value,field('b').value,waive.checked);
   if(!r){output.innerHTML='<p style="color:#b91c1c"><strong>Invalid or inconsistent voting figures.</strong> Enter whole creditor counts, positive total debt, supporting amounts within totals and consistent positive voting claims (up to eight decimal places).</p>';return;}
   const card=(title,value,pass,status)=>'<div style="border:1px solid currentColor;border-radius:.5em;padding:.7em"><strong>'+title+'</strong><div style="font-size:1.6em;font-weight:700">'+value.toFixed(3).replace(/\.?0+$/,'')+'%</div><p style="margin:0;color:'+(pass?'#15803d':'#b91c1c')+'">'+status+'</p></div>';
   output.innerHTML='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.6em">'+card('Majority in number',r.head,r.headPass,r.waived?'Dispensed with':r.headPass?'Satisfied':'Not satisfied')+card('Majority in value',r.value,r.valuePass,r.valuePass?'Satisfied':'Not satisfied')+'</div><p style="font-weight:700;color:'+(r.passed?'#15803d':'#b91c1c')+'">'+(r.passed?'✓ Voting requirements satisfied':'✗ Voting requirements not satisfied')+'</p><p class="readerMeta">Thresholds evaluated using exact ratios, not rounded displayed percentages.</p>';
  };
  root.addEventListener('input',update);root.addEventListener('change',update);
  root.querySelector('[data-scheme-reset]').onclick=resetStudyInputs(root,[output],update);update();
 });
}


const SCHEME_EXAMPLES={abstention19:[['8','2','2','6.9','1.1','2']],abstention20:[['5','5','4','7.5','2.5','3']],multi21:[['4','2','1','8','2','1'],['8','2','2','5.4','2.6','2'],['3','3','0','4.5','0.5','0']],multi22:[['6','2','2','9','3','4'],['4','6','3','8','2','2'],['7','1','2','5.6','2.4','1']],cram:[['8','2','0','9','1','0'],['6','2','0','5','3','0']]};
function evaluateSchemeClass(r,waived=false){
 const count=x=>{const value=String(window.SILENUMBERS?.raw(x)??x).trim();return /^\d{1,12}$/.test(value)?BigInt(value):null;};
 const money=x=>{const m=String(window.SILENUMBERS?.raw(x)??x).trim().match(/^(\d{1,15})(?:\.(\d{1,8}))?$/);return m?BigInt(m[1]+(m[2]||'').padEnd(8,'0')):null;};
 if(!Array.isArray(r)||r.length!==6)return null;
 const [y,n,a,yv,nv,av]=r.map((x,i)=>i<3?count(x):money(x));
 if([y,n,a,yv,nv,av].some(x=>x===null)||y+n===0n||yv+nv===0n||(y===0n)!==(yv===0n)||(n===0n)!==(nv===0n)||(a===0n)!==(av===0n))return null;
 const pct=(x,z)=>Number(x*100000n/z)/1000;
 const headPass=waived||y>n,valuePass=yv>=3n*nv;
 return {head:pct(y,y+n),value:pct(yv,yv+nv),headPass,valuePass,passed:headPass&&valuePass,waived,y,n,a,yv,nv,av};
}
function schemeClassHTML(kind){
 const examples=SCHEME_EXAMPLES[kind];if(!examples)return '';
 return '<div class="conceptCard" data-scheme-class-tool="'+kind+'"><h3>'+(kind==='cram'?'Cram-down preliminary voting calculator':examples.length>1?'Multi-class voting calculator':'Voting calculator — abstentions')+'</h3><p>Use admitted voting debt in millions. Abstentions are automatically excluded.</p>'+examples.map((r,i)=>'<section data-scheme-class="'+i+'" style="border:1px solid currentColor;border-radius:8px;padding:12px;margin:12px 0"><h4>Class '+String.fromCharCode(65+i)+'</h4><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px"><strong>Position</strong><strong>Creditors</strong><strong>Debt ($m)</strong>'+['In favour','Against','Abstained'].map((l,j)=>'<span>'+l+'</span>'+[j,j+3].map(k=>'<input aria-label="'+l+' '+(k<3?'count':'debt')+'" data-calculator-number data-scheme-cell="'+k+'" inputmode="'+(k<3?'numeric':'decimal')+'" type="text" value="'+r[k]+'" style="width:100%;min-width:0;padding:8px;box-sizing:border-box">').join('')).join('')+'</div>'+(kind==='cram'?'':'<label style="display:block;margin:12px 0"><input type="checkbox" data-class-waive '+(kind==='multi22'&&i===1?'checked':'')+'> Court fully dispenses with headcount (no substitute condition)</label>')+'<div data-class-result aria-live="polite"></div></section>').join('')+'<div data-class-overall role="status"></div><button type="button" data-class-reset class="secondaryButton">Reset</button> <button type="button" data-tool-example class="secondaryButton">Load worked example</button><p>Exact ratios determine outcomes. Displayed percentages truncated to three decimals. Voting results do not establish sanction, fairness or legal effectiveness.</p></div>';
}
function bindSchemeClasses(){
 document.querySelectorAll('[data-scheme-class-tool]').forEach(root=>{
 if(root.dataset.bound)return;root.dataset.bound='1';const kind=root.dataset.schemeClassTool,groups=Array.from(root.querySelectorAll('[data-scheme-class]'));
 const field=(g,k)=>g.querySelector('[data-scheme-cell="'+k+'"]');const pct=x=>x.toFixed(3).replace(/\.?0+$/,'')+'%';const debt=x=>{const t=x.toString().padStart(9,'0');const f=t.slice(-8).replace(/0+$/,'');return t.slice(0,-8)+(f?'.'+f:'');};const status=(ok,t)=>'<strong style="color:'+(ok?'#15803d':'#b91c1c')+'">'+t+'</strong>';
 const update=()=>{const rs=groups.map(g=>{const r=evaluateSchemeClass(Array.from({length:6},(_,k)=>field(g,k).value),!!g.querySelector('[data-class-waive]')?.checked);g.querySelector('[data-class-result]').innerHTML=r?'<p>Voting creditors: '+String(r.y+r.n)+'; voting debt: $'+debt(r.yv+r.nv)+'m; excluded abstainers: '+String(r.a)+' / $'+debt(r.av)+'m'+'</p><p>Number: '+pct(r.head)+' — '+status(r.headPass,r.waived?'Dispensed with':r.headPass?'Pass':'Fail')+' · Value: '+pct(r.value)+' — '+status(r.valuePass,r.valuePass?'Pass':'Fail')+'</p><p>'+status(r.passed,r.passed?'Class passes':'Class fails')+'</p>':'<p>Invalid or inconsistent voting figures.</p>';return r;});
 const out=root.querySelector('[data-class-overall]');if(rs.some(r=>!r)){out.textContent='Correct invalid inputs.';return;}const passed=rs.filter(r=>r.passed).length;out.innerHTML='<p>'+passed+'/'+rs.length+' classes pass. '+status(passed===rs.length,passed===rs.length?'Ordinary voting requirements satisfied':'Ordinary voting requirements not satisfied')+'</p>';
 if(kind==='cram'){const t=rs.reduce((s,r)=>({y:s.y+r.y,n:s.n+r.n,yv:s.yv+r.yv,nv:s.nv+r.nv}),{y:0n,n:0n,yv:0n,nv:0n});const p=(x,z)=>pct(Number(x*100000n/z)/1000);const ok=passed>0&&passed<rs.length&&t.y>t.n&&t.yv>=3n*t.nv;out.innerHTML+='<p>Aggregate number: '+p(t.y,t.y+t.n)+'; aggregate value: '+p(t.yv,t.yv+t.nv)+'</p><p>'+status(ok,ok?'Preliminary s 70 voting conditions met':'Preliminary s 70 voting conditions not met')+'</p><p>Additional statutory requirements, including fairness and Court approval, must be assessed separately. Assumes no headcount dispensation.</p>';}
 };root.addEventListener('input',update);root.addEventListener('change',update);root.querySelector('[data-class-reset]').onclick=resetStudyInputs(root,Array.from(root.querySelectorAll('[data-class-result],[data-class-overall]')),update);update();
 });
}
function schemeStagesHTML(){return '<div class="conceptCard" data-scheme-stages><h3>Vote, Court, Lodge simulator</h3><label>Number support (%) <input data-stage-number type="number" min="0" max="100" step="1" value="40"></label><label>Value support (%) <input data-stage-value type="number" min="0" max="100" step="1" value="80"></label><label><input data-stage-waive type="checkbox" checked> Full headcount dispensation</label><label><input data-stage-court type="checkbox"> Court sanctions</label><label><input data-stage-lodge type="checkbox"> Order lodged</label><p data-stage-result role="status"></p><button data-stage-reset type="button" class="secondaryButton">Reset</button> <button type="button" data-tool-example class="secondaryButton">Load worked example</button><p>Simplified ordinary single-class illustration, assuming all other conditions are met.</p></div>';}
function bindSchemeStages(){document.querySelectorAll('[data-scheme-stages]').forEach(root=>{if(root.dataset.bound)return;root.dataset.bound='1';const f=k=>root.querySelector('[data-stage-'+k+']');const update=()=>{const n=Number(f('number').value),v=Number(f('value').value);const valid=f('number').value!==''&&f('value').value!==''&&Number.isFinite(n)&&Number.isFinite(v)&&n>=0&&n<=100&&v>=0&&v<=100;const pass=valid&&(f('waive').checked||n>50)&&v>=75;if(!pass)f('court').checked=false;f('court').disabled=!pass;if(!f('court').checked)f('lodge').checked=false;f('lodge').disabled=!pass||!f('court').checked;f('result').textContent=!valid?'Invalid percentages':!pass?'Voting stage fails':!f('court').checked?'Voting passes — awaiting Court sanction':!f('lodge').checked?'Court sanction obtained — awaiting lodgment':'Voting, sanction and lodgment stages completed';};root.addEventListener('input',update);root.addEventListener('change',update);const reset=resetStudyInputs(root,[f('result')],update);f('reset').onclick=()=>{reset();f('court').disabled=true;f('lodge').disabled=true;};update();});}

const SCHEME_MASTER=[["What is a scheme?","CA s 210",["A scheme changes legal rights through a statutory compromise or arrangement. It can be used by solvent or distressed companies, including arrangements with creditors, members or holders of units of shares. A properly effective creditor scheme can bind dissenters in the affected classes.","ABC owes $10m and has $4m of assets. A proposal to repay $6m over five years may offer better recovery than liquidation, assuming equal priorities and ignoring costs. Recovery is not guaranteed."],{"headers":["Existing debt","Possible restructuring"],"rows":[["$10m due","$6m over five years"],["Interest","Reduction"],["Debt","Debt-to-equity swap"],["Original terms","Instalments or extensions"]]}],["Statutory framework","CA ss 210–211; IRDA Part 5",["CA s 210 governs convening, votes, sanction and binding effect; s 211 governs explanatory statements. IRDA Part 5 applies to creditor schemes and supplements the ordinary framework."],{"headers":["Provision","Purpose"],"rows":[["CA 210(1)–(2)","Convening"],["CA 210(3AA), (3AB)","Binding effect, voting, sanction"],["CA 210(4)–(5)","Conditions and lodgment"],["CA 210(10)","Restraint of proceedings"],["CA 211","Disclosure"],["IRDA 63–66","Scope, moratoria, disposition"],["IRDA 67–69","Rescue financing, proofs, re-vote"],["IRDA 70–72","Cram-down, pre-pack, review"]]}],["Whole process","UT Singapore Services [2025] SGCA 17; TT International [2012] 2 SLR 213",["Three principal court-supervised stages: convening, voting, sanction. Lodgment follows sanction. Moratorium and rescue funding are optional, not mandatory steps."],{"flow":["Assess finances and negotiate proposal","Consider moratorium and rescue financing","Apply for convening order","Constitute classes and disclose terms; adjudicate voting claims","Vote independently by class","If ordinary approval fails: renegotiate, re-vote or consider s 70","Seek Court sanction","Lodge order","Implement effective scheme"]}],["Prepare the proposal","CA s 210",["Identify creditors, cash flows, proposed terms, likely alternative recovery and funding. Existing management ordinarily stays in control, unlike judicial management. A scheme can modify terms rather than simply write off debt."],{"headers":["Question","Example"],"rows":[["What can creditors recover?","Compare realistic scheme and liquidation outcomes"],["When is payment due?","Five-year repayment"],["How financed?","Operational cash flow or rescue financing"]]}],["Moratorium protection","CA s 210(10); IRDA ss 64–66",["Temporary protection is not forgiveness. CA s 210(10) restrains further proceedings by Court order; IRDA s 64 provides broader specified restraints, subject to statutory conditions and exceptions. It may restrict winding-up, proceedings, receivership, security enforcement and repossession.","The s 64 automatic period, where applicable, ends at the earlier of 30 days after application or Court decision. A decision on day 12 ends automatic protection then; a later Court order may provide additional protection. Seek extension of an existing order before expiry. Related-company protection under s 65 requires its own conditions and order; it does not automatically spread across a group. Section 66 addresses disposition restrictions."],{"flow":["Eligible application","Automatic protection where statutory conditions met","Earlier of Court decision or day 30","Separate Court order may continue protection"]}],["Rescue financing","IRDA s 67",["A new lender may be reluctant to finance a distressed company. The Court can grant qualifying financing priority or security, including in appropriate circumstances affecting existing secured interests, subject to statutory safeguards. Not every lender automatically receives super priority."],{"flow":["New lender provides qualifying rescue finance","Company seeks specified Court protection","Court assesses statutory conditions","Priority or security granted if ordered"]}],["Convening stage","CA s 210(1)–(2)",["First application seeks permission to summon meetings, not sanction. In a winding up the liquidator may apply; otherwise the company or eligible creditor/member/holder of units may apply. Court directs meeting arrangements and class issues."],{"headers":["Convening","Sanction"],"rows":[["Permission to hold meeting","Approval of proposed arrangement"],["Before vote","After vote in ordinary route"]]}],["Creditor classification","UT Singapore Services Pte Ltd v Goh Thien Phong [2025] SGCA 17",["Compare legal rights before and under the proposed scheme: are they sufficiently similar to consult together? Different amounts or commercial interests alone do not establish separate classes. Secured, unsecured and subordinated rights may differ materially; classification depends on facts. Wrong classification can affect jurisdiction to sanction."],{"headers":["Example","Approach"],"rows":[["Two suppliers, different debt amounts","Not automatically separate"],["Secured vs unsecured","Examine enforcement and scheme rights"],["Different treatment","Consider whether rights prevent meaningful consultation"]]}],["Disclosure and proofs of debt","CA s 211; IRDA s 68",["Send the required explanatory statement with the meeting notice, describing effects and material director interests, including relevant differential effects. Give creditors enough information to assess terms and alternatives. Proofs of debt establish claims for voting; adjudication can differ from the claimed amount."],{"flow":["Claim $1m","Submit proof and supporting documents","Chair adjudicates voting entitlement","Example: $800,000 admitted for voting"]}],["Voting and abstentions","CA s 210(3AB)(a)–(b)",["Number: yes divided by yes plus no, more than 50% unless Court orders otherwise. Value: supporting admitted voting debt divided by total admitted voting debt, at least 75%. Count those actually voting in person or by proxy, excluding abstentions. Exact 50% fails; exact 75% passes."],{"headers":["Number","Value","Ordinary result"],"rows":[["Pass","Pass","Pass"],["Pass","Fail","Fail"],["Fail","Pass","Fail"],["Fail","Fail","Fail"]]},{"calculator":"abstention19"}],["Court dispensation","CA s 210(3AB)(a)",["Court may order otherwise as to headcount; read the precise order. Full dispensation without a substitute requirement: 40% number, 80% value passes applicable voting tests; 90% number, 70% value fails. Dispensation applies to the specified class, not all classes automatically."],{"calculator":"multi22"}],["Court sanction","CA s 210(3AB)(c), (4)",["Passing the vote does not compel sanction. Court examines statutory compliance, class constitution, representation, disclosure and fairness; it can impose just alterations or conditions. Example: a secret side payment may undermine fairness despite overwhelming support."],{"flow":["Voting thresholds passed","Court independently examines scheme","Sanction (possibly with conditions) or refusal"]}],["Lodgment and effectiveness","CA s 210(5)",["Vote on 1 December, sanction on 5 December, lodge on 8 December: the order has no effect until lodged. Once lodged it takes effect from lodgment or an earlier date specified in the order. VCL: Vote, Court, Lodge."],{"calculator":"stages"}],["Failed classes and cross-class cram-down","IRDA ss 69–70",["If a relevant class fails, ordinary approval fails. Consider renegotiation, Court-ordered re-vote (s 69), or a separate s 70 application. Section 69 permits Court directions on classes, admitted debts and vote weight. Section 70 requires two or more classes, at least one supporting and at least one dissenting class, aggregate majority in number and at least 75% in voting value, no unfair discrimination, and fair-and-equitable treatment of dissenting classes; Court approval is essential. Fairness includes the most likely alternative recovery and statutory priority safeguards. A creditor applicant requires Court permission.","Example: A supports 8/10 and $9m/$10m; B supports 6/8 and $5m/$8m. B fails ordinary value. Aggregate 14/18 in number and value = 77.78%, so preliminary voting conditions are met, not automatic sanction."],{"calculator":"cram"}],["Pre-packaged scheme","IRDA s 71; Re DSG Asia Holdings [2021] SGHC 209",["The Court may sanction without an ordinary creditors' meeting if statutory requirements are satisfied, including evidence that the applicable majorities would have approved and required disclosure and notices. Pre-packaged does not mean pre-approved."],{"flow":["Negotiate proposal","Give statutory disclosures and notices","Demonstrate notional voting approval","Apply for Court sanction","Lodge order"]}],["Implementation and review","IRDA s 72",["Implement repayment, share issuance or other terms; a scheme manager may be appointed under the scheme. Court may review relevant acts, omissions or decisions and clarify terms on appropriate application. Approval does not guarantee successful business rescue."]],["Compare restructuring mechanisms","CA s 210; IRDA",["Scheme, judicial management and liquidation serve different purposes and can overlap. A judicial manager may pursue a scheme."],{"headers":["Feature","Scheme","JM","Liquidation"],"rows":[["Purpose","Restructure rights","Statutory rescue or realisation","Wind up and distribute"],["Control","Ordinary management","Judicial manager","Liquidator"],["Voting","Scheme thresholds","Separate proposal framework","No equivalent scheme vote"],["Survival","Possible","Possible","Ordinarily dissolution"]]}],["Examiner traps","High-yield checklist",["Check each misconception before marking it mastered."],{"checks":["Insolvency compulsory? No.","Proposal itself gives automatic protection? No.","Automatic moratorium always 30 days? No; earlier decision.","Group companies automatically protected? No.","Classification based solely on debt amount? No; legal rights.","All attending creditors count? No; actual votes.","50% headcount passes? No.","75% value fails? No.","Either test sufficient? No.","Headcount waiver removes value? No.","Aggregate classes in ordinary route? No.","Aggregate thresholds guarantee cram-down? No.","Vote automatically effective? No.","Sanction alone sufficient? No; lodge.","Pre-pack needs no support? No.","Rescue priority automatic? No."]}],["Exam decision tree","Ordinary, cram-down or pre-pack?",["First identify the legal mechanism. Never use aggregate voting percentages as the ordinary class approval test."],{"flow":["Identify mechanism: CA 210 / IRDA 70 / IRDA 71","Identify relevant classes","Check precise Court order on headcount","Exclude abstentions and use admitted voting debts","Compute number and value separately","Assess each class","If dissent: consider s 70 only if invoked","Check sanction","Check lodgment"]}],["One-minute memory card","Final rapid reference",["NUMBER >50%; VALUE ≥75%; PRESENT AND VOTING; EVERY CLASS BOTH APPLICABLE TESTS; WAIVE NUMBER NOT VALUE; RIGHTS NOT MERELY INTERESTS; VCL = Vote, Court, Lodge.","Automatic moratorium: up to 30 days, subject to conditions. CA 210 ordinary scheme, CA 211 disclosure, IRDA 64–65 protection, 67 rescue finance, 68 proofs, 69 re-vote, 70 cram-down, 71 pre-pack, 72 review. Prioritise conceptual voting and effectiveness, then abstentions, classes, moratoria and alternatives."]]];

function schemeMasterBody(x){
 if(typeof x==='string')return '<p>'+esc(x)+'</p>';
 if(x.headers)return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>'+x.headers.map(h=>'<th style="padding:8px;text-align:left;border-bottom:1px solid currentColor">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+x.rows.map(r=>'<tr>'+r.map(v=>'<td style="padding:8px;vertical-align:top;border-bottom:1px solid #999">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 if(x.flow)return '<div role="group" aria-label="Process diagram">'+x.flow.map((v,i)=>(i?'<div style="text-align:center">↓</div>':'')+'<div style="border:1px solid currentColor;border-radius:8px;padding:12px;text-align:center">'+esc(v)+'</div>').join('')+'</div>';
 if(x.calculator==='stages')return schemeStagesHTML();
 if(x.calculator)return schemeClassHTML(x.calculator);
 if(x.checks)return x.checks.map((v,i)=>'<label style="display:block;padding:8px"><input type="checkbox" data-master-check="'+i+'"> '+esc(v)+'</label>').join('')+'<p data-master-count aria-live="polite">0 / '+x.checks.length+' reviewed</p>';
 return '';
}
function renderSchemeMaster(){
 const body=SCHEME_MASTER.map((ch,i)=>'<details class="conceptCard" '+(i===0?'open':'')+'><summary style="font-size:1.15em;font-weight:bold;padding:12px">'+(i+1)+'. '+esc(ch[0])+'</summary><div style="padding:12px"><p class="readerMeta">'+esc(ch[1])+'</p>'+ch.slice(2).flat().map(schemeMasterBody).join('')+'</div></details>').join('');
 return '<h2>Schemes of arrangement — complete masterclass</h2><p>20 chapters, original revision material. Expand one chapter at a time. Statutory sources: Companies Act 1967 ss 210–211; IRDA 2018 Part 5. Revision summary; statutory text and SILE prescribed legislative cut-off should be checked against permitted materials. Use only permitted exam materials.</p><p><button type="button" data-master-expand>Expand all</button> <button type="button" data-master-collapse>Collapse all</button></p><div data-master-chapters>'+body+'</div><p>Official sources (internet needed only to open links): <a href="https://sso.agc.gov.sg/Act/CoA1967?ProvIds=P17-">Companies Act</a> · <a href="https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=P15-">IRDA</a> · UT Singapore Services [2025] SGCA 17.</p>';
}
function bindSchemeMaster(){const root=document.querySelector('[data-master-chapters]');if(!root)return;const boxes=Array.from(root.querySelectorAll('[data-master-check]'));let saved=[];try{saved=JSON.parse(localStorage.getItem('sile_scheme_master_checks')||'[]');}catch(e){}boxes.forEach(b=>b.checked=saved.includes(b.dataset.masterCheck));const update=()=>{const selected=boxes.filter(b=>b.checked).map(b=>b.dataset.masterCheck);const out=root.querySelector('[data-master-count]');if(out)out.textContent=selected.length+' / '+boxes.length+' reviewed';try{localStorage.setItem('sile_scheme_master_checks',JSON.stringify(selected));}catch(e){}};root.addEventListener('change',update);document.querySelector('[data-master-expand]').onclick=()=>root.querySelectorAll('details').forEach(d=>d.open=true);document.querySelector('[data-master-collapse]').onclick=()=>root.querySelectorAll('details').forEach(d=>d.open=false);update();}


/* Offline tutor calculators, revision v40. No network calls or external dependencies.
   Illustrative legal tests only; each output states assumptions. */
const TUTOR_CALC={
 lodgment:{title:'Scheme effective date',f:[['vote','Vote date','date','2026-12-01'],['court','Sanction date','date','2026-12-03'],['lodge','Lodgment date (blank if not lodged)','date','2026-12-06'],['earlier','Earlier date specified by Court (optional)','date','']],note:'CA s 210(5). Assumes valid votes, sanction and specified earlier date.'},
 moratorium:{title:'Automatic scheme moratorium',f:[['file','Current filing','date','2026-12-01'],['decision','Court decision (optional)','date',''],['previous','Earlier automatic benefit date (optional)','date',''],['qualify','All other s 64(8) requirements met','check',true]],note:'Illustrates s 64(8)–(9), not discretionary Court orders. Dates assume whole-day intervals; check precise statutory timing.'},
 admiralty:{title:'Action in rem gateway checker',f:[['claim','Qualifying s 3 claim','check',true],['liable','Relevant person liable in personam','check',true],['then','Required owner / charterer / possession / control at accrual','check',true],['ship','Vessel sought','select','offending',['offending','sister']],['owner','Relevant person beneficial owner of all shares at action','check',true],['demise','Relevant person demise charterer at action','check',false],['lien','Qualifying maritime lien on this ship','check',false]],note:'HCAJA s 4(3)–(4). Not an arrest authorisation; other gateways, procedure and timing may apply.'},
 admiraltyPriority:{title:'Admiralty priorities waterfall',f:[['sale','Sale proceeds','number',1500000],['cost','Arrest and sale costs','number',50000],['wage','Qualifying maritime wage liens','number',150000],['mortgage','Mortgage','number',1000000],['charter','Ordinary charter claim','number',500000],['supplies','Equal-ranked ordinary supplies claim','number',85000]],note:'Simplified ordinary priority order for the stated classes. Actual priorities, costs and competing liens can differ.'},
 demand:{title:'Statutory demand threshold and period',f:[['regime','Regime','select','personal',['personal','corporate']],['debt','Debt presently due (S$)','number',15000],['served','Valid service date','date','2026-11-10'],['asof','Assessment date','date','2026-12-07'],['complied','Demand complied with','check',false],['challenge','Application to set aside (personal)','check',false]],note:'IRDA ss 125(2)(a), 311–312. Assumes other prerequisites; does not determine filing deadline, dispute or final order.'},
 crossclaim:{title:'Genuine substantial cross-claim',f:[['debt','Undisputed petition debt','number',250000],['cross','Cross-claim amount','number',350000],['genuine','Cross-claim genuine and substantial','check',true]],note:'Metalform: Court discretion; no automatic set-off or mandatory dismissal.'},
 cashflow:{title:'Cash-flow insolvency illustration',f:[['cash','Cash','number',200000],['receipts','Realistically collectible receivables within period','number',300000],['realise','Other realisable assets','number',0],['fund','Net available new funding / operating cash','number',0],['immediate','Immediate debts','number',800000],['later','Other debts due within assessment period','number',1000000]],note:'Sun Electric: cash-flow test is sensitive to payment dates and funding. Aggregate shortfall is illustrative, not conclusive. Do not double count funds.'},
 windingStages:{title:'Winding-up stages and permission',f:[['stage','Current stage','select','application',['none','application','provisional liquidator','order']],['stay','Court restraint / stay already granted','check',false],['permission','Court permission obtained','check',false]],note:'IRDA ss 126,129,133. Simplified ordinary court winding up; other restrictions may apply.'},
 lookback:{title:'Antecedent transaction timing',f:[['ref','Relevant date under s 217','date','2026-12-01'],['type','Transaction category','select','connected preference',['undervalue','connected preference','unconnected preference']],['tx','Transaction date','date','2024-08-15'],['start','Qualifying moratorium start (optional)','date',''],['end','Qualifying moratorium end (optional)','date','']],note:'IRDA s 226(1),(5)–(6). Single qualifying moratorium overlap with ordinary period only; no substantive avoidance determination. Exact boundary/timing and multiple overlaps require separate review.'},
 bankruptcyJurisdiction:{title:'Individual bankruptcy jurisdiction',f:[['dom','Domiciled in Singapore','check',false],['property','Property in Singapore','check',false],['ordinary','Ordinarily resident in preceding year','check',true],['residence','Place of residence in preceding year','check',false],['business','Carried on business in preceding year','check',false]],note:'s 310(1) only; remaining bankruptcy conditions not assessed.'},
 bankruptRestrictions:{title:'Undischarged bankrupt restrictions',f:[['action','Activity','select','travel',['travel','ordinary litigation','personal injury / matrimonial','credit','trustee']],['amount','Credit amount (S$)','number',1000],['permission','Applicable prior permission / sanction obtained','check',false],['disclosed','Bankruptcy status disclosed to lender','check',false],['notice','Applicable advance notification complied with','check',false]],note:'IRDA ss 400–401,412. Assumes base statutory credit threshold and ordinary statutory exceptions. Verify notice rules and any higher prescribed threshold.'},
 drs:{title:'DRS preliminary screening',f:[['bank','Qualifying unsecured bank debt','number',80000],['card','Credit card debt','number',30000],['other','Other qualifying debt','number',20000],['file','Bankruptcy application filed','check',true],['income','Regular income / ability to repay','check',true],['history','Disqualifying history','check',false],['business','Disqualifying sole proprietor / partner status','check',false],['suitable','OA found suitable','check',false]],note:'Illustrative screening, not automatic entitlement. Aggregate relevant statutory debts; plan approval, statutory eligibility and suitability remain separate.'},
 recognition:{title:'Cross-border recognition and relief',f:[['foreign','Qualifying foreign proceeding','check',true],['requirements','Other recognition requirements met','check',true],['comi','COMI in proceeding jurisdiction','check',true],['est','Establishment there','check',true],['policy','Applicable public policy objection','check',false],['stage','Recognition stage','select','recognised',['pending','recognised']],['request','Representative requests relief','check',true],['need','Applicable necessity / urgency established','check',true],['protect','Creditors adequately protected','check',true]],note:'Third Schedule Arts 6,17,19–22,30. Pending relief is provisional, subject to statutory limits; coordination matters.'},
 connection:{title:'Foreign company substantial connection',f:[['comi','COMI in Singapore','check',false],['business','Business / place of business in Singapore','check',true],['registered','Registered foreign company','check',false],['assets','Substantial Singapore assets','check',false],['law','Relevant Singapore governing law','check',true],['court','Submission to Singapore jurisdiction','check',false]],note:'s 246(3) factors are indicative, not an arithmetic eligibility score. Court determines substantial connection.'},
 waterfall:{title:'Liquidation distribution waterfall',f:[['sale','Available unencumbered assets','number',100000],['cost','Liquidator expenses','number',20000],['applicant','Applicant costs','number',10000],['wage','Qualifying wages','number',30000],['a','Ordinary creditor A','number',80000],['b','Ordinary creditor B','number',120000]],note:'s 203 simplified categories. Assumes no other preferential or secured claims; amounts within statutory limits.'},
 setoff:{title:'Insolvency set-off',f:[['claim','Company owes individual creditor','number',240000],['debt','Individual owes company','number',90000],['separate','Separate company owes company','number',50000],['relative','Company owes relative','number',30000],['eligible','Qualifying personal dealings satisfy mutuality, timing and exclusions','check',true]],note:'s 219. Net proof only. [2026] SGCA 28 [147],[156]: commencement date generally filing; indexed amended CS1 differs. Check exam cut-off.'}
};
function tutorCalcFields(kind,qno){
 const spec=TUTOR_CALC[kind];if(!spec)return [];
 const f=spec.f.map(x=>x.slice());
 const seed=(key,value)=>{const row=f.find(x=>x[0]===key);if(row)row[3]=value;};
 if(kind==='demand'&&[39,40].includes(Number(qno))){seed('regime','corporate');seed('debt',Number(qno)===40?3000:15001);seed('served','2026-11-02');}
 if(kind==='lodgment'&&Number(qno)===25){seed('vote','2026-12-03');seed('court','2026-12-06');seed('lodge','2026-12-07');seed('earlier','2026-12-02');}
 if(kind==='moratorium'&&Number(qno)===27)seed('previous','2026-03-15');
 if(kind==='lookback'){
 const cases={45:['2026-06-01','connected preference','2024-05-01','2026-01-01','2026-03-01'],46:['2026-12-01','connected preference','2024-08-15','2026-06-01','2026-09-01'],47:['2026-12-01','undervalue','2024-01-15','',''],48:['2026-12-01','connected preference','2025-06-15','',''],49:['2026-10-01','connected preference','2024-08-15','','']};const v=cases[qno];if(v)['ref','type','tx','start','end'].forEach((k,i)=>seed(k,v[i]));
 }
 if(kind==='recognition'&&Number(qno)===57)seed('comi',false);
 if(kind==='admiralty'&&Number(qno)===37)seed('ship','sister');
 return f;
}
function evaluateTutorCalc(kind,v){
 const day=86400000, date=s=>s&&/^\d{4}-\d{2}-\d{2}$/.test(s)?Date.parse(s+'T00:00:00Z'):NaN;
 const iso=t=>new Date(t).toISOString().slice(0,10);
 const m=n=>Number(n).toLocaleString('en-SG',{style:'currency',currency:'SGD',minimumFractionDigits:2,maximumFractionDigits:2});
 const yes=b=>b?'Yes':'No';
 const backYears=(t,n)=>{const x=new Date(t), month=x.getUTCMonth(),d=x.getUTCDate();x.setUTCDate(1);x.setUTCFullYear(x.getUTCFullYear()-n);x.setUTCMonth(month);const last=new Date(Date.UTC(x.getUTCFullYear(),month+1,0)).getUTCDate();x.setUTCDate(Math.min(d,last));return +x;};
 const moneyKeys=TUTOR_CALC[kind].f.filter(f=>f[2]==='number').map(f=>f[0]);
 if(moneyKeys.some(k=>v[k]===''||!Number.isFinite(Number(v[k]))||Number(v[k])<0))return ['Enter valid non-negative amounts.'];
 const n=k=>Number(v[k]);
 switch(kind){
 case 'lodgment':{const vote=date(v.vote),court=date(v.court),lodge=date(v.lodge),earlier=date(v.earlier);if(!Number.isFinite(vote)||!Number.isFinite(court)||court<vote)return ['Enter chronological vote and sanction dates.'];if(!v.lodge)return ['No effect yet: order not lodged.'];if(!Number.isFinite(lodge)||lodge<court||(v.earlier&&(!Number.isFinite(earlier)||earlier>lodge)))return ['Check lodgment and specified earlier date.'];return ['Order lodged: '+iso(lodge),'Effective date: '+iso(v.earlier?earlier:lodge)];}
 case 'moratorium':{const f=date(v.file),p=date(v.previous),d=date(v.decision);if(!Number.isFinite(f)||(v.previous&&(!Number.isFinite(p)||p>=f))||(v.decision&&(!Number.isFinite(d)||d<f)))return ['Check date order.'];const repeat=v.previous&&p>=backYears(f,1);if(!v.qualify||repeat)return ['Fresh automatic protection not established.','Court-ordered relief is a separate question.'];return ['Automatic protection illustrated from '+iso(f),'Ordinary endpoint: '+iso(Math.min(f+30*day,v.decision?d:Infinity))];}
 case 'admiralty':return [v.lien?'Maritime-lien route may be available under s 4(3).':v.claim&&v.liable&&v.then&&(v.owner||(v.ship==='offending'&&v.demise))?'Illustrated s 4(4) gateway satisfied.':'Illustrated s 4(4) gateway not established.','Sister ship requires beneficial ownership of all shares at action.'];
 case 'admiraltyPriority':
 case 'waterfall':{let pool=n('sale');const pay=k=>{const p=Math.min(pool,n(k));pool-=p;return p;};const cost=pay('cost');const second=kind==='waterfall'?pay('applicant'):0;const wages=pay('wage');const mort=kind==='admiraltyPriority'?pay('mortgage'):0;const ak=kind==='waterfall'?'a':'charter',bk=kind==='waterfall'?'b':'supplies';const total=n(ak)+n(bk),rate=total?Math.min(1,pool/total):0;return ['Costs: '+m(cost),...(kind==='waterfall'?['Applicant: '+m(second)]:[]),'Wages: '+m(wages),...(kind==='admiraltyPriority'?['Mortgage: '+m(mort)]:[]),'Ordinary pool: '+m(pool),'Recovery: '+(total?(rate*100).toFixed(2)+'%':'N/A'),(kind==='waterfall'?'Creditor A':'Charter claim')+': '+m(n(ak)*rate),(kind==='waterfall'?'Creditor B':'Supply claim')+': '+m(n(bk)*rate),'Residual surplus: '+m(Math.max(0,pool-total))];}
 case 'demand':{const s=date(v.served),a=date(v.asof);if(!Number.isFinite(s)||!Number.isFinite(a)||a<s)return ['Check chronological dates.'];const days=(a-s)/day,amount=v.regime==='personal'?n('debt')>=15000:n('debt')>15000;return ['Debt threshold satisfied: '+yes(amount),'Elapsed calendar days: '+days,'Illustrated ordinary demand conditions: '+(amount&&days>=21&&!v.complied&&(v.regime!=='personal'||!v.challenge)?'Satisfied':'Not satisfied')];}
 case 'crossclaim':return ['Cross-claim less petition debt: '+m(n('cross')-n('debt')),v.genuine&&n('cross')>=n('debt')?'Genuine substantial cross-claim may justify stay or dismissal.':'Illustrated equal-or-exceed cross-claim route not established.'];
 case 'cashflow':{const liquid=n('cash')+n('receipts')+n('realise')+n('fund'),due=n('immediate')+n('later');return ['Immediate cash gap (cash only): '+m(Math.max(0,n('immediate')-n('cash'))),'Illustrated available resources: '+m(liquid),'Debts due within period: '+m(due),'Aggregate shortfall: '+m(Math.max(0,due-liquid)),liquid<due?'Shortfall supports possible inability to pay.':'No aggregate shortfall; timing may still matter.'];}
 case 'windingStages':return [v.stage==='none'?'No winding-up application/order in this illustration.':v.stage==='application'?(v.stay?'Court restraint applies; check terms.':'Filing alone does not trigger s 133; discretionary restraint may be sought.'):(v.permission?'Court permission indicated; check terms.':'Ordinary proceedings require Court permission under s 133.'),'Deemed commencement ordinarily filing under s 126(2), subject to s 126(1).'];
 case 'lookback':{const r=date(v.ref),tx=date(v.tx);if(!Number.isFinite(r)||!Number.isFinite(tx)||tx>r)return ['Check reference and transaction dates.'];const years=v.type==='undervalue'?3:v.type==='connected preference'?2:1;const base=backYears(r,years);let overlap=0;if(v.start||v.end){const a=date(v.start),b=date(v.end);if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return ['Enter both qualifying moratorium dates in order.'];overlap=Math.max(0,Math.min(b,r)-Math.max(a,base));}const extended=base-overlap;return ['Ordinary cutoff: '+iso(base),'Qualifying overlap: '+overlap/day+' days','Illustrated extended cutoff: '+iso(extended),'Timing: '+(tx>=extended?'Within illustrated period':'Outside illustrated period')];}
 case 'bankruptcyJurisdiction':return [v.dom||v.property||v.ordinary||v.residence||v.business?'At least one listed jurisdictional ground indicated.':'No listed jurisdictional ground established.'];
 case 'bankruptRestrictions':{const ok=v.action==='credit'?n('amount')<1000||v.disclosed:v.action==='personal injury / matrimonial'?v.notice:v.permission;return ['Illustrated requirement: '+(ok?'Satisfied':'Not satisfied'),v.action==='credit'?'Disclosure to lender at $1,000 or more.':v.action==='trustee'?'Applicable Court permission.':v.action==='personal injury / matrimonial'?'Check statutory notification exception.':'Prior permission / sanction required.'];}
 case 'drs':{const total=n('bank')+n('card')+n('other'),pass=total<=150000&&v.file&&v.income&&!v.history&&!v.business;return ['Aggregate qualifying debt: '+m(total),'Debt ceiling met: '+yes(total<=150000),pass?(v.suitable?'Illustrated screening and suitability indicated; formal approval still needed.':'Potential candidate; OA assessment needed.'):'One or more illustrated screening requirements not met.',...(pass?['Full-principal 60-month illustration: '+m(total/60)+' / month']:[])];}
 case 'recognition':{if(!v.foreign||!v.requirements)return ['Recognition prerequisites not established.'];if(v.policy)return ['Recognition may be refused on applicable public policy grounds.'];const type=v.comi?'main':v.est?'non-main':'neither';const disc=v.request&&v.need&&v.protect;return ['Classification: '+type,v.stage==='pending'?'Article 19 provisional relief: '+(disc?'May be granted':'Illustrated conditions not met'):'Article 20 automatic relief: '+yes(type==='main'),...(v.stage==='recognised'?['Article 21 discretionary relief: '+(type!=='neither'&&disc?'May be granted':'Illustrated conditions not met')]:[])];}
 case 'connection':{const names=TUTOR_CALC.connection.f.filter(x=>v[x[0]]).map(x=>x[1]);return [names.length?'Evidence supporting substantial connection: '+names.join('; '):'No listed factors selected.','Court determines whether connection is substantial; count alone is not decisive.'];}
 case 'setoff':{const offset=v.eligible?Math.min(n('claim'),n('debt')):0;return ['Qualifying offset: '+m(offset),'Net personal proof: '+m(n('claim')-offset),'Remaining personal debt: '+m(n('debt')-offset),'Excluded separate-company debt: '+m(n('separate')),'Excluded relative claim: '+m(n('relative'))];}
 default:return ['Calculator unavailable.'];
 }
}
function extraTutorHTML(kind,qno){
 const spec=TUTOR_CALC[kind];if(!spec)return '';
 const fields=tutorCalcFields(kind,qno);
 const inputs=fields.map(([k,label,type,value,choices])=>{
 const attr=' data-extra-field="'+esc(k)+'"';
 if(type==='check')return '<label style="display:block;margin:.7em 0"><input type="checkbox"'+attr+(value?' checked':'')+'> '+esc(label)+'</label>';
 if(type==='select')return '<label style="display:block;margin:.7em 0">'+esc(label)+'<select'+attr+' style="display:block;width:100%;font:inherit;padding:.55em">'+'<option value="">Choose…</option>'+choices.map(ch=>'<option value="'+esc(ch)+'"'+(ch===value?' selected':'')+'>'+esc(ch)+'</option>').join('')+'</select></label>';
 return '<label style="display:block;margin:.7em 0">' +esc(label)+'<input type="'+(type==='number'?'text':type)+'"'+attr+' value="'+esc(type==='number'?window.SILENUMBERS?.format(value)??String(value):String(value))+'"'+(type==='number'?' data-calculator-number inputmode="decimal"':'')+' style="display:block;width:100%;font:inherit;padding:.55em;box-sizing:border-box"></label>';
 }).join('');
 return '<section class="readSection" data-extra-tutor="'+esc(kind)+'" data-extra-qno="'+esc(String(qno||''))+'"><h3>'+esc(spec.title)+'</h3>'+inputs+'<div data-extra-result aria-live="polite" style="border:1px solid currentColor;border-radius:.5em;padding:.8em;margin:.8em 0"></div><button type="button" class="secondaryButton" data-extra-reset>Reset</button> <button type="button" data-tool-example class="secondaryButton">Load worked example</button><p class="readerMeta">'+esc(spec.note)+'</p></section>';
}
function bindExtraTutor(){
 document.querySelectorAll('[data-extra-tutor]').forEach(root=>{
 if(root.dataset.extraBound)return;root.dataset.extraBound='1';
 const kind=root.dataset.extraTutor,fields=tutorCalcFields(kind,root.dataset.extraQno);
 const el=k=>root.querySelector('[data-extra-field="'+k+'"]');
 const update=()=>{if(fields.some(([k,,type])=>type!=='check'&&el(k).value==='')){root.querySelector('[data-extra-result]').textContent='Enter the remaining fields to see a result.';return;}try{const values=Object.fromEntries(fields.map(([k,,type])=>[k,type==='check'?el(k).checked:type==='number'?window.SILENUMBERS?.raw(el(k).value)??el(k).value:el(k).value]));const lines=evaluateTutorCalc(kind,values);root.querySelector('[data-extra-result]').innerHTML=lines.map(line=>'<p style="margin:.4em 0;overflow-wrap:anywhere">'+esc(line)+'</p>').join('');}catch(err){root.querySelector('[data-extra-result]').textContent='Check entered values.';}};
 root.addEventListener('input',update);root.addEventListener('change',update);
 root.querySelector('[data-extra-reset]').onclick=resetStudyInputs(root,[root.querySelector('[data-extra-result]')],update);update();
 });
}

function tutorInline(value){
 return esc(value).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>');
}
const tutorSentences=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'sentence'}):null;
function tutorParagraphs(value){
 const labels=/(?<=\s)(?=(?:Step\s+\d+\s*[-–—:.]|Statement\s+[IVXLCDM]+\s*[:.)–—]|Option\s+[A-D]\s*[:.)–—]|(?:Conclusion|Result|Policy)\s*:))/gi;
 return value.split(/\r?\n/).flatMap(line=>line.split(labels)).flatMap(line=>{
  const text=line.trim();
  if(!text)return [];
  if(text.length<=220||!tutorSentences)return [text];
  const chunks=[];
  let current='';
  for(const {segment} of tutorSentences.segment(text)){
   if(current&&current.length+segment.length>205){
    chunks.push(current.trim());current='';
   }
   current+=segment;
  }
  if(current.trim())chunks.push(current.trim());
  return chunks;
 });
}
function tutorBlocks(value,q){
 return asList(Array.isArray(value)?value:[value]).filter(x=>x!=null&&x!=='').map(x=>{
  if(typeof x==='string')return tutorParagraphs(x).map(p=>'<p class="coachingParagraph">'+tutorInline(p)+'</p>').join('');
  if(x&&Array.isArray(x.headers)&&Array.isArray(x.rows))return '<div class="coachingTable"><table><thead><tr>'+x.headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+x.rows.map(row=>'<tr>'+row.map(cell=>'<td>'+tutorInline(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  if(x&&x.calculator==='schemeVoting')return schemeVotingHTML();
  if(x&&x.calculator==='stages')return schemeStagesHTML();
  if(x&&Object.prototype.hasOwnProperty.call(TUTOR_CALC,x.calculator))return extraTutorHTML(x.calculator,q.qno);
  if(x&&Object.prototype.hasOwnProperty.call(SCHEME_EXAMPLES,x.calculator))return schemeClassHTML(x.calculator);
  if(x&&Array.isArray(x.flow))return '<ol class="coachingFlow" aria-label="Legal process flowchart">'+x.flow.map(node=>'<li>'+tutorInline(node)+'</li>').join('')+'</ol>';
  if(x&&typeof x.figure==='string'){
   const [caption,...steps]=x.figure.split(/\s*→\s*/);
   return '<figure class="coachingFigure"><figcaption>'+tutorInline(caption)+'</figcaption>'+
    (steps.length?'<ol>'+steps.map(step=>'<li>'+tutorInline(step)+'</li>').join('')+'</ol>':'')+'</figure>';
  }
  if(x&&Array.isArray(x.steps))return '<ol class="bulletList">'+x.steps.map(step=>'<li>'+tutorInline(step)+'</li>').join('')+'</ol>';
  return '';
 }).join('');
}
function coachedOptions(q){
 const coaching=q.coaching;
 const cards=['A','B','C','D'].map(letter=>{
  const item=coaching.options?.[letter];
  const recorded=Object.hasOwn(q.options||{},letter);
  const verdict=recorded?(item?.verdict||'Recorded option'):'Choice unavailable in source';
  const reason=recorded?(item?.reason||q.option_expl?.[letter]):'This choice cannot be evaluated from the supplied wording.';
  return '<article class="conceptCard coachingOption"><h3>Option '+letter+' <span class="readerMeta">'+esc(verdict)+'</span></h3>'+
   (recorded?'<p class="coachingParagraph"><strong>'+tutorInline(q.options[letter])+'</strong></p>':'')+
   tutorBlocks(reason,q)+tutorBlocks(item?.statementDetails,q)+'</article>';
 });
 return '<div class="coachingOptions">'+cards.join('')+'</div>';
}
function coachedReview(q,{rapid,answer,answerNotes,toolActions,source}){
 const coaching=q.coaching;
 const notes=section('Legal accuracy update',q.accuracy_note,'rule');
 const terms=coaching.terms?.length?questionDetails('Terms used here','<dl class="coachingTerms">'+coaching.terms.map(item=>'<dt>'+esc(item.term)+'</dt><dd>'+esc(item.plain)+'</dd>').join('')+'</dl>'):'';
 const options=coachedOptions(q);
 const sections=coaching.sections||[];
 const examLayout=coaching.layout==='exam-a-j';
 const hasToolSection=sections.some(item=>/interactive|calculator|simulator|decision tool/i.test(item.title));
 const sectionBody=sections.map(item=>{
  const letters=String(item.letters);
  const content=tutorBlocks(item.blocks,q);
  const feedback=!examLayout&&letters.includes('F')?'<p>Use the feedback above to compare the chosen option with the recorded analysis.</p>':'';
  const actions=(hasToolSection?/interactive|calculator|simulator|decision tool/i.test(item.title):letters.includes('D'))?toolActions:'';
  return '<section class="readSection coachingSection" id="coaching-'+esc(letters[0])+'">'+
   '<h3>'+esc(letters.length>1?letters[0]+'–'+letters.at(-1):letters)+'. '+esc(item.title)+'</h3>'+
   content+feedback+(letters.includes(examLayout?'F':'E')?options:'')+actions+'</section>';
 }).join('');
 const jumps=examLayout?[['D','Legal rule'],['E','Application'],['F','Options']]:[['C','Legal rule'],['D','Application'],['E','Options']];
 const destinations=jumps.flatMap(([letter,label])=>{
  const item=sections.find(section=>section.letters.includes(letter));
  return item?['<a href="#coaching-'+esc(item.letters[0])+'">'+esc(label)+'</a>']:[];
 });
 const navigation=destinations.length?'<nav class="coachingJumps" aria-label="Jump within the explanation">'+destinations.join('')+'</nav>':'';
 const historical=coaching.historical?.length?questionDetails('Original Simulation attempt and score',tutorBlocks(coaching.historical,q),'coachingHistory'):'';
 const audit=q.legalAudit20261209;
 const sourceKey=audit?.sourceLimitation&&audit.publishedKey?
  '<p class="coachingParagraph"><strong>Published sample key '+esc(audit.publishedKey)+'</strong> · This question remains unresolved for scoring.</p>':'';
 const legal=questionDetails('Legal authority and course sources',
  section('Authority',q.authority)+section('Course material',q.course_material)+section('Contact Session guidance',q.cs_guidance)+section('Answer basis',q.answer_basis)+source,'legalAuthority');
 return '<div id="questionReasoningStart" tabindex="-1" class="answerCoaching">'+
  '<section class="readSection coachingLead" id="plainExplanation"><h2>'+(examLayout?"B. Layman explanation":"In plain English")+'</h2>'+tutorBlocks(coaching.plain,q)+terms+'</section>'+
  '<section class="readSection coachingMark" id="tutorMark"><h2>'+(examLayout?"A. Direct answer":"Answer and feedback")+'</h2><p><strong>'+esc(examLayout&&q.ipSourceReview20261209?.conclusion?q.ipSourceReview20261209.conclusion:answer)+'</strong></p>'+
  '<div class="provenanceStrip">'+answerClassification(q)+'</div>'+sourceKey+answerNotes+
  '<p id="tutorResult" role="status"></p><p id="tutorMistake" class="coachingParagraph"></p></section>'+
  notes+'<details class="readSection questionDetails fullCoaching" id="fullCoaching" open'+
  '><summary>Full A–J explanation and every option</summary>'+navigation+sectionBody+
  '</details>'+historical+legal+'</div>';
}

function tutorReview(q,perOption){
 const t=q.tutor;
 const headings=["What is the examiner testing?","Explain to me in layman's terms","The actual legal rule","Apply the law to the question","Analyse every statement and answer option","What went wrong?","Examiner traps","How to answer faster","Memory aid and open-book technique","Key takeaway"];
 const body=v=>asList(Array.isArray(v)?v:[v]).filter(x=>x!=null&&x!=='').map(x=>{
  if(typeof x==='string')return x.split(/\n\s*\n/).map(p=>'<p>'+esc(p)+'</p>').join('');
  if(x&&Array.isArray(x.headers)&&Array.isArray(x.rows))return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>'+x.headers.map(h=>'<th style="padding:.65em;text-align:left;border-bottom:1px solid #999">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+x.rows.map(row=>'<tr>'+row.map(cell=>'<td style="padding:.65em;vertical-align:top;border-bottom:1px solid #ddd">'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  if(x&&x.calculator==='schemeVoting')return schemeVotingHTML();
  if(x&&x.calculator==='stages')return schemeStagesHTML();
  if(x&&Object.prototype.hasOwnProperty.call(TUTOR_CALC,x.calculator))return extraTutorHTML(x.calculator,q.qno);
  if(x&&Object.prototype.hasOwnProperty.call(SCHEME_EXAMPLES,x.calculator))return schemeClassHTML(x.calculator);
  if(x&&Array.isArray(x.flow))return '<div role="group" aria-label="Legal process flowchart" style="display:grid;gap:.4em;justify-items:stretch;margin:1em 0">'+x.flow.map((node,i)=>(i?'<div aria-hidden="true" style="text-align:center;font-size:1.35em">↓</div>':'')+'<div style="padding:.8em;border:1px solid currentColor;border-radius:.55em;text-align:center;line-height:1.5">'+esc(node)+'</div>').join('')+'</div>';
  if(x&&Array.isArray(x.steps))return '<ol class="bulletList">'+x.steps.map(step=>'<li style="margin:.65em 0">'+esc(step)+'</li>').join('')+'</ol>';
  return '';
 }).join('');
 return '<div id="questionReasoningStart" tabindex="-1"><section class="readSection" id="tutorMark" aria-live="polite"><h2>Marking and explanation</h2><p>Correct answer: <strong>'+esc(q.answer)+'</strong> · Original practice key, not official SILE marking.</p><p id="tutorResult">No answer submitted in this view.</p></section>'+
 headings.map((h,i)=>{const k=String.fromCharCode(65+i);return '<section class="readSection'+(k==='J'?' rule':'')+'"><h2>'+k+'. '+esc(h)+'</h2>'+ (body(t[k])||'<p>Detailed tutor content not recorded.</p>')+(k==='E'?perOption:'')+(k==='F'?'<p id="tutorMistake" aria-live="polite"></p>':'')+'</section>';}).join('')+'</div>';
}
function openQuestion(q){
 const rapid=mode==='rapid';
 const status=String(q.answer_status||'').toUpperCase();
 const excluded=status==='EXCLUDED';
 const coached=q.coaching?.version===1&&Array.isArray(q.coaching.plain)&&Array.isArray(q.coaching.sections);
 const entries=Object.entries(q.options||{});
 const incomplete=entries.length!==4;
 const official=status==='OFFICIAL'&&!incomplete&&Object.hasOwn(q.options||{},q.answer);
 const acceptedStatus=status==='DERIVED'||status==='OFFICIAL'||status==='PRACTICE';
 const answer=acceptedStatus&&q.answer?q.answer:'No settled answer recorded';
 const settings=studyProgress.review?.[q.id]||{};
 const opts='<div class="optionList">'+entries.map(([k,v])=>'<div class="optionBox"><strong>'+esc(k)+'.</strong> '+esc(v)+'</div>').join('')+'</div>';
 const perOption=entries.map(([key])=>'<div class="conceptCard"><div class="conceptTerm">Option '+esc(key)+'</div><div class="conceptPlain">'+
  esc(q.option_expl?.[key]||'No explanation recorded for this option.')+'</div></div>').join('');
 const provenance='<div class="provenanceStrip">'+provenanceBadges(q)+'</div>';
 const key='<section class="questionKey"><h2>Recorded answer</h2><p>'+esc(answer)+'</p><div class="provenanceStrip">'+answerClassification(q)+'</div></section>';
 const secondary=answerProvenance(q);
 const answerNotes=secondary?'<div class="questionAnswerNotes">'+secondary+'</div>':'';
 const warning=(status==='DERIVED'?'<p class="questionAudit"><strong>Derived answer subject to audit.</strong> The 8 November bank has yet to be reconciled with the later review. Check the original material.</p>':'');
 const source=section('Source attribution',q.source||[q.sitting,q.course_material].filter(Boolean));
 const explanation='<div id="questionReasoningStart" tabindex="-1">'+section('Rule tested',q.tested_rule,'rule')+section('Exam trap',q.trap,'trap')+
  reasoningSection(q.explanation)+
  (q.official_explanation!==q.explanation?section('Official explanation',q.official_explanation):'')+
  section('Common mistake',q.common_mistake)+section('Answer basis',q.answer_basis,'warning')+'</div>';
 const layman=section('What the question is testing',q.really_testing)+section('Key factual clue',q.key_clue)+section('How to approach it',q.fastest_route);
 const resources='<div class="questionResources">'+
  questionDetails('Explain in Layman Terms',layman,'plainExplanation')+
  questionDetails('Explain Each Option',perOption,'optionExplanations')+
  questionDetails('Show Legal Authority',section('Authority',q.authority)+section('Course material',q.course_material)+section('Contact Session guidance',q.cs_guidance),'legalAuthority')+'</div>';
 const actions=excluded?'':window.SILESIM?.questionActions(q)||'';
 const toolActions=actions?'<div class="studyActions">'+actions+'</div>':'';
 const review='<div id="answerContent" class="questionReview" tabindex="-1">'+(coached?coachedReview(q,{rapid,answer,answerNotes,toolActions,source}):toolActions+section('Legal accuracy update',q.accuracy_note,'rule')+(q.tutor&&status==='PRACTICE'?tutorReview(q,perOption):rapid?explanation+resources:key+warning+answerNotes+resources+explanation)+source)+'</div>';
 const similar='<div class="studyActions"><button id="findSimilar" class="secondaryButton">Find Similar Questions</button>'+actions+'</div>';
 enterFocus();
 setScreen('<div class="reader questionReader" data-question-id="'+esc(q.id)+'">'+

  '<h1 class="pageTitle" id="questionTitle" tabindex="-1">Question '+esc(q.qno||q.id)+'</h1>'+
  (rapid&&!excluded?(coached?'':key+warning+answerNotes)+'<button id="jumpToReasoning" class="questionJump">'+(coached?'Read explanation ↓':'Read reasoning ↓')+'</button>':excluded?provenance:'')+
  '<div class="readerMeta">'+esc(q.sitting||q.category||'Source question')+'</div>'+
  (incomplete?'<div class="dataNote">The source contains '+entries.length+' recorded choices. This question does not count toward official accuracy.</div>':'')+
  (excluded?'<div class="dataNote"><strong>Excluded from practice and scoring.</strong></div>':'')+(q.supplementary?'<div class="dataNote"><strong>Supplementary practice — not counted in core tutor score.</strong> Check examination scope or unresolved legal issues.</div>':'')+
  section('Factual scenario',q.scenario||q.facts,'questionWording')+section('Question',q.stem,'rule questionWording')+
  '<section class="readSection questionChoices"><h2>'+(rapid||excluded?'Recorded answer choices':'Choose your answer')+'</h2>'+
  (rapid||excluded?opts:(q.tutor?'<label for="tutorReason">Reasoning (optional)</label><textarea id="tutorReason" rows="3" maxlength="4000"></textarea><label for="tutorConfidence">Confidence level</label><select id="tutorConfidence"><option>Not specified</option><option>Guessing</option><option>Low</option><option>Medium</option><option>High</option></select>':'')+window.SILEUX.questionAttemptUI(q,studyProgress.questions[q.id]))+'</section>'+
  (excluded?section('Exclusion basis',q.answer_basis)+source:
   similar+(rapid?review:'<details id="answerBlock" class="questionDetails answerDisclosure"'+(q.tutor?' hidden':'')+'><summary>Show Answer</summary>'+review+'</details>')+(q.tutor&&!rapid?'<button id="nextTutor" type="button" class="secondaryButton" hidden>Next tutor question →</button>':''))+
  '<details class="readSection questionDetails"><summary>Bookmark and notes</summary><div class="studyActions">'+
  '<label><input type="checkbox" id="questionBookmark"'+(settings.bookmarked?' checked':'')+'> Bookmark this question</label></div>'+
  '<label for="questionNote">My notes</label><textarea id="questionNote" rows="3" maxlength="6000">'+esc(settings.note||'')+'</textarea>'+
  '<div class="studyActions"><button id="saveQuestionNote" type="button" class="secondaryButton">Save bookmark and notes</button></div>'+
  '<p id="reviewFeedback" role="status"></p></details></div>');
 questionBar(q);
 bindBack();
 $('#backBtn').focus({preventScroll:true});
 const jump=$('#jumpToReasoning');
 if(jump)jump.onclick=()=>{
  const target=$('#questionReasoningStart');
  target.scrollIntoView({block:'start'});
  target.focus({preventScroll:true});
 };
 function returnToReader(focusSelector){
  const back=$('#backBtn');
  const returnToResults=back.onclick;
  const label=back.innerHTML;
  const accessibleLabel=back.getAttribute("aria-label");
  const scroll=$('#screen').scrollTop;
  const details=$$('.questionReader details').map(el=>({open:el.open,hidden:el.hidden}));
  const editable=$$('.questionReader input,.questionReader textarea,.questionReader select').map(el=>({value:el.value,checked:el.checked}));
  const nextHidden=$('#nextTutor')?.hidden;
  const feedback=['practiceFeedback','tutorResult','tutorMistake'].map(id=>[$('#'+id)?.textContent,$('#'+id)?.style.color]);
  return ()=>{
   openQuestion(q);
   const restoredBack=$('#backBtn');
   restoredBack.innerHTML=label;
   if(accessibleLabel)restoredBack.setAttribute('aria-label',accessibleLabel);
   restoredBack.onclick=returnToResults;
   $$('.questionReader details').forEach((el,i)=>{Object.assign(el,details[i]);});
   $$('.questionReader input,.questionReader textarea,.questionReader select').forEach((el,i)=>{
    if(editable[i])Object.assign(el,editable[i]);
   });
   if(nextHidden!==undefined)$('#nextTutor').hidden=nextHidden;
   ['practiceFeedback','tutorResult','tutorMistake'].forEach((id,i)=>{
    const el=$('#'+id),[message,color]=feedback[i];
    if(el&&message!==undefined){el.textContent=message;el.style.color=color||'';}
   });
   $(focusSelector)?.focus({preventScroll:true});
   $('#screen').scrollTop=scroll;
  };
 }
 $$('.coachingJumps a').forEach(link=>link.onclick=event=>{
  event.preventDefault();
  const target=document.getElementById(link.hash.slice(1));
  if(target){target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}
 });
 const related=$('#findSimilar');
 if(related)related.onclick=()=>window.SILEFIND.findSimilar(q,returnToReader('#findSimilar'));
 $$('[data-question-tool]').forEach(button=>button.onclick=()=>{
  const id=button.dataset.questionTool;
  const scope=button.closest('#answerContent')?'#answerContent ':'.questionReader > .studyActions ';
  window.SILESIM.open(id,returnToReader(scope+'[data-question-tool="'+id+'"]'),q);
 });
 $('#saveQuestionNote').onclick=async()=>{
  const feedback=$('#reviewFeedback');
  const entry={bookmarked:$('#questionBookmark').checked,note:$('#questionNote').value.trim()};
  try{
   await saveStudyProgress('review',q.id,()=>entry);
   feedback.textContent='Bookmark and notes saved on this device.';
  }catch(err){feedback.textContent='Could not save bookmark and notes: '+err.message;}
 };
 const nextTutor=$('#nextTutor');
 if(nextTutor){
  const ordered=originalPractice.filter(x=>x.tutor&&x.id.startsWith('P'+paper+'-')).sort((a,b)=>Number(a.qno)-Number(b.qno));
  const next=ordered[ordered.findIndex(x=>x.id===q.id)+1];
  if(next&&next.id!==q.id){
   nextTutor.onclick=()=>{
    const back=$('#backBtn');
    const returnToResults=back.onclick;
    const label=back.innerHTML;
    const accessibleLabel=back.getAttribute('aria-label');
    openQuestion(next);
    const nextBack=$('#backBtn');
    nextBack.innerHTML=label;
    if(accessibleLabel)nextBack.setAttribute('aria-label',accessibleLabel);
    nextBack.onclick=returnToResults;
   };
  }else{
   nextTutor.textContent='Back';
   nextTutor.onclick=()=>$('#backBtn').click();
  }
 }
 if(rapid||excluded)return;
 function reveal(selected){
  $('#practiceFeedback').textContent=window.SILEUX.interpretation(q,selected);
  const result=$('#tutorResult'),mistake=$('#tutorMistake');
  if(coached){
   const attempt=window.SILEUX.interpretation(q,selected);
   if(result)result.textContent='Your answer: '+selected+' · '+attempt;
   const option=q.coaching.options?.[selected];
   if(mistake)mistake.textContent=[option?.reason||q.option_expl?.[selected],...asList(option?.statementDetails)].filter(Boolean).join('\n');
  }else if(result){const correct=selected===q.answer;result.textContent=(correct?'Correct — 1/1':'Incorrect — 0/1')+' | Your answer: '+selected+' | Confidence: '+($('#tutorConfidence')?.value||'Not specified')+' | Written reasoning not automatically assessed.';result.style.color=correct?'#15803d':'#b91c1c';}
  if(!coached&&mistake)mistake.textContent=selected===q.answer?'Your selected answer matches the practice key.':('Your selected option: '+(q.option_expl?.[selected]||'No option explanation recorded.'));

  $('#answerBlock').hidden=false;$('#answerBlock').open=true;const next=$('#nextTutor');if(next)next.hidden=false;
  $('#answerBlock').scrollIntoView({block:'start'});
  $('#answerBlock > summary').focus({preventScroll:true});
 }
 $('#submitPractice').onclick=async()=>{
  const selected=document.querySelector('input[name="practiceChoice"]:checked');
  if(!selected){$('#practiceFeedback').textContent=q.tutor?'Choose an answer first.':'Choose an answer first, or use Show Answer.';return;}
  const submit=$('#submitPractice'), feedback=$('#practiceFeedback');
  submit.disabled=true;
  try{
   await saveStudyProgress('questions',q.id,(old={attempts:0,officialCorrect:0})=>({
    attempts:old.attempts+1,officialCorrect:(old.officialCorrect||0)+(official&&selected.value===q.answer?1:0),
    lastSelected:selected.value,lastStatus:status,lastAttempt:new Date().toISOString(),... (q.tutor?{practiceCorrect:(old.practiceCorrect||0)+(selected.value===q.answer?1:0),confidence:$('#tutorConfidence')?.value||'Not specified',reasoning:$('#tutorReason')?.value||''}:{})
   }));
   if(submit.isConnected)reveal(selected.value);
  }catch(err){feedback.textContent='Could not save this attempt: '+err.message;submit.disabled=false;}
 };
}
function openRule(r){enterFocus();setScreen('<div class="reader">'+focusHeader()+'<div class="readerMeta">Rule - '+esc(r.topic||'')+'</div><h1 class="pageTitle">'+esc(r.title||r.id||'Rule')+'</h1>'+(listingLayout(r.rule)||section('Core rule',r.rule,'rule'))+section('When it applies',r.when,'')+section('Triggers',r.triggers,'')+section('Exception',r.exception,'')+section('Deadline',r.deadline,'')+section('Procedure',r.procedure,'')+section('Exam trap',r.trap,'trap')+section('Source',r.source,'')+section('Verification note',r.verify,'warning')+section('Detail',r.detail,'')+'</div>');bindBack()}
function openDeadline(d){enterFocus();setScreen('<div class="reader">'+focusHeader()+'<div class="readerMeta">Deadline - '+esc(d.topic||'')+'</div><h1 class="pageTitle">'+esc(d.action||d.title||'Deadline')+'</h1>'+section('Deadline',d.deadline,'rule')+section('Starts from',d.start,'')+section('Exception',d.exception,'')+section('Consequence',d.consequence,'trap')+section('Source',d.source,'')+'</div>');bindBack()}
function openProcedure(p){
 enterFocus();
 const s=currentSubject(),related=asList(s?.questions).filter(q=>q.topic===p.topic);
 setScreen('<div class="reader">'+focusHeader()+window.SILEUX.procedure(p,related)+'</div>');
 bindBack();
 $$('[data-related-id]').forEach(b=>b.onclick=()=>{const q=related.find(q=>q.id===b.dataset.relatedId);if(q)openQuestion(q)});
}
function openTrap(t){enterFocus();setScreen('<div class="reader">'+focusHeader()+'<div class="readerMeta">Exam trap - '+esc(t.topic||'')+'</div><h1 class="pageTitle">'+esc(t.trap||t.title||'Exam trap')+'</h1>'+section('Why it is attractive',t.attractive,'')+section('Correct rule',t.rule,'rule')+section('How to spot it',t.spot,'trap')+section('Related questions',asList(t.related_q),'')+section('Source',t.source,'')+'</div>');bindBack()}

function openLesson(topicId){
 const s=currentSubject(),meta=topicMeta(s,topicId)||{},lesson=s.teach?.topics?.[topicId]||{};
 const related=asList(s.questions).filter(q=>q.topic===topicId);
 enterFocus();
 setScreen('<div class="reader">'+focusHeader()+window.SILEUX.lesson(meta,lesson,related,studyProgress.topics[topicId]||{})+'</div>');
 bindBack();
 $$('[data-related-id]').forEach(b=>b.onclick=()=>{const q=related.find(q=>q.id===b.dataset.relatedId);if(q)openQuestion(q)});
 $$('[data-study-state]').forEach(b=>b.onclick=async()=>{
  const state=b.dataset.studyState;
  const el=$('#lessonProgressStatus');
  try{await saveStudyProgress('topics',topicId,()=>({state,updated:new Date().toISOString()}));}
  catch(err){el.textContent='Could not save topic progress: '+err.message;return;}
  if(el)el.textContent=state==="understood"?
   "Marked as understood. Now practise related questions.":"Marked for revision. Return after reviewing examples and questions.";
 });
}
function renderToolsContent(s){return window.SILETOOLS?.catalog(s.code)||'<p>Tools unavailable.</p>';}
const SUBJECT_TOOL_GUIDES={
 BF:"Loan facilities, contract clauses, default, security and rights issues",
 CG:"Board and committee composition, governance compliance and interested-person transactions",
 ICR:"Scheme votes, statutory demands, winding up, bankruptcy and creditor payouts",
 ADM:"Identify shipping claims, check ship arrest and split sale proceeds",
 IP:"Trade mark renewal, non-use and patent dates",
 MA:"Purchase price, share transfers and takeover deadlines",
 COMP:"Market shares, merger concentration and competitive effects",
 TAX:"GST, stamp duty and corporate tax"
};
function renderTools(){
 if(!DATA)return;
 const s=currentSubject();if(s){activeTab='tools';renderSubjectDashboard();return}
 const subs=DATA.subjects.filter(x=>x.paper===paper);
 setScreen('<div class="paperHero"><div class="eyebrow">Private offline tools</div><h1 class="pageTitle">Calculators and guided legal tests</h1><p>Choose the subject that matches the facts in your question.</p><div class="subjectGrid">'+subs.map(x=>'<button class="subjectCard" data-select-tools="'+esc(x.code)+'"><div class="subjectCardTitle">'+esc(x.subject)+'</div><div class="subjectCardMeta">'+esc(SUBJECT_TOOL_GUIDES[x.code]||"Calculators and guided legal checks")+'</div></button>').join('')+'</div></div>'+(window.SILESIM?.recent()||''));
 window.SILESIM?.bind($('#screen'),(position,button)=>{
  renderTools();
  $('[data-simulation-topic="'+button.dataset.simulationTopic+'"]')?.focus({preventScroll:true});
  $('#screen').scrollTop=position;
 });
 $$('[data-select-tools]').forEach(b=>b.onclick=()=>{subject=b.dataset.selectTools;activeTab='tools';renderSubjects();updateContext();renderSubjectDashboard()});
}

async function checkOfflineSetup(){
 const output=$('#offlineSetupStatus');
 const script=[...document.scripts].find(node=>node.src&&new URL(node.src).pathname.endsWith('/app.js'));
 try{
  const shell=!!navigator.serviceWorker?.controller&&!!script&&!!await window.caches?.match(script.src);
  const tools=!!await dbGet('sile_private_tools_2026_11_08');
  output.textContent=(shell?'App shell cached. ':'App shell is still preparing. Keep the preview open while connected and check again. ')+
   questionCount()+' questions available. '+(tools?'Private tools stored.':'Private tools can be imported from a local file.');
 }catch(error){output.textContent='Could not check local storage: '+error.message;}
}
function bindStudyPicker(){
 const picker=$('#fileInput');
 const status=$('#fileStatus');
 picker.onclick=()=>{status.textContent='Waiting for Files to return your selection…';};
 picker.oncancel=()=>{status.textContent='No file was received. Choose a downloaded copy in Files.';};
 picker.onchange=async()=>{
  const file=picker.files?.[0];
  if(!file){status.textContent='No file was received from Files.';return;}
  picker.disabled=true;
  status.textContent='Reading '+file.name+'…';
  try{
   await importStudyFile(file,message=>{status.textContent=message;});
   if(DATA)renderData();
   const result=$('#fileStatus');
   if(result)result.textContent='Import complete. '+questionCount()+' questions on this device.'+
    (questionCount()===166?' This file contains the existing Paper 2 questions only. Choose the latest combined study JSON to include original practice.':'');
  }catch(err){status.textContent='Import failed. '+err.message;}
  finally{picker.value='';picker.disabled=false;}
 };
}
const studyPicker='<label class="calcField"><span>Import study file</span><input id="fileInput" type="file"></label><p id="fileStatus" role="status" aria-live="polite"></p>';
function readStudyFile(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  const timer=setTimeout(()=>{reader.abort();reject(new Error('Reading timed out. Save the file in On My iPad and try again.'));},30000);
  reader.onload=()=>{clearTimeout(timer);resolve(reader.result);};
  reader.onerror=()=>{clearTimeout(timer);reject(new Error('Files could not read this copy. Download it to On My iPad first.'));};
  reader.readAsText(file);
 });
}
function renderData(){
 const topics=Object.values(studyProgress.topics||{}),questions=Object.values(studyProgress.questions||{});
 const known=topics.filter(x=>x.state==="understood").length,needs=topics.filter(x=>x.state==="needs-review").length;
 setScreen('<div class="dataPanel"><div class="eyebrow">Offline data</div><h1 class="pageTitle">Study file</h1>'+
 '<p><strong>'+questionCount()+' questions</strong> are available on this device.</p><p>Import the combined study JSON to update the whole Question Bank. Your saved progress stays on this device.</p>'+
 '<div class="paperStats"><div class="statPill"><strong>'+known+'</strong>lessons understood</div>'+
 '<div class="statPill"><strong>'+needs+'</strong>topics for revision</div><div class="statPill"><strong>'+questions.length+'</strong>questions attempted</div></div>'+
 '<div class="dataActions">'+studyPicker+'</div>'+
 '<details class="readSection"><summary>Backup options</summary><p>Save one file with your questions, bookmarks, notes and progress. Use Import study file to restore it.</p>'+
 '<button id="backupData" class="secondaryButton">Save backup</button></details>'+
 '<div class="dataNote"><strong>Answer verification:</strong> Individual questions show their verification status and source limitations.</div>'+
 '<div class="dataNote"><strong>Exam rules:</strong> The SILE examination brief prohibits AI-powered search engines and answer-generating applications during the examinations. This app is a revision system; any exam use requires checking the permitted reference-material rules.</div>'+
 '<div class="dataActions"><button id="checkOfflineSetup" class="secondaryButton">Check offline setup</button></div>'+
 '<p id="offlineSetupStatus" role="status"></p>'+
 '<p class="readerMeta">Search, topic matching and the question reader use the study bank on this device.</p></div>');
 $('#checkOfflineSetup').onclick=checkOfflineSetup;
 bindStudyPicker();
 $('#backupData').onclick=backup;
}
function renderProgress(){
 const topics=studyProgress.topics||{},questions=studyProgress.questions||{};
 if(!DATA)return renderSetup();
 const saved=flat.filter(x=>x.type==="QUESTION"&&studyProgress.review?.[x.obj.id]?.bookmarked);
 const savedRows=saved.map((x,i)=>'<button class="contentRow" data-saved-question="'+i+'">'+esc(x.obj.id+' · '+x.title)+'</button>').join('');
 const summaries=DATA.subjects.filter(s=>s.paper===paper).map(s=>{
  const all=asList(s.topics),understood=all.filter(t=>topics[t.id]?.state==="understood").length,
    weak=all.filter(t=>topics[t.id]?.state==="needs-review").length;
  const attempts=asList(s.questions).filter(q=>questions[q.id]);
  const official=asList(s.questions).filter(q=>q.answer_status==="OFFICIAL"&&Object.keys(q.options||{}).length===4&&Object.hasOwn(q.options,q.answer)&&questions[q.id]?.lastStatus==="OFFICIAL");
  const supplementaryAttempts=asList(s.questions).filter(q=>q.tutor&&q.supplementary&&questions[q.id]?.lastStatus==='PRACTICE');const supplementaryTotal=supplementaryAttempts.reduce((n,q)=>n+(questions[q.id]?.attempts||0),0);const tutorAttempts=asList(s.questions).filter(q=>q.tutor&&!q.supplementary&&questions[q.id]?.lastStatus==='PRACTICE');const tutorCorrect=tutorAttempts.reduce((n,q)=>n+(questions[q.id]?.practiceCorrect||0),0);const tutorTotal=tutorAttempts.reduce((n,q)=>n+(questions[q.id]?.attempts||0),0);
  const scored=official.reduce((n,q)=>n+(questions[q.id]?.officialCorrect||0),0);
  const officialAttempts=official.reduce((n,q)=>n+(questions[q.id]?.attempts||0),0);
  return '<section class="readSection"><h2>'+esc(s.subject)+'</h2><p>'+understood+'/'+all.length+' lessons understood; '+weak+' need revision. '+attempts.length+' questions attempted.'+
   (officialAttempts?' Official-answer attempts: '+scored+'/'+officialAttempts+' matching the key.':"")+(tutorTotal?' Core tutor practice: '+tutorCorrect+'/'+tutorTotal+' matching the nonofficial key.':'')+(supplementaryTotal?' Supplementary attempts (separate from core): '+supplementaryTotal+'.':'')+'</p></section>';
 }).join("");
 setScreen('<div class="eyebrow">Revision progress · Paper '+paper+'</div><h1 class="pageTitle">What I understand and what to revise</h1>'+
 '<p class="pageLead">Only questions with official SILE answers contribute to scored accuracy. Derived-answer comparisons and unresolved questions are not counted as officially correct or incorrect.</p>'+
 summaries+'<section class="readSection"><h2>Bookmarked questions</h2>'+
   (savedRows||'<p>Choose Bookmark and notes in a question reader to save it here.</p>')+'</section>');
 $$('[data-saved-question]').forEach(button=>button.onclick=()=>{
  const item=saved[Number(button.dataset.savedQuestion)];
  subject=item.code;
  paper=item.paper;
  $$('[data-paper]').forEach(x=>x.classList.toggle('active',Number(x.dataset.paper)===paper));
  renderSubjects();
  updateContext();
  openQuestion(item.obj);
  $('#backBtn').textContent='Back to revision progress';
  $('#backBtn').onclick=()=>{document.body.classList.remove('focusMode');renderProgress();};
 });
}
const PRACTICE_FORMAT='sile-original-practice-v1';
const PAPER_TWO_CODES=['IP','MA','COMP','TAX'];
function paperTwoStudyParts(input){
 validateStudyBank(input);
 const {originalPractice:embeddedPractice,revisionProgress,...dataset}=input;
 const subjects=dataset.subjects.filter(s=>s.paper===2);
 const codes=new Set(subjects.map(s=>s.code));
 const studyId=value=>typeof value==='string'&&(value.startsWith('P2-')||PAPER_TWO_CODES.some(code=>value.startsWith(code+'-')));
 const scope=dataset.subjects.length!==subjects.length;
 if(scope){
  dataset.subjects=subjects;
  if(Array.isArray(dataset.meta?.papers))dataset.meta={...dataset.meta,papers:dataset.meta.papers.filter(item=>item.n===2)};
  if(Array.isArray(dataset.verifiedStudyClaims))dataset.verifiedStudyClaims=dataset.verifiedStudyClaims.filter(item=>studyId(item.questionId||item.topicId));
  if(dataset.simulationToolExamples)dataset.simulationToolExamples={};
 }
 if(embeddedPractice!==undefined&&!Array.isArray(embeddedPractice?.questions))throw new Error('Choose a SILE original practice pack.');
 const pack=embeddedPractice??{format:PRACTICE_FORMAT,questions:originalPractice};
 const practice=validatePracticePack({
  ...pack,
  questions:pack.questions.filter(q=>codes.has(q?.subjectCode)||!/^P1-/.test(q?.id))
 },dataset);
 return {dataset,embeddedPractice,revisionProgress,practice,scope};
}

function mergeStudyBank(bank,practice){
 return {...bank,subjects:bank.subjects.map(s=>({...s,
  questions:[...asList(s.questions),...practice.filter(q=>q.subjectCode===s.code)]
 }))};
}

function validatePracticePack(pack,bank){
 if(pack?.format!==PRACTICE_FORMAT||!Array.isArray(pack.questions)||pack.questions.length>600){
  throw new Error('Choose a SILE original practice pack.');
 }
 const groups=new Map(bank.subjects.map(s=>[s.code,s]));
 const ids=new Set(bank.subjects.flatMap(s=>asList(s.questions).map(q=>q.id)));
 return pack.questions.map(q=>{
  const group=groups.get(q?.subjectCode);
  const complete=['A','B','C','D'].every(letter=>typeof q?.options?.[letter]==='string'&&q.options[letter].trim()&&typeof q?.option_expl?.[letter]==='string'&&q.option_expl[letter].trim());
  const texts=['stem','explanation','tested_rule','authority','answer_basis','source'];
  if(!group||!/^P[12]-[A-Z]+-\d{2,3}$/.test(q?.id)||!q.id.startsWith('P'+group.paper+'-'+group.code+'-')||
     ids.has(q.id)||!complete||Object.keys(q.options).length!==4||!['A','B','C','D'].includes(q.answer)||
     texts.some(key=>typeof q[key]!=='string'||!q[key].trim())||!topicMeta(group,q.topic)){
   throw new Error('Invalid or duplicate practice record: '+(q?.id||'missing ID'));
  }
  ids.add(q.id);
  return {...q,answer_status:'PRACTICE',category:'ORIGINAL_PRACTICE',sitting:'Original revision practice · Paper '+group.paper};
 });
}

function renderSetup(){setScreen('<div class="dataPanel"><div class="eyebrow">Setup</div><h1 class="pageTitle">Import SILE Paper 2 study data</h1><p>Choose your study file or backup. The preview stores Paper 2 questions on this iPad.</p><div class="dataActions">'+studyPicker+'</div></div>');bindStudyPicker()}

function validateStudyBank(dataset){
 if(!Array.isArray(dataset?.subjects)||![4,8].includes(dataset.subjects.length))throw new Error('Choose a Paper 2 study file or a full SILE study backup');
 if(dataset.subjects.some(s=>!s||typeof s.code!=='string'||typeof s.subject!=='string'||![1,2].includes(s.paper))){
  throw new Error('Subject names, codes and paper numbers are required');
 }
 const questions=dataset.subjects.flatMap(s=>asList(s.questions));
 const paperTwo=dataset.subjects.filter(s=>s.paper===2);
 const codes=new Set(dataset.subjects.map(s=>s.code));
 if(codes.size!==dataset.subjects.length||paperTwo.length!==PAPER_TWO_CODES.length||
    !PAPER_TWO_CODES.every(code=>paperTwo.some(s=>s.code===code))){
  throw new Error('The study file must contain the four Paper 2 subjects');
 }
 const paperTwoCount=paperTwo.flatMap(s=>asList(s.questions)).length;
 if(paperTwoCount!==166)throw new Error('Expected 166 base Paper 2 questions, found '+paperTwoCount);
 if(questions.some(q=>typeof q?.id!=='string'||!q.id.trim()||typeof q.stem!=='string')){
  throw new Error('Every question needs an ID and recorded wording');
 }
 if(new Set(questions.map(q=>q.id)).size!==questions.length)throw new Error('Question IDs must be unique');
}

function isProgressMap(value){
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  Object.values(value).every(entry=>entry!==null&&typeof entry==='object'&&!Array.isArray(entry));
}
function validateBackupProgress(incoming){
 if(incoming?.version!==1||!isProgressMap(incoming.topics)||!isProgressMap(incoming.questions)||
    (incoming.review!==undefined&&!isProgressMap(incoming.review))){
  throw new Error('This file has an invalid revision progress backup');
 }
}
function mergeBackupProgress(incoming,current){
 return {...incoming,...current,
  topics:{...incoming.topics,...current.topics},
  questions:{...incoming.questions,...current.questions},
  review:{...incoming.review,...current.review}
 };
}

let studyImportInProgress=false;
async function importStudyFile(file,report=()=>{}){
 if(studyImportInProgress)return;
 studyImportInProgress=true;
 try{
  const contents=await readStudyFile(file);
  const input=JSON.parse(contents.replace(/^\uFEFF/,''));
  report('File received. Checking and saving on this iPad…');
  // Older, progress-only exports are accepted by the same picker.
  if(input?.version===1&&input.subjects===undefined&&input.format===undefined){
   validateBackupProgress(input);
   studyProgress=await dbPutAll([],input);
   toast('Revision progress restored');
   if(DATA)renderData();else renderSetup();
   return;
  }
  if(input?.format===PRACTICE_FORMAT)throw new Error('Choose the combined study JSON to load the whole question bank.');
  const {dataset,embeddedPractice,revisionProgress,practice}=paperTwoStudyParts(input);
  if(revisionProgress!==undefined)validateBackupProgress(revisionProgress);
  const bank=mergeStudyBank(dataset,practice);
  const records=flatten(bank);
  const combined={...dataset,originalPractice:{...embeddedPractice,format:PRACTICE_FORMAT,questions:practice}};
  const nextProgress=await dbPutAll([['dataset',combined]],revisionProgress);
  if(nextProgress)studyProgress=nextProgress;
  sourceBank=combined;
  originalPractice=practice;
  DATA=bank;
  flat=records;
  subject='';
  activeTab='overview';
  updateStatus();
  renderSubjects();
  updateContext();
  renderPaperDashboard();
  toast(questionCount()+' study questions stored on this device');
 }finally{
  studyImportInProgress=false;
 }
}
function combinedStudyBank(){
 return {...sourceBank,originalPractice:{...sourceBank.originalPractice,format:PRACTICE_FORMAT,questions:originalPractice},
  revisionProgress:studyProgress};
}
function backup(){
 if(!DATA)return;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(combinedStudyBank())],{type:'application/json'}));
 a.download='SILE_Study_Backup.json';
 a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function bindStatic(){
  $$('[data-paper]').forEach(b=>b.onclick=()=>{paper=Number(b.dataset.paper);subject='';activeTab='overview';document.body.classList.remove('focusMode');$$('[data-paper]').forEach(x=>x.classList.toggle('active',x===b));renderSubjects();updateContext();renderPaperDashboard();document.body.classList.remove('navOpen')});
  $$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;activeTab='overview';referenceCategory='RULE';document.body.classList.remove('focusMode');$$('[data-mode]').forEach(x=>x.classList.toggle('active',x===b));updateContext();if(subject)renderSubjectDashboard();else renderPaperDashboard()});
  $('#searchBtn').onclick=()=>{document.body.classList.remove('focusMode');window.SILEFIND.render()};
  const navToggle=$('#navToggle');navToggle.onclick=()=>{
    document.body.classList.toggle('navOpen');
    navToggle.setAttribute('aria-expanded',String(document.body.classList.contains('navOpen')));
  };
  $('#progressBtn').onclick=()=>{document.body.classList.remove('focusMode');document.body.classList.remove('navOpen');renderProgress()};
  $('#statusBtn').onclick=()=>{document.body.classList.remove('focusMode');if(DATA)renderData();else renderSetup()};
  $('#toolsBtn').onclick=()=>{if(DATA){document.body.classList.remove('focusMode');renderTools()}};
  $('#practiceBtn').onclick=()=>{document.body.classList.remove('focusMode','navOpen');window.SILEFIND.openQuestionBank();};
  $('#dataBtn').onclick=()=>{if(DATA){document.body.classList.remove('focusMode');renderData()}};

  document.addEventListener('keydown',e=>{if(e.key==='/'&&!/input|textarea/i.test(document.activeElement.tagName)){e.preventDefault();window.SILEFIND.render()}});
}

function bootTimed(p, label) {
  return Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error(label + ' timed out')), 12000))]);
}
async function init(){
  try {
    // Bind controls first; optional offline tools must not block main study UI.
    bindStatic();
    await bootTimed(openDB(), 'Opening offline storage');
    studyProgress = await bootTimed(dbGet('study_progress_v1'), 'Reading revision progress') || {version:1,topics:{},questions:{}};
    sourceBank = await bootTimed(dbGet('dataset'), 'Reading local study data');
    if(sourceBank){
     const legacy=sourceBank.originalPractice?null:await bootTimed(dbGet('original_practice_v1'),'Reading original practice')||[];
     const input=legacy?{...sourceBank,originalPractice:{format:PRACTICE_FORMAT,questions:legacy}}:sourceBank;
     const {dataset,embeddedPractice,practice,scope}=paperTwoStudyParts(input);
     originalPractice=practice;
     if(scope||legacy||embeddedPractice.questions.length!==practice.length){
      const combined={...dataset,originalPractice:{...embeddedPractice,format:PRACTICE_FORMAT,questions:practice}};
      await bootTimed(dbPutAll([['dataset',combined]]),'Saving Paper 2 question bank');
      sourceBank=combined;
     }
     DATA=mergeStudyBank(dataset,originalPractice);
     flat=flatten();
    }
    updateStatus();
    renderSubjects();
    updateContext();
    if(DATA) renderPaperDashboard(); else renderSetup();
    window.SILE_APP_READY = true;
    try { sessionStorage.removeItem('sile_last_startup_error'); } catch (_) {}
  } catch (err) {
    console.error('SILE app startup', err);
    window.SILE_APP_ERROR = String(err && err.message || err);
    try { sessionStorage.setItem('sile_last_startup_error',window.SILE_APP_ERROR); } catch (_) {}
    const msg = esc(window.SILE_APP_ERROR);
    setScreen('<div class="dataPanel"><div class="eyebrow">Startup diagnostic</div><h1 class="pageTitle">Unable to start the study interface</h1>' +
      '<p>The local study data and progress have not been deleted. Error: <strong>' + msg + '</strong></p>' +
      '<p>Open <a href="diagnostic.html">SILE Diagnostics</a> to check the app. Do not delete the Home Screen app or clear website data.</p></div>');
  } finally {
    if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(err => console.error('SILE service worker', err));
  }
  // Restore nonessential private tools only AFTER the study interface is ready.
  if(db && window.SILETOOLS) {
    Promise.resolve().then(() => window.SILETOOLS.restore()).catch(err => console.error('SILE private tools restore', err));
  }
}
init();

