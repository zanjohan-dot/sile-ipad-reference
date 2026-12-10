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
$('#screen').innerHTML='<div class="screenInner">'+html+'</div>';$('#screen').scrollTop=0;}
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
   text:[x.rule,x.when,x.triggers,x.exception,x.deadline,x.procedure,x.trap,x.source,x.detail,...(x.beginner20261209?[x.beginner20261209.plain,x.beginner20261209.memory,str(x.beginner20261209.recognise),str((x.beginner20261209.terms||[]).map(t=>t[0]))]:[])].map(str).join(" "),obj:x}));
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
      ...asList(x.core_concepts).map(t=>[t.term,t.plain,t.legal].map(str).join(" ")),
      ...asList(s.masterclass20261209?.[meta.id]?.foundations).flatMap(f=>[f.title,...asList(f.sections).map(sec=>[sec.heading,sec.text,...asList(sec.flow),...asList(sec.table?.headers),...asList(sec.table?.rows).flat()].map(str).join(" "))])].map(str).join(" "),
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
  else if(status.includes('UNRESOLVED'))out+='<span class="badge unresolved">PROVISIONAL · UNRESOLVED - NOT SCORED</span>';
  const psc=q.primarySourceCheck20261209;
  if(psc&&/^Provisional|^Unresolved/i.test(psc.status||'')&&!status.includes('UNRESOLVED'))out+='<span class="badge unresolved">PROVISIONAL - SEE ALTERNATIVE READINGS</span>';
  else if(psc&&psc.status==='Answer verified')out+='<span class="badge official">VERIFIED AGAINST SILE MATERIALS</span>';
  return out;
}
function answerProvenance(q){
  let out='';
  const psc=q.primarySourceCheck20261209,verified=psc&&psc.status==='Answer verified';
  if(String(q.answer_basis||'').includes('SOURCE CONFLICT')||String(q.notes||'').includes('SOURCE CONFLICT'))out+=verified?'<span class="badge neutral">EARLIER SOURCE CONFLICT - RESOLVED 9 DEC</span>':'<span class="badge conflict">SOURCE CONFLICT</span>';
  if(q.confidence&&!psc)out+='<span class="badge neutral">Confidence: '+esc(q.confidence)+'</span>';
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
function structuredPointBody(body){
 const parts=readableParts(body).flatMap(p=>p.split(/(?<=\|)\s+|(?<=→)\s+/u));
 return '<div style="display:grid;gap:8px">'+parts.map((p,i)=>'<div style="display:flex;gap:10px;align-items:baseline;line-height:1.55"><span aria-hidden="true" style="font-weight:700;color:#24608a;flex:none">'+(body.includes('→')?i+1+'.':'•')+'</span><span style="min-width:0;overflow-wrap:anywhere">'+readableInline(p)+'</span></div>').join('')+'</div>';
}
function memoryPoint(point,index){
 const raw=String(point), match=raw.match(/^([^:\n]{2,65}):\s*(.+)$/s);
 const heading=match?match[1]:'Key point '+(index+1), body=match?match[2]:raw;
 const parts=readableParts(body).flatMap(p=>p.split(/(?<=\|)\s+|(?<=→)\s+/u));
 return '<section style="border:1px solid var(--line);border-left:4px solid #24608a;border-radius:8px;padding:14px;min-width:0"><h4 style="margin:0 0 9px;font-size:1.04em">'+esc(heading)+'</h4>'+
 structuredPointBody(raw)+'</section>';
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
 const optionLetter=examLayout?(sections.find(item=>/option/i.test(item.title))?.letters?.[0]||'F'):'E';
 const sectionBody=sections.map(item=>{
  const letters=String(item.letters);
  const content=tutorBlocks(item.blocks,q);
  const feedback=!examLayout&&letters.includes('F')?'<p>Use the feedback above to compare the chosen option with the recorded analysis.</p>':'';
  const actions=(hasToolSection?/interactive|calculator|simulator|decision tool/i.test(item.title):/how to use the tool/i.test(item.title)||(!sections.some(x=>/how to use the tool/i.test(x.title))&&letters.includes('D')))?toolActions:'';
  return '<section class="readSection coachingSection" id="coaching-'+esc(letters[0])+'">'+
   '<h3>'+esc(letters.length>1?letters[0]+'–'+letters.at(-1):letters)+'. '+esc(item.title)+'</h3>'+
   content+feedback+(letters[0]===optionLetter&&!/alternative/i.test(item.title)?options:'')+actions+'</section>';
 }).join('');
 const jumps=examLayout?[['D','Legal rule'],['E','Application'],[optionLetter,'Options']]:[['C','Legal rule'],['D','Application'],['E','Options']];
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
  (examLayout?'<section class="readSection coachingMark" id="tutorMark"><h2>'+(examLayout?"A. Direct answer":"Answer and feedback")+'</h2><p><strong>'+esc(examLayout&&(q.answerConclusion||q.ipSourceReview20261209?.conclusion)?(q.answerConclusion||q.ipSourceReview20261209.conclusion):answer)+'</strong></p>'+
  '<div class="provenanceStrip">'+answerClassification(q)+'</div>'+sourceKey+answerNotes+
  '<p id="tutorResult" role="status"></p><p id="tutorMistake" class="coachingParagraph"></p></section>'+'<section class="readSection coachingLead" id="plainExplanation"><h2>'+(examLayout?"B. Layman explanation":"In plain English")+'</h2>'+tutorBlocks(coaching.plain,q)+terms+'</section>':'<section class="readSection coachingLead" id="plainExplanation"><h2>'+(examLayout?"B. Layman explanation":"In plain English")+'</h2>'+tutorBlocks(coaching.plain,q)+terms+'</section>'+'<section class="readSection coachingMark" id="tutorMark"><h2>'+(examLayout?"A. Direct answer":"Answer and feedback")+'</h2><p><strong>'+esc(examLayout&&(q.answerConclusion||q.ipSourceReview20261209?.conclusion)?(q.answerConclusion||q.ipSourceReview20261209.conclusion):answer)+'</strong></p>'+
  '<div class="provenanceStrip">'+answerClassification(q)+'</div>'+sourceKey+answerNotes+
  '<p id="tutorResult" role="status"></p><p id="tutorMistake" class="coachingParagraph"></p></section>')+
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
  if(x&&Array.isArray(x.flow))return '<div role="group" aria-label="Legal process flowchart" style="display:grid;gap:.4em;justify-items:stretch;margin:1em 0">'+x.flow.map((node,i)=>(i?'<div aria-hidden="true" style="text-align:center;font-size:1.35em">↓</div>':'')+'<div style="padding:.8em;border:1px solid currentColor;border-radius:.55em;text-align:center;line-height:1.5">'+esc(node)+'</div>').join('')+'</div>';
  if(x&&Array.isArray(x.steps))return '<ol class="bulletList">'+x.steps.map(step=>'<li style="margin:.65em 0">'+esc(step)+'</li>').join('')+'</ol>';
  return '';
 }).join('');
 return '<div id="questionReasoningStart" tabindex="-1"><section class="readSection" id="tutorMark" aria-live="polite"><h2>Marking and explanation</h2><p>Correct answer: <strong>'+esc(q.answer)+'</strong> · Original practice key, not official SILE marking.</p><p id="tutorResult">No answer submitted in this view.</p></section>'+
 headings.map((h,i)=>{const k=String.fromCharCode(65+i);return '<section class="readSection'+(k==='J'?' rule':'')+'"><h2>'+k+'. '+esc(h)+'</h2>'+ (body(t[k])||'<p>Detailed tutor content not recorded.</p>')+(k==='E'?perOption:'')+(k==='F'?'<p id="tutorMistake" aria-live="polite"></p>':'')+'</section>';}).join('')+'</div>';
}
function simBlock(q){
 const list=asList(q.simulation20261210).filter(Boolean);
 if(!list.length)return'';
 const rel={'same':'Same question','semantic-variant':'Variant of this question','new':'Added from the simulation','related-unresolved':'Related simulation question (wording not retained)'};
 const val=v=>{
  if(v==null||v==='')return'';
  if(Array.isArray(v))return '<ul class="bulletList">'+v.map(x=>'<li>'+esc(typeof x==='string'?x:JSON.stringify(x))+'</li>').join('')+'</ul>';
  if(typeof v==='object'){
   if(Array.isArray(v.steps))return '<ol class="bulletList">'+v.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>';
   return '<div class="coachingTable"><table><tbody>'+Object.entries(v).map(([k,x])=>'<tr><th scope="row">'+esc(k)+'</th><td>'+esc(typeof x==='string'||typeof x==='number'?x:JSON.stringify(x))+'</td></tr>').join('')+'</tbody></table></div>';
  }
  return '<p class="coachingParagraph">'+esc(v)+'</p>';
 };
 const toolName=id=>window.SILEUX2?.toolMeta?.(id)?.name||id;
 return '<section class="readSection simBlock" id="simulationTeaching"><h2>From your 10 Dec 2026 Paper 2 simulation</h2>'+
  '<p class="hint">Your simulation record is kept separately from the question data. The question, options and answer above stay as they are in the bank.</p>'+
  list.map(e=>{
   const t=e.teaching||{};
   const mapped=e.relation==='same'&&e.optionMap;
   const you=e.userAnswer?(mapped&&e.userAnswerCanonical&&e.userAnswerCanonical!==e.userAnswer?'You chose '+e.userAnswer+' in the simulation (= option '+e.userAnswerCanonical+' here)':'You chose '+e.userAnswer+(e.relation==='same'||e.relation==='new'?'':' (simulation option)')):'Not answered in the simulation';
   const verdict=e.correct===true?'<span class="simOk">Correct</span>':e.correct===false?'<span class="simBad">Incorrect</span>':'';
   const keyLine=e.simKey?(mapped&&e.simKeyCanonical?'Simulation key '+e.simKey+' = option '+e.simKeyCanonical+' here'+(e.keyAgreesWithBank===false?' — differs from the bank answer':''):'Simulation key '+e.simKey):'';
   const D=t.D&&typeof t.D==='object'&&!Array.isArray(t.D)?'<div class="coachingOptions">'+Object.entries(t.D).map(([k,x])=>'<article class="conceptCard coachingOption"><h3>'+(mapped&&e.optionMap[k]&&e.optionMap[k]!==k?'Simulation option '+esc(k)+' (= option '+esc(e.optionMap[k])+' here)':(e.relation==='same'||e.relation==='new'?'Option ':'Simulation option ')+esc(k))+'</h3>'+(e.simOptions&&e.simOptions[k]&&e.relation!=='same'&&e.relation!=='new'?'<p class="coachingParagraph"><strong>'+esc(e.simOptions[k])+'</strong></p>':'')+'<p class="coachingParagraph">'+esc(typeof x==='string'?x:JSON.stringify(x))+'</p></article>').join('')+'</div>':val(t.D);
   const tools=asList(e.tools).length?'<ul class="bulletList">'+asList(e.tools).map(id=>'<li>'+esc(toolName(id))+' — use the “Solve with this tool” / “Open tool” button on this page.</li>').join('')+'</ul>':'';
   const sec=(h,b)=>b?'<div class="simPart"><h3>'+h+'</h3>'+b+'</div>':'';
   const variant=(e.relation==='semantic-variant'||e.relation==='related-unresolved')&&e.simStem?'<div class="simPart"><h3>The simulation version</h3><p class="coachingParagraph">'+esc(e.simStem)+'</p>'+(e.simOptions?'<div class="optionList">'+Object.entries(e.simOptions).map(([k,v])=>'<div class="optionBox"><strong>'+esc(k)+'.</strong> '+esc(v)+'</div>').join('')+'</div>':'')+'</div>':'';
   const ver=e.packageVerification?'<p class="hint">Package status: '+esc([e.packageVerification.question_text_status,e.packageVerification.answer_status,e.packageVerification.legal_status].filter(Boolean).join(' · '))+'</p>':'';
   return '<details class="simEntry"'+(e.correct===false?' open':'')+'><summary><strong>Simulation Q'+esc(e.number)+'</strong> · '+esc(rel[e.relation]||e.relation)+' · '+esc(you)+' '+verdict+'</summary>'+
    '<p class="coachingParagraph">'+esc(e.relationNote||'')+(keyLine?' '+esc(keyLine)+'.':'')+'</p>'+ver+variant+
    sec('A · Topic tested',val(t.A))+sec('B · Plain-English explanation',val(t.B))+sec('C · Legal reasoning',val(t.C))+sec('D · Every option',D)+
    sec('E · Tools for this question',tools)+sec('F · Examiner traps',val(t.F))+sec('G · Calculation / exam shortcut',val(t.G))+(e.comparisonTables?sec('Comparison',asList(e.comparisonTables).map(x=>'<div class="coachingTable"><table><thead><tr>'+asList(x.columns).map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+asList(x.rows).map(r=>'<tr>'+asList(r).map(c=>'<td>'+esc(typeof c==='number'?c.toLocaleString('en-SG'):c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>').join('')):'')+
    sec('H · Search keywords',val(t.H))+sec('I · Sources cited by the simulation',val(t.I)+'<p class="hint">These references come from the simulation. The bank\'s own verified sources are shown in the legal authority section of this question.</p>')+sec('J · Memory rule',val(t.J))+'</details>';
  }).join('')+'</section>';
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
 const psc=q.primarySourceCheck20261209;const warning=psc?(psc.status==='Answer verified'?'<p class="questionAudit"><strong>Verified against SILE materials ('+esc(psc.checkedOn||'')+').</strong> '+esc((psc.sources||[]).join('; '))+'</p>':'<p class="questionAudit"><strong>Provisional.</strong> '+esc(psc.finding||'The SILE materials do not settle this answer; see the alternative readings.')+'</p>'):(status==='DERIVED'?'<p class="questionAudit"><strong>Derived answer subject to audit.</strong> The 8 November bank has yet to be reconciled with the later review. Check the original material.</p>':'');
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
 const review='<div id="answerContent" class="questionReview" tabindex="-1">'+(coached?coachedReview(q,{rapid,answer,answerNotes,toolActions,source}):toolActions+section('Legal accuracy update',q.accuracy_note,'rule')+(q.tutor&&status==='PRACTICE'?tutorReview(q,perOption):rapid?explanation+resources:key+warning+answerNotes+resources+explanation)+source)+simBlock(q)+'</div>';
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
function openRule(r){enterFocus();setScreen('<div class="reader">'+focusHeader()+'<div class="readerMeta">Rule - '+esc(r.topic||'')+'</div><h1 class="pageTitle">'+esc(r.title||r.id||'Rule')+'</h1>'+section('Core rule',r.rule,'rule')+section('When it applies',r.when,'')+section('Triggers',r.triggers,'')+section('Exception',r.exception,'')+section('Deadline',r.deadline,'')+section('Procedure',r.procedure,'')+section('Exam trap',r.trap,'trap')+section('Source',r.source,'')+section('Verification note',r.verify,'warning')+section('Detail',r.detail,'')+'</div>');bindBack()}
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
  if(dataset.simulationToolExamples){
   // Keep worked examples for Paper 2 tools; drop examples for tools outside the Paper 2 scope.
   const keep=new Set(window.SILESIM?.paperTwoToolIds?.()||[]);
   dataset.simulationToolExamples=Object.fromEntries(Object.entries(dataset.simulationToolExamples).filter(([id])=>keep.has(id)));
  }
 }
 if(embeddedPractice!==undefined&&!Array.isArray(embeddedPractice?.questions))throw new Error('Choose a SILE original practice pack.');
 const pack=embeddedPractice??{format:PRACTICE_FORMAT,questions:originalPractice};
 const practice=validatePracticePack({
  ...pack,
  questions:pack.questions.filter(q=>codes.has(q?.subjectCode)||!/^P1-/.test(q?.id))
 },dataset);
 return {dataset,embeddedPractice,revisionProgress,practice,scope};
}

// Beyond the SILE syllabus: hidden even if an older imported dataset still contains them.
const OUT_OF_SYLLABUS={
 questions:new Set(['P2-TAX-226','P2-TAX-226A','P2-TAX-226B','P2-TAX-231','P2-TAX-233','P2-TAX-220A','P2-TAX-03','P2-MA-971']),
 sim:{'12':'Net GST payable (input tax not in SILE)','20A':'Rent classification (Fourth Schedule not in SILE slides)','26':'Net GST payable (input tax not in SILE)','26A':'Net GST payable (input tax not in SILE)','26B':'Net GST (input tax not in SILE)','30':'Partial tax exemption (not in SILE)','31':'Start-up tax exemption (not in SILE)','33':'s 10L "relevant group" statements not explained in SILE'}
};
window.SILE_OUT_OF_SYLLABUS=OUT_OF_SYLLABUS;
function syllabusOnly(q){
 if(!Array.isArray(q?.simulation20261210))return q;
 const keep=q.simulation20261210.filter(e=>!Object.hasOwn(OUT_OF_SYLLABUS.sim,String(e?.simId||'').replace(/^CCP-P2-(?:20261209-|R)/,'')));
 return keep.length===q.simulation20261210.length?q:{...q,simulation20261210:keep};
}
function mergeStudyBank(bank,practice){
 return {...bank,subjects:bank.subjects.map(s=>({...s,
  questions:[...asList(s.questions),...practice.filter(q=>q.subjectCode===s.code)].filter(q=>!OUT_OF_SYLLABUS.questions.has(q?.id)).map(syllabusOnly)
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
  if(!group||!/^P[12]-[A-Z]+-\d{2,3}[A-Z]?$/.test(q?.id)||!q.id.startsWith('P'+group.paper+'-'+group.code+'-')||
     ids.has(q.id)||!complete||Object.keys(q.options).length!==4||!['A','B','C','D'].includes(q.answer)||
     texts.some(key=>typeof q[key]!=='string'||!q[key].trim())||!topicMeta(group,q.topic)){
   throw new Error('Invalid or duplicate practice record: '+(q?.id||'missing ID'));
  }
  ids.add(q.id);
  return {...q,answer_status:'PRACTICE',category:'ORIGINAL_PRACTICE',sitting:q.practiceSource==='chatgpt'?'ChatGPT-generated original practice · not an official SILE question':'Original revision practice · Paper '+group.paper};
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

