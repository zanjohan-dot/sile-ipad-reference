/* SILE private tool runner. No course-derived engine or model is bundled in GitHub. */
(function(){
"use strict";
const APPROVED_PACKAGES={"97d949d80568e493712be5e016d43b49877146a25512854d2bf7bebda14c5011":{calcs:83,decisions:16,tests:587},"17a0f825f5ac7c8a735def842d28b07d969a7104b6383dc82f0eb1321d83204b":{calcs:53,decisions:16,tests:488},"94a6c760f635bb7399c6e4e73528aefe4038a2fe02213bf7ead512402125f288":{calcs:67,decisions:16,tests:546}};
const STORE_KEY="sile_private_tools_2026_11_08";
let loaded=false, testResult=null, current=null, answers={};
const toolSearch=new Map();
const superseded={
 "BF-FACILITY":"facility","BF-NEGATIVE-PLEDGE":"negativePledge","BF-DEFAULT":"defaultRemedies",
 "BF-CHARGE":"chargePool","BF-CLAUSE":"clauseFinder","CG-COMPLY":"governanceCompliance",
 "CG-COMMITTEE":"committees","CG-DISCLOSE":"disclosure703",
 "ICR-SCHEME-CLASSES":"schemeClasses","ICR-JM-PURPOSE":"judicialEligibility","ICR-JM-STAY":"judicialStay",
 "ICR-SD":"demand","ICR-SETOFF":"setoff","ICR-CLAWBACK":"lookback","TAX-SST-RESULT":"shareholdingCarryForward"
};
const privateQuestionRefs={
 "CG-LEAD-ID":[95,96],"CG-RPT":[97],"CG-QUARTERLY":[97,98],"CG-IPT-AGG":[99,102],
 "CG-ASSOC30":[100],"CG-IPT-TEST":[99,101,102,104,105],"CG-LEASE916":[104,105]
};
const privateLabel=x=>x.title||x.short||x.head;
const privateTerms=x=>toolSearchTerms([privateLabel(x),x.what,x.desc,x.detect,...(privateQuestionRefs[x.id]||[]).map(n=>"Q"+n)].join(" "));
function privateCard(x){
 const decision=Boolean(x.steps), attr=decision?"data-decision":"data-calc";
 return '<button type="button" class="toolLaunch toolFinderCard" '+attr+'="'+E(x.id)+'"><span class="rowType">'+
  (decision?"Guided checklist":"Calculator")+'</span><strong>'+E(privateLabel(x))+'</strong><small>'+E(x.what||x.desc||x.formula||"")+'</small>'+
  (privateQuestionRefs[x.id]?'<small>Simulation · '+privateQuestionRefs[x.id].map(n=>"Q"+n).join(" · ")+'</small>':"")+
  (items(x.inputs).length?'<small><b>Enter</b> '+E(items(x.inputs).slice(0,3).map(field=>field.label).join(" · "))+'</small>':"")+
  '<small><b>Gives you</b> '+(decision?"The rule and any further facts needed":"The result and working for this calculation")+'</small></button>';
}
function searchCards(query,code){
 if(!loaded)return "";
 const phrase=String(query||"").trim();
 const reference=phrase.match(/^(?:q|question\s+)(\d+)$/i);
 const terms=toolSearchTerms(toolSearchAlias(phrase));
 if(!terms.length)return "";
 return [...window.CALCS,...window.DTOOLS].filter(x=>{
  if(!['IP','MA','COMP','TAX'].includes(x.code)||Object.hasOwn(superseded,x.id)||code&&x.code!==code)return false;
  if(reference)return privateQuestionRefs[x.id]?.includes(Number(reference[1]));
  const index=privateTerms(x);
  return terms.every(term=>index.some(word=>word.startsWith(term)));
 }).slice(0,8).map(privateCard).join("");
}
function bindPrivate(root,back){
 root.querySelectorAll("[data-calc],[data-decision]").forEach(button=>{
  button.onclick=()=>{
   const position=document.getElementById("screen").scrollTop;
   const returnToPage=back?()=>back(position,button):null;
   if(button.dataset.calc)openCalc(button.dataset.calc,returnToPage);
   else openDecision(button.dataset.decision,returnToPage);
  };
 });
}
const E=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const items=v=>Array.isArray(v)?v:(v&&typeof v==="object"?Object.values(v):[]);
function mark(){return loaded?"<span class='badge official'>LOCAL ENGINE READY</span>":"<span class='badge unresolved'>ENGINE NOT INSTALLED</span>"}
function notify(s){if(typeof toast==="function")toast(s)}
async function digest(s){const data=new TextEncoder().encode(s);const a=new Uint8Array(await crypto.subtle.digest("SHA-256",data));return Array.from(a,b=>b.toString(16).padStart(2,"0")).join("")}
function inject(src){return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));const el=document.createElement("script");
  el.onload=()=>{URL.revokeObjectURL(url);el.remove();resolve()};
  el.onerror=()=>{URL.revokeObjectURL(url);el.remove();reject(new Error("iPad blocked the local JavaScript package"))};
  el.src=url;document.head.appendChild(el);
})}
function runTests(){
 let count=0,errors=[];
 for(const c of window.CALCS||[])for(const t of c.tests||[]){
   count++;const r=window.CK.run(c,t.in||{});
   for(const [key,expected] of Object.entries(t.expect||{})){
     const ok=key==="error"?Boolean(r.error)===Boolean(expected):JSON.stringify(r[key])===JSON.stringify(expected);
     if(!ok){errors.push(c.id+" / "+t.name+" / "+key);break}
   }
 }
 return {count,errors};
}
async function loadCode(code){
 const approved=APPROVED_PACKAGES[await digest(code)];
 if(!approved)throw new Error("This is not the approved private tools package (SHA-256 mismatch). Nothing was executed.");
 await inject(code);
 if(!window.CALCS||window.CALCS.length!==approved.calcs||!window.DTOOLS||window.DTOOLS.length!==approved.decisions||!window.CK||!window.DT)throw new Error("Tools package did not initialise correctly");
 testResult=runTests();
 if(testResult.count!==approved.tests||testResult.errors.length)throw new Error("Calculator self-tests failed: "+testResult.errors.slice(0,3).join("; "));
 loaded=true;
}
async function restore(){
 try{const code=await dbGet(STORE_KEY);if(code)await loadCode(code)}
 catch(err){loaded=false;console.error("SILE local tools",err)}
}
async function importFile(f){
 const code=await f.text();
 await loadCode(code);
 await dbPut(STORE_KEY,code);
 notify(window.CALCS.length+" calculators and "+window.DTOOLS.length+" decision tools installed locally; "+testResult.count+" tests passed");
 showCatalog();
}
function showCatalog(){
 if(typeof currentSubject==="function"&&currentSubject()){activeTab="tools";renderSubjectDashboard();return}
 if(typeof renderTools==="function")renderTools();
}
function picker(){
 const f=document.createElement("input");f.type="file";f.accept=".js,text/javascript";
 f.style.position="absolute";f.style.left="-9999px";document.body.appendChild(f);
 f.onchange=async()=>{const v=f.files&&f.files[0];try{if(v)await importFile(v)}catch(e){alert("Private tools import failed: "+e.message)}finally{f.remove()}};
 f.click();
}
const privateGroups={
 BF:[["Listing and IPO","MBQT SPREAD DIST CATPROMO"],["Prospectus and investor eligibility","PROSEX AI PROSPECTUS"],["After listing","MORAT FLOAT BLACKOUT"]],
 CG:[["Related-party and associate tests","IPT ASSOC30 IPT-TEST"],["Director independence","ID9 ID3FY INDEP"],["Disclosure and reporting deadlines","RPT DISCLOSE"]],
 ICR:[["Scheme votes and protection","SCHEME"],["Statutory demands and winding up","SD WINDUP"],["Recoveries and creditor payouts","CLAWBACK SETOFF AVOID"],["Personal bankruptcy","DRS"]],
 ADM:[["Identify the shipping claim","CLAIM LIEN"],["Can the ship be arrested or released?","GATEWAY BM5 SISTER SECURITY"]],
 IP:[["Trade mark term and challenges","TMTERM TMNONUSE TMROUTE"],["Patent and copyright dates","PATTERM PATCLAIMS CRTERM"]],
 MA:[["Takeover route, price and acceptance","AMBIT MGO PRICE ACCEPT ROUTE CONCERT"],["Takeover timetable and scheme votes","R22 SCHEME"]],
 COMP:[["Which competition rule or merger threshold applies?","MERGER WHICH"],["Financial penalties","PENALTY CAP"]],
 TAX:[["Income tax dates and shareholding tests","YA BP SST-CA SST-LOSS"],["Stamp duty amounts, deadlines and relief","SD-SHARES SD-DUE SD-RELIEF"],["GST and registration","GST-OUT GST-REG GST-OVR GST-VOL"],["Cross-border tax","WHT-ROY WHT-INT 10L"],["Corporate income, allowances and restructuring","CIT BC 19B 13W S32 34C"]]
};
function catalog(code){
 const available=loaded?[...window.CALCS,...window.DTOOLS].filter(x=>x.code===code&&!Object.hasOwn(superseded,x.id)):[];
 const simulation=["BF","CG","ICR","ADM","IP","MA","COMP","TAX"].includes(code)&&window.SILESIM?window.SILESIM.catalog(code):"";
 const finder='<section class="readSection toolFinder" data-tool-finder="'+E(code)+'"><h2>Find the right tool</h2>'+
  '<label class="findLabel" for="toolFinderQuery">Type the words in your question</label><input id="toolFinderQuery" type="search" autocomplete="off" placeholder="Try statutory demand, court sanction or who gets paid first">'+
  '<button type="button" id="resetToolFinder" class="secondaryButton" aria-label="Reset tool search">Reset</button>'+
  '<p class="readerMeta" data-tool-count role="status"></p>';
 const install='<details class="privateInstall"><summary>Private tools package</summary><p>'+mark()+'</p>'+
  (loaded?'<p>'+window.CALCS.length+' calculators and '+window.DTOOLS.length+' decision tools stored locally.</p>':
  '<p>Import the approved private tools file from Files to add more calculators and decision tools.</p>')+
  '<label class="calcField"><span>'+(loaded?"Replace verified package":"Choose verified private tools package")+'</span><input id="privateEngineImportFile" type="file" accept=".js,text/javascript,application/javascript"><small>Choose the approved combined, Paper 1 or original JS from Files</small></label></details>';
 const privateCards=new Map(available.map(x=>[x.id,privateCard(x)]));
 const group=(title,cards)=>cards.length?'<details class="readSection" data-tool-category><summary>'+E(title)+' ('+cards.length+')</summary><div class="toolLaunchGrid">'+cards.join("")+'</div></details>':"";
 const grouped=(privateGroups[code]||[]).map(([title,ids])=>{
  const cards=ids.split(" ").flatMap(id=>{
   const key=code+"-"+id,card=privateCards.get(key);
   privateCards.delete(key);
   return card?[card]:[];
  });
  return group(title,cards);
 }).join("");
 const imported=grouped+group("Other imported tools",[...privateCards.values()]);
 return (window.SILESIM?.recent(code)||"")+finder+simulation+(imported?'<h3 class="sectionTitle">More tools from your installed package</h3>'+imported:"")+'</section>'+install;
}
function bind(){
 const screen=document.getElementById("screen");
 const finder=screen.querySelector("[data-tool-finder]");
 if(finder){
  const input=finder.querySelector("#toolFinderQuery");
  const code=finder.dataset.toolFinder;
  const cards=Array.from(finder.querySelectorAll(".toolFinderCard")).map(card=>({card,text:toolSearchTerms(card.textContent)}));
  const groups=Array.from(finder.querySelectorAll("[data-tool-category]"));
  const count=finder.querySelector("[data-tool-count]");
  let beforeSearch;
  const update=()=>{
   const terms=toolSearchTerms(toolSearchAlias(input.value));
   const filtering=terms.length>0;
   if(filtering&&!beforeSearch)beforeSearch=groups.map(group=>group.open);
   let matches=0;
   for(const {card,text} of cards){
    card.hidden=!terms.every(term=>text.some(word=>word.startsWith(term)));
    if(!card.hidden)matches++;
   }
   groups.forEach((group,i)=>{
    group.hidden=filtering&&!group.querySelector(".toolFinderCard:not([hidden])");
    if(filtering)group.open=!group.hidden;
    else if(beforeSearch)group.open=beforeSearch[i];
   });
   if(!filtering)beforeSearch=undefined;
   count.textContent=filtering?(matches?matches+" matching tools":"No matches. Try a shorter term or open a category."):"";
   toolSearch.set(code,input.value);
  };
  const key="sile_preview_tool_query_"+code;
  const saved=()=>{try{return localStorage.getItem(key)||"";}catch(_){return "";}};
  input.value=toolSearch.get(code)??saved();
  input.addEventListener("input",()=>{try{localStorage.setItem(key,input.value);}catch(_){}});
  input.addEventListener("input",update);
  finder.querySelector("#resetToolFinder").onclick=()=>{
   input.value="";
   input.dispatchEvent(new Event("input"));
   input.focus();
  };
  update();
 }
 if(window.SILESIM)window.SILESIM.bind(screen,(position,button)=>{
  showCatalog();
  const scope=button.closest("[data-tool-finder]")?"[data-tool-finder] ":"";
  const restored=document.querySelector(scope+'[data-simulation-topic="'+button.dataset.simulationTopic+'"]');
  if(restored){const group=restored.closest("details");if(group)group.open=true;restored.focus({preventScroll:true});}
  document.getElementById("screen").scrollTop=position;
 });
 const b=document.getElementById("privateEngineImportFile");if(b)b.onchange=async()=>{const f=b.files&&b.files[0];try{if(f)await importFile(f)}catch(err){alert("Private tools import failed: "+err.message)}finally{if(b.isConnected)b.value=""}};
 bindPrivate(screen);
}
function toolSearchAlias(value){
 if(/\b(?:who gets paid first|who is paid first|who gets paid next|priority of creditors)\b/i.test(value))return "waterfall";
 if(/\b(?:when does the scheme (?:start|take effect)|when is the scheme effective)\b/i.test(value))return "scheme effective date";
 if(/\b(?:company cannot pay|company can t pay|company can't pay)\b/i.test(value))return "cash flow";
 return value;
}
function toolSearchTerms(value){
 return value.toLowerCase().match(/[a-z0-9]+/g)||[];
}

function focus(){
 document.body.classList.add("focusMode");
}
function header(title,sub){
 return '<div class="focusHeader"><button class="backButton" id="toolBack">← Back to tools</button></div>'+
 '<div class="readerMeta">'+E(sub||"Private offline tool")+'</div><h1 class="pageTitle">'+E(title)+'</h1>';
}
function backBind(){const b=document.getElementById("toolBack");if(b)b.onclick=()=>{document.body.classList.remove("focusMode");(current?.back||showCatalog)()}}
function set(html){
 if(typeof setScreen==="function")setScreen('<div class="reader">'+html+'</div>');
 else document.getElementById("screen").innerHTML=html;
 backBind();
}
function inputField(f){
 const id="calc_"+f.k,label=E(f.label),unit=E(f.unit||"");
 let field="";
 if(f.unit==="choice"){
   field='<select id="'+E(id)+'" name="'+E(f.k)+'"><option value="">Choose…</option>'+
     items(f.options).map(o=>'<option value="'+E(o[0])+'">'+E(o[1])+'</option>').join("")+'</select>';
 } else {
   field='<input id="'+E(id)+'" name="'+E(f.k)+'" type="text" autocomplete="off"'+
     (f.unit==="date"?' placeholder="DD/MM/YYYY"':f.unit==="text"?'':' data-calculator-number inputmode="decimal"')+
     (f.optional?' placeholder="Optional"':'')+'>';
 }
 return '<label class="calcField" for="'+E(id)+'"><span>'+label+'</span>'+field+'<small>'+unit+(f.optional?" · Optional":"")+'</small></label>';
}
function lines(v){
 if(!v&&v!==0)return "";
 return Array.isArray(v)?'<ol class="numberedList">'+v.map(x=>'<li>'+E(x)+'</li>').join("")+'</ol>':'<p>'+E(v)+'</p>';
}
function panel(title,value,cls){
 if(value==null||value===""||(Array.isArray(value)&&!value.length))return "";
 return '<section class="readSection '+(cls||"")+'"><h2>'+E(title)+'</h2>'+lines(value)+'</section>';
}
function openCalc(id,back){
 if(Object.hasOwn(superseded,id)&&window.SILESIM)return window.SILESIM.open(superseded[id],back||showCatalog);
 if(!loaded)return showCatalog();
 const c=window.CALCS.find(x=>x.id===id);if(!c)return;
 current={kind:"calculator",id,back};focus();
 const fields=items(c.inputs).map(inputField).join("");
 const examples=window.SILESIM?.datasetExamples(id)||[];
 const example=c.example?.in?c.example:items(c.tests).find(test=>test.in&&!test.expect?.error&&items(c.inputs).some(f=>Object.hasOwn(test.in,f.k)));
 let fixed=items(c.fixed).map(f=>'<li>'+E(f.label)+': <strong>'+E(f.value)+'</strong> '+E(f.unit||"")+
   (f.verify?' <span class="badge derived">VERIFY THRESHOLD</span>':'')+
   (f.source?'<div class="readerMeta">'+E(f.source)+'</div>':'')+'</li>').join("");
 set(header(c.title,c.code+' · '+c.id)+
   panel("What this helps you work out",c.what||c.title)+(window.SILELAWS?.panel(c.id)||"")+
   (window.SILESIM?.examplesSelect("privateCalcPreset",examples)||"")+
   (example||examples.length?'<div class="dataActions"><button type="button" id="calcExample" class="secondaryButton">Load worked example</button></div>':"")+
   '<h2>Try it with your own facts</h2><form id="calcForm" class="calcForm">'+fields+'<div class="dataActions"><button type="submit" class="primaryButton">Calculate</button><button type="reset" class="secondaryButton">Reset</button></div></form>'+
   '<div id="calcOutput" aria-live="polite"></div>'+
   panel("Common mistake",c.trap,"trap")+
   '<details class="readSection"><summary>Formula, rule and sources</summary>'+
   panel("Formula",c.formula)+panel("Legal rule",c.rule)+panel("Source",c.source)+panel("Rounding",c.rounding)+
   (fixed?'<h2>Fixed figures and verification flags</h2><ul class="bulletList">'+fixed+'</ul>':"")+'</details>');
 document.getElementById("calcForm").onsubmit=e=>{
   e.preventDefault();const raw={};
   for(const f of c.inputs||[]){const el=document.getElementById("calc_"+f.k);raw[f.k]=el?(el.hasAttribute("data-calculator-number")?window.SILENUMBERS?.raw(el.value)??el.value:el.value):""}
   const r=window.CK.run(c,raw);const out=document.getElementById("calcOutput");
   if(r.error){out.innerHTML=panel("Input correction needed",r.error,"trap");return}
   out.innerHTML=panel("Calculated result",r.answer,"answer")+panel("Working steps",r.working,"rule")+panel("Important notes",r.notes,"trap");
   out.scrollIntoView({behavior:"smooth",block:"nearest"});
 };
 const form=document.getElementById("calcForm");
 const clear=()=>document.getElementById("calcOutput").replaceChildren();
 form.onreset=clear;
 form.addEventListener("input",clear);
 const preset=document.getElementById("privateCalcPreset");
 const loadExample=()=>{
   const inputs=examples[preset?.value]?.inputs??example?.in??{};
   form.reset();
   for(const [key,value] of Object.entries(inputs)){
     const input=form.elements.namedItem(key);
     if(input&&value!=null)input.value=input.hasAttribute("data-calculator-number")?window.SILENUMBERS?.format(value)??String(value):String(value);
   }
   form.requestSubmit();
 };
 const loadButton=document.getElementById("calcExample");
 if(loadButton)loadButton.onclick=loadExample;
 if(preset)preset.onchange=loadExample;
}
function choiceStep(step){
 if(step.type==="yesno"){
  return [["yes","Yes"],["no","No"],["unknown","Not stated / unknown"]]
 }
 return step.options||[];
}
function openDecision(id,back){
 if(Object.hasOwn(superseded,id)&&window.SILESIM)return window.SILESIM.open(superseded[id],back||showCatalog);
 if(!loaded)return showCatalog();
 const t=window.DTOOLS.find(x=>x.id===id);if(!t)return;
 current={kind:"decision",id,back};answers={};focus();stepView(t);
}
function restartButton(){
 return '<button type="button" id="decisionRestart" class="secondaryButton">Reset</button>';
}
function stepView(t){
 const v=Object.assign({},answers),state=window.DT.evaluate(t,v);
 let html=header(t.head||t.short,t.code+" · "+t.id)+
   panel("What this helps you work out",t.desc||t.short||t.head)+(window.SILELAWS?.panel(t.id)||"");
 const recorded=Object.entries(answers).map(([k,val])=>'<li>'+E(k)+': '+E(val)+'</li>').join("");
 if(recorded)html+='<details class="readSection"><summary>Facts supplied ('+Object.keys(answers).length+')</summary><ul class="bulletList">'+recorded+'</ul></details>';
 if(state.error)html+=panel("Tool could not complete",state.error,"trap");
 else if(state.result){
   const r=state.result;
   html+=panel("Conclusion",r.conclusion||r.answer||"No conclusion recorded","answer")+
     panel("Why this follows",r.why)+panel("Decision route",r.route,"rule")+panel("What’s still needed",r.missing,"trap")+
     panel("Facts",r.facts)+panel("Notes",r.notes,"trap");
 }else if(state.next){
   const st=state.next;
   html+='<section class="readSection"><h2>Next fact needed</h2><p>'+E(st.q||st.label||"Provide the fact")+'</p>'+
     (st.help?'<p class="readerMeta">'+E(st.help)+'</p>':"")+
     '<form id="decisionForm" class="calcForm">'+
     (st.type==="choice"||st.type==="yesno"?
       '<label class="calcField"><span>Select the fact</span><select id="decisionAnswer" required><option value="">Choose…</option>'+
       choiceStep(st).map(x=>'<option value="'+E(x[0])+'">'+E(x[1])+'</option>').join("")+'</select></label>':
       '<label class="calcField"><span>Your answer</span><input id="decisionAnswer" autocomplete="off" type="text"'+
       (st.type==="number"?' data-calculator-number inputmode="decimal"':'')+' required></label>')+
     '<div class="dataActions"><button type="submit" class="primaryButton">Continue</button>'+restartButton()+'</div></form></section>';
 }
 if(!state.next)html+='<div class="dataActions">'+restartButton()+'</div>';
 html+=panel("Source",t.source||"");
 set(html);
 const form=document.getElementById("decisionForm");
 if(form&&state.next)form.onsubmit=e=>{
   e.preventDefault();const val=document.getElementById("decisionAnswer").value.trim();if(!val)return;
   answers[state.next.k]=state.next.type==="number"?window.SILENUMBERS?.raw(val)??val:val;stepView(t)
 };
 const restart=document.getElementById("decisionRestart");if(restart)restart.onclick=()=>{answers={};stepView(t);document.getElementById("decisionAnswer")?.focus({preventScroll:true});};
}
window.SILETOOLS={restore,importFile,picker,catalog,bind,openCalc,openDecision,searchCards,bindPrivate,get ready(){return loaded},get tests(){return testResult}};
})();