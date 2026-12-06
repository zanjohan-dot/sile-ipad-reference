const DBNAME='sile-ipad-revision-preview-v1';
const STORE='kv';
let db=null;
let DATA=null;
let sourceBank=null;
let originalPractice=[];
let flat=[];
let paper=1;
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
$('#screen').innerHTML='<div class="screenInner">'+html+'</div>';$('#screen').scrollTop=0}
function currentSubject(){return DATA?DATA.subjects.find(s=>s.code===subject):null}
function topicMeta(s,id){return asList(s&&s.topics).find(t=>t.id===id)||null}
function questionCount(){return DATA?DATA.subjects.reduce((n,s)=>n+asList(s.questions).length,0):0}
function updateStatus(){$('#statusBtn').textContent=DATA?'Local data · '+questionCount()+' questions':'No local data'}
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
 const rs=$('#subjectSearchNow');if(rs)rs.onclick=()=>window.SILEFIND.render();
 bindRows();
}

function renderRapidEssentials(s){
 return '<div class="modeIntro quickMode"><div class="eyebrow">Rapid reference · concise facts</div>'+
 '<h2>Get to the point</h2><p>No lessons or progress tracking in this mode. Go directly to the rule, relevant deadline, procedure or exam trap.</p>'+
 '<button class="primaryButton" id="subjectSearchNow">Search within '+esc(s.subject)+'</button></div>'+
 renderSubjectOverview(s);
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
  const last=asList(s.lastminute).slice(0,3);
  const rules=asList(s.rules).filter(x=>x.priority==='P1').slice(0,4);
  const deadlines=asList(s.deadlines).slice(0,4);
  const traps=asList(s.traps).slice(0,4);
  const memory=last.length?last.map(x=>'<li>'+esc(asList(x.points).join(' | '))+'</li>').join(''):'<li>Use the Rules, Deadlines and Traps tabs for the exam-critical material.</li>';
  const ruleList=rules.length?rules.map(x=>'<li>'+esc(x.title||x.rule)+'</li>').join(''):'<li>No P1 rules flagged in this subject.</li>';
  const deadlineList=deadlines.length?deadlines.map(x=>'<li><strong>'+esc(x.deadline||'Deadline')+':</strong> '+esc(x.action||x.title||'')+'</li>').join(''):'<li>No deadline entries.</li>';
  const trapList=traps.length?traps.map(x=>'<li>'+esc(x.trap||x.title||'')+'</li>').join(''):'<li>No trap entries.</li>';
  return '<h2 class="sectionTitle">Exam essentials</h2><div class="essentialsGrid"><section class="essentialBlock"><h3>Last-minute memory</h3><ul>'+memory+'</ul></section><section class="essentialBlock"><h3>Priority rules</h3><ul>'+ruleList+'</ul></section><section class="essentialBlock"><h3>Deadlines</h3><ul>'+deadlineList+'</ul></section><section class="essentialBlock"><h3>Common traps</h3><ul>'+trapList+'</ul></section></div>';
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
function section(title,content,cls){if(content==null||content===''||(Array.isArray(content)&&!content.length))return'';let body=Array.isArray(content)?'<ul class="bulletList">'+content.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>'+esc(content)+'</p>';return '<section class="readSection '+(cls||'')+'"><h2>'+esc(title)+'</h2>'+body+'</section>'}

function questionDetails(label,body,id){
 return '<details class="readSection questionDetails"'+(id?' id="'+id+'"':'')+'><summary>'+label+'</summary>'+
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
function tutorReview(q,perOption){
 const t=q.tutor;
 const headings=["What is the examiner testing?","Explain to me in layman's terms","The actual legal rule","Apply the law to the question","Analyse every statement and answer option","What went wrong?","Examiner traps","How to answer faster","Memory aid and open-book technique","Key takeaway"];
 const body=v=>asList(Array.isArray(v)?v:[v]).filter(x=>x!=null&&x!=='').map(x=>{
  if(typeof x==='string')return x.split(/\n\s*\n/).map(p=>'<p>'+esc(p)+'</p>').join('');
  if(x&&Array.isArray(x.headers)&&Array.isArray(x.rows))return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>'+x.headers.map(h=>'<th style="padding:.65em;text-align:left;border-bottom:1px solid #999">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+x.rows.map(row=>'<tr>'+row.map(cell=>'<td style="padding:.65em;vertical-align:top;border-bottom:1px solid #ddd">'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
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
 const review='<div id="answerContent" class="questionReview" tabindex="-1">'+(q.tutor&&status==='PRACTICE'?tutorReview(q,perOption):rapid?explanation+resources:key+warning+answerNotes+resources+explanation)+source+'</div>';
 const similar='<div class="studyActions"><button id="findSimilar" class="secondaryButton">Find Similar Questions</button></div>';
 enterFocus();
 setScreen('<div class="reader questionReader" data-question-id="'+esc(q.id)+'">'+

  '<h1 class="pageTitle" id="questionTitle" tabindex="-1">Question '+esc(q.qno||q.id)+'</h1>'+
  (rapid&&!excluded?key+warning+answerNotes+'<button id="jumpToReasoning" class="questionJump">Read reasoning ↓</button>':excluded?provenance:'')+
  '<div class="readerMeta">'+esc(q.sitting||q.category||'Source question')+'</div>'+
  (incomplete?'<div class="dataNote">The source contains '+entries.length+' recorded choices. This question does not count toward official accuracy.</div>':'')+
  (excluded?'<div class="dataNote"><strong>Excluded from practice and scoring.</strong></div>':'')+
  section('Factual scenario',q.scenario||q.facts,'questionWording')+section('Question',q.stem,'rule questionWording')+
  '<section class="readSection questionChoices"><h2>'+(rapid||excluded?'Recorded answer choices':'Choose your answer')+'</h2>'+
  (rapid||excluded?opts:(q.tutor?'<label for="tutorReason">Reasoning (optional)</label><textarea id="tutorReason" rows="3" maxlength="4000"></textarea><label for="tutorConfidence">Confidence level</label><select id="tutorConfidence"><option>Not specified</option><option>Guessing</option><option>Low</option><option>Medium</option><option>High</option></select>':'')+window.SILEUX.questionAttemptUI(q,studyProgress.questions[q.id]))+'</section>'+
  (excluded?section('Exclusion basis',q.answer_basis)+source:
   similar+(rapid?review:'<details id="answerBlock" class="questionDetails answerDisclosure"><summary>Show Answer</summary>'+review+'</details>'))+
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
 const related=$('#findSimilar');
 if(related)related.onclick=()=>{
  const back=$('#backBtn');
  const returnToResults=back.onclick;
  const label=back.innerHTML;
  const accessibleLabel=back.getAttribute("aria-label");
  const scroll=$('#screen').scrollTop;
  const openPanels=$$('.questionReader details[open]').map(el=>el.id).filter(Boolean);
  window.SILEFIND.findSimilar(q,()=>{
   openQuestion(q);
   $('#backBtn').innerHTML=label;
   if(accessibleLabel)$('#backBtn').setAttribute('aria-label',accessibleLabel);
   $('#backBtn').onclick=returnToResults;
   for(const id of openPanels)document.getElementById(id).open=true;
   $('#screen').scrollTop=scroll;
   $('#findSimilar').focus({preventScroll:true});
  });
 };
 $('#saveQuestionNote').onclick=async()=>{
  const feedback=$('#reviewFeedback');
  const entry={bookmarked:$('#questionBookmark').checked,note:$('#questionNote').value.trim()};
  try{
   await saveStudyProgress('review',q.id,()=>entry);
   feedback.textContent='Bookmark and notes saved on this device.';
  }catch(err){feedback.textContent='Could not save bookmark and notes: '+err.message;}
 };
 if(rapid||excluded)return;
 function reveal(selected){
  $('#practiceFeedback').textContent=window.SILEUX.interpretation(q,selected);
  const result=$('#tutorResult'),mistake=$('#tutorMistake');
  if(result){const correct=selected===q.answer;result.textContent=(correct?'Correct — 1/1':'Incorrect — 0/1')+' | Your answer: '+selected+' | Confidence: '+($('#tutorConfidence')?.value||'Not specified')+' | Written reasoning not automatically assessed.';result.style.color=correct?'#15803d':'#b91c1c';}
  if(mistake)mistake.textContent=selected===q.answer?'Your selected answer matches the practice key.':('Your selected option: '+(q.option_expl?.[selected]||'No option explanation recorded.'));

  $('#answerBlock').open=true;
  $('#answerBlock').scrollIntoView({block:'start'});
  $('#answerBlock > summary').focus({preventScroll:true});
 }
 $('#submitPractice').onclick=async()=>{
  const selected=document.querySelector('input[name="practiceChoice"]:checked');
  if(!selected){$('#practiceFeedback').textContent='Choose an answer first, or use Show Answer.';return;}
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
function renderToolsContent(s){return window.SILETOOLS?window.SILETOOLS.catalog(s.code):'<p>Private tools unavailable.</p>'}
function renderTools(){
 if(!DATA)return;
 const s=currentSubject();if(s){activeTab='tools';renderSubjectDashboard();return}
 const subs=DATA.subjects.filter(x=>x.paper===paper);
 setScreen('<div class="paperHero"><div class="eyebrow">Private offline tools</div><h1 class="pageTitle">Calculators and guided legal tests</h1><p>Select a subject to access its locally installed calculators and decision trees. Private source data and formula code are not on GitHub.</p><div class="subjectGrid">'+subs.map(x=>'<button class="subjectCard" data-select-tools="'+esc(x.code)+'"><div class="subjectCardTitle">'+esc(x.subject)+'</div><div class="subjectCardMeta">Open subject tools</div></button>').join('')+'</div></div>');
 $$('[data-select-tools]').forEach(b=>b.onclick=()=>{subject=b.dataset.selectTools;activeTab='tools';renderSubjects();updateContext();renderSubjectDashboard()});
}

async function checkOfflineSetup(){
 const output=$('#offlineSetupStatus');
 const script=[...document.scripts].find(node=>node.src&&new URL(node.src).pathname.endsWith('/app.js'));
 try{
  const shell=!!navigator.serviceWorker?.controller&&!!script&&!!await window.caches?.match(script.src);
  const tools=!!await dbGet('sile_private_tools_2026_11_08');
  output.textContent=(shell?'App shell cached. ':'App shell is still preparing. Keep the preview open while connected and check again. ')+
   questionCount()+' questions stored. '+(tools?'Private tools stored.':'Private tools can be imported from a local file.');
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
    (questionCount()===323?' This file loaded the original bank only. Choose the updated 347-question file.':'');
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
 '<p><strong>'+questionCount()+' questions</strong> are stored on this device.</p><p>Import one file to update your questions. Your saved progress stays on this device.</p>'+
 '<div class="paperStats"><div class="statPill"><strong>'+known+'</strong>lessons understood</div>'+
 '<div class="statPill"><strong>'+needs+'</strong>topics for revision</div><div class="statPill"><strong>'+questions.length+'</strong>questions attempted</div></div>'+
 '<div class="dataActions">'+studyPicker+'</div>'+
 '<details class="readSection"><summary>Backup options</summary><p>Save one file with your questions, bookmarks, notes and progress. Use Import study file to restore it.</p>'+
 '<button id="backupData" class="secondaryButton">Save backup</button></details>'+
 '<div class="dataNote"><strong>Legal-content release warning:</strong> The imported 8 November dataset predates the final Taxation Contact Session and later answer-status audits. Do not mistake local availability for legal-content certification.</div>'+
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
  const scored=official.reduce((n,q)=>n+(questions[q.id]?.officialCorrect||0),0);
  const officialAttempts=official.reduce((n,q)=>n+(questions[q.id]?.attempts||0),0);
  return '<section class="readSection"><h2>'+esc(s.subject)+'</h2><p>'+understood+'/'+all.length+' lessons understood; '+weak+' need revision. '+attempts.length+' questions attempted.'+
   (officialAttempts?' Official-answer attempts: '+scored+'/'+officialAttempts+' matching the key.':"")+'</p></section>';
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
const CHAT_TUTOR_BATCH_2=[{"id":"P1-BF-901","subjectCode":"BF","topic":"BF-T01","label":"Chat tutor Q1 — Debt versus equity financing","qno":1,"stem":"A Singapore company is comparing a conventional secured bank loan with issuing ordinary shares. Assume no unusual contractual terms.\n\nI. Ordinary shareholders automatically receive dividends each year. II. Borrowing does not itself dilute existing shareholdings. III. A valid secured lender generally ranks ahead of ordinary shareholders on insolvency. IV. Interest on an ordinary loan is necessarily dependent on company profits.\n\nWhich statements are correct?","options":{"A":"I and II only","B":"II and III only","C":"I, III and IV only","D":"II, III and IV only"},"answer":"B","option_expl":{"A":"I is false: dividends are not automatic; II is true.","B":"II and III are correct: conventional debt does not itself issue shares and valid security generally ranks ahead of residual equity.","C":"I and IV are false; only III is true in this combination.","D":"IV is false: conventional contractual interest need not depend on profit."},"explanation":"A loan is like borrowing money from a bank; the lender does not become an owner just because it lends. Ordinary shares are ownership interests: shareholders receive distributions only when lawfully declared, and receive residual assets only after creditors.\n\nCompanies Act 1967 s 403 (dividends payable out of profits); conventional loan terms and insolvency distribution principles. Security validity and priority depend on the applicable law; convertible debt may dilute upon conversion.\n\nI false: no automatic dividend. II true: ordinary borrowing does not issue shares. III true: valid secured creditors generally recover against collateral ahead of shareholders. IV false: ordinary interest is contractual, not automatically profit-linked.\n\nDo not confuse a contractual interest payment with a discretionary dividend; a profitable company need not distribute dividends.\n\nEliminate I and IV; only II and III survive.\n\nDebt = creditor; equity = owner. Search: dividends, dilution, secured creditor, residual equity, s 403.\n\nDebt creates repayment obligations, whereas ordinary equity creates ownership and residual claims.","tested_rule":"Debt versus ordinary equity: contractual repayment, dilution, dividends and ranking.","authority":"Companies Act 1967 s 403 (dividends payable out of profits); conventional loan terms and insolvency distribution principles. Security validity and priority depend on the applicable law; convertible debt may dilute upon conversion.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q1; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not confuse a contractual interest payment with a discretionary dividend; a profitable company need not distribute dividends.","really_testing":"Debt versus ordinary equity: contractual repayment, dilution, dividends and ranking.","key_clue":"A Singapore company is comparing a conventional secured bank loan with issuing ordinary shares. Assume no unusual contractual terms.","fastest_route":"Eliminate I and IV; only II and III survive.","tutor":{"A":["Banking & Fundraising — Debt versus equity financing","Debt versus ordinary equity: contractual repayment, dilution, dividends and ranking."],"B":["A loan is like borrowing money from a bank; the lender does not become an owner just because it lends. Ordinary shares are ownership interests: shareholders receive distributions only when lawfully declared, and receive residual assets only after creditors."],"C":["Companies Act 1967 s 403 (dividends payable out of profits); conventional loan terms and insolvency distribution principles. Security validity and priority depend on the applicable law; convertible debt may dilute upon conversion."],"D":["I false: no automatic dividend. II true: ordinary borrowing does not issue shares. III true: valid secured creditors generally recover against collateral ahead of shareholders. IV false: ordinary interest is contractual, not automatically profit-linked."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I and II only","Incorrect: I is false: dividends are not automatic; II is true."],["B — II and III only","Correct: II and III are correct: conventional debt does not itself issue shares and valid security generally ranks ahead of residual equity."],["C — I, III and IV only","Incorrect: I and IV are false; only III is true in this combination."],["D — II, III and IV only","Incorrect: IV is false: conventional contractual interest need not depend on profit."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Do not confuse a contractual interest payment with a discretionary dividend; a profitable company need not distribute dividends.","Constructed practice trap, not verified past-paper wording."],"H":["Eliminate I and IV; only II and III survive."],"I":["Debt = creditor; equity = owner. Search: dividends, dilution, secured creditor, residual equity, s 403.","Use only materials permitted by the applicable SILE examination rules."],"J":["Debt creates repayment obligations, whereas ordinary equity creates ownership and residual claims."]}},{"id":"P1-BF-902","subjectCode":"BF","topic":"BF-T02","label":"Chat tutor Q2 — Syndicated lending fundamentals","qno":2,"stem":"A borrower obtains a syndicated loan under one common facility agreement. Several banks participate; one is the facility agent. Assume no guarantee or special undertaking to cover other lenders' commitments.\n\nI. The facility agent is automatically responsible for other lenders' funding obligations. II. Syndication allows lenders to share funding exposure. III. The facility agent generally coordinates administration under the agreement. IV. A syndicated facility necessarily consists of separate bilateral loan agreements.\n\nWhich statements are correct?","options":{"A":"I and II only","B":"I and III only","C":"II and III only","D":"II, III and IV only"},"answer":"C","option_expl":{"A":"I is false: agency alone creates no obligation to cover another lender.","B":"I is false even though III is true.","C":"II and III reflect the usual syndicated structure.","D":"IV is false: a single multilateral facility agreement can create distinct commitments."},"explanation":"Imagine three sponsors signing one agreement to contribute $40, $35 and $25. The coordinator collects notices and payments; it does not become responsible for the others' contributions merely by coordinating.\n\nContractual allocation under the syndicated facility agreement; see SILE Bank Lending lecture, types of bank lending (BF-T02). The precise agent duties, commitments and remedies depend on the agreement.\n\nI false; II true; III true; IV false. Risk is distributed across participants; the agent administers the contract and may also be a lender.\n\nA single agreement does not mean joint liability. The agent may be separately liable for its own commitment or express obligations.\n\nReject I and IV; choose the combination containing II and III.\n\nOne agreement, many promises, one coordinator. Search: syndicated lending, facility agent, several obligations.\n\nThe agent administers the syndicate; each lender's funding duty depends on its own contractual commitment.","tested_rule":"Syndication, agent role and separate lender commitments.","authority":"Contractual allocation under the syndicated facility agreement; see SILE Bank Lending lecture, types of bank lending (BF-T02). The precise agent duties, commitments and remedies depend on the agreement.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q2; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"A single agreement does not mean joint liability. The agent may be separately liable for its own commitment or express obligations.","really_testing":"Syndication, agent role and separate lender commitments.","key_clue":"A borrower obtains a syndicated loan under one common facility agreement. Several banks participate; one is the facility agent. Assume no guarantee or special undertaking to cover other lenders' commitments.","fastest_route":"Reject I and IV; choose the combination containing II and III.","tutor":{"A":["Banking & Fundraising — Syndicated lending fundamentals","Syndication, agent role and separate lender commitments."],"B":["Imagine three sponsors signing one agreement to contribute $40, $35 and $25. The coordinator collects notices and payments; it does not become responsible for the others' contributions merely by coordinating."],"C":["Contractual allocation under the syndicated facility agreement; see SILE Bank Lending lecture, types of bank lending (BF-T02). The precise agent duties, commitments and remedies depend on the agreement."],"D":["I false; II true; III true; IV false. Risk is distributed across participants; the agent administers the contract and may also be a lender."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I and II only","Incorrect: I is false: agency alone creates no obligation to cover another lender."],["B — I and III only","Incorrect: I is false even though III is true."],["C — II and III only","Correct: II and III reflect the usual syndicated structure."],["D — II, III and IV only","Incorrect: IV is false: a single multilateral facility agreement can create distinct commitments."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["A single agreement does not mean joint liability. The agent may be separately liable for its own commitment or express obligations.","Constructed practice trap, not verified past-paper wording."],"H":["Reject I and IV; choose the combination containing II and III."],"I":["One agreement, many promises, one coordinator. Search: syndicated lending, facility agent, several obligations.","Use only materials permitted by the applicable SILE examination rules."],"J":["The agent administers the syndicate; each lender's funding duty depends on its own contractual commitment."]}},{"id":"P1-BF-907","subjectCode":"BF","topic":"BF-T02","label":"Chat tutor Q7 — Several obligations under one facility","qno":7,"stem":"A $100 million syndicated facility is documented under one common agreement. Bank A ($40m) is arranger and agent; B ($35m) and C ($25m) participate. B fails to fund after all drawdown conditions are satisfied. Obligations are expressly several; there is no guarantee or underwriting commitment.\n\nI. A must automatically fund B's shortfall. II. B may be liable for its own breach. III. The borrower cannot enforce B's commitment without a separate bilateral agreement. IV. A and C remain responsible for their own commitments. V. Several obligations can arise under a single common agreement.\n\nWhich statements are correct?","options":{"A":"I, II and IV only","B":"II, III and IV only","C":"I, III and V only","D":"II, IV and V only"},"answer":"D","option_expl":{"A":"I is false: A does not automatically cover B.","B":"III is false: B's promise may be enforceable under the common agreement.","C":"I and III are false.","D":"II, IV and V follow from the several commitments in the common facility."},"explanation":"Three sponsors make separate promises in one event contract. If the $35m sponsor fails to pay, the other sponsors still owe their own amounts. The event organiser can pursue the defaulting sponsor under that same contract.\n\nFacility agreement terms and general contractual principles. No joint liability, guarantee or underwriting is assumed; remedies are subject to the agreement and applicable law.\n\nB is the defaulting party and may face a contractual claim. A must fund $40m and C $25m if required under the contract; neither automatically owes B's $35m. The agreement itself provides the contractual basis.\n\nSeparate obligations are not synonymous with separate documents.\n\nReject I and III, then identify II, IV and V.\n\n1 MANY OWN: one contract, many promises, own commitment. Search: several liability, lender default, syndicated facility.\n\nSeveral lender commitments remain separately enforceable even when recorded in one common contract.","tested_rule":"Several versus joint obligations; remedies for non-funding.","authority":"Facility agreement terms and general contractual principles. No joint liability, guarantee or underwriting is assumed; remedies are subject to the agreement and applicable law.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q7; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Separate obligations are not synonymous with separate documents.","really_testing":"Several versus joint obligations; remedies for non-funding.","key_clue":"A $100 million syndicated facility is documented under one common agreement. Bank A ($40m) is arranger and agent; B ($35m) and C ($25m) participate. B fails to fund after all drawdown conditions are satisfied. Obligations are expressly several; there is no guarantee or underwriting commitment.","fastest_route":"Reject I and III, then identify II, IV and V.","tutor":{"A":["Banking & Fundraising — Several obligations under one facility","Several versus joint obligations; remedies for non-funding."],"B":["Three sponsors make separate promises in one event contract. If the $35m sponsor fails to pay, the other sponsors still owe their own amounts. The event organiser can pursue the defaulting sponsor under that same contract."],"C":["Facility agreement terms and general contractual principles. No joint liability, guarantee or underwriting is assumed; remedies are subject to the agreement and applicable law."],"D":["B is the defaulting party and may face a contractual claim. A must fund $40m and C $25m if required under the contract; neither automatically owes B's $35m. The agreement itself provides the contractual basis."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I, II and IV only","Incorrect: I is false: A does not automatically cover B."],["B — II, III and IV only","Incorrect: III is false: B's promise may be enforceable under the common agreement."],["C — I, III and V only","Incorrect: I and III are false."],["D — II, IV and V only","Correct: II, IV and V follow from the several commitments in the common facility."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Separate obligations are not synonymous with separate documents.","Constructed practice trap, not verified past-paper wording."],"H":["Reject I and III, then identify II, IV and V."],"I":["1 MANY OWN: one contract, many promises, own commitment. Search: several liability, lender default, syndicated facility.","Use only materials permitted by the applicable SILE examination rules."],"J":["Several lender commitments remain separately enforceable even when recorded in one common contract."]}},{"id":"P1-BF-908","subjectCode":"BF","topic":"BF-T02","label":"Chat tutor Q8 — Remedy for participating lender default","qno":8,"stem":"X and Y enter into one syndicated facility agreement with a borrower. X commits $6m and Y $4m. Obligations are several. All drawdown conditions are satisfied but Y fails to advance its share.\n\nWhich statement best describes the borrower's position?","options":{"A":"X must automatically advance the full $10m.","B":"The borrower has no claim against Y because there is no separate bilateral agreement.","C":"The borrower may pursue Y for breach of its funding obligation, subject to the facility terms.","D":"Both lenders are automatically released from their funding obligations."},"answer":"C","option_expl":{"A":"X owes its own commitment, not automatically Y's.","B":"The common agreement can confer enforceable rights against Y.","C":"Y's own contractual commitment is the relevant basis of a claim, subject to the terms and available remedies.","D":"One lender's failure does not automatically discharge the other lender."},"explanation":"If two friends sign one agreement to lend $6 and $4, the second friend's failure to pay does not make the first responsible for $10.\n\nGeneral contract law and the expressly several commitments in the facility agreement. Damages and other remedies depend on the agreement, facts and applicable law.\n\nY failed to fulfil its $4m promise. X remains responsible for its own $6m commitment, assuming the terms continue to require funding.\n\nThe phrase 'one agreement' does not mean the borrower lacks a direct claim against individual lenders.\n\nIdentify whose promise was breached; reject automatic transfer or release of obligations.\n\nOwn promise, own breach. Search: lender default, several obligations, borrower remedies.\n\nA borrower may enforce a defaulting lender's commitment under the common facility agreement.","tested_rule":"Enforceability of several commitments and breach of contract.","authority":"General contract law and the expressly several commitments in the facility agreement. Damages and other remedies depend on the agreement, facts and applicable law.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q8; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"The phrase 'one agreement' does not mean the borrower lacks a direct claim against individual lenders.","really_testing":"Enforceability of several commitments and breach of contract.","key_clue":"X and Y enter into one syndicated facility agreement with a borrower. X commits $6m and Y $4m. Obligations are several. All drawdown conditions are satisfied but Y fails to advance its share.","fastest_route":"Identify whose promise was breached; reject automatic transfer or release of obligations.","tutor":{"A":["Banking & Fundraising — Remedy for participating lender default","Enforceability of several commitments and breach of contract."],"B":["If two friends sign one agreement to lend $6 and $4, the second friend's failure to pay does not make the first responsible for $10."],"C":["General contract law and the expressly several commitments in the facility agreement. Damages and other remedies depend on the agreement, facts and applicable law."],"D":["Y failed to fulfil its $4m promise. X remains responsible for its own $6m commitment, assuming the terms continue to require funding."],"E":[{"headers":["Option","Assessment"],"rows":[["A — X must automatically advance the full $10m.","Incorrect: X owes its own commitment, not automatically Y's."],["B — The borrower has no claim against Y because there is no separate bilateral agreement.","Incorrect: The common agreement can confer enforceable rights against Y."],["C — The borrower may pursue Y for breach of its funding obligation, subject to the facility terms.","Correct: Y's own contractual commitment is the relevant basis of a claim, subject to the terms and available remedies."],["D — Both lenders are automatically released from their funding obligations.","Incorrect: One lender's failure does not automatically discharge the other lender."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["The phrase 'one agreement' does not mean the borrower lacks a direct claim against individual lenders.","Constructed practice trap, not verified past-paper wording."],"H":["Identify whose promise was breached; reject automatic transfer or release of obligations."],"I":["Own promise, own breach. Search: lender default, several obligations, borrower remedies.","Use only materials permitted by the applicable SILE examination rules."],"J":["A borrower may enforce a defaulting lender's commitment under the common facility agreement."]}},{"id":"P1-BF-909","subjectCode":"BF","topic":"BF-T02","label":"Chat tutor Q9 — Arranger and agent as participating lenders","qno":9,"stem":"Delta obtains a $50m syndicated facility. A is agent and commits $20m; B is arranger and commits $20m; C commits $10m. Obligations are several; no guarantee or special underwriting applies. B defaults on funding after conditions are met.\n\nI. B remains responsible for its own funding commitment despite being arranger. II. A automatically owes B's shortfall because it is agent. III. A remains responsible for its own funding commitment. IV. A separate bilateral agreement with B is necessary for a claim. V. C is automatically excused from funding.\n\nWhich statements are correct?","options":{"A":"I, II and III only","B":"II and IV only","C":"III and V only","D":"I and III only"},"answer":"D","option_expl":{"A":"II is false: agency alone does not transfer B's duty.","B":"II and IV are false.","C":"V is false: C is not automatically excused.","D":"I and III are correct: each bank's lender role is distinct from its arranger or agent role."},"explanation":"A bank can wear two hats: a coordinator or organiser hat and a lender hat. Its own lender promise remains binding, even if it also has administrative duties.\n\nContractual roles under the common facility agreement; separate commitments and express agency/arrangement terms.\n\nB's arranger status does not remove its $20m commitment. A owes its own $20m, not automatically B's. C's own $10m commitment remains subject to the agreement.\n\nDo not assume a title creates unlimited liability or removes the bank's separate lender role.\n\nEliminate II, IV and V; only I and III remain.\n\nTwo hats, separate duties. Search: arranger, agent, participating lender, several commitment.\n\nA bank's agent or arranger role does not replace its own separately agreed lending obligation.","tested_rule":"Distinguishing lender, arranger and facility agent roles.","authority":"Contractual roles under the common facility agreement; separate commitments and express agency/arrangement terms.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q9; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not assume a title creates unlimited liability or removes the bank's separate lender role.","really_testing":"Distinguishing lender, arranger and facility agent roles.","key_clue":"Delta obtains a $50m syndicated facility. A is agent and commits $20m; B is arranger and commits $20m; C commits $10m. Obligations are several; no guarantee or special underwriting applies. B defaults on funding after conditions are met.","fastest_route":"Eliminate II, IV and V; only I and III remain.","tutor":{"A":["Banking & Fundraising — Arranger and agent as participating lenders","Distinguishing lender, arranger and facility agent roles."],"B":["A bank can wear two hats: a coordinator or organiser hat and a lender hat. Its own lender promise remains binding, even if it also has administrative duties."],"C":["Contractual roles under the common facility agreement; separate commitments and express agency/arrangement terms."],"D":["B's arranger status does not remove its $20m commitment. A owes its own $20m, not automatically B's. C's own $10m commitment remains subject to the agreement."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I, II and III only","Incorrect: II is false: agency alone does not transfer B's duty."],["B — II and IV only","Incorrect: II and IV are false."],["C — III and V only","Incorrect: V is false: C is not automatically excused."],["D — I and III only","Correct: I and III are correct: each bank's lender role is distinct from its arranger or agent role."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Do not assume a title creates unlimited liability or removes the bank's separate lender role.","Constructed practice trap, not verified past-paper wording."],"H":["Eliminate II, IV and V; only I and III remain."],"I":["Two hats, separate duties. Search: arranger, agent, participating lender, several commitment.","Use only materials permitted by the applicable SILE examination rules."],"J":["A bank's agent or arranger role does not replace its own separately agreed lending obligation."]}},{"id":"P1-BF-910","subjectCode":"BF","topic":"BF-T02","label":"Chat tutor Q10 — Underwriting after successful syndication","qno":10,"stem":"Omega arranges a $120m facility. A is arranger and underwriter with a $40m final commitment; B is agent with $50m; C commits $30m. The underwriting undertaking expressly terminates when syndication is successfully completed. The facility is fully syndicated. C subsequently becomes insolvent and defaults on its funding obligation.\n\nI. A must automatically revive its underwriting and fund C's shortfall. II. B remains responsible for its own $50m commitment. III. Omega may have a claim against C, subject to insolvency law and the agreement. IV. The underwriting undertaking covered the unsubscribed amount at syndication closing and has terminated under its express terms. V. The lenders automatically become jointly liable.\n\nWhich statements are correct?","options":{"A":"I, II and III only","B":"II, III and IV only","C":"I, IV and V only","D":"II, IV and V only"},"answer":"B","option_expl":{"A":"I is false: the expressly terminated undertaking does not automatically revive.","B":"II, III and IV are correct under the stated terms.","C":"I and V are false.","D":"V is false: several commitments do not become joint merely because a lender defaults."},"explanation":"An underwriter promises to fill an initial fundraising gap. Once all places have been taken and the promise expressly ends, a later participant default does not automatically reopen it.\n\nExpress underwriting and facility agreement terms; general contractual and insolvency principles. A claim against an insolvent lender is subject to applicable insolvency procedures.\n\nA's underwriting ended on full syndication. B must meet its own commitment. C's default may support a claim, but recovery may be affected by C's insolvency. No automatic joint liability arises.\n\nSeparate the closing-stage underwriting risk from post-closing funding default; read the termination clause.\n\nMark I and V false; select II, III and IV.\n\nUnderwriting = fill the initial gap, subject to terms. Search: underwriting termination, syndication closing, lender default.\n\nAn underwriting obligation that has expressly terminated does not automatically revive upon a subsequent lender default.","tested_rule":"Scope and duration of underwriting versus ongoing lender commitments.","authority":"Express underwriting and facility agreement terms; general contractual and insolvency principles. A claim against an insolvent lender is subject to applicable insolvency procedures.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q10; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Separate the closing-stage underwriting risk from post-closing funding default; read the termination clause.","really_testing":"Scope and duration of underwriting versus ongoing lender commitments.","key_clue":"Omega arranges a $120m facility. A is arranger and underwriter with a $40m final commitment; B is agent with $50m; C commits $30m. The underwriting undertaking expressly terminates when syndication is successfully completed. The facility is fully syndicated. C subsequently becomes insolvent and defaults on its funding obligation.","fastest_route":"Mark I and V false; select II, III and IV.","tutor":{"A":["Banking & Fundraising — Underwriting after successful syndication","Scope and duration of underwriting versus ongoing lender commitments."],"B":["An underwriter promises to fill an initial fundraising gap. Once all places have been taken and the promise expressly ends, a later participant default does not automatically reopen it."],"C":["Express underwriting and facility agreement terms; general contractual and insolvency principles. A claim against an insolvent lender is subject to applicable insolvency procedures."],"D":["A's underwriting ended on full syndication. B must meet its own commitment. C's default may support a claim, but recovery may be affected by C's insolvency. No automatic joint liability arises."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I, II and III only","Incorrect: I is false: the expressly terminated undertaking does not automatically revive."],["B — II, III and IV only","Correct: II, III and IV are correct under the stated terms."],["C — I, IV and V only","Incorrect: I and V are false."],["D — II, IV and V only","Incorrect: V is false: several commitments do not become joint merely because a lender defaults."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Separate the closing-stage underwriting risk from post-closing funding default; read the termination clause.","Constructed practice trap, not verified past-paper wording."],"H":["Mark I and V false; select II, III and IV."],"I":["Underwriting = fill the initial gap, subject to terms. Search: underwriting termination, syndication closing, lender default.","Use only materials permitted by the applicable SILE examination rules."],"J":["An underwriting obligation that has expressly terminated does not automatically revive upon a subsequent lender default."]}},{"id":"P1-BF-911","subjectCode":"BF","topic":"BF-T05","label":"Chat tutor Q11 — Fixed versus floating charge over inventory","qno":11,"stem":"A company grants a security interest described as a fixed charge over its inventory, but the terms allow it to sell and replace that inventory freely in the ordinary course of business without lender consent.\n\nI. The substance of the arrangement rather than its label determines the nature of the charge. II. Calling it a fixed charge conclusively makes it fixed. III. Freedom to deal with the inventory is consistent with a floating charge. IV. A floating charge cannot cover future inventory. V. A floating charge may crystallise upon an applicable crystallisation event.\n\nWhich statements are correct?","options":{"A":"I, II and III only","B":"II, IV and V only","C":"I, III and V only","D":"I, III and IV only"},"answer":"C","option_expl":{"A":"II is false: the label is not conclusive.","B":"II and IV are false.","C":"I, III and V reflect the control and crystallisation principles.","D":"IV is false: a floating charge may cover a changing pool of present and future assets."},"explanation":"A shop has stock that changes every day. If it can freely sell and replenish stock, the lender's security floats over the changing pool. A fixed charge generally requires sufficient restrictions on dealing with the asset.\n\nJurong Aromatics Corp Pte Ltd v BP Singapore Pte Ltd [2020] SGCA 9 (discussion of control, crystallisation and Spectrum Plus); classification depends on legal rights and restrictions, not merely the label. Companies Act s 131 includes floating charges among registrable charges.\n\nThe company can sell and replace inventory freely; that freedom points to a floating charge despite the title. Upon a relevant crystallisation event the charge may attach to then-covered assets and restrict dealing, subject to terms and law.\n\nDo not assume every asset called inventory is necessarily floating; examine the actual control arrangements.\n\nReject II and IV, leaving I, III and V.\n\nFixed = control; floating = freedom to trade until crystallisation. Search: floating charge, inventory, crystallisation, Spectrum Plus.\n\nThe legal character of a charge turns on its substantive rights and control rather than its contractual label.","tested_rule":"Characterisation of security by actual control; crystallisation.","authority":"Jurong Aromatics Corp Pte Ltd v BP Singapore Pte Ltd [2020] SGCA 9 (discussion of control, crystallisation and Spectrum Plus); classification depends on legal rights and restrictions, not merely the label. Companies Act s 131 includes floating charges among registrable charges.","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q11; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not assume every asset called inventory is necessarily floating; examine the actual control arrangements.","really_testing":"Characterisation of security by actual control; crystallisation.","key_clue":"A company grants a security interest described as a fixed charge over its inventory, but the terms allow it to sell and replace that inventory freely in the ordinary course of business without lender consent.","fastest_route":"Reject II and IV, leaving I, III and V.","tutor":{"A":["Banking & Fundraising — Fixed versus floating charge over inventory","Characterisation of security by actual control; crystallisation."],"B":["A shop has stock that changes every day. If it can freely sell and replenish stock, the lender's security floats over the changing pool. A fixed charge generally requires sufficient restrictions on dealing with the asset."],"C":["Jurong Aromatics Corp Pte Ltd v BP Singapore Pte Ltd [2020] SGCA 9 (discussion of control, crystallisation and Spectrum Plus); classification depends on legal rights and restrictions, not merely the label. Companies Act s 131 includes floating charges among registrable charges."],"D":["The company can sell and replace inventory freely; that freedom points to a floating charge despite the title. Upon a relevant crystallisation event the charge may attach to then-covered assets and restrict dealing, subject to terms and law."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I, II and III only","Incorrect: II is false: the label is not conclusive."],["B — II, IV and V only","Incorrect: II and IV are false."],["C — I, III and V only","Correct: I, III and V reflect the control and crystallisation principles."],["D — I, III and IV only","Incorrect: IV is false: a floating charge may cover a changing pool of present and future assets."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Do not assume every asset called inventory is necessarily floating; examine the actual control arrangements.","Constructed practice trap, not verified past-paper wording."],"H":["Reject II and IV, leaving I, III and V."],"I":["Fixed = control; floating = freedom to trade until crystallisation. Search: floating charge, inventory, crystallisation, Spectrum Plus.","Use only materials permitted by the applicable SILE examination rules."],"J":["The legal character of a charge turns on its substantive rights and control rather than its contractual label."]}},{"id":"P1-BF-912","subjectCode":"BF","topic":"BF-T05","label":"Chat tutor Q12 — Failure to register a registrable charge","qno":12,"stem":"A Singapore company creates a registrable charge in Singapore securing a loan. The charge is not registered within the statutory period, no extension is obtained, and the company subsequently enters liquidation.\n\nI. The ordinary deadline for registration is 30 days from creation. II. Failure to register automatically extinguishes the underlying loan debt. III. The security is void against the liquidator and creditors to the extent specified by statute. IV. The lender can ordinarily prove for the underlying debt as an unsecured creditor, subject to any other valid security and applicable rules. V. Non-registration has no effect against the liquidator.\n\nWhich statements are correct?","options":{"A":"I, II and III only","B":"I, III and IV only","C":"II, IV and V only","D":"I, IV and V only"},"answer":"B","option_expl":{"A":"II is false: the debt survives.","B":"I, III and IV are correct under the stated assumptions.","C":"II and V are false.","D":"V contradicts the statutory effect of non-registration."},"explanation":"The lender may lose its priority over the secured property because registration was missed, but the borrower does not get a free loan. The debt still exists and the lender may have to rank as unsecured.\n\nCompanies Act 1967 ss 131(1), 131(2), 131(3), 137; ACRA registration guidance (30 days Singapore, 37 days for specified overseas filings; separate extension mechanism). Official text: https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr131-%2Cpr137- ; https://www.acra.gov.sg/manage/companies/managing-company-debt/registering-a-charge/\n\nRegistration was required within 30 days. With no extension, the security is void against liquidator and creditors under s 131(1); s 131(2) preserves the repayment obligation and provides for immediate payment when the charge becomes void. The lender may prove for the debt subject to insolvency rules and any other security.\n\nDo not confuse invalid security with extinguished debt. A court extension under s 137 is discretionary, not automatic; overseas filing rules differ.\n\nIdentify place of creation, registration deadline, extension and consequence; reject II and V.\n\n30 days — security lost, debt survives. Search: s 131, s 137, registration of charges, liquidator, unsecured proof.\n\nFailure to register a registrable charge can invalidate the security against creditors without extinguishing the underlying debt.","tested_rule":"Registration deadline, invalidity of security and survival of debt.","authority":"Companies Act 1967 ss 131(1), 131(2), 131(3), 137; ACRA registration guidance (30 days Singapore, 37 days for specified overseas filings; separate extension mechanism). Official text: https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr131-%2Cpr137- ; https://www.acra.gov.sg/manage/companies/managing-company-debt/registering-a-charge/","answer_basis":"Reconstructed original practice key; not an official SILE answer. Exact wording and verbatim historical feedback not recovered.","source":"ChatGPT CCP Paper 1 tutor, Q12; reconstructed from retained session record, 6 Dec 2026. SILE study bank BF-T01/T02/T05 used for topic mapping.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not confuse invalid security with extinguished debt. A court extension under s 137 is discretionary, not automatic; overseas filing rules differ.","really_testing":"Registration deadline, invalidity of security and survival of debt.","key_clue":"A Singapore company creates a registrable charge in Singapore securing a loan. The charge is not registered within the statutory period, no extension is obtained, and the company subsequently enters liquidation.","fastest_route":"Identify place of creation, registration deadline, extension and consequence; reject II and V.","tutor":{"A":["Banking & Fundraising — Failure to register a registrable charge","Registration deadline, invalidity of security and survival of debt."],"B":["The lender may lose its priority over the secured property because registration was missed, but the borrower does not get a free loan. The debt still exists and the lender may have to rank as unsecured."],"C":["Companies Act 1967 ss 131(1), 131(2), 131(3), 137; ACRA registration guidance (30 days Singapore, 37 days for specified overseas filings; separate extension mechanism). Official text: https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr131-%2Cpr137- ; https://www.acra.gov.sg/manage/companies/managing-company-debt/registering-a-charge/"],"D":["Registration was required within 30 days. With no extension, the security is void against liquidator and creditors under s 131(1); s 131(2) preserves the repayment obligation and provides for immediate payment when the charge becomes void. The lender may prove for the debt subject to insolvency rules and any other security."],"E":[{"headers":["Option","Assessment"],"rows":[["A — I, II and III only","Incorrect: II is false: the debt survives."],["B — I, III and IV only","Correct: I, III and IV are correct under the stated assumptions."],["C — II, IV and V only","Incorrect: II and V are false."],["D — I, IV and V only","Incorrect: V contradicts the statutory effect of non-registration."]]}],"F":["Compare your selected answer with the analysis in E. A wrong selection may indicate confusion about the legal distinction tested; written reasoning is not automatically assessed."],"G":["Do not confuse invalid security with extinguished debt. A court extension under s 137 is discretionary, not automatic; overseas filing rules differ.","Constructed practice trap, not verified past-paper wording."],"H":["Identify place of creation, registration deadline, extension and consequence; reject II and V."],"I":["30 days — security lost, debt survives. Search: s 131, s 137, registration of charges, liquidator, unsecured proof.","Use only materials permitted by the applicable SILE examination rules."],"J":["Failure to register a registrable charge can invalidate the security against creditors without extinguishing the underlying debt."]}}];
const CHAT_TUTOR_BATCH_3=[{"id":"P1-CG-903","subjectCode":"CG","topic":"CG-T01","label":"Chat tutor Q3 — Material acquisition negotiations leaked to media","qno":3,"stem":"A Mainboard-listed company is negotiating a material acquisition. No binding agreement has been signed. The salient terms of the proposed acquisition have been leaked to the media from a reliable source, and confidentiality has been lost. Disclosure is not prohibited by law.\n\nWhich is the most accurate statement?","options":{"A":"The company must wait for the acquisition to complete.","B":"The company can continue withholding information simply because negotiations are incomplete.","C":"The company should promptly announce the material information because confidentiality has been lost.","D":"The company need only disclose the matter in its next annual report."},"answer":"C","option_expl":{"A":"Completion is not a prerequisite for disclosure of material information.","B":"Incomplete negotiations satisfy at most one component of the exemption; confidentiality has failed.","C":"Correct: Rule 703(3) no longer protects the information because one cumulative condition has failed; disclose the current material position accurately.","D":"Periodic reporting is not a substitute for immediate continuous disclosure."},"explanation":"Think of three locks on a door. The company can keep a material negotiation private only while all three locks remain intact. Once reliable details leak, the confidentiality lock breaks. The fact that the deal is unfinished cannot repair it.\n\nMaterial information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.\n\nThe deal is material; the incomplete-negotiation category may apply. However the specific leak has removed confidentiality. Consequently the cumulative exception is unavailable and the issuer should promptly announce the current facts through SGXNET, making clear that negotiations remain incomplete.\n\nDo not assume no signed agreement means no disclosure. A vague rumour need not establish a leak, but this scenario expressly establishes loss of confidentiality.\n\nIdentify materiality, then check confidentiality. Once confidentiality is lost, reject options relying solely on incomplete negotiations.\n\nR-C-C: reasonable expectation, confidentiality, category. All three must hold. Search: LR 703(3), leakage, SGXNET, incomplete negotiations.\n\nIncomplete material negotiations must not remain undisclosed under Rule 703(3) once confidentiality has been lost.","tested_rule":"Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.","authority":"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy","answer_basis":"Reconstructed original practice question and key from retained conversation summary; not official SILE wording. Rule 703 and 1302 checked against SGX Mainboard rulebook on 6 Dec 2026; SILE legal cut-off not confirmed.","source":"ChatGPT CCP Paper 1 tutor Q3; reconstructed with express assumptions to remove ambiguity. Topic CG-T01.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not assume no signed agreement means no disclosure. A vague rumour need not establish a leak, but this scenario expressly establishes loss of confidentiality.","really_testing":"Material acquisition negotiations leaked to media","key_clue":"The deal is material; the incomplete-negotiation category may apply. However the specific leak has removed confidentiality. Consequently the cumulative exception is unavailable and the issuer should promptly announce the current facts through SGXNET, making clear that negotiations remain incomplete.","fastest_route":"Identify materiality, then check confidentiality. Once confidentiality is lost, reject options relying solely on incomplete negotiations.","tutor":{"A":["Corporate Governance — Material acquisition negotiations leaked to media","Continuous disclosure; material information; cumulative withholding requirements."],"B":["Think of three locks on a door. The company can keep a material negotiation private only while all three locks remain intact. Once reliable details leak, the confidentiality lock breaks. The fact that the deal is unfinished cannot repair it."],"C":["Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.",{"headers":["Condition","Question to ask"],"rows":[["Reasonable expectation","Would a reasonable person not expect disclosure?"],["Confidentiality","Is the information still confidential?"],["Permitted category","Does at least one of the four categories apply?"]]},"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy"],"D":["The deal is material; the incomplete-negotiation category may apply. However the specific leak has removed confidentiality. Consequently the cumulative exception is unavailable and the issuer should promptly announce the current facts through SGXNET, making clear that negotiations remain incomplete."],"E":[{"headers":["Statement or issue","Analysis"],"rows":[["Materiality","Yes — the acquisition is material."],["Incomplete negotiation","Yes — but that is not enough."],["Confidentiality","Lost — exemption fails."],["Outcome","Prompt announcement of the accurate current position."]]},{"headers":["Answer option","Explanation"],"rows":[["A — The company must wait for the acquisition to complete.","Completion is not a prerequisite for disclosure of material information."],["B — The company can continue withholding information simply because negotiations are incomplete.","Incomplete negotiations satisfy at most one component of the exemption; confidentiality has failed."],["C — The company should promptly announce the material information because confidentiality has been lost.","Correct: Rule 703(3) no longer protects the information because one cumulative condition has failed; disclose the current material position accurately."],["D — The company need only disclose the matter in its next annual report.","Periodic reporting is not a substitute for immediate continuous disclosure."]]}],"F":["Previously selected B. That option treats incomplete negotiations as independently sufficient. The conditions are cumulative, not alternatives.","Current written reasoning is not automatically assessed."],"G":["Do not assume no signed agreement means no disclosure. A vague rumour need not establish a leak, but this scenario expressly establishes loss of confidentiality.","Constructed examination trap, not authenticated past-paper wording."],"H":["Identify materiality, then check confidentiality. Once confidentiality is lost, reject options relying solely on incomplete negotiations.",{"steps":["Check whether Rule 703(1) applies.","Check whether disclosure would breach law under Rule 703(2).","Test every Rule 703(3) condition.","If disclosure is required, announce accurately through SGXNET; consider a halt request if necessary."]}],"I":["R-C-C: reasonable expectation, confidentiality, category. All three must hold. Search: LR 703(3), leakage, SGXNET, incomplete negotiations.","Use only permitted examination reference materials."],"J":["Incomplete material negotiations must not remain undisclosed under Rule 703(3) once confidentiality has been lost."]}},{"id":"P1-CG-904","subjectCode":"CG","topic":"CG-T01","label":"Chat tutor Q4 — Binding joint venture and confidential agreement","qno":4,"stem":"A Mainboard-listed issuer signs a definitive binding agreement for a material joint venture. The parties have kept the agreement confidential and operations are scheduled to start six months later. Assume the agreement is sufficiently definite, a reasonable investor would expect disclosure, no permitted withholding category applies, and disclosure is not prohibited by law.\n\nI. The issuer should promptly disclose the material commitment.\nII. Confidentiality alone permits withholding until operations start.\nIII. A future commencement date does not automatically defer disclosure of a material binding commitment.\nIV. An announcement is needed only when the joint venture starts generating revenue.\n\nWhich statements are correct?","options":{"A":"I and III only","B":"I and II only","C":"II and IV only","D":"III and IV only"},"answer":"A","option_expl":{"A":"I and III are true; the material commitment has been made and the exception is unavailable.","B":"II is false: confidentiality is only one of the cumulative conditions.","C":"II and IV are both false.","D":"IV is false: revenue generation is not the disclosure trigger."},"explanation":"Signing a major binding business agreement today is different from merely discussing a possible deal. Even if the project starts in six months, investors may need to know about the commitment today.\n\nMaterial information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.\n\nThe company has made a definitive material commitment. Confidentiality remains, but the question expressly excludes the other necessary exemption conditions. The delayed start does not change the present materiality of the signed commitment.\n\nDo not equate confidentiality with a right to withhold; distinguish agreement date, implementation date and revenue date.\n\nReject II and IV. Only I and III survive.\n\nCommitment now, disclosure now, if material and no exception. Search: LR 703, material commitment, Appendix 7.1.\n\nA material binding commitment generally requires timely disclosure even when implementation is scheduled for later.","tested_rule":"Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.","authority":"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy","answer_basis":"Reconstructed original practice question and key from retained conversation summary; not official SILE wording. Rule 703 and 1302 checked against SGX Mainboard rulebook on 6 Dec 2026; SILE legal cut-off not confirmed.","source":"ChatGPT CCP Paper 1 tutor Q4; reconstructed with express assumptions to remove ambiguity. Topic CG-T01.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Do not equate confidentiality with a right to withhold; distinguish agreement date, implementation date and revenue date.","really_testing":"Binding joint venture and confidential agreement","key_clue":"The company has made a definitive material commitment. Confidentiality remains, but the question expressly excludes the other necessary exemption conditions. The delayed start does not change the present materiality of the signed commitment.","fastest_route":"Reject II and IV. Only I and III survive.","tutor":{"A":["Corporate Governance — Binding joint venture and confidential agreement","Continuous disclosure; material information; cumulative withholding requirements."],"B":["Signing a major binding business agreement today is different from merely discussing a possible deal. Even if the project starts in six months, investors may need to know about the commitment today."],"C":["Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.",{"headers":["Condition","Question to ask"],"rows":[["Reasonable expectation","Would a reasonable person not expect disclosure?"],["Confidentiality","Is the information still confidential?"],["Permitted category","Does at least one of the four categories apply?"]]},"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy"],"D":["The company has made a definitive material commitment. Confidentiality remains, but the question expressly excludes the other necessary exemption conditions. The delayed start does not change the present materiality of the signed commitment."],"E":[{"headers":["Statement or issue","Analysis"],"rows":[["I","True — disclose the material commitment."],["II","False — confidentiality alone is insufficient."],["III","True — the later start date does not automatically defer disclosure."],["IV","False — revenue need not have started."]]},{"headers":["Answer option","Explanation"],"rows":[["A — I and III only","I and III are true; the material commitment has been made and the exception is unavailable."],["B — I and II only","II is false: confidentiality is only one of the cumulative conditions."],["C — II and IV only","II and IV are both false."],["D — III and IV only","IV is false: revenue generation is not the disclosure trigger."]]}],"F":["Previously selected A, matching the practice key. No written reasoning was supplied.","Current written reasoning is not automatically assessed."],"G":["Do not equate confidentiality with a right to withhold; distinguish agreement date, implementation date and revenue date.","Constructed examination trap, not authenticated past-paper wording."],"H":["Reject II and IV. Only I and III survive.",{"steps":["Check whether Rule 703(1) applies.","Check whether disclosure would breach law under Rule 703(2).","Test every Rule 703(3) condition.","If disclosure is required, announce accurately through SGXNET; consider a halt request if necessary."]}],"I":["Commitment now, disclosure now, if material and no exception. Search: LR 703, material commitment, Appendix 7.1.","Use only permitted examination reference materials."],"J":["A material binding commitment generally requires timely disclosure even when implementation is scheduled for later."]}},{"id":"P1-CG-905","subjectCode":"CG","topic":"CG-T01","label":"Chat tutor Q5 — Acquisition subject to regulatory approval, NDA and halt","qno":5,"stem":"A Mainboard-listed issuer signs a binding agreement for a material acquisition, subject to regulatory approval. An NDA applies, but reliable details have leaked and confidentiality is lost. No law prohibits disclosure. The issuer needs time to prepare an accurate announcement.\n\nI. The issuer should promptly disclose the material agreement and its outstanding conditions.\nII. The issuer may automatically defer disclosure until regulatory approval is received.\nIII. The NDA itself constitutes a breach-of-law exception under Rule 703(2).\nIV. Loss of confidentiality defeats withholding under Rule 703(3).\nV. The issuer may request a trading halt to facilitate disclosure, subject to SGX's discretion.\n\nWhich statements are correct?","options":{"A":"I, II and IV only","B":"II, III and V only","C":"I, IV and V only","D":"I, III and IV only"},"answer":"C","option_expl":{"A":"II is false and V is wrongly omitted.","B":"II and III are false.","C":"I, IV and V correctly describe the disclosure and trading-halt rules.","D":"III is false: a private NDA is not automatically a statutory prohibition."},"explanation":"A signed acquisition is like agreeing to buy a house subject to a bank's approval. The condition is important, but the commitment already exists. If reliable details leak, tell the market the deal is conditional rather than waiting for approval. A trading halt can provide a short window to prepare accurate information.\n\nMaterial information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.\n\nThe material agreement must be disclosed with its outstanding regulatory condition, because the Rule 703(3) exemption is unavailable after the leak. The NDA does not by itself establish a breach of law. If the issuer needs preparation time, it may request a halt, but SGX decides whether to grant it.\n\nA condition precedent does not automatically make a signed transaction exempt. Do not confuse a contractual NDA with a prohibition imposed by law, or a halt request with guaranteed approval.\n\nEliminate II and III. Select I, IV and V.\n\nSign → assess materiality → disclose conditions → request halt if needed. Search: Rule 703(2), 703(3), Rule 1302, trading halt.\n\nRegulatory conditions and an NDA do not automatically excuse disclosure; a discretionary trading halt may facilitate an accurate announcement.","tested_rule":"Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.","authority":"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy\nSGX Mainboard Rule 1302: https://rulebook.sgx.com/rulebook/1302-0 ; Practice Note 13.1: https://rulebook.sgx.com/rulebook/practice-note-131-trading-halt-and-suspension","answer_basis":"Reconstructed original practice question and key from retained conversation summary; not official SILE wording. Rule 703 and 1302 checked against SGX Mainboard rulebook on 6 Dec 2026; SILE legal cut-off not confirmed.","source":"ChatGPT CCP Paper 1 tutor Q5; reconstructed with express assumptions to remove ambiguity. Topic CG-T01.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"A condition precedent does not automatically make a signed transaction exempt. Do not confuse a contractual NDA with a prohibition imposed by law, or a halt request with guaranteed approval.","really_testing":"Acquisition subject to regulatory approval, NDA and halt","key_clue":"The material agreement must be disclosed with its outstanding regulatory condition, because the Rule 703(3) exemption is unavailable after the leak. The NDA does not by itself establish a breach of law. If the issuer needs preparation time, it may request a halt, but SGX decides whether to grant it.","fastest_route":"Eliminate II and III. Select I, IV and V.","tutor":{"A":["Corporate Governance — Acquisition subject to regulatory approval, NDA and halt","Continuous disclosure; material information; cumulative withholding requirements; discretionary trading halt."],"B":["A signed acquisition is like agreeing to buy a house subject to a bank's approval. The condition is important, but the commitment already exists. If reliable details leak, tell the market the deal is conditional rather than waiting for approval. A trading halt can provide a short window to prepare accurate information."],"C":["Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.",{"headers":["Condition","Question to ask"],"rows":[["Reasonable expectation","Would a reasonable person not expect disclosure?"],["Confidentiality","Is the information still confidential?"],["Permitted category","Does at least one of the four categories apply?"]]},"Under Mainboard Rule 1302, SGX may grant a trading halt or suspension upon issuer request, but need not do so. A halt normally cannot exceed three market days unless SGX agrees to a short extension, and may be changed to suspension.","SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy\nSGX Mainboard Rule 1302: https://rulebook.sgx.com/rulebook/1302-0 ; Practice Note 13.1: https://rulebook.sgx.com/rulebook/practice-note-131-trading-halt-and-suspension"],"D":["The material agreement must be disclosed with its outstanding regulatory condition, because the Rule 703(3) exemption is unavailable after the leak. The NDA does not by itself establish a breach of law. If the issuer needs preparation time, it may request a halt, but SGX decides whether to grant it."],"E":[{"headers":["Statement or issue","Analysis"],"rows":[["I","True — announce the material agreement and conditions."],["II","False — no automatic delay until approval."],["III","False — NDA alone is not a legal-prohibition exemption."],["IV","True — confidentiality is required."],["V","True — SGX has discretion to grant a halt."]]},{"headers":["Answer option","Explanation"],"rows":[["A — I, II and IV only","II is false and V is wrongly omitted."],["B — II, III and V only","II and III are false."],["C — I, IV and V only","I, IV and V correctly describe the disclosure and trading-halt rules."],["D — I, III and IV only","III is false: a private NDA is not automatically a statutory prohibition."]]}],"F":["Previously selected A: included the incorrect automatic deferral proposition (II), and omitted the permitted request for a trading halt (V).","Current written reasoning is not automatically assessed."],"G":["A condition precedent does not automatically make a signed transaction exempt. Do not confuse a contractual NDA with a prohibition imposed by law, or a halt request with guaranteed approval.","Constructed examination trap, not authenticated past-paper wording."],"H":["Eliminate II and III. Select I, IV and V.",{"steps":["Check whether Rule 703(1) applies.","Check whether disclosure would breach law under Rule 703(2).","Test every Rule 703(3) condition.","If disclosure is required, announce accurately through SGXNET; consider a halt request if necessary."]}],"I":["Sign → assess materiality → disclose conditions → request halt if needed. Search: Rule 703(2), 703(3), Rule 1302, trading halt.","Use only permitted examination reference materials."],"J":["Regulatory conditions and an NDA do not automatically excuse disclosure; a discretionary trading halt may facilitate an accurate announcement."]}},{"id":"P1-CG-906","subjectCode":"CG","topic":"CG-T01","label":"Chat tutor Q6 — Binding disposal, pending approvals and market rumours","qno":6,"stem":"A Mainboard-listed issuer signs a binding agreement to dispose of a material business. Completion remains subject to shareholder and regulatory approvals. A private NDA applies. Reliable media reports reveal salient terms and confidentiality has been lost. No law prohibits disclosure.\n\nI. Disclosure may automatically be postponed until all approvals are obtained.\nII. The material disposal and outstanding conditions should be promptly announced.\nIII. The confidentiality condition under Rule 703(3) is not satisfied.\nIV. A private NDA alone allows withholding notwithstanding the leak.\nV. The issuer may request a trading halt, but SGX is not obliged to grant it.\n\nWhich statements are correct?","options":{"A":"I, II and III only","B":"II, III and V only","C":"I, IV and V only","D":"II, IV and V only"},"answer":"B","option_expl":{"A":"I is false: outstanding approvals do not automatically permit delay.","B":"II, III and V are correct.","C":"I and IV are false.","D":"IV is false: the NDA does not independently excuse disclosure."},"explanation":"A company has agreed to sell a major business, subject to approvals. Investors can be told both facts: the agreement exists, and completion is not certain. The market should not be left to trade on leaked information while waiting for approvals.\n\nMaterial information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.\n\nThe signed disposal is material and the question establishes loss of confidentiality. Announce the terms and approvals still required. The issuer can request a trading halt if necessary to facilitate disclosure, but the Exchange retains discretion.\n\nDistinguish signing from completion; a rumour is not always a leak, but the facts here establish lost confidentiality. A request for a halt does not guarantee a halt.\n\nReject I and IV; only II, III and V remain.\n\nConditional deal ≠ automatic confidentiality exemption. Search: disposal, material information, conditions precedent, Rule 703, Rule 1302.\n\nA material conditional disposal should be disclosed when no exemption applies, with any pending approvals clearly identified.","tested_rule":"Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.","authority":"SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy\nSGX Mainboard Rule 1302: https://rulebook.sgx.com/rulebook/1302-0 ; Practice Note 13.1: https://rulebook.sgx.com/rulebook/practice-note-131-trading-halt-and-suspension","answer_basis":"Reconstructed original practice question and key from retained conversation summary; not official SILE wording. Rule 703 and 1302 checked against SGX Mainboard rulebook on 6 Dec 2026; SILE legal cut-off not confirmed.","source":"ChatGPT CCP Paper 1 tutor Q6; reconstructed with express assumptions to remove ambiguity. Topic CG-T01.","answer_status":"PRACTICE","category":"ORIGINAL_PRACTICE","sitting":"Original revision practice · Paper 1","trap":"Distinguish signing from completion; a rumour is not always a leak, but the facts here establish lost confidentiality. A request for a halt does not guarantee a halt.","really_testing":"Binding disposal, pending approvals and market rumours","key_clue":"The signed disposal is material and the question establishes loss of confidentiality. Announce the terms and approvals still required. The issuer can request a trading halt if necessary to facilitate disclosure, but the Exchange retains discretion.","fastest_route":"Reject I and IV; only II, III and V remain.","tutor":{"A":["Corporate Governance — Binding disposal, pending approvals and market rumours","Continuous disclosure; material information; cumulative withholding requirements; discretionary trading halt."],"B":["A company has agreed to sell a major business, subject to approvals. Investors can be told both facts: the agreement exists, and completion is not certain. The market should not be left to trade on leaked information while waiting for approvals."],"C":["Material information must be announced if necessary to avoid a false market or likely to materially affect securities price/value. Rule 703(3) permits withholding only while all three conditions hold: no reasonable expectation of disclosure, confidentiality, and at least one permitted information category (incomplete proposal/negotiation, supposition or insufficient definiteness, internal management information, or trade secret). Rule 703(2) separately excludes disclosure that would breach law.",{"headers":["Condition","Question to ask"],"rows":[["Reasonable expectation","Would a reasonable person not expect disclosure?"],["Confidentiality","Is the information still confidential?"],["Permitted category","Does at least one of the four categories apply?"]]},"Under Mainboard Rule 1302, SGX may grant a trading halt or suspension upon issuer request, but need not do so. A halt normally cannot exceed three market days unless SGX agrees to a short extension, and may be changed to suspension.","SGX Mainboard Rules 702, 703(1)–(4); Appendix 7.1 Corporate Disclosure Policy. Rule 703: https://rulebook.sgx.com/rulebook/disclosure-material-information-0 ; Appendix: https://rulebook.sgx.com/rulebook/appendix-71-corporate-disclosure-policy\nSGX Mainboard Rule 1302: https://rulebook.sgx.com/rulebook/1302-0 ; Practice Note 13.1: https://rulebook.sgx.com/rulebook/practice-note-131-trading-halt-and-suspension"],"D":["The signed disposal is material and the question establishes loss of confidentiality. Announce the terms and approvals still required. The issuer can request a trading halt if necessary to facilitate disclosure, but the Exchange retains discretion."],"E":[{"headers":["Statement or issue","Analysis"],"rows":[["I","False — approvals do not automatically defer disclosure."],["II","True — material disposal and conditions should be announced."],["III","True — confidentiality lost."],["IV","False — NDA alone is not an exemption."],["V","True — halt is discretionary."]]},{"headers":["Answer option","Explanation"],"rows":[["A — I, II and III only","I is false: outstanding approvals do not automatically permit delay."],["B — II, III and V only","II, III and V are correct."],["C — I, IV and V only","I and IV are false."],["D — II, IV and V only","IV is false: the NDA does not independently excuse disclosure."]]}],"F":["Previously selected B, matching the practice key. This was an immediate remedial retest; delayed retention and written reasoning were not assessed.","Current written reasoning is not automatically assessed."],"G":["Distinguish signing from completion; a rumour is not always a leak, but the facts here establish lost confidentiality. A request for a halt does not guarantee a halt.","Constructed examination trap, not authenticated past-paper wording."],"H":["Reject I and IV; only II, III and V remain.",{"steps":["Check whether Rule 703(1) applies.","Check whether disclosure would breach law under Rule 703(2).","Test every Rule 703(3) condition.","If disclosure is required, announce accurately through SGXNET; consider a halt request if necessary."]}],"I":["Conditional deal ≠ automatic confidentiality exemption. Search: disposal, material information, conditions precedent, Rule 703, Rule 1302.","Use only permitted examination reference materials."],"J":["A material conditional disposal should be disclosed when no exemption applies, with any pending approvals clearly identified."]}}];
function mergeBundledTutor(bank,existing){
 const map=new Map(existing.map(q=>[q.id,q]));
 for(const q of validatePracticePack({format:PRACTICE_FORMAT,questions:[...CHAT_TUTOR_BATCH_2,...CHAT_TUTOR_BATCH_3]},bank))if(!map.has(q.id))map.set(q.id,q);
 return [...map.values()];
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

function renderOriginalPractice(){
 if(!DATA)return renderSetup();
 setScreen('<div class="eyebrow">Question bank</div><h1 class="pageTitle">Original practice</h1>'+
  '<p class="pageLead">New exam-style scenarios with an explanation for every option. Open a question in Learn mode to attempt it before seeing the practice key.</p>'+
  (originalPractice.length?'':'<p>Use Import study file in Offline data to add practice questions.</p><button id="openOfflineData" class="secondaryButton">Open Offline data</button>')+
  [1,2].map(number=>{
   const items=originalPractice.filter(q=>q.id.startsWith('P'+number+'-'));
   if(!items.length)return '';
   return '<section class="readSection"><h2>Paper '+number+' · '+items.length+' questions</h2>'+
    items.map(q=>'<button class="contentRow" data-practice-id="'+esc(q.id)+'"><strong>'+esc(q.id)+'</strong> · '+esc(q.label)+'</button>').join('')+'</section>';
  }).join(''));
 const openOfflineData=$('#openOfflineData');
 if(openOfflineData)openOfflineData.onclick=renderData;
 $$('[data-practice-id]').forEach(button=>button.onclick=()=>{
  const q=originalPractice.find(item=>item.id===button.dataset.practiceId);
  const group=DATA.subjects.find(s=>s.code===q.subjectCode);
  paper=group.paper;
  subject=group.code;
  mode='learn';
  $$('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
  $$('[data-paper]').forEach(b=>b.classList.toggle('active',Number(b.dataset.paper)===paper));
  renderSubjects();
  updateContext();
  openQuestion(q);
  $('#backBtn').textContent='Back to practice';
  $('#backBtn').onclick=()=>{document.body.classList.remove('focusMode');renderOriginalPractice();};
 });
}
function renderSetup(){setScreen('<div class="dataPanel"><div class="eyebrow">Setup</div><h1 class="pageTitle">Import SILE study data</h1><p>Choose your study file or backup. It will be stored on this iPad.</p><div class="dataActions">'+studyPicker+'</div></div>');bindStudyPicker()}

function validateStudyBank(dataset){
 if(!Array.isArray(dataset?.subjects)||dataset.subjects.length!==8)throw new Error('Expected an eight-subject SILE dataset');
 if(dataset.subjects.some(s=>!s||typeof s.code!=='string'||typeof s.subject!=='string'||![1,2].includes(s.paper))){
  throw new Error('Subject names, codes and paper numbers are required');
 }
 const questions=dataset.subjects.flatMap(s=>asList(s.questions));
 if(questions.length!==323)throw new Error('Expected 323 questions, found '+questions.length);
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
  const isPractice=input?.format===PRACTICE_FORMAT;
  if(!isPractice)validateStudyBank(input);
  if(isPractice&&!sourceBank)throw new Error('Import the complete study file first');
  const {originalPractice:embeddedPractice,revisionProgress,...dataset}=isPractice?sourceBank:input;
  if(revisionProgress!==undefined)validateBackupProgress(revisionProgress);
  const practiceById=new Map(originalPractice.map(question=>[question.id,question]));
  const pack=isPractice?input:embeddedPractice;
  if(pack!==undefined){
   for(const question of validatePracticePack(pack,dataset))practiceById.set(question.id,question);
  }
  const practice=mergeBundledTutor(dataset,validatePracticePack({format:PRACTICE_FORMAT,questions:[...practiceById.values()]},dataset));
  const bank=mergeStudyBank(dataset,practice);
  const records=flatten(bank);
  const entries=[['dataset',dataset],['original_practice_v1',practice]];
  const nextProgress=await dbPutAll(entries,revisionProgress);
  if(nextProgress)studyProgress=nextProgress;
  sourceBank=dataset;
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
 return {...sourceBank,originalPractice:{format:PRACTICE_FORMAT,questions:originalPractice},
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
  $('#practiceBtn').onclick=()=>{document.body.classList.remove('focusMode','navOpen');renderOriginalPractice();};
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
    originalPractice=await bootTimed(dbGet('original_practice_v1'),'Reading original practice')||[];
    if(sourceBank){originalPractice=mergeBundledTutor(sourceBank,originalPractice);DATA=mergeStudyBank(sourceBank,originalPractice);flat=flatten();}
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

