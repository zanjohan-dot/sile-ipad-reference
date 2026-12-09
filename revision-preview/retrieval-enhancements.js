/* Local evidence retrieval. No network calls, generated answers, or persistent question storage. */
(function(){
"use strict";
const STOP=new Set("the a an and or but on at in is are was were this that which what with from by to for as of it if can may should would then when where how why have has had be been into does do you your their they we such not only under section act rule company singapore person persons more less question correct following statement statements".split(" "));
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalize=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const tokens=s=>String(s||"").toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g)?.filter(w=>(w.length>1||/^[0-9]$/.test(w))&&!STOP.has(w))||[];
let lastText="",lastMatches=[],lastSubjectScope=false,lastAll=false,questionsOnly=false;

let bankView=false, bankSubject="", bankSource="";
const questionTypes={PAST:"Past-year questions",SAMPLE:"SILE sample questions",ORIGINAL_PRACTICE:"Original practice",OTHER:"Other course questions"};
const questionCategory=q=>{
 const category=String(q?.category||"").toUpperCase();
 return Object.hasOwn(questionTypes,category)?category:"OTHER";
};
const bankAllows=it=>!bankView||
 ((!bankSubject||it.code===bankSubject)&&
  (!bankSource||questionCategory(it.obj)===bankSource));

const HISTORY_KEY="sile_preview_paper2_search_history_v1";
let inputTimer=null,visibleLimit=3,returnToQuestion=null,returnLabel="Back to question";
function history(){
 try{
  const stored=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");
  return Array.isArray(stored)?stored.filter(s=>typeof s==="string").slice(0,12):[];
 }catch(_){return [];}
}
function saveHistory(values){
 try{localStorage.setItem(HISTORY_KEY,JSON.stringify(values));}catch(_){}
}
function remember(){
 const q=lastText.trim();
 if(q&&!similarSource){
  saveHistory([q,...history().filter(s=>normalize(s)!==normalize(q))].slice(0,12));
  showHistory();
 }
}
function showHistory(){
 const box=document.getElementById("findHistory");
 if(!box)return;
 const values=history();
 box.hidden=!values.length;
 box.innerHTML='<h2 class="sectionTitle">Recent searches</h2><div class="findControls">'+
  values.map((q,i)=>'<button class="secondaryButton" data-history="'+i+'">'+E(q.length>78?q.slice(0,78)+"…":q)+'</button>').join("")+
  '<button class="secondaryButton" id="clearFindHistory">Clear history</button></div>';
 box.querySelectorAll("[data-history]").forEach(el=>el.onclick=()=>{
  lastText=values[Number(el.dataset.history)];
  similarSource=null;
  document.getElementById("findQuery").value=lastText;
  submitSearch();
 });
 document.getElementById("clearFindHistory").onclick=()=>{saveHistory([]);showHistory();};
}
function open(it,resultIndex,focusSelector){
 remember();
 const context={paper,subject,mode};
 const searchState={lastText,lastAll,lastSubjectScope,questionsOnly,bankView,bankSubject,bankSource,similarSource,visibleLimit,returnToQuestion,returnLabel};
 const scroll=document.getElementById("screen").scrollTop;
 subject=it.code;paper=it.paper;
 if(bankView&&questionCategory(it.obj)==="ORIGINAL_PRACTICE")mode="learn";
 function sync(){
  document.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));
  document.querySelectorAll("[data-paper]").forEach(b=>b.classList.toggle("active",Number(b.dataset.paper)===paper));
  renderSubjects();
  updateContext();
 }
 sync();
 if(it.type==="RULE")openRule(it.obj);
 else if(it.type==="DEADLINE")openDeadline(it.obj);
 else if(it.type==="TRAP")openTrap(it.obj);
 else if(it.type==="PROCEDURE")openProcedure(it.obj);
 else if(it.type==="LESSON")openLesson(it.topicId);
 else if(it.type==="QUESTION")openQuestion(it.obj);
 const back=document.getElementById("backBtn");
 if(back){
  const label=document.getElementById("questionBackLabel");
  if(label){
   label.innerHTML='Back<span class="questionBackSuffix"> to results</span>';
   back.setAttribute("aria-label","Back to results");
  }else back.textContent="Back to results";
  back.onclick=()=>{
   ({paper,subject,mode}=context);
   ({lastText,lastAll,lastSubjectScope,questionsOnly,bankView,bankSubject,bankSource,similarSource,visibleLimit,returnToQuestion,returnLabel}=searchState);
   sync();
   render(true);
   document.querySelector(focusSelector||'[data-find-index="'+resultIndex+'"]')?.focus({preventScroll:true});
   document.getElementById("screen").scrollTop=scroll;
  };
 }
}
const aliases = [
 ["annual general meeting", "agm"],
 ["extraordinary general meeting", "egm"],
 ["personal data protection act", "pdpa"],
 ["securities and futures act", "sfa"],
 ["insolvency restructuring and dissolution act", "irda"],
 ["takeover code", "take over code"],
 ["goods and services tax", "gst"],
 ["intellectual property", "ip"],
 ["intellectual property office of singapore", "ipos"],
 ["monetary authority of singapore", "mas"],
 ["singapore exchange", "sgx"],
 ["competition and consumer commission of singapore", "cccs"],
 ["letter of demand", "lod"],
 ["ad valorem stamp duty", "avd"],
 ["private placement", "small group offer"],
 ["judicial management", "jm"],
 ["non disclosure agreement", "nda", "confidentiality agreement"],
 ["passing off", "misrepresenting goods as someone else's"],
 ["winding up", "wind up", "liquidation", "liquidate the company"],
 ["inability to pay", "cannot pay its debts", "company can t pay debts", "company cannot pay debts"],
 ["arrest of ship", "ship arrest", "arrest a vessel", "arrest a ship"],
 ["contract in restraint of trade", "non compete clause", "restraint of trade"],
 ["exclusive dealing", "exclusive supply arrangement"],
 ["substantial lessening of competition", "slc", "merger reduces competition"],
 ["transfer pricing", "related party pricing"],
 ["statutory demand", "formal demand for payment"],
 ["trade mark infringement","trademark infringement","similar logo","similar sign","likelihood of confusion"],
 ["relative grounds","earlier mark","earlier trademark","staywell"],
 ["revocation","non use","unused mark","stopped using mark"],
 ["patent novelty","prior art","prior disclosure","published invention"],
 ["inventive step","non obvious","mosaicking","person skilled in the art"],
 ["patent infringement","claim construction","claim elements","integers"],
 ["copyright ownership","employee created work","commissioned work","contract of service"],
 ["copyright subsistence","protected subject matter","artistic work"],
 ["copyright adaptation","translation","adapted work"],
 ["breach of confidence","confidential information","copied emails","downloaded files"],
 ["copyright remedies","account of profits","statutory damages"],
 ["ip licensing","exclusive licence","assignment of rights","royalty"],
 ["copyright","copyrite","copy right","copywrite"],
 ["trade mark","tradmark","trade-mark"],
 ["staywell","staywel","stay well"],
 ["mandatory general offer","mgo","mandatory offer"],
 ["voluntary general offer","vgo","voluntary offer"],
 ["right of first refusal","rofr"],
 ["right of first offer","rofo"],
 ["hub and spoke","concerted practice","information exchange"],
 ["concerted practice","concerted practise"],
 ["bid rigging","bidding competitively","collusive tendering","bid-rigging"],
 ["abuse of dominance","abuse of a dominant position","dominant position","section 47"],
 ["anti competitive agreement","section 34"],
 ["financial penalty","penalty calculation","fine"],
 ["overseas vendor registration","ovr"],
 ["withholding tax","wht","withhold"],
 ["royalty","royalties","royalites","royalities"],
 ["pillar two","pillar 2","global minimum tax","globe rules"],
 ["section 13w","s13w","13w","safe harbour"],
 ["section 10l","s10l","10l"],
 ["year of assessment","ya","basis period"]
];
const normalizedAliases = aliases.map(group=>group.map(normalize));
const contentTokens = s=>new Set(tokens(normalize(s)));
const text = v=>typeof v==="string"?v:Array.isArray(v)?v.map(text).join(" "):"";
const excluded = x=>String(x.obj?.answer_status||"").toUpperCase()==="EXCLUDED";
let indexedFlat=null,index=null,similarSource=null;

function addLookup(map,key,doc){
 if(!key)return;
 if(!map.has(key))map.set(key,[]);
 map.get(key).push(doc);
}

function sessionKey(s){
 const year=s.match(/\b20\d{2}\b/)?.[0];
 const number=s.match(/\b(?:s|session\s*)([12])\b/)?.[1]||
   (/\b(?:dec|december)\b/.test(s)?"2":/\b(?:jun|june)\b/.test(s)?"1":"");
 return year&&number?year+"-"+number:"";
}

const studyAliases=normalizedAliases.concat([
 ["arrest procedure","stop a vessel from leaving","keep a ship in port","ship arrest"],
 ["scheme of arrangement","restructuring plan","plan with its creditors","negotiate with creditors"],
 ["trade mark","trademark","brand logo"],
 ["stamp duty","transfer of property"]
].map(group=>group.map(normalize)));
// Fit a TF-IDF classifier to labelled course topics in the locally imported bank.
function studyFeatures(value){
 const query=normalize(value);
 const features=contentTokens(query);
 for(const group of studyAliases){
  if(group.some(phrase=>containsPhrase(query,phrase)))for(const word of contentTokens(group[0]))features.add(word);
 }
 return new Set([...features].filter(word=>word.length>=3&&/[a-z]/.test(word)).map(word=>
  word.length>5?word.replace(/ies$/,"y").replace(/(?:ing|ed|s)$/,""):word));
}
function fitStudyTopics(items){
 const topics=new Map();
 for(const item of items){
  const key=item.type==="LESSON"?item.topicId:item.type==="QUESTION"?item.obj.topic:null;
  if(!key||excluded(item))continue;
  if(!topics.has(key))topics.set(key,{key,counts:new Map(),examples:[],paper:item.paper,code:item.code});
  const row=topics.get(key);
  let features;
  if(item.type==="LESSON"){
   row.lesson=item;
   row.labelFeatures=studyFeatures(item.title);
   features=studyFeatures(item.title+" "+item.text);
  }else{
   const q=item.obj;
   features=studyFeatures([q.stem,q.tested_rule,q.really_testing,q.subtopic,text(q.keywords)].filter(Boolean).join(" "));
   row.examples.push({item,features});
  }
  for(const term of features)row.counts.set(term,(row.counts.get(term)||0)+1);
 }
 const frequency=new Map();
 for(const row of topics.values())for(const token of row.counts.keys())frequency.set(token,(frequency.get(token)||0)+1);
 const idf=new Map([...frequency].map(([token,count])=>[token,Math.log(1+topics.size/(1+count))]));
 for(const row of topics.values()){
  const weights=new Map([...row.counts].map(([token,count])=>[token,idf.get(token)*Math.log1p(count)]));
  const norm=Math.hypot(...weights.values())||1;
  row.vector=new Map([...weights].map(([token,value])=>[token,value/norm]));
 }
 return {topics:[...topics.values()],idf};
}
function classifyStudyQuery(query,model){
 const features=studyFeatures(query), terms=[...features].filter(term=>model.idf.has(term));
 if(!terms.length||terms.length/Math.max(1,features.size)<.42)return [];
 return model.topics.filter(row=>(lastAll||row.paper===paper)&&(!lastSubjectScope||!subject||row.code===subject))
  .map(row=>{
   const matched=terms.filter(term=>row.vector.has(term));
   const strength=matched.reduce((sum,term)=>sum+row.vector.get(term)*model.idf.get(term),0);
   const labelMatch=matched.filter(term=>row.labelFeatures?.has(term));
   const labelBonus=labelMatch.length>=2?.08:0;
   return {row,matched,score:strength/(Math.hypot(...terms.map(term=>model.idf.get(term)))||1)+labelBonus};
  }).filter(hit=>hit.score>=.09&&(hit.matched.length>=2||terms.length===1&&model.idf.get(terms[0])>=3))
  .sort((a,b)=>b.score-a.score).slice(0,3).map(({row,matched})=>{
   const examples=row.examples.map(({item,features})=>({item,score:matched.reduce((sum,term)=>sum+(features.has(term)?model.idf.get(term):0),0)}))
    .sort((a,b)=>b.score-a.score);
   return {title:row.lesson?.title||row.examples[0]?.item.obj.subtopic||row.key,lesson:row.lesson,
    question:examples[0]?.item,subject:row.lesson?.subject||examples[0]?.item.subject};
  });
}
function questionTeaching(q){
 const out=[q.tested_rule,q.explanation,q.really_testing,q.authority,...Object.values(q.option_expl||{})];
 for(const key of Object.keys(q)){
  const value=q[key];
  if(!value||typeof value!=="object"||!Array.isArray(value.sections)&&!Array.isArray(value.terms))continue;
  out.push(value.plain);
  for(const section of value.sections||[])out.push(section.title,...(section.blocks||[]));
  for(const term of value.terms||[])out.push(term.term,term.plain);
  for(const option of Object.values(value.options||{}))if(option&&typeof option==="object"){out.push(option.reason);for(const detail of option.statementDetails||[]){if(typeof detail==="string")out.push(detail);else if(detail&&typeof detail==="object")out.push(...Object.values(detail));}}
 }
 return out.map(text).filter(Boolean);
}
function studyPassages(item){
 const obj=item.obj;
 let fields;
 if(item.type==="QUESTION")fields=questionTeaching(obj);
 else if(item.type==="LESSON")fields=[obj.basic_rule,obj.big_picture,obj.exam_application,
  ...Object.values(obj.core_concepts||{}).flatMap(concept=>[concept.plain,concept.legal])];
 else fields=[obj.rule,obj.detail];
 return fields.map(text).flatMap(field=>field.split(/\n+|(?<=[.!?])\s+/))
  .map(line=>line.trim()).filter(line=>line.length>=35&&line.length<=480)
  .map(line=>({line,terms:contentTokens(line)}));
}
function makeIndex(items){
 const docs=[],postings=new Map(),ids=new Map(),sessions=new Map(),stems=new Map(),optionLookup=new Map();
 const lessons=new Map(items.filter(it=>it.type==="LESSON").map(it=>[it.topicId,it.title]));
 const lessonDocs=new Map();
 const subjects=new Map(items.map(it=>[normalize(it.subject),it.code]));
 const codes=new Map([...subjects.values()].map(code=>[normalize(code),code]));
 for(const it of items){
  const q=it.type==="QUESTION"?it.obj:null;
  const title=normalize(it.title);
  const stem=q?normalize(q.stem):"";
  const options=q?Object.values(q.options||{}).map(normalize).filter(Boolean):[];
  const topic=q?normalize([q.topic,lessons.get(q.topic),q.subtopic].join(" ")):"";
  const issue=q?contentTokens([q.tested_rule,q.really_testing,q.subtopic,text(q.keywords),q.authority].join(" ")):new Set();
  const key=Number(normalize(q?.qno).match(/\b\d+\b/)?.[0])||null;
  const sitting=normalize(q?.sitting);
  const weighted=new Map();
  const add=(value,weight)=>{
   const frequency=new Map();
   for(const word of tokens(normalize(value)))frequency.set(word,(frequency.get(word)||0)+1);
   for(const [word,count] of frequency)weighted.set(word,(weighted.get(word)||0)+weight*(1+Math.log(Math.min(count,4))*.25));
  };
  add(title,6);
  add(it.text,1);
  add([it.subject,it.code,topic].join(" "),q?3:2);
  if(q){
   add([stem,options.join(" ")].join(" "),5);
   add([q.authority,q.tested_rule,text(q.keywords)].join(" "),3);
   add(questionTeaching(q).join(" "),2);
  }
  const passages=q?[stem,...options,topic,normalize(q.authority),normalize(q.tested_rule),...questionTeaching(q).map(normalize)]:[title,normalize(it.text)];
  const doc={it,stem,options,topic,issue,key,sitting,passages,title,questionWords:q?contentTokens([stem,...options].join(" ")):null,studyPassages:studyPassages(it)};
  docs.push(doc);
  if(it.type==="LESSON")lessonDocs.set(it.topicId,doc);
  addLookup(ids,normalize(q?.id),doc);
  addLookup(stems,stem,doc);
  for(const option of new Set(options))addLookup(optionLookup,option,doc);
  addLookup(sessions,sitting,doc);
  if(key)addLookup(sessions,sitting+" q"+normalize(q.qno),doc);
  if(q?.category==="PAST")addLookup(sessions,sessionKey(sitting),doc);
  for(const [word,weight] of weighted){
   if(!postings.has(word))postings.set(word,[]);
   postings.get(word).push({doc,weight});
  }
 }
 const glossary=new Map();
 for(const group of DATA.subjects||[]){
  for(const entry of Array.isArray(group.teach?.glossary)?group.teach.glossary:[]){
   if(typeof entry.term!=="string"||typeof entry.plain!=="string"||!entry.plain.trim())continue;
   const names=new Set([normalize(entry.term),normalize(entry.term.replace(/\s*\([^)]*\)\s*$/,"")),
    normalize(entry.term.match(/\(([A-Z][A-Z0-9]{2,8})\)$/)?.[1])]);
   for(const name of names)addLookup(glossary,name,{...entry,paper:Number(group.paper),code:group.code});
  }
 }
 const verifiedClaims=new Map();
 for(const claim of Array.isArray(DATA.verifiedStudyClaims)?DATA.verifiedStudyClaims:[]){
  const lesson=lessonDocs.get(claim?.topicId)?.it;
  if(!lesson||!Array.isArray(claim.queries)||!claim.answer?.trim?.()||!claim.plain?.trim?.()||
     !claim.source?.title?.trim?.()||!claim.source.locator?.trim?.()||!claim.source.passage?.trim?.())continue;
  const related=ids.get(normalize(claim.questionId))?.[0]?.it;
  const question=related?.obj.topic===lesson.topicId&&!excluded(related)?related:null;
  const row={claim,lesson,question};
  for(const query of claim.queries){
   if(typeof query!=="string"||!normalize(query))continue;
   addLookup(verifiedClaims,normalize(query),row);
  }
 }
 return {docs,postings,ids,sessions,stems,optionLookup,subjects,codes,lessonDocs,glossary,verifiedClaims,spelling:new Map(),studyTopics:null};
}

function getIndex(){
 if(indexedFlat!==flat){index=makeIndex(flat);indexedFlat=flat;}
 return index;
}

function containsPhrase(value,phrase){
 return value===phrase||(" "+value+" ").includes(" "+phrase+" ");
}

function editDistanceOne(a,b){
 if(a===b||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return editDistanceOne(b,a);
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||
   (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}

function spellingCandidates(word,idx){
 if(idx.spelling.has(word))return idx.spelling.get(word);
 const matches=[];
 for(const candidate of idx.postings.keys()){
  if(editDistanceOne(word,candidate))matches.push(candidate);
  if(matches.length>6)break;
 }
 const result=matches.length<=6?matches:[];
 // Keep repeated spelling work bounded when a long session contains many queries.
 if(idx.spelling.size>=512)idx.spelling.clear();
 idx.spelling.set(word,result);
 return result;
}

function matchesOptions(remainder,options){
 if(!options.length)return !remainder;
 const unlabelled=remainder.replace(/^[a-h] /,"");
 for(let i=0;i<options.length;i++){
  const option=options[i];
  for(const value of new Set([remainder,unlabelled])){
   if(value===option||value.startsWith(option+" ")){
    if(matchesOptions(value.slice(option.length).trimStart(),options.filter((_,j)=>j!==i)))return true;
   }
  }
 }
 return false;
}

function questionMatch(doc,query){
 if(!doc.stem)return false;
 if(query===doc.stem)return true;
 return doc.options.length>0&&query.startsWith(doc.stem+" ")&&
   matchesOptions(query.slice(doc.stem.length+1),doc.options);
}

function structuredMatches(query,idx){
 const exactId=idx.ids.get(query);
 if(exactId)return {docs:exactId,idMatch:true};
 if(/^(?:please )?(?:explain|what is|what s|help me understand) /.test(query)){
  const mentioned=[...idx.ids].flatMap(([id,docs])=>containsPhrase(query,id)?docs:[]);
  if(mentioned.length)return {docs:mentioned,idMatch:true};
 }
 const complete=idx.sessions.get(query);
 if(complete)return {docs:complete,idMatch:false};
 const numbered=query.match(/(?:^| )(?:q\s*|question\s+)(\d{1,3})$/);
 const key=numbered?Number(numbered[1]):null;
 let session=numbered?query.slice(0,numbered.index).trim():query;
 const direct=idx.sessions.get(session);
 if(direct)return {docs:direct.filter(d=>!key||d.key===key),idMatch:false};
 const paperMatch=session.match(/\bpaper\s*([12])\b/);
 const scopePaper=Number(paperMatch?.[1])||null;
 if(paperMatch)session=session.replace(paperMatch[0],"").replace(/\bccp\b/,"").trim();
 let code="";
 for(const [name,subjectCode] of [...idx.subjects,...idx.codes]){
  if(name&&containsPhrase(session,name)){
   code=subjectCode;
   session=session.replace(name," ").trim().replace(/\s+/g," ");
   break;
  }
 }
 const compact=session.match(/^(?:(?:dec(?:ember)?|jun(?:e)?) 20\d{2}|20\d{2} (?:(?:s|session\s*)[12](?: (?:dec(?:ember)?|jun(?:e)?))?)|(?:dec(?:ember)?|jun(?:e)?) 20\d{2} \d{1,3})$/);
 if(!key&&compact&&/ \d{1,3}$/.test(session)){
  const number=session.match(/ (\d{1,3})$/)[1];
  return structuredMatches(query.slice(0,-number.length)+"q"+number,idx);
 }
 const docs=compact?idx.sessions.get(sessionKey(session)):null;
 if(!docs&&!compact&&!numbered?.index&&key)return {docs:idx.docs.filter(d=>d.key===key),idMatch:false};
 if(docs||compact)return {docs:(docs||[]).filter(d=>(!key||d.key===key)&&(!scopePaper||d.it.paper===scopePaper)&&(!code||d.it.code===code)),idMatch:false};
 return null;
}

function evidence(){
 if(!DATA)return [];
 const query=normalize(lastText);
 if(!query&&!bankView)return [];
 const idx=getIndex();
 const allowed=d=>(!questionsOnly||d.it.type==="QUESTION")&&bankAllows(d.it)&&(lastAll||d.it.paper===paper)&&(!lastSubjectScope||!subject||d.it.code===subject);
 if(!query)return idx.docs.filter(allowed).map(d=>d.it);
 if(similarSource){
  const source=idx.ids.get(normalize(similarSource.id))?.[0];
  if(!source)return [];
  return idx.docs.filter(d=>d.key&&d!==source&&allowed(d)&&!excluded(d.it)).map(d=>{
   const sameTopic=d.it.obj.topic&&d.it.obj.topic===source.it.obj.topic;
   let common=0,rare=0,weight=0;
   for(const t of source.issue)if(d.issue.has(t)){
    common++;
    const frequency=idx.postings.get(t)?.length||0;
    if(frequency<idx.docs.length*.18)rare++;
    weight+=Math.log(1+idx.docs.length/(1+frequency));
   }
   const score=weight/Math.sqrt(Math.max(1,Math.min(d.issue.size,source.issue.size)))+(sameTopic?6:0)+(d.stem&&d.stem===source.stem?12:0);
   return {...d.it,score,similar:sameTopic||(common>=2&&rare>=1&&common/Math.max(1,Math.min(source.issue.size,d.issue.size))>=.15)};
  }).filter(x=>x.similar).sort((a,b)=>b.score-a.score);
 }
 const structured=structuredMatches(query,idx);
 if(structured){
  const hits=structured.docs.filter(allowed).map(d=>({...d.it,idMatch:structured.idMatch,score:1,matched:[]}));
  if(!questionsOnly){const seen=new Set();for(const hit of [...hits]){if(hit.type!=="QUESTION"||excluded(hit))continue;const lesson=idx.lessonDocs.get(hit.obj.topic);if(lesson&&allowed(lesson)&&!seen.has(lesson.it.topicId)){seen.add(lesson.it.topicId);hits.push({...lesson.it,score:.2,matched:[]});}}}
  return hits;
 }
 const terms=contentTokens(query);
 const expanded=new Map();
 for(const group of normalizedAliases){
  const match=group.find(p=>containsPhrase(query,p));
  if(!match)continue;
  for(const phrase of group)if(phrase!==match)expanded.set(phrase,[...contentTokens(phrase)]);
 }
 const work=new Map();
 function candidate(doc){
  if(!work.has(doc))work.set(doc,{score:0,matched:new Set(),alternate:false});
  return work.get(doc);
 }
 for(const word of terms){
  const literal=idx.postings.get(word);
  const alternatives=!literal&&word.length>=5&&/^[a-z]+$/.test(word)&&terms.size<=8?spellingCandidates(word,idx):[];
  for(const variant of literal?[word]:alternatives){
   const postings=idx.postings.get(variant);
   const idf=Math.log(1+(idx.docs.length+.5)/(postings.length+.5));
   for(const {doc,weight} of postings){
    if(!allowed(doc))continue;
    const row=candidate(doc);
    row.matched.add(word);
    row.score+=idf*weight*(literal?1:.5);
   }
  }
 }
 for(const [phrase,words] of expanded){
  if(!words.length||words.some(t=>!idx.postings.has(t)))continue;
  const seed=words.reduce((a,b)=>idx.postings.get(a).length<=idx.postings.get(b).length?a:b);
  for(const {doc} of idx.postings.get(seed)){
   if(!allowed(doc)||!doc.passages.some(p=>containsPhrase(p,phrase)))continue;
   const row=candidate(doc);
   row.alternate=true;
   row.score=Math.max(row.score,30+words.length*3);
  }
 }

 for(const doc of [...(idx.stems.get(query)||[]),...(idx.optionLookup.get(query)||[])])if(allowed(doc))candidate(doc);
 // Very short stems and options can consist entirely of stop words.
 if(query.length>10)for(const doc of idx.docs)if(doc.stem&&query.startsWith(doc.stem+" ")&&allowed(doc))candidate(doc);
 const out=[];
 const distinctive=bankView&&terms.size>=10?[...terms].filter(word=>{
  const frequency=idx.postings.get(word)?.length||0;
  return frequency>0&&frequency<idx.docs.length*.12;
 }):[];
 for(const [doc,row] of work){
  const exact=questionMatch(doc,query);
  const phrase=doc.options.includes(query)||(query.length>=5&&doc.passages.some(p=>containsPhrase(p,query)));
  const coverage=row.matched.size/Math.max(1,terms.size);
  const related=doc.questionWords&&distinctive.filter(word=>doc.questionWords.has(word)).length>=3;
  if(!exact&&!phrase&&!row.alternate&&!related&&(coverage<.55||row.score<6))continue;
  if(excluded(doc.it)&&!exact&&!phrase)continue;
  const primary=doc.stem&&containsPhrase(doc.stem,query);
  const standaloneOption=doc.options.includes(query);
  const option=standaloneOption||doc.options.some(p=>containsPhrase(p,query));
  const wordingHits=doc.questionWords?[...terms].filter(word=>doc.questionWords.has(word)).length:0;
  const wordingCoverage=wordingHits/Math.max(1,terms.size);
  let score=row.score*(.25+.75*coverage)+(standaloneOption?280:primary?190:option?145:phrase?75:0)+
   (containsPhrase(doc.topic,query)?135:0)+(questionsOnly?100*wordingCoverage:0);
  // ChatGPT-generated practice ranks just below official course questions with similar wording.
  if(doc.it.obj?.practiceSource==='chatgpt'&&!exact)score*=.65;
  out.push({...doc.it,score,matched:[...row.matched],exact,wordingCoverage});
 }
 const rank=(a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score;
 out.sort(rank);
 const linked=new Set(out.filter(x=>x.type==="LESSON").map(x=>x.topicId));
 for(const hit of out.filter(x=>x.type==="QUESTION"&&!excluded(x)).slice(0,6)){
  const lesson=idx.lessonDocs.get(hit.obj.topic);
  if(!lesson||!allowed(lesson)||linked.has(lesson.it.topicId))continue;
  linked.add(lesson.it.topicId);
  out.push({...lesson.it,score:hit.score*.2,matched:[],exact:false});
 }
 return out.sort(rank);

}
function showSimulationTools(){
 const container=document.getElementById("findSimulationTools");
 if(!container||!window.SILESIM)return;
 container.hidden=questionsOnly;
 if(questionsOnly)return;
 const results=document.getElementById("findSimulationMatches");
 const ids=similarSource?[]:window.SILESIM.keysFor(lastText).slice(0,3);
 const privateMatches=similarSource?"":window.SILETOOLS?.searchCards(lastText,lastSubjectScope?subject:null)||"";
 const hasMatches=Boolean(ids.length||privateMatches);
 results.hidden=!hasMatches;
 results.innerHTML=hasMatches?'<h2 class="sectionTitle">Related tools</h2><div class="toolLaunchGrid">'+window.SILESIM.buttons(ids)+privateMatches+'</div>':"";
 const screen=document.getElementById("screen");
 const back=(position,button)=>{
  const openGroups=Array.from(container.querySelectorAll("details"),group=>group.open);
  const fromMenu=Boolean(button.closest("details"));
  render(true);
  const menu=document.getElementById("findSimulationMenu");
  document.querySelectorAll("#findSimulationTools details").forEach((group,i)=>{group.open=Boolean(openGroups[i]);});
  const area=fromMenu?menu:document.getElementById("findSimulationMatches");
  const attr=button.hasAttribute("data-simulation-topic")?"data-simulation-topic":button.hasAttribute("data-calc")?"data-calc":"data-decision";
  const target=[...area.querySelectorAll("["+attr+"]")].find(item=>item.getAttribute(attr)===button.getAttribute(attr));
  (target||document.getElementById("findQuery")).focus({preventScroll:true});
  screen.scrollTop=position;
 };
 window.SILESIM.bind(container,back);
 window.SILETOOLS?.bindPrivate(results,back);
}
function keywordSnippet(question, query){
 const terms=contentTokens(query);
 const options=Object.values(question.options||{}).filter(value=>typeof value==="string");
 const parts=[text(question.stem),...options].map((value,index)=>{
  const words=[...value.matchAll(/[a-z0-9]+/gi)];
  const hits=words.filter(word=>terms.has(word[0].toLowerCase()));
  const exact=containsPhrase(normalize(value),normalize(query));
  return {value,index,hits,score:(exact?100:0)+new Set(hits.map(word=>word[0].toLowerCase())).size};
 });
 const best=parts.sort((a,b)=>b.score-a.score)[0];
 const match=best.hits[0]?.index??0;
 let from=Math.max(0,match-70);
 if(from>0){const space=best.value.indexOf(" ",from);if(space>=0&&space<match)from=space+1;}
 const to=Math.min(best.value.length,from+265);
 let html=from>0?"…":"",cursor=from;
 for(const word of best.hits){
  const end=word.index+word[0].length;
  if(word.index<from||end>to)continue;
  html+=E(best.value.slice(cursor,word.index))+"<mark>"+E(word[0])+"</mark>";
  cursor=end;
 }
 return {html:html+E(best.value.slice(cursor,to))+(to<best.value.length?"…":""),option:best.index>0&&best.score>0};
}
function show(){
 const box=document.getElementById("findResults");
 if(!box)return;
 const answer=document.getElementById("recordedAnswer");
 answer.replaceChildren();
 showSimulationTools();
 lastMatches=evidence();
 try{if(!questionsOnly&&!bankView&&!similarSource)window.SILEUX2?.searchOverview(lastText,lastMatches);else{const o=document.getElementById("searchOverview");if(o)o.innerHTML="";}}catch(err){console.error(err);}
 if(!DATA){if(lastText.trim()&&!similarSource)showProvision(answer);box.textContent="Import your study file to search the question bank.";return;}
 if(!lastText.trim()&&!bankView){
  box.innerHTML='<div class="emptyHint">Search by question text, answer choice, question ID, legal term or citation.</div>';
  return;
 }
 const hasAnswer=!similarSource&&!questionsOnly&&showRecordedAnswer(answer);
 if(!lastMatches.length){
  box.innerHTML=hasAnswer?"":'<div class="emptyHint">'+(similarSource?"No related questions found.":questionsOnly?"No questions matched. Try a company name, a distinctive phrase or fewer filters.":"No local matches. Try a distinctive phrase or question ID and check the paper filters.")+'</div>';
  return;
 }
 const groups=["Exact Question Matches","Questions matching your keywords",bankView&&!lastText.trim()?"Past-year questions":"Similar Past-Year Questions","SILE Sample Questions","Original Practice",questionsOnly?"Other course questions":"Learning Materials","Legal References","Excluded Questions"];
 const rows=groups.map(()=>[]);
 const excludedGroup=groups.length-1;
 const groupIndex=x=>{
  if(excluded(x))return excludedGroup;
  if(x.exact||x.idMatch)return 0;
  if(x.type==="QUESTION"){
   if(questionsOnly&&x.wordingCoverage>=.6)return 1;
   const category=questionCategory(x.obj);
   return category==="PAST"?2:category==="SAMPLE"?3:category==="ORIGINAL_PRACTICE"?4:5;
  }
  return x.type==="LESSON"?5:6;
 };
 lastMatches.forEach((x,i)=>rows[groupIndex(x)].push({x,i}));
 const count=lastMatches.length-rows[excludedGroup].length;
 box.innerHTML='<div class="listHeader"><h2>'+(similarSource?'Questions on related issues':bankView&&!lastText.trim()?'Browse questions':'Search results')+'</h2><div class="listCount">'+
   count+(bankView&&!lastText.trim()?' questions':' matches')+(rows[excludedGroup].length?' · '+rows[excludedGroup].length+' excluded':'')+'</div></div>'+
   (similarSource?'<p class="pageLead">Related issues from '+E(similarSource.id)+'. Review each question’s facts and recorded answer separately.</p>':'')+
   rows.map((group,g)=>{
    if(!group.length)return "";
    const shown=bankView&&!lastText.trim()?group.slice(0,Math.max(25,visibleLimit)):group.slice(0,visibleLimit);
    return '<section class="readSection"><h2>'+groups[g]+' ('+group.length+')</h2>'+
     shown.map(({x,i})=>{
      const snippet=x.type==="QUESTION"?keywordSnippet(x.obj,lastText):{html:E(String(x.text).slice(0,350))};
      const kind=x.type==="QUESTION"?({PAST:"Past question",SAMPLE:"SILE sample",ORIGINAL_PRACTICE:"Original practice"}[x.obj.category]||"Question"):x.type;
      return '<button class="contentRow" data-find-index="'+i+'"><div class="rowTop"><span class="rowType">'+E(kind)+'</span><span class="rowMeta">Paper '+E(x.paper)+' · '+E(x.subject)+'</span></div><div class="rowTitle">'+E(x.type==="QUESTION"?(x.obj.id||x.title):x.title)+'</div><div class="rowExcerpt">'+
       (snippet.option?'<strong>Matching answer-choice wording</strong> ':'')+snippet.html+'</div><div class="sourceMeta">'+
       E([x.obj?.sitting,x.obj?.answer_status].filter(Boolean).join(" · "))+'</div></button>';
     }).join("")+
     (shown.length<group.length?'<p class="readerMeta">Showing '+shown.length+' of '+group.length+'</p>':'')+'</section>';
   }).join("")+(rows.some(group=>group.length>(bankView&&!lastText.trim()?Math.max(25,visibleLimit):visibleLimit))?'<button class="secondaryButton" id="showMoreMatches">Show more results</button>':'');
 box.querySelectorAll("[data-find-index]").forEach(el=>el.onclick=()=>open(lastMatches[Number(el.dataset.findIndex)],Number(el.dataset.findIndex)));
 const more=document.getElementById("showMoreMatches");
 if(more)more.onclick=()=>{visibleLimit+=10;show();};
}
function plainStudyNote(value){
 const note=text(value).trim();
 if(!note)return "";
 const excerpt=note.length>750?note.slice(0,note.lastIndexOf(" ",750)>0?note.lastIndexOf(" ",750):750)+"…":note;
 return '<div class="studyPlainNote"><h3>In plain English</h3><p>'+E(excerpt)+'</p></div>';
}
function teachingParagraph(label,value){
 const content=text(value).trim();
 return content?'<p><strong>'+E(label)+'</strong> '+E(content)+'</p>':"";
}
function teachingDetails(lesson, label, options={}){
 if(!lesson)return "";
 const {example,how_it_works,exam_trap_plain}=lesson.obj;
 const steps=Array.isArray(how_it_works)?how_it_works.filter(step=>typeof step==="string"&&step.trim()).slice(0,5):[];
 const worked=example?.facts&&example?.working&&example?.result&&example?.source?
  '<details class="readSection"><summary>'+E(label)+'</summary>'+
  teachingParagraph("What happened",example.facts)+teachingParagraph("How it works",example.working)+
  teachingParagraph("Outcome in this example",example.result)+'<p class="sourceMeta">'+E(example.source)+'</p></details>':"";
 return worked+(steps.length?'<details class="readSection"><summary>What to check</summary><ol class="numberedList">'+
  steps.map(step=>'<li>'+E(step)+'</li>').join("")+'</ol></details>':"")+
  (!options.hideTrap&&text(exam_trap_plain).trim()?'<details class="readSection"><summary>Common exam trap</summary>'+
  '<p>'+E(text(exam_trap_plain))+'</p></details>':"");
}
function explanationQuery(value){
 return normalize(value).replace(/^(?:please )?(?:can you |could you |could u |can u )?(?:explain(?: to me)?(?: in (?:plain english|layman s terms|layman terms))?|what (?:does|do|is|are)|define) (?:what |the meaning of )?/,"")
  .replace(/ (?:mean|means|meaning|in plain english|in layman s terms|in layman terms|simply)(?: please)?$/,"")
  .replace(/ please$/,"");
}
function showVerifiedClaim(box){
 const claims=getIndex().verifiedClaims;
 const matches=(claims.get(normalize(lastText))||claims.get(explanationQuery(lastText))||[])
  .filter(({lesson})=>(lastAll||lesson.paper===paper)&&(!lastSubjectScope||!subject||lesson.code===subject));
 if(matches.length!==1)return false;
 const [{claim,lesson,question}]=matches;
 box.innerHTML='<section class="readSection questionKey"><h2>Answer from SILE materials</h2>'+
   '<p><strong>'+E(claim.answer)+'</strong></p>'+teachingParagraph("Why",claim.plain)+
  teachingDetails(lesson,"See a worked example",{hideTrap:mode==="learn"})+
  '<details id="verifiedSource"><summary>Show SILE source</summary><p class="sourceMeta">'+
  E(claim.source.title+' · '+claim.source.locator)+'</p><blockquote>'+E(claim.source.passage)+'</blockquote></details>'+
  '<div class="studyActions"><button class="secondaryButton" id="openVerifiedLesson">Read related lesson</button>'+
  (question?'<button class="secondaryButton" id="openVerifiedQuestion">Open '+E(question.obj.id)+'</button>':'')+'</div></section>';
 for(const [id,item] of [["openVerifiedLesson",lesson],["openVerifiedQuestion",question]]){
  const button=document.getElementById(id);
  if(button)button.onclick=()=>{
   const wasOpen=document.getElementById("verifiedSource").open;
   open(item,undefined,"#"+id);
   const back=document.getElementById("backBtn");
   if(!back)return;
   const restore=back.onclick;
   back.onclick=()=>{restore();document.getElementById("verifiedSource").open=wasOpen;};
  };
 }
 return true;
}
function studyExcerpt(query,doc,fallback){
 const terms=contentTokens(query);
 let result=fallback,best=1;
 for(const {line,terms:words} of doc?.studyPassages||[]){
  const score=[...terms].filter(word=>words.has(word)).length;
  if(score>best){best=score;result=line;}
 }
 return result;
}
function showStudyMatches(box){
 const idx=getIndex();
 idx.studyTopics??=fitStudyTopics(flat);
 const query=explanationQuery(lastText);
 const related=classifyStudyQuery(query,idx.studyTopics);
 if(!related.length){
  return false;
 }
 const primary=related[0];
 const lesson=primary.lesson;
 const rule=lesson&&studyExcerpt(query,idx.lessonDocs.get(lesson.topicId),"");
 const overview=lesson&&text(lesson.obj.big_picture);
 box.innerHTML='<section class="readSection"><h2>What your study bank says</h2>'+
  (lesson?'<h3>'+E(lesson.title)+'</h3>'+plainStudyNote(overview||rule)+
   (rule&&rule!==overview?'<p><strong>Relevant passage</strong> '+E(rule)+'</p>':''):'')+
  '<p class="sourceMeta">I found a related rule. The outcome depends on which facts and exceptions apply to your scenario.</p>'+
  teachingDetails(lesson,"See a related worked example",{hideTrap:mode==="learn"})+
  related.map((hit,i)=>'<div class="studyActions">'+
   (hit.lesson?'<button class="secondaryButton" data-study-lesson="'+i+'">Read '+E(hit.title)+'</button>':'')+
   (hit.question?'<button class="secondaryButton" data-study-question="'+i+'">Open related question '+E(hit.question.obj.id)+'</button>':'')+'</div>').join("")+'</section>';
 box.querySelectorAll("[data-study-lesson],[data-study-question]").forEach(button=>{
  button.onclick=()=>{
   const hit=related[Number(button.dataset.studyLesson??button.dataset.studyQuestion)];
   const type=button.dataset.studyLesson===undefined?"question":"lesson";
   const selector='[data-study-'+type+'="'+(button.dataset.studyLesson??button.dataset.studyQuestion)+'"]';
   open(hit[type],undefined,selector);
  };
 });
 return true;
}
function showRecordedAnswer(box){
 const exact=lastMatches.filter(it=>it.type==="QUESTION"&&(it.idMatch||it.exact));
 if(!exact.length){
  if(!lastText.trim())return false;
  const expectedExplanation=explanationQuery(lastText)!==normalize(lastText);
  const supported=showVerifiedClaim(box)||showProvision(box)||showPlainSearch(box)||showStudyMatches(box);
  if(!supported&&expectedExplanation){
   box.textContent="I couldn’t find a supported explanation in your study bank. Try the legal term, provision or question ID.";
   return true;
  }
  return supported;
 }
 if(exact.length>1){
  box.textContent="Several records match this wording. Use the question ID or choose a result.";
  return true;
 }
 const [item]=exact, q=item.obj;
 const status=String(q.answer_status||"").toUpperCase();
 const hasKey=(status==="OFFICIAL"||status==="DERIVED"||status==="PRACTICE")&&q.answer;
 const label=status==="OFFICIAL"?"Official SILE answer":status==="DERIVED"?"Derived answer · subject to audit":status==="PRACTICE"?"Original practice key":status==="EXCLUDED"?"Excluded from practice":"Unresolved · unscored";
 const key=hasKey?q.answer:"No settled answer recorded";
 const option=hasKey?q.options?.[key]:"";
 const details='<p>'+E(key)+'</p>'+(option?'<div>'+E(option)+'</div>':'')+'<div class="sourceMeta">'+E(label)+'</div>'+
  (hasKey?plainStudyNote(q.really_testing||q.fastest_route||q.tested_rule):'');
 box.innerHTML='<section class="readSection questionKey"><h2>Recorded answer · '+E(q.id)+'</h2>'+
  (mode==="learn"&&hasKey?'<details><summary>Show recorded answer</summary>'+details+'</details>':details)+
  '<div class="studyActions"><button class="secondaryButton" id="openRecordedAnswer">Open source question</button></div></section>';
 document.getElementById("openRecordedAnswer").onclick=()=>open(item,lastMatches.indexOf(item),"#openRecordedAnswer");
 return true;
}
// Use simple wording changes and the glossary already present in the local study bank.
const plainPhrases={
 "in the event that":"if",
 "prior to":"before",
 "subsequent to":"after",
 "in accordance with":"under",
 "by virtue of":"because of",
 "for the avoidance of doubt":"to make this clear",
 "notwithstanding":"despite",
 "shall not":"must not"
};

function explainPastedText(value,subjects){
 const input=value.trim();
 const simpler=input.replace(/\b(?:in the event that|prior to|subsequent to|in accordance with|by virtue of|for the avoidance of doubt|notwithstanding|shall not)\b/gi,phrase=>{
  const plain=plainPhrases[phrase.toLowerCase()];
  return phrase[0]===phrase[0].toUpperCase()?plain[0].toUpperCase()+plain.slice(1):plain;
 });
 const query=normalize(input);
 const glossary=new Map();
 for(const group of subjects){
  for(const entry of Array.isArray(group.teach?.glossary)?group.teach.glossary:[]){
   if(typeof entry.term!=="string"||typeof entry.plain!=="string"||!entry.plain.trim())continue;
   const name=normalize(entry.term.replace(/\s*\([^)]*\)\s*$/,""));
   const abbreviation=entry.term.match(/\(([A-Z][A-Z0-9]{2,8})\)$/)?.[1];
   const matched=[name,normalize(abbreviation)].find(word=>word.length>=3&&
    (containsPhrase(query,word)||containsPhrase(query,word+"s")));
   if(!matched)continue;
   const variants=glossary.get(name)||new Map();
   variants.set(entry.plain,{...entry,subject:group.subject,weight:matched.length});
   glossary.set(name,variants);
  }
 }
 const terms=[...glossary.values()].sort((a,b)=>b.values().next().value.weight-a.values().next().value.weight)
  .slice(0,5).flatMap(group=>[...group.values()]);
 return {simpler,changed:simpler!==input,terms};
}

// Paper 1 admiralty provision lookup removed: Paper 2 scope only.
function showProvision(){return false;}

function lookupDefinitions(query, glossary, allowed){
 const variants=new Set([query,query.replace(/^(?:a|an|the) /,"")]);
 for(const group of normalizedAliases)if(group.some(name=>variants.has(name)))group.forEach(name=>variants.add(name));
 const exact=[...variants].flatMap(name=>glossary.get(name)||[]).filter(allowed);
 return [...new Map(exact.map(entry=>[entry.plain,entry])).values()];
}

function showPlainSearch(box){
 const input=lastText.trim();
 if(!input||input.length>5000)return false;
 const query=explanationQuery(input);
 const allowed=group=>(lastAll||Number(group.paper)===paper)&&(!lastSubjectScope||!subject||group.code===subject);
 const gloss=getIndex().glossary;
 const compare=normalize(input).match(/(?:^| )difference between (.+) and (.+?)(?: in (?:plain english|layman s terms|layman terms))?$/)||
  query.match(/^(.+?) (?:versus|vs) (.+)$/);
 const pair=compare?compare.slice(1).map(value=>lookupDefinitions(value,gloss,allowed)):[];
 const hasPair=pair.length===2&&pair.every(matches=>matches.length===1)&&pair[0][0].plain!==pair[1][0].plain;
 const definitions=hasPair?pair.flat():lookupDefinitions(query,gloss,allowed);
 const explicit=query!==normalize(input);
 const result=definitions.length?{changed:false,terms:[]}:explainPastedText(input,(DATA.subjects||[]).filter(allowed));
 const terms=definitions.length?definitions:explicit||input.length>=80?result.terms:[];
 const mainLesson=definitions.length===1?getIndex().lessonDocs.get(definitions[0].topic)?.it:null;
 if(!terms.length&&!result.changed)return false;
 box.innerHTML='<section class="readSection"><h2>'+(hasPair?'The difference in plain English':definitions.length?'In plain English':'Help with the wording')+'</h2>'+
  (result.changed&&!definitions.length?'<h3>Simpler wording</h3><p>'+E(result.simpler)+'</p>':'')+
  terms.map((term,i)=>'<div class="conceptCard"><h3>'+E(term.term)+'</h3><p>'+E(term.plain)+'</p>'+
   (term.legal?'<p><strong>Legal meaning</strong> '+E(term.legal)+'</p>':'')+
   (term.source?'<p class="sourceMeta">'+E(term.source)+'</p>':'')+
   (getIndex().lessonDocs.get(term.topic)?'<button class="secondaryButton" data-plain-lesson="'+i+'">Read source lesson</button>':'')+'</div>').join("")+
   (definitions.length?teachingDetails(mainLesson,"See a related worked example",{hideTrap:mode==="learn"}):
    '<p class="sourceMeta">I can explain the terms I found. The study bank does not give a verified answer for these facts.</p>')+'</section>';
 box.querySelectorAll("[data-plain-lesson]").forEach(button=>{
  const i=Number(button.dataset.plainLesson);
  button.onclick=()=>open(getIndex().lessonDocs.get(terms[i].topic).it,undefined,'[data-plain-lesson="'+i+'"]');
 });
 return true;
}

function submitSearch(){
 clearTimeout(inputTimer);
 visibleLimit=3;
 remember();
 show();
}
function questionBankSubjectOptions(){
 return '<option value="">All subjects</option>'+DATA.subjects.map(subject=>
  '<option value="'+E(subject.code)+'"'+(subject.code===bankSubject?" selected":"")+'>'+E(subject.subject)+'</option>'
 ).join("");
}
function questionBankFilters(){
 const count=questionCount();
 const options=Object.entries(questionTypes).map(([key,title])=>
  '<option value="'+key+'"'+(key===bankSource?" selected":"")+'>'+title+'</option>').join("");
 return '<p class="pageLead">'+count+' questions stored on this device. Paste a question, an answer choice or a few distinctive words to find a match.</p>'+
  '<div class="findControls"><label class="bankFilter">Subject <select id="questionBankSubject">'+questionBankSubjectOptions()+
  '</select></label><label class="bankFilter">Question source <select id="questionBankSource"><option value="">All sources</option>'+
  options+'</select></label></div>';
}
function resetSearchState(){
 lastText="";
 lastAll=false;
 lastSubjectScope=false;
 questionsOnly=bankView;
 bankSubject="";
 bankSource="";
 similarSource=null;
 visibleLimit=3;
}
function render(preserve=false){
 clearTimeout(inputTimer);
 document.body.classList.remove("focusMode","navOpen");
 if(!preserve){
  bankView=false;
  returnToQuestion=null;
  resetSearchState();
 }
 setScreen('<div class="findPage"><h1 class="pageTitle">'+(similarSource?'Similar questions':bankView?'Question bank':'Search')+'</h1>'+(returnToQuestion?'<button id="returnToQuestion" class="backButton">← '+E(returnLabel)+'</button>':'')+(bankView?questionBankFilters():"")+'<div class="searchPanel"><label class="findLabel" for="findQuery">'+(bankView?'Question or keywords':'Question, legal issue or text to explain')+'</label><textarea id="findQuery" rows="3" placeholder="Try: royalty paid overseas, share acquisition, patent priority, or paste key facts"></textarea><div class="findControls"><button id="findNow" class="primaryButton" type="button">'+(bankView?'Find questions':'Search')+'</button><button id="resetFind" class="secondaryButton" type="button" aria-label="Reset search">Reset</button></div>'+(bankView?'':'<div class="findControls"><label><input id="findQuestionsOnly" type="checkbox" '+(questionsOnly?"checked":"")+'> Questions only</label><label><input id="findSubjectOnly" type="checkbox" '+(lastSubjectScope?"checked":"")+(subject?"":" disabled")+'> This subject only</label></div>')+'</div><div id="searchOverview"></div><div id="recordedAnswer" aria-live="polite"></div>'+(window.SILESIM?'<div id="findSimulationTools"><div id="findSimulationMatches" hidden></div><details id="findSimulationMenu" class="readSection"><summary>Calculators and checklists</summary>'+window.SILESIM.catalog()+'</details></div>':'')+'<div id="findResults" class="searchResults" aria-live="polite"></div><div id="findHistory"></div></div>');
 const backToQuestion=document.getElementById("returnToQuestion");
 if(backToQuestion)backToQuestion.onclick=returnToQuestion;
 const input=document.getElementById("findQuery");
 input.value=lastText;
 input.oninput=e=>{
  lastText=e.target.value;
  similarSource=null;
  visibleLimit=3;
  clearTimeout(inputTimer);
  inputTimer=setTimeout(show,170);
 };
 input.onkeydown=e=>{
  if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submitSearch();}
 };
 document.getElementById("findNow").onclick=submitSearch;
 document.getElementById("resetFind").onclick=()=>{
  resetSearchState();
  render(true);
  document.getElementById("findQuery").focus({preventScroll:true});
 };
 if(bankView){
  const subjectFilter=document.getElementById("questionBankSubject");
  subjectFilter.onchange=e=>{bankSubject=e.target.value;visibleLimit=3;show();};
  document.getElementById("questionBankSource").onchange=e=>{bankSource=e.target.value;visibleLimit=3;show();};
 }else{
  document.getElementById("findQuestionsOnly").onchange=e=>{questionsOnly=e.target.checked;visibleLimit=3;show();};
  document.getElementById("findSubjectOnly").onchange=e=>{lastSubjectScope=e.target.checked;visibleLimit=3;show();};

 }
 showHistory();
 show();
}
window.SILEFIND={
 render,
 lookupPastQuestion:(id,back)=>{
  bankView=false;
  resetSearchState();
  questionsOnly=true;
  returnToQuestion=back;
  returnLabel="Back to tool";
  lastText=id;
  render(true);
 },
 openQuestionBank:()=>{
  if(!DATA){renderSetup();return;}
  bankView=true;
  lastAll=false;
  lastSubjectScope=false;
  questionsOnly=true;
  lastText="";
  similarSource=null;
  returnToQuestion=null;
  visibleLimit=3;
  render(true);
 },
 findSubjectQuestions:()=>{
  bankView=false;
  lastText="";
  lastAll=false;
  lastSubjectScope=true;
  questionsOnly=true;
  similarSource=null;
  returnToQuestion=null;
  visibleLimit=3;
  render(true);
 },
 findSimilar:(q,back)=>{
  bankView=false;
  returnToQuestion=back;
  returnLabel="Back to question";
  similarSource=q;
  lastText=String(q.really_testing||q.tested_rule||q.stem||q.id);
  lastAll=false;
  lastSubjectScope=false;
  questionsOnly=true;
  visibleLimit=3;
  render(true);
 },
 get lastMatches(){return lastMatches;}
};
})();
