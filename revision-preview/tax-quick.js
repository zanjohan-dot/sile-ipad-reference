/* Quick Taxation calculators (Paper 2): plain-English fields grouped as in the exam question,
   live recalculation, comma formatting, intermediate steps and a prominent answer.
   Each quick calculator sits at the top of an EXISTING tool screen (no new tools); the original
   full checker stays available underneath in a collapsible section. Offline, no dependencies. */
(function(){
"use strict";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const raw=s=>String(s??"").replace(/[,\s]/g,"").replace(/^S?\$/i,"");
function num(s){const t=raw(s);if(t==="")return null;if(!/^-?\d*\.?\d+$/.test(t))return NaN;return Number(t);}
const round2=n=>Math.round(n*100)/100;
function fmt(n){if(n==null||!isFinite(n))return "—";const neg=n<0;n=Math.abs(round2(n));const [i,d]=n.toFixed(2).split(".");return (neg?"−":"")+"S$"+i.replace(/\B(?=(\d{3})+(?!\d))/g,",")+(d==="00"?"":"."+d);}
function groupDigits(t){const neg=t.startsWith("-");t=t.replace(/^-/,"");const [i,d]=t.split(".");return (neg?"-":"")+(i||"").replace(/^0+(?=\d)/,"").replace(/\B(?=(\d{3})+(?!\d))/g,",")+(d!==undefined?"."+d:"");}
const pct=r=>(r*100).toFixed(r*100%1?2:0)+"%";

/* ---------- calculator definitions ---------- */
const SRC_GST="GST Act: registration threshold S$1m (First Schedule para 1(1); Tax L1 slides 14–15); zero-rated supplies count as taxable supplies (L1 transcript 00:19:55–00:20:20; CS2 00:04:14); GST rate 9% (L1 slide 12).";
const INPUT_NOTE="Input tax recovery (purchases for standard-rated and zero-rated supplies recoverable; for exempt supplies not) follows the ChatGPT practice method (GST Act ss 19–20). The SILE slides do not teach input-tax recovery in detail — use the facts and assumptions the question gives.";

const GST={
 example:{sr:200000,zr:100000,ex:50000,psr:80000,pzr:20000},
 key:"gst",
 title:"GST calculator — sales, purchases, net GST and registration",
 lead:"Copy each figure from the question into the matching box (amounts before GST). Leave boxes the question does not mention empty.",
 groups:[
  {title:"Step 1 — What the company sells",fields:[
   ["sr","Local standard-rated sales","Ordinary sales in Singapore, commercial rent — charged 9%"],
   ["zr","Zero-rated exports","Qualifying exports of goods, international services — charged 0%"],
   ["ex","Exempt supplies","Financial services, sale of shares, unfurnished residential rent — no GST"],
   ["out","Out-of-scope sales (optional)","e.g. goods bought and sold overseas without entering Singapore"]]},
  {title:"Step 2 — What the company buys",fields:[
   ["psr","Purchases attributable to standard-rated supplies","Before GST"],
   ["pzr","Purchases attributable to zero-rated supplies","Before GST"],
   ["pex","Purchases attributable to exempt supplies","Before GST — this GST cannot be claimed"]]},
  {title:"Step 3 — Registration check (optional)",fields:[
   ["nxt","Taxable sales expected in the next 12 months","Only for the prospective test"],
   ["rate","GST rate (%)","Leave blank for 9%",{pct:true}]]}
 ],
 compute(v,id){
  const r=(v.rate??9)/100, z=k=>v[k]??0;
  const taxable=z("sr")+z("zr"), excluded=z("ex")+z("out"), revenue=taxable+excluded;
  const out=z("sr")*r, inS=z("psr")*r, inZ=z("pzr")*r, inE=z("pex")*r, claim=inS+inZ, net=out-claim;
  const hasSales=["sr","zr","ex","out"].some(k=>v[k]!=null), hasBuy=["psr","pzr","pex"].some(k=>v[k]!=null);
  const steps=[];
  if(hasSales){
   steps.push(["Total revenue","standard + zero-rated + exempt"+(v.out!=null?" + out-of-scope":"")+" = "+[z("sr"),z("zr"),z("ex"),...(v.out!=null?[z("out")]:[])].map(fmt).join(" + "),fmt(revenue)]);
   steps.push(["Taxable supplies (for registration)","standard-rated + zero-rated = "+fmt(z("sr"))+" + "+fmt(z("zr")),fmt(taxable)]);
   if(excluded)steps.push(["Left out of taxable supplies","exempt"+(v.out!=null?" and out-of-scope":"")+" supplies are not taxable supplies",fmt(excluded)]);
   steps.push(["Output GST","standard-rated sales × "+pct(r)+" = "+fmt(z("sr"))+" × "+pct(r)+(v.zr!=null?"  (exports × 0% = S$0)":""),fmt(out)]);
  }
  if(hasBuy){
   if(v.psr!=null)steps.push(["Input GST — standard-rated purchases","recoverable: "+fmt(z("psr"))+" × "+pct(r),fmt(inS)]);
   if(v.pzr!=null)steps.push(["Input GST — zero-rated purchases","recoverable: "+fmt(z("pzr"))+" × "+pct(r),fmt(inZ)]);
   steps.push(["Recoverable (claimable) input GST",fmt(inS)+" + "+fmt(inZ),fmt(claim)]);
   if(v.pex!=null)steps.push(["Non-recoverable input GST","exempt purchases "+fmt(z("pex"))+" × "+pct(r)+" — a cost to the company, not claimed",fmt(inE)]);
   steps.push(["Net GST","output GST − recoverable input GST = "+fmt(out)+" − "+fmt(claim),fmt(net)]);
  }
  const regFinal=(()=>{
   if(!hasSales&&v.nxt==null)return null;
   const retro=taxable>1000000, pro=v.nxt!=null&&v.nxt>1000000;
   if(retro)return ["Must it register for GST?","YES — taxable supplies "+fmt(taxable)+" exceed S$1,000,000 (retrospective test)"];
   if(pro)return ["Must it register for GST?","YES — expected taxable supplies "+fmt(v.nxt)+" exceed S$1,000,000 (prospective test)"];
   return ["Must it register for GST?","NO — taxable supplies "+fmt(taxable)+" do not exceed S$1,000,000"+(v.nxt!=null?" and expected supplies "+fmt(v.nxt)+" do not either":"")];
  })();
  const netFinal=hasBuy||(hasSales&&id==="gstNet")?["Net GST "+(net>0?"payable to IRAS":net<0?"refundable (potential refund)":""),net>0?fmt(net)+" payable":net<0?fmt(-net)+" refundable":"S$0 — no net GST"]:null;
  const finals=[];
  const tt=hasSales?["Taxable supplies (registration turnover)",fmt(taxable)]:null;
  const og=hasSales?["Output GST",fmt(out)]:null;
  if(id==="gstNet"){[netFinal,og,hasBuy?["Recoverable input GST",fmt(claim)]:null,hasBuy&&v.pex!=null?["Non-recoverable input GST",fmt(inE)]:null,tt,regFinal].forEach(x=>x&&finals.push(x));}
  else{[regFinal,tt,og,netFinal].forEach(x=>x&&finals.push(x));}
  return {steps,finals,primary:id==="gstNet"&&netFinal?Math.abs(net):taxable,matchValues:[taxable,out,Math.abs(net),claim,revenue],notes:[SRC_GST,INPUT_NOTE]};
 },
 extra:'<details class="qcHelp"><summary>Not sure which box? Common items</summary><div class="coachingTable"><table><thead><tr><th>Item in the question</th><th>Box</th><th>GST</th><th>Counts for S$1m?</th></tr></thead><tbody>'+
  [["Ordinary local sale","Standard-rated","9%","Yes"],["Commercial rental","Standard-rated","9%","Yes"],["Qualifying export of goods","Zero-rated","0%","Yes"],["Qualifying international service","Zero-rated","0%","Yes"],["Sale or transfer of shares; financial services","Exempt","None","No"],["Unfurnished residential rental","Exempt","None","No"],["Goods sold wholly outside Singapore","Out-of-scope","None","No"],["Transfer of a business as a going concern (TOGC)","Excluded transaction — leave out","None","No"]]
  .map(r=>"<tr>"+r.map(c=>"<td>"+esc(c)+"</td>").join("")+"</tr>").join("")+'</tbody></table></div><p class="sourceMeta">SILE: share transfers exempt and TOGC excluded (Tax L1 slides 14–16); exports zero-rated and counted (L1 transcript 00:19:55). Rent classifications come from the GST Act Fourth Schedule, which the SILE slides do not teach.</p></details>',
 prefill(p){const m={standardSup:"sr",srSales:"sr",zeroSup:"zr",zrSales:"zr",exemptSup:"ex",exSales:"ex",outSup:"out",purchases:"psr",next:"nxt"};
  const v={};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null||k==="who"&&val==="local"||k==="mode")continue;if(m[k])v[m[k]]=val;else ok=false;}return ok?v:null;}
};

const SINGLE={
 example:{price:1000,incl:'no'},
 key:"gst1",title:"GST on a single price",lead:"For a question that gives one price and asks for the GST in it or on top of it.",
 groups:[{title:"The price",fields:[["price","Price stated in the question",""],["incl","Does the price already include GST?","",{choice:[["no","No — GST is added on top"],["yes","Yes — GST is inside the price"]]}],["rate","GST rate (%)","Leave blank for 9%",{pct:true}]]}],
 compute(v){const r=(v.rate??9)/100;if(v.price==null)return {steps:[],finals:[]};
  if(v.incl==="yes"){const g=v.price*r/(1+r);return {steps:[["GST inside the price","price × "+pct(r)+" ÷ (100% + "+pct(r)+") = "+fmt(v.price)+" × 9/109",fmt(g)],["Price before GST",fmt(v.price)+" − "+fmt(g),fmt(v.price-g)]],finals:[["GST",fmt(g)],["Price before GST",fmt(v.price-g)]],primary:g,matchValues:[g,v.price-g]};}
  const g=v.price*r;return {steps:[["GST added","price × "+pct(r)+" = "+fmt(v.price)+" × "+pct(r),fmt(g)],["Price including GST",fmt(v.price)+" + "+fmt(g),fmt(v.price+g)]],finals:[["GST",fmt(g)],["Price including GST",fmt(v.price+g)]],primary:g,matchValues:[g,v.price+g]};},
 prefill(){return null;}
};

const CIT={
 example:{profit:200000,dep:30000,fines:5000,ca:40000},
 key:"cit",
 title:"Accounting profit → chargeable income",
 lead:"Start with the profit the question gives. Add back what was deducted but is not allowed for tax; deduct what tax allows but the accounts do not include.",
 groups:[
  {title:"Step 1 — Starting amount",fields:[
   ["profit","Accounting profit before tax","The profit already reported (after the expenses listed). May be negative.",{signed:true}]],
   more:{label:"The question gives revenue and expenses instead of profit",fields:[
    ["rev","Business revenue (sales)",""],
    ["exp","Allowable business expenses (salaries, rent, utilities)","Already deducted and allowed — no adjustment"]]}},
  {title:"Step 2 — Add back non-deductible expenses (already deducted in the accounts)",fields:[
   ["dep","Accounting depreciation already deducted","Not deductible for tax — capital (s 15(1)(c))"],
   ["fines","Non-deductible fines already deducted","Use when the question says fines are not deductible"],
   ["othernd","Other non-deductible expenses already deducted","e.g. capital cost written off, private expenses, income tax expense"]]},
  {title:"Step 3 — Deduct permitted amounts (not already in the accounts)",fields:[
   ["extra","Additional allowable deductions not already deducted",""],
   ["ca","Qualifying capital allowances","Tax law's replacement for depreciation (ss 19, 19A)"]]}
 ],
 compute(v){
  const z=k=>v[k]??0; const steps=[];
  let profit=v.profit;
  if(profit==null&&v.rev!=null){profit=v.rev-z("exp")-z("dep")-z("fines")-z("othernd");
   steps.push(["Accounting profit","revenue − allowable expenses − depreciation − fines − other = "+[v.rev,z("exp"),z("dep"),z("fines"),z("othernd")].map(fmt).join(" − "),fmt(profit)]);}
  else if(profit!=null)steps.push(["Accounting profit (given)","starting amount",fmt(profit)]);
  if(profit==null)return {steps:[],finals:[]};
  if(v.exp!=null&&v.profit!=null)steps.push(["Allowable expenses already deducted","leave unchanged — do not deduct again",fmt(v.exp)]);
  const add=z("dep")+z("fines")+z("othernd");
  steps.push(["Total add-backs","depreciation + fines + other = "+fmt(z("dep"))+" + "+fmt(z("fines"))+" + "+fmt(z("othernd")),fmt(add)]);
  const adj=profit+add-z("extra");
  steps.push(["Adjusted trade profit",fmt(profit)+" + "+fmt(add)+(v.extra!=null?" − "+fmt(z("extra")):""),fmt(adj)]);
  const rawCI=adj-z("ca");
  steps.push(["Less capital allowances",fmt(adj)+" − "+fmt(z("ca")),fmt(rawCI)]);
  const ci=Math.max(0,rawCI);
  if(rawCI<0)steps.push(["Negative balance","not taxed this year — unabsorbed capital allowances or losses carried forward (check the 50% shareholding and same business tests)",fmt(rawCI)]);
  const tax=ci*0.17;
  steps.push(["Tax at 17% (illustrative)","chargeable income × 17%, before partial exemption and rebates",fmt(tax)]);
  return {steps,finals:[["Chargeable income (before exemptions)",fmt(ci)],["Adjusted trade profit",fmt(adj)],["Tax at 17% (illustrative, before exemptions and rebates)",fmt(tax)]],primary:ci,matchValues:[ci,adj,tax,v.rev!=null&&v.profit==null?profit:null].filter(x=>x!=null),
   notes:["SILE: corporate tax 17% of chargeable income (Tax L1 slide 3); capital is not deductible (s 15(1)(c), L1 slide 10); capital allowances under s 19 or s 19A (L1 slide 11); tax depreciation differs from accounting depreciation (CS1 00:08:30–00:09:30). Fines being non-deductible is an assumption the question states — it is not in the SILE slides."]};
 },
 prefill(p){const m={profit:"profit",revenue:"rev",expenses:"exp",depreciation:"dep",disallowed:"othernd",ca:"ca",otherDeduct:"extra"};
  const v={};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null||k==="options"||k==="disallowedWhat")continue;if(m[k])v[m[k]]=val;else ok=false;}return ok?v:null;}
};

const EXP_ITEMS=[
 ["","Choose the expense…"],
 ["running","Salaries, rent, utilities, other day-to-day business costs","Leave unchanged","Deductible under s 14(1): wholly and exclusively incurred in producing the income (L1 slides 8–9)."],
 ["dep","Accounting depreciation","Add back","Capital, barred by s 15(1)(c); claim capital allowances instead (L1 slides 10–11)."],
 ["capital","Cost of buying a machine or other capital asset (written off as an expense)","Add back","Capital expenditure is barred by s 15(1)(c); plant or machinery gets capital allowances (L1 slide 10)."],
 ["private","Private or domestic expenses","Add back","Not wholly and exclusively for producing income — barred by s 15 (L1 slide 10)."],
 ["fines","Statutory fines and penalties","Add back","Generally disallowed (ChatGPT teaching; not in the SILE slides — follow the question's assumption)."],
 ["taxexp","Income tax expense","Add back","Tax on profits is not an expense of earning them (ChatGPT teaching; not in the SILE slides)."],
 ["intIncome","Interest on a loan used to buy income-producing assets","Leave unchanged","Deductible under s 14(1)(a) — interest on capital employed in acquiring the income (L3 slides 14–16)."],
 ["intOther","Interest on a loan used for an asset that produces no income","Add back","No direct link to the income (Andermatt; JD Ltd — L3 slide 15)."],
 ["renewNoCA","Replacing tools or equipment — no capital allowance claimed","Leave unchanged","Specific deduction under s 14(1)(c) where no capital allowance is claimed (L1 slide 9)."],
 ["renewCA","Replacing tools or equipment — capital allowance claimed","Add back","No s 14(1)(c) deduction where capital allowance was claimed (L1 slide 9)."],
 ["ca","Capital allowances (not in the accounts)","Deduct","Separate statutory deduction under ss 19 / 19A (L1 slide 11)."],
 ["extraDed","Other allowable deduction not yet in the accounts","Deduct","Not yet reflected in the starting profit."]
];
const EXP={
 example:{profit:500000,t0:'dep',a0:80000,t1:'running',a1:150000,t2:'ca',a2:120000},
 key:"exp",title:"Deductible or not? Expense checker",
 lead:"Pick each expense in the question and enter its amount. The checker says whether to leave it, add it back or deduct it, and totals the adjustments.",
 rows:6,
 compute(v){
  const steps=[];let add=0,ded=0,keep=0;
  for(let i=0;i<6;i++){const t=v["t"+i],a=v["a"+i];if(!t)continue;const it=EXP_ITEMS.find(x=>x[0]===t);const amt=a??0;
   if(it[2]==="Add back")add+=amt;else if(it[2]==="Deduct")ded+=amt;else keep+=amt;
   steps.push([it[1],it[2].toUpperCase()+" — "+it[3],a!=null?fmt(amt):"—"]);}
  if(!steps.length)return {steps:[],finals:[]};
  const finals=[["Add back to accounting profit",fmt(add)],["Deduct from adjusted profit",fmt(ded)],["Leave unchanged",fmt(keep)]];
  if(v.profit!=null){const ci=v.profit+add-ded;steps.push(["Chargeable income",fmt(v.profit)+" + "+fmt(add)+" − "+fmt(ded),fmt(Math.max(0,ci))]);finals.unshift(["Chargeable income (before exemptions)",fmt(Math.max(0,ci))]);}
  return {steps,finals,primary:v.profit!=null?Math.max(0,v.profit+add-ded):add,matchValues:[add,ded,v.profit!=null?Math.max(0,v.profit+add-ded):null].filter(x=>x!=null)};
 },
 prefill(){return null;}
};

const CA={
 example:{cost:100000,life:5,claimed:60000,sale:70000},
 key:"ca",title:"Depreciation, capital allowances and balancing charge",
 lead:"Compare the accounting depreciation with the tax capital allowance, or work out the balancing charge when the asset is sold.",
 groups:[
  {title:"The asset",fields:[["cost","Cost of the plant or machinery",""],["life","Useful life used in the accounts (years)","For straight-line depreciation",{plain:true}],["resid","Residual value (optional)",""]]},
  {title:"If the asset is sold",fields:[["claimed","Capital allowances already claimed",""],["sale","Sale price (disposal value)",""]]}
 ],
 compute(v){
  const steps=[],finals=[];const z=k=>v[k]??0;
  if(v.cost!=null&&v.life){const d=(v.cost-z("resid"))/v.life;steps.push(["Accounting depreciation per year","(cost − residual) ÷ life = ("+fmt(v.cost)+" − "+fmt(z("resid"))+") ÷ "+v.life,fmt(d)]);finals.push(["Accounting depreciation per year (add back)",fmt(d)]);}
  if(v.cost!=null){const c=v.cost/3;steps.push(["s 19A: cost written off over 3 years","illustrative equal thirds: "+fmt(v.cost)+" ÷ 3 (the SILE slides say only 'over three years')",fmt(c)]);finals.push(["Capital allowance per year under s 19A (illustrative)",fmt(c)]);}
  if(v.cost!=null&&v.sale!=null&&v.claimed!=null){const tw=v.cost-v.claimed;steps.push(["Tax written-down value (TWDV)","cost − allowances claimed = "+fmt(v.cost)+" − "+fmt(v.claimed),fmt(tw)]);
   if(v.sale>tw){const bc=Math.min(v.sale-tw,v.claimed);steps.push(["Balancing charge","sale price − TWDV = "+fmt(v.sale)+" − "+fmt(tw)+(v.sale-tw>v.claimed?", limited to allowances claimed":""),fmt(bc)]);finals.unshift(["Balancing charge (taxable)",fmt(bc)]);}
   else{const ba=tw-v.sale;steps.push(["Balancing allowance","TWDV − sale price = "+fmt(tw)+" − "+fmt(v.sale),fmt(ba)]);finals.unshift(["Balancing allowance (deductible)",fmt(ba)]);}}
  return {steps,finals,primary:null,matchValues:[],notes:["SILE: capital allowances only for plant or machinery used in a trade; s 19 or s 19A by election (L1 slide 11); balancing charge claws back only the excess over TWDV, not the full proceeds (L2 slide 18; J26 Q53(iii)). The s 19 annual allowance needs the Sixth Schedule working life, which the slides do not give, so it is not calculated."]};
 },
 prefill(){return null;}
};

const STAMP={
 example:{kind:'transfer',price:2400000,value:3000000,where:'sg'},
 key:"sd",title:"Share transfer stamp duty",
 lead:"Enter the price and the market value from the question. Duty is 0.2% of whichever is higher.",
 groups:[{title:"Share transfer values",fields:[
  ["kind","What happens to the shares?","",{choice:[["transfer","Existing shares are transferred (sold)"],["issue","New shares are issued (allotted)"]]}],
  ["price","Purchase consideration (price paid)",""],
  ["value","Market value of the shares","If there is no market value, use net asset value (NAV)"],
  ["where","Where is the transfer document signed? (optional)","",{choice:[["","Not stated"],["sg","In Singapore"],["abroad","Outside Singapore"]]}]]}],
 compute(v){
  if(v.kind==="issue")return {steps:[["Issue of new shares","An allotment of new shares is not a transfer, so no share stamp duty is payable (L2 slides 9–10; D25 Q56)","S$0"]],finals:[["Stamp duty","S$0 — an allotment of new shares is not a transfer"]],primary:0,matchValues:[0]};
  if(v.price==null&&v.value==null)return {steps:[],finals:[]};
  const base=Math.max(v.price??0,v.value??0),duty=base*0.002,steps=[];
  steps.push(["Higher of price and market value","max("+fmt(v.price)+", "+fmt(v.value)+")",fmt(base)]);
  steps.push(["Stamp duty at 0.2%",fmt(base)+" × 0.2%",fmt(duty)]);
  const finals=[["Stamp duty payable",fmt(duty)]];
  if(v.where==="sg")finals.push(["Deadline","Stamp within 14 days after the document is signed"]);
  if(v.where==="abroad")finals.push(["Deadline","Stamp within 30 days after the document is first received in Singapore"]);
  return {steps,finals,primary:duty,matchValues:[duty,base],notes:["SILE: 0.2% on the higher of consideration and market value; NAV if no market value (Tax L2 slide 10); deadlines 14 days (signed in Singapore) or 30 days after receipt in Singapore (L2 slide 9). Not covered here: additional conveyance duty for companies holding Singapore residential property, and s 15 relief — use the full checker below."]};
 },
 prefill(p){const v={};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null)continue;
  if(k==="kind"){if(val==="transfer"||val==="issue")v.kind=val;else ok=false;}
  else if(k==="price"||k==="value")v[k]=val;else if(k==="executed")v.where=val;
  else if(k==="target"&&val==="sg"||k==="residential"&&val==="no"||k==="relief"&&val==="no")continue;else ok=false;}return ok?v:null;}
};

const BY_TOOL={taxGstReg:[GST],gstNet:[GST,SINGLE],taxChargeable:[CIT],taxDeduction:[EXP,CA],taxStamp:[STAMP]};

/* ---------- rendering ---------- */
function fieldHTML(card,f){const [k,label,hint,opt={}]=f,id="qc_"+card.key+"_"+k;
 if(opt.choice)return '<label class="qcField" for="'+id+'"><span class="qcLabel">'+esc(label)+'</span><select id="'+id+'" data-qc="'+k+'">'+opt.choice.map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join("")+'</select>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</label>';
 return '<label class="qcField" for="'+id+'"><span class="qcLabel">'+esc(label)+'</span><span class="qcInputWrap">'+(opt.pct||opt.plain?'':'<span class="qcPrefix">S$</span>')+'<input id="'+id+'" data-qc="'+k+'" type="text" inputmode="decimal" autocomplete="off" placeholder="'+(opt.pct?"9":"0")+'"'+(opt.pct||opt.plain?' data-plain="1"':'')+(opt.signed?' data-signed="1"':'')+'>'+(opt.pct?'<span class="qcSuffix">%</span>':'')+'</span>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</label>';}
function cardHTML(card,question){
 let body="";
 if(card.rows){body+='<fieldset class="qcGroup"><legend>Starting amount (optional)</legend>'+fieldHTML(card,["profit","Accounting profit before tax","Enter it to get chargeable income as well",{signed:true}])+'</fieldset><fieldset class="qcGroup"><legend>Expenses in the question</legend>';
  for(let i=0;i<card.rows;i++)body+='<div class="qcRow"><select data-qc="t'+i+'" aria-label="Expense '+(i+1)+'">'+EXP_ITEMS.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join("")+'</select><span class="qcInputWrap"><span class="qcPrefix">S$</span><input data-qc="a'+i+'" type="text" inputmode="decimal" placeholder="Amount" aria-label="Amount '+(i+1)+'"></span></div>';
  body+='</fieldset>';}
 else for(const g of card.groups){body+='<fieldset class="qcGroup"><legend>'+esc(g.title)+'</legend>'+g.fields.map(f=>fieldHTML(card,f)).join("")+
  (g.more?'<details class="qcMore"><summary>'+esc(g.more.label)+'</summary>'+g.more.fields.map(f=>fieldHTML(card,f)).join("")+'</details>':'')+'</fieldset>';}
 return '<section class="readSection quickCalc" data-qc-card="'+card.key+'"><h2>'+esc(card.title)+'</h2><p class="qcLead">'+esc(card.lead)+'</p>'+
  (question?'<p class="prefillNote qcFacts">Figures from '+esc(question.id)+' are filled in. Change any figure to practise.</p>':'')+
  '<form class="qcForm" autocomplete="off" onsubmit="return false">'+body+'</form>'+
  '<div class="dataActions qcActions"><button type="button" class="secondaryButton" data-qc-reset>'+(question?'Reset to question figures':'Reset to example')+'</button><button type="button" class="secondaryButton" data-qc-clear>Clear all</button></div>'+
  '<div class="qcResult" aria-live="polite"></div>'+(card.extra||"")+'</section>';
}
function optionMatch(question,values){
 if(!question?.options||!values.length)return "";
 const hits=[];for(const [L,t] of Object.entries(question.options)){const nums=(String(t).match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(s=>Number(s.replace(/,/g,"")));
  const m=String(t).match(/(\d+(?:\.\d+)?)\s*(m|million)\b/i);if(m)nums.push(Number(m[1])*1e6);
  if(nums.some(n=>values.some(v=>v!=null&&Math.abs(n-round2(v))<0.005)))hits.push(L);}
 return hits.length?'<p class="qcMatch">The answer figure appears in option <strong>'+hits.join(", ")+'</strong> of '+esc(question.id)+' — check that the option\'s wording also fits.</p>':'';
}
function bindCard(root,card,id,question,initial){
 const inputs=[...root.querySelectorAll("[data-qc]")],res=root.querySelector(".qcResult");
 const read=()=>{const v={},bad=[];for(const el of inputs){const k=el.dataset.qc;if(el.tagName==="SELECT"){v[k]=el.value;continue;}const n=num(el.value);
  if(n===null)continue;if(Number.isNaN(n)||(!el.dataset.signed&&n<0)){bad.push(el);continue;}v[k]=n;}
  inputs.forEach(el=>el.classList.toggle("qcBad",bad.includes(el)));return {v,bad};};
 const run=()=>{const {v,bad}=read();
  if(bad.length){res.innerHTML='<p class="qcWarn">Check the highlighted box: enter a number (commas are fine'+(bad.some(b=>!b.dataset.signed)?"; amounts cannot be negative":"")+').</p>';return;}
  let r;try{r=card.compute(v,id);}catch(e){res.innerHTML='<p class="qcWarn">'+esc(e.message)+'</p>';return;}
  if(!r.finals.length){res.innerHTML='<p class="hint">Enter the figures from the question — the answer appears here as you type.</p>';return;}
  const [main,...rest]=r.finals;
  res.innerHTML='<div class="qcAnswer"><div class="qcAnswerLabel">'+esc(main[0])+'</div><div class="qcAnswerValue">'+esc(main[1])+'</div></div>'+
   (rest.length?'<dl class="qcSecondary">'+rest.map(([l,x])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(x)+'</dd></div>').join("")+'</dl>':'')+
   optionMatch(question,r.primary!=null?[r.primary]:[])+
   (r.steps.length?'<h3 class="qcStepsTitle">How it is worked out</h3><ol class="qcSteps">'+r.steps.map(([l,w,x])=>'<li><span class="qcStepLabel">'+esc(l)+'</span><span class="qcStepWork">'+esc(w)+'</span><span class="qcStepValue">'+esc(x)+'</span></li>').join("")+'</ol>':'')+
   (r.notes?'<details class="qcNotes"><summary>Legal basis and limits</summary>'+r.notes.map(n=>'<p class="sourceMeta">'+esc(n)+'</p>').join("")+'</details>':'');
 };
 const setAll=vals=>{for(const el of inputs){const k=el.dataset.qc,val=vals?.[k];
  if(el.tagName==="SELECT"){el.value=val??el.options[0].value;continue;}
  el.value=val==null||val===""?"":el.dataset.plain?String(val):groupDigits(raw(val));}run();};
 inputs.forEach(el=>{if(el.tagName==="SELECT")el.addEventListener("change",run);else{
  el.addEventListener("input",()=>{const t=raw(el.value);if(!el.dataset.plain&&/^-?\d*\.?\d*$/.test(t)&&t!==""&&t!=="-"){const atEnd=el.selectionStart===el.value.length;const f=groupDigits(t);if(f!==el.value){el.value=f;if(atEnd)el.setSelectionRange(f.length,f.length);}}run();});}});
 root.querySelector("[data-qc-reset]").onclick=()=>setAll(Object.keys(initial).length?initial:card.example);
 root.querySelector("[data-qc-clear]").onclick=()=>setAll({});
 setAll(initial);
}

function enhance(id,question){
 const cards=BY_TOOL[id];if(!cards)return;
 const reader=document.querySelector("#screen .toolScreen");if(!reader||reader.querySelector(".quickCalc"))return;
 const pre=question?.toolPrefill20261209?.[id];
 const mapped=cards.map(c=>pre?c.prefill(pre):{});
 const unmappable=!!pre&&mapped.every(m=>m===null);
 const anchor=reader.querySelector(".toolLegalName")||reader.querySelector("h1");
 const wrap=document.createElement("div");wrap.className="quickCalcs";
 wrap.innerHTML=(unmappable?'<p class="prefillNote">This question needs options the quick calculator does not cover — its facts are loaded in the full checker below.</p>':'')+
  cards.map((c,i)=>cardHTML(c,pre&&mapped[i]?question:null)).join("");
 anchor.after(wrap);
 // Everything else on the tool screen goes into a collapsible "full checker" section.
 const det=document.createElement("details");det.className="advancedTool";
 let keepOpen=unmappable;try{keepOpen=keepOpen||localStorage.getItem("sileAdvancedOpen")==="1";}catch(_){}
 det.open=keepOpen;
 det.innerHTML='<summary>Full checker, legal notes and worked examples</summary>';
 let node=wrap.nextSibling;const move=[];while(node){move.push(node);node=node.nextSibling;}
 move.forEach(n=>det.appendChild(n));wrap.after(det);
 cards.forEach((c,i)=>bindCard(wrap.querySelector('[data-qc-card="'+c.key+'"]'),c,id,question,pre&&mapped[i]?mapped[i]:{}));
}
window.SILETAXQ={enhance,_cards:{GST,SINGLE,CIT,EXP,CA,STAMP},fmt,num};
})();
