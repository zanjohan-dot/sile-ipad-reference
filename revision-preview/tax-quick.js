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
function fmt(n){if(n==null||!isFinite(n))return "—";const neg=n<0;n=Math.abs(round2(n));const [i,d]=n.toFixed(2).split(".");return (neg?"−":"")+"S$"+i.replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+d;}
function groupDigits(t){const neg=t.startsWith("-");t=t.replace(/^-/,"");const [i,d]=t.split(".");return (neg?"-":"")+(i||"").replace(/^0+(?=\d)/,"").replace(/\B(?=(\d{3})+(?!\d))/g,",")+(d!==undefined?"."+d:"");}
const pct=r=>(r*100).toFixed(r*100%1?2:0)+"%";

/* ---------- calculator definitions ---------- */
const SRC_GST="GST Act: registration threshold S$1m (First Schedule para 1(1); Tax L1 slides 14–15); zero-rated supplies count as taxable supplies (L1 transcript 00:19:55–00:20:20; CS2 00:04:14); GST rate 9% (L1 slide 12).";
const INPUT_NOTE="Input tax recovery (purchases for standard-rated and zero-rated supplies recoverable; for exempt supplies not) follows the ChatGPT practice method (GST Act ss 19–20). The SILE slides do not teach input-tax recovery in detail — use the facts and assumptions the question gives.";

const FMT3=[["exclusive","Amount excluding GST"],["inclusive","Amount including GST"],["direct","GST amount already given"]];
const gstOf=(amt,f,r)=>f==="direct"?amt:f==="inclusive"?amt*r/(1+r):amt*r;
const gstHow=(amt,f,r)=>f==="direct"?"GST amount given in the question — used directly = "+fmt(amt):f==="inclusive"?"amount including GST × 9/109 = "+fmt(amt)+" × "+(r*100)+"/"+(100+r*100):"amount excluding GST × "+pct(r)+" = "+fmt(amt)+" × "+pct(r);
function netLine(net){return net>0?["Net GST payable to IRAS",fmt(net)+" payable"]:net<0?["Net GST: potential refund",fmt(-net)+" refundable"]:["Net GST","S$0.00 — no net GST"];}
const GST={
 example:{mode:"quick",sf:"direct",sa:15000,pf:"direct",pa:10000},
 exampleClassified:{mode:"classified",sr:200000,zr:100000,ex:50000,psr:80000,pzr:20000,pex:0},
 key:"gst",
 title:"GST calculator — output GST, input GST, net GST and registration",
 lead:"Choose Quick for one sales figure and one purchases figure. Choose Detailed when the question splits sales into standard-rated, zero-rated and exempt. Copy the figures exactly as the question gives them — the calculator does the GST arithmetic.",
 groups:[
  {title:"Calculation type",fields:[["mode","","",{radio:[["quick","Quick GST calculation"],["classified","Detailed sales and purchases"]],tabs:true,def:"quick"}]]},
  {mode:"quick",title:"Step 1 — Sales information",fields:[
   ["sf","What does the question provide?","",{radio:[["exclusive","Sales amount excluding GST"],["inclusive","Sales amount including GST"],["direct","Output GST amount already provided"]],def:"direct"}],
   ["sa","Output GST","",{labelBy:["sf",{direct:"Output GST",exclusive:"Sales amount excluding GST",inclusive:"Sales amount including GST"}]}]]},
  {mode:"quick",title:"Step 2 — Purchase information",fields:[
   ["pf","What does the question provide?","",{radio:[["exclusive","Purchase amount excluding GST"],["inclusive","Purchase amount including GST"],["direct","Recoverable input GST already provided"]],def:"direct"}],
   ["pa","Recoverable input GST","",{labelBy:["pf",{direct:"Recoverable input GST",exclusive:"Qualifying purchases excluding GST",inclusive:"Qualifying purchases including GST"}]}]]},
  {mode:"classified",title:"Step 1 — What the company sells",fields:[
   ["sfc","Sales amounts in the question are…","",{radio:[["exclusive","Excluding GST"],["inclusive","Including GST"]],def:"exclusive"}],
   ["sr","Local standard-rated sales","Ordinary sales of goods or services in Singapore — 9%"],
   ["com","Commercial rental (standard-rated)","Rent from offices, shops, factories — 9%"],
   ["zr","Qualifying zero-rated exports","Exports of goods, international services — 0%"],
   ["ex","Exempt supplies","Financial services, sale of shares — no GST"],
   ["res","Unfurnished residential rental (exempt)","Rent from homes — no GST"],
   ["out","Out-of-scope supplies (optional)","e.g. goods bought and sold overseas"]]},
  {mode:"classified",title:"Step 2 — What the company buys",fields:[
   ["pfc","Purchase amounts in the question are…","",{radio:[["exclusive","Excluding GST"],["inclusive","Including GST"]],def:"exclusive"}],
   ["psr","Purchases attributable to standard-rated supplies",""],
   ["pzr","Purchases attributable to zero-rated supplies",""],
   ["pex","Purchases attributable to exempt supplies","GST on these cannot be claimed"]]},
  {mode:"classified",title:"Step 3 — Registration test",fields:[
   ["test","Which test does the question ask about?","",{radio:[["retro","Retrospective: past calendar year"],["pro","Prospective: next 12 months (reasonable grounds)"]],def:"retro"}]]},
  {title:"GST rate",fields:[["rate","GST rate (%)","Leave blank for 9% (rate from 1 January 2024)",{pct:true}]]}
 ],
 clear(v){return v.mode==="quick"?{mode:"quick",sf:v.sf,pf:v.pf,sa:0,pa:0,rate:""}:{mode:"classified",sfc:v.sfc,pfc:v.pfc,test:v.test};},
 resetExample(v){return v.mode==="classified"?this.exampleClassified:this.example;},
 compute(v,id){
  const r=(v.rate??9)/100;
  if(v.mode==="quick"){
   if(v.sa==null&&v.pa==null)return {steps:[],finals:[]};
   const out=gstOf(v.sa??0,v.sf,r),inp=gstOf(v.pa??0,v.pf,r),net=round2(out)-round2(inp);
   const steps=[["Output GST",gstHow(v.sa??0,v.sf,r),fmt(out)],["Recoverable input GST",gstHow(v.pa??0,v.pf,r),fmt(inp)],["Net GST","output GST − recoverable input GST = "+fmt(out)+" − "+fmt(inp),fmt(net)]];
   return {steps,finals:[netLine(net),["Output GST",fmt(out)],["Recoverable input GST",fmt(inp)]],primary:Math.abs(net),notes:[INPUT_NOTE,"Formulas: excluding GST × 9%; including GST × 9/109 (Tax L1 slide 12: S$1,090 × 9/109 = S$90); a GST amount given in the question is used as it is. All quick-mode purchase GST is treated as recoverable, as the question normally assumes."]};
  }
  const z=k=>v[k]??0, inc=v.sfc==="inclusive", pinc=v.pfc==="inclusive", ex=a=>inc?a/(1+r):a;
  const srAll=z("sr")+z("com"), srNet=ex(srAll);
  const taxable=srNet+z("zr"), excluded=z("ex")+z("res")+z("out"), revenue=taxable+excluded;
  const out=inc?srAll*r/(1+r):srAll*r;
  const pg=a=>pinc?a*r/(1+r):a*r;
  const inS=pg(z("psr")),inZ=pg(z("pzr")),inE=pg(z("pex")),claim=round2(inS)+round2(inZ),net=round2(out)-claim;
  const hasSales=["sr","com","zr","ex","res","out"].some(k=>v[k]!=null), hasBuy=["psr","pzr","pex"].some(k=>v[k]!=null);
  if(!hasSales&&!hasBuy)return {steps:[],finals:[]};
  const steps=[];
  if(hasSales){
   if(v.com!=null)steps.push(["Standard-rated sales","local sales + commercial rental = "+fmt(z("sr"))+" + "+fmt(z("com")),fmt(srAll)]);
   if(inc)steps.push(["Standard-rated sales excluding GST","including-GST amount × 100/109 = "+fmt(srAll)+" × 100/"+(100+r*100),fmt(srNet)]);
   steps.push(["Total revenue","standard-rated + zero-rated + exempt"+(v.res!=null?" + residential rent":"")+(v.out!=null?" + out-of-scope":""),fmt(revenue)]);
   steps.push(["Taxable supplies (registration turnover)","standard-rated + zero-rated = "+fmt(srNet)+" + "+fmt(z("zr")),fmt(taxable)]);
   if(excluded)steps.push(["Left out of taxable supplies","exempt supplies"+(v.res!=null?", residential rent":"")+(v.out!=null?", out-of-scope":"")+" are not taxable supplies",fmt(excluded)]);
   steps.push(["Output GST",inc?"standard-rated sales including GST × 9/109 = "+fmt(srAll)+" × "+(r*100)+"/"+(100+r*100):"standard-rated sales × "+pct(r)+" = "+fmt(srAll)+" × "+pct(r)+(v.zr!=null?"  (exports × 0% = S$0.00)":""),fmt(out)]);
  }
  if(hasBuy){
   const how=a=>pinc?fmt(a)+" × "+(r*100)+"/"+(100+r*100):fmt(a)+" × "+pct(r);
   if(v.psr!=null)steps.push(["Input GST — purchases for standard-rated supplies","recoverable: "+how(z("psr")),fmt(inS)]);
   if(v.pzr!=null)steps.push(["Input GST — purchases for zero-rated supplies","recoverable: "+how(z("pzr")),fmt(inZ)]);
   steps.push(["Recoverable (claimable) input GST",fmt(inS)+" + "+fmt(inZ),fmt(claim)]);
   if(v.pex!=null)steps.push(["Non-recoverable input GST","purchases for exempt supplies: "+how(z("pex"))+" — a cost to the company, not claimed",fmt(inE)]);
   steps.push(["Net GST","output GST − recoverable input GST = "+fmt(out)+" − "+fmt(claim),fmt(net)]);
  }
  const pro=v.test==="pro";
  const regFinal=hasSales?["Must it register for GST?",(taxable>1000000?"YES — ":"NO — ")+(pro?"expected ":"")+"taxable supplies "+fmt(taxable)+(taxable>1000000?" exceed":" do not exceed")+" S$1,000,000"+(taxable>1000000?" ("+(pro?"prospective":"retrospective")+" test)":"")]:null;
  const netFinal=hasBuy||id==="gstNet"?netLine(net):null;
  const tt=hasSales?["Taxable supplies (registration turnover)",fmt(taxable)]:null, og=hasSales?["Output GST",fmt(out)]:null;
  const finals=[];
  if(id==="gstNet")[netFinal,og,hasBuy?["Recoverable input GST",fmt(claim)]:null,hasBuy&&v.pex!=null?["Non-recoverable input GST",fmt(inE)]:null,tt,hasSales?["Total revenue",fmt(revenue)]:null,regFinal].forEach(x=>x&&finals.push(x));
  else[regFinal,tt,og,hasSales?["Total revenue",fmt(revenue)]:null,hasBuy?netFinal:null].forEach(x=>x&&finals.push(x));
  return {steps,finals,primary:id==="gstNet"&&hasBuy?Math.abs(net):taxable,notes:[SRC_GST,INPUT_NOTE]};
 },
 extra:'<details class="qcHelp"><summary>Not sure which box? Common items</summary><div class="coachingTable"><table><thead><tr><th>Item in the question</th><th>Box</th><th>GST</th><th>Counts for S$1m?</th></tr></thead><tbody>'+
  [["Ordinary local sale","Local standard-rated sales","9%","Yes"],["Commercial rental","Commercial rental","9%","Yes"],["Qualifying export of goods","Zero-rated exports","0%","Yes"],["Qualifying international service","Zero-rated exports","0%","Yes"],["Sale or transfer of shares; financial services","Exempt supplies","None","No"],["Unfurnished residential rental","Residential rental (exempt)","None","No"],["Goods sold wholly outside Singapore","Out-of-scope","None","No"],["Transfer of a business as a going concern (TOGC)","Excluded transaction — leave out","None","No"]]
  .map(r=>"<tr>"+r.map(c=>"<td>"+esc(c)+"</td>").join("")+"</tr>").join("")+'</tbody></table></div><p class="sourceMeta">SILE: share transfers exempt and TOGC excluded (Tax L1 slides 14–16); exports zero-rated and counted (L1 transcript 00:19:55). Rent classifications come from the GST Act Fourth Schedule, which the SILE slides do not teach.</p></details>',
 initialFor(id){return {mode:id==="taxGstReg"?"classified":"quick"};},
 prefill(p){const m={standardSup:"sr",srSales:"sr",zeroSup:"zr",zrSales:"zr",exemptSup:"ex",exSales:"ex",outSup:"out",purchases:"psr"};
  const v={mode:"classified"};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null||k==="who"&&val==="local"||k==="mode")continue;if(m[k])v[m[k]]=val;else if(k==="next"){v.sr=val;v.test="pro";}else ok=false;}return ok?v:null;}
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
  steps.push(["Tax at 17% (illustrative)","chargeable income × 17%, before exemptions and rebates — use the exemption calculator below",fmt(tax)]);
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
 example:{kind:'transfer',price:5000000,nav:25000000,share:25,where:'sg'},
 key:"sd",title:"Share stamp duty — new share allotment vs existing share transfer",
 lead:"Choose what happens to the shares, then enter the price and either the market value or the company’s NAV and the percentage of shares concerned. A transfer pays 0.2% of whichever is higher.",
 groups:[{title:"Share values",fields:[
  ["kind","What happens to the shares?","",{choice:[["transfer","Existing shareholder transfers shares to a buyer"],["issue","Company issues (allots) new shares to an investor"]]}],
  ["price","Consideration (price paid)",""],
  ["value","Market value of the shares concerned (if given)","Leave blank if the question gives only the company’s NAV"],
  ["nav","Company’s net asset value (NAV) — only if no market value","Used as a proxy when there is no market value (IRAS administrative practice)",{when:v=>v.value==null}],
  ["share","Percentage of shares concerned (%)","Proportionate NAV = NAV × this percentage",{pct:true,when:v=>v.value==null}],
  ["where","Where is the transfer document signed? (optional)","",{choice:[["","Not stated"],["sg","In Singapore"],["abroad","Outside Singapore"]]}]]}],
 compute(v){
  const pnav=v.value==null&&v.nav!=null?v.nav*(v.share!=null?v.share:100)/100:null;
  const mv=v.value!=null?v.value:pnav;
  const navStep=pnav!=null?["Proportionate NAV",fmt(v.nav)+" × "+(v.share!=null?v.share:100)+"%"+(v.share==null?" (no percentage entered — 100% assumed)":""),fmt(pnav)]:null;
  const note="SILE (Tax L2 slides 9–10; transcript 00:06:18–00:07:30): stamp duty is a tax on instruments transferring shares; a share transfer is charged at 0.2% on the higher of the consideration and the market value of the shares transferred; if there is no market value, NAV can be used as a proxy (administrative practice). Deadlines: 14 days after signing in Singapore, or 30 days after receipt in Singapore if signed abroad. Assumes ordinary share-transfer duty with no ACD (residential property-holding entity) and no s 15 relief — check those in the full checker below.";
  if(v.kind==="issue"){
   const steps=[];if(navStep)steps.push(navStep);
   steps.push(["Issue of new shares","An allotment of new shares is not a transfer of existing shares, so there is no instrument chargeable with share-transfer duty (L2 slides 9–10; D25 Q56)","S$0"]);
   if(v.price!=null||mv!=null){const t=Math.max(v.price??0,mv??0)*0.002;steps.push(["Trap — do not use","0.2% × higher of consideration and value would be "+fmt(t)+" only if existing shares were transferred","—"]);}
   return {steps,finals:[["Stamp duty","S$0 — an allotment of new shares is not a transfer"]],primary:0,matchValues:[0],notes:[note]};}
  if(v.price==null&&mv==null)return {steps:[],finals:[]};
  const base=Math.max(v.price??0,mv??0),duty=base*0.002,steps=[];
  if(navStep)steps.push(navStep);
  steps.push(["Consideration",v.price!=null?"price paid":"not given",fmt(v.price??0)]);
  steps.push([pnav!=null?"Value of shares (proportionate NAV)":"Market value of shares",v.value!=null?"given in the question":pnav!=null?"NAV proxy — no market value given":"not given",fmt(mv??0)]);
  steps.push(["Higher amount","max("+fmt(v.price??0)+", "+fmt(mv??0)+")",fmt(base)]);
  steps.push(["Stamp duty at 0.2%",fmt(base)+" × 0.2%",fmt(duty)]);
  const finals=[["Ordinary stamp duty payable",fmt(duty)]];
  if(v.where==="sg")finals.push(["Deadline","Stamp within 14 days after the document is signed"]);
  if(v.where==="abroad")finals.push(["Deadline","Stamp within 30 days after the document is first received in Singapore"]);
  return {steps,finals,primary:duty,matchValues:[duty,base].concat(pnav!=null?[pnav]:[]),notes:[note]};
 },
 prefill(p){const v={};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null)continue;
  if(k==="kind"){if(val==="transfer"||val==="issue")v.kind=val;else ok=false;}
  else if(k==="price"||k==="value")v[k]=val;else if(k==="executed")v.where=val;
  else if(k==="target"&&val==="sg"||k==="residential"&&val==="no"||k==="relief"&&val==="no")continue;else ok=false;}return ok?v:null;}
};


/* ---------- decision cards (non-numeric): tap the facts, get the verdict ---------- */
const SRC_JV="SILE M&A Lecture 4 (Joint Ventures), slide ‘Relationship between shareholders’ agreement and constitution’; transcript 00:04:07–00:04:27: the constitution is regulated by the Companies Act and binds all shareholders, including future shareholders, and can be amended by shareholders with at least 75% of the voting rights (special resolution); shareholders’ agreements are governed solely by contract law and only bind the parties to them.";
const ACC={
 decision:true,key:"acc",
 title:"Is the shareholder bound?",
 lead:"Tap the facts the question gives. The verdict updates at once.",
 example:{doc:"sha",who:"incoming",adhered:"no"},
 groups:[{title:"The facts",fields:[
  ["doc","Which document contains the restriction?","",{radio:[["constitution","Company constitution"],["sha","Shareholders’ agreement only"],["both","Both documents"]],def:"sha",stack:true}],
  ["who","Who is the shareholder?","",{radio:[["signed","Existing shareholder who signed the shareholders’ agreement"],["incoming","Incoming (new) shareholder"],["nonparty","Existing shareholder who never signed the shareholders’ agreement"]],def:"incoming",stack:true}],
  ["adhered","Has the incoming shareholder validly signed a deed of adherence (accession) or otherwise agreed to be bound by the shareholders’ agreement?","",{radio:[["yes","Yes"],["no","No"]],def:"no",pills:true,when:v=>v.who==="incoming"&&v.doc!=="constitution"}]]}],
 compute(v){
  const party=v.who==="signed"||v.who==="incoming"&&v.adhered==="yes";
  const conLine="Constitution: bound — the constitution binds all shareholders, including future shareholders, simply because they are members.";
  const shaLine=party?(v.who==="signed"?"Shareholders’ agreement: bound — it signed the agreement, so it is a party.":"Shareholders’ agreement: bound on the terms of its accession — by signing the deed of adherence it became a party."):
   (v.who==="incoming"?"Shareholders’ agreement: not bound — becoming a member does not make it a party to the contract.":"Shareholders’ agreement: not bound — it is not a party to the contract, even though it is a member.");
  let verdict;
  if(v.doc==="constitution")verdict={tone:"yes",title:"Bound by the constitution",text:"The constitution binds every shareholder, including future shareholders. Whether it signed anything does not matter."};
  else if(v.doc==="sha")verdict=party?{tone:"yes",title:"Bound by the shareholders’ agreement",text:v.who==="signed"?"It signed the agreement, so it is a party and bound by its terms.":"It has acceded to the agreement, so it is bound on the terms of the deed of adherence."}
   :{tone:"no",title:"Not automatically bound by the shareholders’ agreement",text:"A shareholders’ agreement binds only its parties. Membership alone does not make a shareholder a party. "+(v.who==="incoming"?"Consider a deed of adherence (accession).":"It would have to sign or accede to the agreement.")};
  else verdict=party?{tone:"yes",title:"Bound by both documents",text:"The constitution binds it as a member, and the shareholders’ agreement binds it as a party."}
   :{tone:"mixed",title:"Bound by the constitution only",text:"The restriction in the constitution binds it as a member. The same restriction in the shareholders’ agreement does not bind it, because it is not a party. "+(v.who==="incoming"?"A deed of adherence would bind it to the agreement as well.":"")};
  const points=v.doc==="constitution"?[conLine]:v.doc==="sha"?[shaLine]:[conLine,shaLine];
  return {verdict,points,notes:[SRC_JV,"‘Deed of adherence’ / ‘deed of accession’ is the drafting name for the way a new shareholder becomes a party; the SILE slide states only that the agreement binds its parties. Assumes valid provisions and completed membership. Enforceability, remedies and other statutory requirements must be assessed separately."]};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};
const AMD={
 decision:true,key:"amd",
 title:"Can the document be changed, and who is bound?",
 lead:"Tap which document is being changed and enter the votes or consents in the question.",
 example:{doc:"constitution",votes:"70"},
 groups:[{title:"The facts",fields:[
  ["doc","Which document is being changed?","",{radio:[["constitution","Company constitution"],["sha","Shareholders’ agreement"]],def:"constitution",stack:true}],
  ["votes","Voting rights in favour of the change","Percentage of the voting rights (special resolution threshold: at least 75%)",{plain:true,suffix:"%",when:v=>v.doc==="constitution"}],
  ["consent","Have all parties to the shareholders’ agreement consented?","",{radio:[["yes","Yes"],["no","No — one or more parties object"]],def:"no",pills:true,when:v=>v.doc==="sha"}]]}],
 compute(v){
  if(v.doc==="sha"){const ok=v.consent==="yes";
   return {verdict:ok?{tone:"yes",title:"Can be amended",text:"All parties consent. The amended agreement binds its parties only — a later shareholder is bound only if it accedes."}:{tone:"no",title:"Cannot be amended",text:"A shareholders’ agreement is a contract: it can be changed only with the consent of its parties. A shareholder majority or a special resolution is not enough."},
    points:["Shareholders’ agreement: governed solely by contract law, binds only its parties, changed only with their consent (check the agreement’s own amendment clause)."],notes:[SRC_JV]};}
  if(v.votes==null)return {verdict:null,points:[]};
  if(v.votes>100)throw new Error("A percentage of voting rights cannot exceed 100%.");
  const ok=v.votes>=75;
  return {verdict:ok?{tone:"yes",title:"Special resolution passes — the constitution can be amended",text:v.votes+"% is at least 75% of the voting rights. The amended constitution binds all shareholders, including future shareholders."}
   :{tone:"no",title:"Special resolution fails — the constitution cannot be amended",text:v.votes+"% is below the 75% needed. "+(v.votes>50?"A simple majority (ordinary resolution) is not enough. ":"")+"Another "+round2(75-v.votes)+"% of the voting rights must vote in favour."},
   points:["Constitution: amended by shareholders with at least 75% of the voting rights, i.e. a special resolution.","Who is bound afterwards: all shareholders, including future shareholders."],notes:[SRC_JV,"Check notice and procedure, and any entrenched provisions, separately."]};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};

const SRC_DEAL="SILE Tax Lecture 2: slide 2 (share sale buys the whole company with all its assets and liabilities; asset sale lets the buyer choose; seller prefers share sale, buyer asset sale); slides 4–5 (share sale: no tax on a capital gain, revenue-account holders taxable; shares GST-exempt); slides 6–8 and 19 (carry-over of losses and capital allowances only for the share route, subject to the shareholding test); slides 9–10 (stamp duty 0.2% of the higher of price and market value on shares); slides 15–18 (asset sale: no exit tax, each asset looked at separately; GST unless a transfer of a going concern; trading stock s 32; balancing charge, s 24 election); slide 19 summary (share sale: tax issues follow the sale — due diligence, warranties and indemnities).";
const DEAL={
 decision:true,key:"deal",
 title:"Share versus asset acquisition",
 lead:"Tap what the buyer is acquiring and enter the figures the question gives. The tax consequences update at once.",
 example:{what:"shares",price:"1000000"},
 exampleAssets:{what:"assets",price:"1000000",pm:"600000",gstreg:"yes",togc:"no"},
 resetExample(v){return v.what==="assets"?this.exampleAssets:this.example;},
 groups:[{title:"The deal",fields:[
  ["what","What is the buyer acquiring?","",{radio:[["shares","Shares in the target company"],["assets","Individual business assets (asset or business sale)"]],def:"shares",stack:true}],
  ["price","Total purchase consideration",""],
  ["value","Market value of the shares (if the question gives it)","Stamp duty is on the higher of price and market value",{when:v=>v.what==="shares"}],
  ["target","The target company is…","",{radio:[["sg","A Singapore company"],["foreignReg","Foreign, with a Singapore share register"],["foreignNo","Foreign, no Singapore register"]],def:"sg",stack:true,when:v=>v.what==="shares"}],
  ["trader","Does the seller hold the shares as trading stock (revenue account)?","",{radio:[["no","No"],["yes","Yes"]],def:"no",pills:true,when:v=>v.what==="shares"}],
  ["pm","Amount attributable to qualifying plant and machinery","Leave blank if the question does not split the price",{when:v=>v.what==="assets"}],
  ["twdv","Seller’s tax written down value of that plant and machinery (optional)","Used for the seller’s balancing charge",{when:v=>v.what==="assets"}],
  ["gstreg","Is the seller GST-registered?","",{radio:[["yes","Yes"],["no","No"]],def:"yes",pills:true,when:v=>v.what==="assets"}],
  ["togc","Is it a transfer of a business as a going concern (all conditions met)?","",{radio:[["yes","Yes"],["no","No"]],def:"no",pills:true,when:v=>v.what==="assets"&&v.gstreg==="yes"}]]}],
 compute(v){
  if(v.what==="shares"){
   const base=Math.max(v.price??0,v.value??0), outside=v.target==="foreignNo";
   const figures=[["Legal ownership of the business assets","Target company","The buyer acquires shares. The target company keeps ownership of its underlying assets — and its liabilities."],
    ["Buyer’s qualifying expenditure for plant and machinery capital allowances",fmt(0),"No assets are bought, so the buyer has no new expenditure. The target keeps claiming on its own tax written down values."],
    ["Stamp duty on the share transfer",outside?"Not chargeable":base?fmt(base*0.002):"0.2%",outside?"Shares in a foreign company with no Singapore register are outside the charge (L2 slide 9).":base?"0.2% × higher of price and market value = 0.2% × "+fmt(base)+". Paid by the buyer; 14 days after signing in Singapore (30 days after receipt if signed abroad).":"0.2% of the higher of price and market value — enter the price."]];
   return {verdict:{tone:"yes",title:"Share acquisition: the buyer takes the whole company",text:"The company is bought with all its assets, liabilities and tax history. Sellers usually prefer this route."},figures,
    points:[v.trader==="yes"?"Seller: shares held on revenue account — the gain is taxable income.":"Seller: no income tax on a capital gain (Singapore has no capital gains tax).","GST: a transfer of shares is generally an exempt supply.","Tax attributes (unabsorbed losses and capital allowances) stay with the company — usable after the sale only if the shareholding test is met.","Historical tax liabilities stay with the target, so the buyer needs tax due diligence, warranties and indemnities."],notes:[SRC_DEAL]};
  }
  const pm=v.pm, bc=pm!=null&&v.twdv!=null?Math.max(0,pm-v.twdv):null;
  const gst=v.gstreg==="no"?["GST on the sale","None","The seller is not GST-registered, so it does not charge GST."]:v.togc==="yes"?["GST on the sale","None — excluded transaction","A transfer of a business as a going concern is an excluded transaction."]:["GST on the sale",v.price!=null?fmt(v.price*0.09)+" (9% on taxable assets)":"9%","A GST-registered seller charges 9% on the business assets it sells"+(v.price!=null?"; the figure is 9% × the whole price — exclude any exempt items such as shares":"")+"."];
  const figures=[["Legal ownership of the business assets","Acquiring company, for the assets transferred","The buyer takes legal title to the assets it chooses; the target company keeps everything else, including its tax history."],
   ["Buyer’s qualifying expenditure for plant and machinery capital allowances",pm!=null?fmt(pm):"Price allocated to plant and machinery","The buyer acquires the qualifying plant and machinery directly and may claim capital allowances on this cost under the capital allowance provisions."+(pm==null?" Enter the part of the price for plant and machinery.":"")],
   gst];
  if(bc!=null)figures.push(["Seller’s balancing charge (taxable)",fmt(bc),"Disposal value − TWDV = "+fmt(pm)+" − "+fmt(v.twdv)+(bc===0?" — no excess, so no balancing charge.":". Limited to the allowances the seller claimed; a related-party s 24 election can avoid it.")]);
  return {verdict:{tone:"mixed",title:"Asset acquisition: the buyer picks the assets",text:"The buyer buys selected assets and liabilities. Buyers usually prefer this route; it can trigger tax for the seller."},figures,
   points:["No exit tax: each asset transferred is looked at separately.","Trading stock: valued at the price if the buyer carries on a trade in Singapore and can deduct the cost; otherwise at open market value (s 32).","Tax attributes do not carry over to the buyer.","Stamp duty only if chargeable property moves (Singapore immovable property or shares)."],
   notes:[SRC_DEAL,"Buyer’s capital allowances on purchased plant and machinery follow the general capital allowance rules (ss 19, 19A) — the SILE deal slides do not discuss the buyer’s claim. Illustrative tool: qualifying expenditure is not the allowance deductible in a particular YA; special schemes and statutory valuation rules need separate assessment."]};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};

const SRC_MGO="SILE M&A Lecture 3 (public take-overs) slide 18: a mandatory offer is triggered when the offeror acquires shares which, with shares held or acquired by concert parties, amount to 30% or more of the voting shares; and also when the offeror and concert parties hold between 30% and 50% and acquire in aggregate more than 1% in any rolling 6-month period (transcript 00:10:40–00:10:45). Concert parties: slides 48–51.";
const pc=n=>(Math.round(n*10000)/10000).toString()+"%";
const MGO={
 decision:true,clearable:true,key:"mgo",
 title:"Mandatory general offer calculator",
 lead:"Enter the percentages the question gives. The calculator adds the concert parties, applies both triggers and shows the result.",
 example:{own:"35",conc:"0",prev:"0.7",add:"0.5"},
 groups:[
  {title:"Step 1 — Current voting rights",fields:[
   ["own","Current personal voting rights of the offeror","Before the proposed acquisition",{plain:true,suffix:"%"}],
   ["conc","Current voting rights held by concert parties","Add every concert party together (parent, subsidiaries, directors, etc.)",{plain:true,suffix:"%"}]]},
  {title:"Step 2 — Acquisition history",fields:[
   ["prev","Relevant previous acquisitions within the last six months","Already included in the current holding above. Offeror and concert parties together.",{plain:true,suffix:"%"}],
   ["add","Proposed additional acquisition","By the offeror or any concert party",{plain:true,suffix:"%"}]]}],
 compute(v){
  if(v.own==null&&v.conc==null)return {verdict:null,points:[]};
  const cur=(v.own??0)+(v.conc??0),add=v.add??0,prev=v.prev??0,after=cur+add,cum=prev+add;
  if(after>100)throw new Error("The holdings add up to more than 100%.");
  if(prev>cur)throw new Error("Previous acquisitions are part of the current holding, so they cannot exceed it.");
  const tables=[{title:"Shareholding calculation",rows:[["Offeror",pc(v.own??0)],["Concert parties","+ "+pc(v.conc??0)],["Current combined holding",pc(cur),1],["Proposed acquisition","+ "+pc(add)],["Resulting holding",pc(after),2]]}];
  const band=cur>=30&&cur<=50;
  if(band)tables.push({title:"Six-month acquisition calculation",rows:[["Previous acquisitions",pc(prev)],["Proposed acquisition","+ "+pc(add)],["Cumulative acquisitions",pc(cum),2],[cum>1?"Amount exceeding 1%":"Headroom left before exceeding 1%",pc(Math.abs(cum-1))]]});
  let verdict,points=[];
  if(cur<30){
   if(after>=30)verdict={tone:"no",title:"Mandatory general offer triggered",text:"The combined holding goes from "+pc(cur)+" to "+pc(after)+": 30% or more of the voting rights (Rule 14, first trigger). Exactly 30% is enough."};
   else verdict={tone:"yes",title:"No mandatory general offer",text:"The combined holding stays below 30% ("+pc(after)+"). It can acquire less than "+pc(30-cur)+" more in total before reaching 30%."};
   points.push("The 1%-in-six-months rule does not apply: the group holds less than 30%.");
  }else if(band){
   if(cum>1)verdict={tone:"no",title:"Mandatory general offer triggered",text:"Rule 14, second trigger: the group holds between 30% and 50% ("+pc(cur)+") and acquires "+pc(cum)+" in a rolling six-month period — more than 1%."};
   else verdict={tone:"yes",title:"No mandatory general offer",text:"The group holds between 30% and 50%, but acquires only "+pc(cum)+" in six months — not more than 1%. It can acquire up to "+pc(1-cum)+" more in this window without triggering an offer."};
   points.push("Exactly 1% does not trigger — the rule is “more than 1%”.","The window is any rolling six months, not a calendar half-year. For dated purchases use the full checker below.");
  }else{
   verdict={tone:"yes",title:"No mandatory general offer",text:"The group already holds more than 50% ("+pc(cur)+"). Neither trigger applies to further acquisitions."};
  }
  points.unshift("Concert parties count together with the offeror — a classic trap is to look at the offeror alone.");
  return {verdict,tables,points,notes:[SRC_MGO,"Assumes unchanged voting capital, a correctly identified acquisition history, and no waiver or exemption. Whether someone is a concert party, and the offer price and conditions, are separate questions (see the concert party and offer price tools)."]};
 },
 prefill(p){if(!p||p.mode!=="percent"||String(p.recent||"").trim()||String(p.before||p.after||"").trim())return null;
  const conc=String(p.concertHeld||"").split(/;/).map(x=>Number(x.trim())).filter(x=>!isNaN(x));
  return {own:String(p.offeror||0),conc:String(conc.reduce((a,b)=>a+b,0)),prev:"0",add:String(p.acquire||0)};},
 initialFor(){return this.example;}
};

const BANDS={pte:[[10000,0.75],[190000,0.5]],sute:[[100000,0.75],[100000,0.5]],none:[]};
const CITX={
 key:"citx",
 title:"Corporate income tax payable (with tax exemption)",
 lead:"Enter the chargeable income and choose the exemption scheme. The exemption bands, taxable amount and tax at 17% update at once.",
 example:{ci:"300000",scheme:"pte"},
 groups:[
  {title:"Step 1 — Chargeable income",fields:[["ci","Chargeable income before tax exemptions","Use the chargeable income calculator above to get it from accounting profit"]]},
  {title:"Step 2 — Which exemption scheme applies?",fields:[["scheme","","",{radio:[["pte","Partial Tax Exemption (ordinary company)"],["sute","Start-up Tax Exemption (qualifying new company, first 3 YAs)"],["none","No tax exemption"]],def:"pte",stack:true}]]}
 ],
 compute(v){
  if(v.ci==null)return {steps:[],finals:[]};
  const ci=v.ci,b=BANDS[v.scheme||"pte"];let left=ci,exempt=0;const steps=[];
  b.forEach(([size,rate],i)=>{const part=Math.min(left,size);left-=part;const ex=part*rate;exempt+=ex;
   steps.push([(i?"Next ":"First ")+fmt(size)+" × "+rate*100+"%",part<size?"only "+fmt(part)+" of chargeable income falls in this band: "+fmt(part)+" × "+rate*100+"%":"whole band used",fmt(ex)]);});
  if(b.length)steps.push(["Income above the exemption bands","fully taxable",fmt(left)],["Total exempt income","sum of the bands",fmt(exempt)]);
  else steps.push(["Total exempt income","no exemption scheme",fmt(0)]);
  const taxable=ci-exempt,tax=taxable*0.17,full=ci*0.17;
  steps.push(["Remaining taxable amount","chargeable income − exempt income = "+fmt(ci)+" − "+fmt(exempt),fmt(taxable)],["Corporate income tax at 17%",fmt(taxable)+" × 17%",fmt(tax)]);
  return {steps,finals:[["Corporate income tax payable (before rebates)",fmt(tax)],["Total exempt income",fmt(exempt)],["Remaining taxable amount",fmt(taxable)],["Tax saving from the exemption",fmt(full-tax)],["Effective tax rate",ci?(tax/ci*100).toFixed(2)+"%":"—"]],primary:tax,
   notes:["17% corporate income tax rate on chargeable income: SILE Tax Lecture 1 slide 2 (transcript 00:04:58).","NOT IN THE SILE MATERIALS: the Partial Tax Exemption (75% of the first S$10,000, 50% of the next S$190,000) and the Start-up Tax Exemption (75% of the first S$100,000, 50% of the next S$100,000, for a qualifying new company's first three YAs) come from the Income Tax Act, YA 2020 onwards. The SILE Taxation slides do not teach them — use only if the question gives or asks for them.","Assumes eligibility for the selected scheme. Corporate income tax rebates, credits and special tax incentives are excluded."]};
 },
 prefill(){return null;}
};

const SRC_TAG="SILE M&A Lecture 4 (Joint Ventures), slides ‘Tag-along right’ and ‘Drag-along right’; transcript 00:23:07–00:25:21: tag-along (piggy-back) — the selling party must ensure the third-party purchaser extends its offer to the other parties’ shares on the same terms; a sensible precaution for a minority so it gets equivalent proceeds and is not locked in with a new unknown majority. Drag-along — the selling party, selling to a third party, may oblige each other shareholder to sell to that third party at the same price per share; lets the majority avoid a minority block and deliver the entire interest; typically exercisable only if the sale covers all or a majority of the shares; dragged shareholders usually give only limited warranties (title, authority, capacity).";
const TAG={
 decision:true,clearable:true,key:"tag",
 title:"Tag-along and drag-along",
 lead:"Tap the right and the facts in the question. Enter share numbers and the price if the question gives them.",
 example:{right:"tag",third:"yes",offer:"no",sell:"600",other:"400",price:"5"},
 groups:[
  {title:"The right",fields:[
   ["right","What is the question about?","",{radio:[["tag","Tag-along — the other party wants to join the sale"],["drag","Drag-along — the seller wants to force the others to sell"],["advise","Which right should my client negotiate?"]],def:"tag",stack:true}],
   ["client","Who is the client?","",{radio:[["minority","Minority shareholder"],["majority","Majority shareholder"]],def:"minority",pills:true,when:v=>v.right==="advise"}]]},
  {title:"The sale",fields:[
   ["third","Is the selling party selling to a third-party purchaser?","",{radio:[["yes","Yes"],["no","No — e.g. to an existing party"]],def:"yes",pills:true,when:v=>v.right!=="advise"}],
   ["offer","Has the purchaser offered to buy the other parties’ shares on the same terms?","",{radio:[["yes","Yes"],["no","No"]],def:"no",pills:true,when:v=>v.right==="tag"&&v.third==="yes"}],
   ["scope","Does the sale cover all, or a majority, of the shares in the company?","Drag rights are typically exercisable only then — check the clause",{radio:[["yes","Yes"],["no","No"]],def:"yes",pills:true,when:v=>v.right==="drag"&&v.third==="yes"}],
   ["same","Will the dragged shareholders get the same price per share as the seller negotiated?","",{radio:[["yes","Yes"],["no","No — a lower price or different terms"]],def:"yes",pills:true,when:v=>v.right==="drag"&&v.third==="yes"}]]},
  {title:"Figures (optional)",fields:[
   ["sell","Shares the selling party is selling","",{plain:true,when:v=>v.right!=="advise"}],
   ["other","Shares held by the other party (tagging or dragged)","",{plain:true,when:v=>v.right!=="advise"}],
   ["price","Price per share agreed with the purchaser","",{when:v=>v.right!=="advise"}]]}],
 compute(v){
  const notes=[SRC_TAG,"Assumes the agreement contains the right and its conditions are as entered. Check the clause itself: notice periods, thresholds and any minimum price."];
  if(v.right==="advise"){
   const min=v.client!=="majority";
   return {verdict:{tone:"yes",title:min?"Negotiate a tag-along right":"Negotiate a drag-along right",text:min?"A tag-along right lets the minority join any sale by the majority on the same terms — it gets the same price and is not locked in with a new, unknown majority partner.":"A drag-along right lets the majority oblige the others to sell at the same price per share, so a minority cannot block the sale and the buyer gets 100% of the company."},
    points:[min?"A drag-along right works against the minority: it can be forced to sell. If one is agreed, the minority should insist on the same price per share and limited warranties (title, authority, capacity).":"A tag-along right helps the minority, not the majority: it gives the others the right to join, but cannot force them to sell.","Both rights apply when a party sells to a third-party purchaser."],notes};
  }
  const tables=[];const n=v.other,p=v.price;
  if(v.sell!=null||n!=null){const tot=(v.sell??0)+(n??0);const rows=[["Selling party’s shares",String(v.sell??0)],["Other party’s shares","+ "+String(n??0)],["Shares the purchaser would acquire",String(tot),2]];
   if(tot)rows.push(["Selling party’s stake",(100*(v.sell??0)/tot).toFixed(2)+"%"]);
   if(p!=null){rows.push(["Price per share",fmt(p)],["Other party’s proceeds at the same price",fmt((n??0)*p),2]);}
   tables.push({title:"Shares and proceeds",rows});}
  if(v.third==="no")return {verdict:{tone:"mixed",title:(v.right==="tag"?"Tag-along":"Drag-along")+" not engaged",text:"Both rights operate on a sale by a party to a third-party purchaser. Check instead the pre-emption (first offer / first refusal) provisions."},tables,points:[],notes};
  const proceeds=n!=null&&p!=null?" — "+n+" shares × "+fmt(p)+" = "+fmt(n*p):"";
  if(v.right==="tag"){
   const ok=v.offer==="yes";
   return {verdict:ok?{tone:"yes",title:"The other party can tag along",text:"It can sell its shares to the purchaser on the same terms"+proceeds+"."}
    :{tone:"no",title:"Tag-along right breached if the sale goes ahead",text:"The selling party must ensure the purchaser extends its offer to the other party’s shares on the same terms. Until it does, the seller should not complete; the other party can insist on being included"+(proceeds?proceeds:"")+"."},
    tables,points:["Protects the minority: equivalent sale proceeds, and no lock-in as a minority with a new, unknown majority partner.","A tag-along right gives the option to join — the other party is not obliged to sell."],notes};
  }
  if(v.scope==="no")return {verdict:{tone:"no",title:"Drag-along probably cannot be exercised",text:"Drag rights are typically exercisable only if the sale covers all, or a majority, of the shares. On these facts the threshold is not met — check the clause."},tables,points:[],notes};
  if(v.same==="no")return {verdict:{tone:"no",title:"Cannot drag on different terms",text:"A drag-along obliges the others to sell at the same price per share as the selling party negotiated. A lower price or different terms is not within the right."},tables,points:[],notes};
  return {verdict:{tone:"yes",title:"The selling party can drag the others along",text:"The other shareholders must sell to the purchaser at the same price per share"+proceeds+". The minority cannot block the sale."},
   tables,points:["Lets the majority deliver the entire company to the purchaser.","Dragged shareholders usually give only limited warranties — title to shares, authority and capacity — not business warranties."],notes};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};

const SRC_TENL="SILE Taxation Lecture 4 transcript 00:02:00–00:08:34: s 10L taxes a gain from disposing of a foreign asset on or after 1 January 2024 where the gain is received in Singapore, even if capital; receipt follows the s 10(25) routes (s 10L(9)); IRAS e-Tax Guide: a foreign business with no nexus to Singapore is outside s 10L (administrative guidance, not law); exceptions for entities with certain Singapore tax incentives and for an ‘excluded entity’ with adequate economic substance in Singapore; foreign asset = movable or immovable property situated outside Singapore at disposal; IP is situated where its owner is tax resident (s 10L(15)). Lecture 1 slides 5 and 7 (no capital gains tax; s 10(25) receipt). Contact Session 1 transcript 00:17:44–00:18:23 and Contact Session 2 transcript 00:10:27–00:10:58 (10L catches internal restructurings; check the statutory safe harbours, then the e-Tax Guide).";
const TENL={
 decision:true,clearable:true,key:"tenl",
 title:"Section 10L — does it apply to this gain?",
 lead:"Tap the facts in the question. Every core requirement must be met, and no exception may apply.",
 example:{date:"after",asset:"shares",nexus:"yes",receipt:"bank",nature:"capital",exc:"none"},
 groups:[
  {title:"The disposal",fields:[
   ["date","When was the asset sold or disposed of?","",{radio:[["after","On or after 1 January 2024"],["before","Before 1 January 2024"]],def:"after",pills:true}],
   ["asset","What was disposed of?","",{radio:[["foreign","Movable or immovable property situated outside Singapore"],["shares","Shares in a foreign company (e.g. a foreign subsidiary)"],["ipForeign","IP owned by an owner tax resident outside Singapore"],["ipSg","IP owned by a Singapore tax-resident owner"],["sg","An asset situated in Singapore"]],def:"shares",stack:true}],
   ["nature","Leaving s 10L aside, is the gain capital or revenue?","",{radio:[["capital","Capital — otherwise not taxable"],["revenue","Revenue — e.g. a trading gain"],["unsure","Unclear"]],def:"capital",pills:true}]]},
  {title:"The seller and the money",fields:[
   ["nexus","Does the seller have a Singapore nexus?","e.g. incorporated, registered or operating in Singapore",{radio:[["yes","Yes"],["no","No — a foreign business with no Singapore nexus"],["unsure","Not stated"]],def:"yes",pills:true}],
   ["receipt","Is the gain received in Singapore?","",{radio:[["bank","Yes — remitted to, transmitted or brought into Singapore (e.g. a Singapore bank account)"],["debt","Yes — used to pay a debt of a trade or business carried on in Singapore"],["movable","Yes — used to buy movable property brought into Singapore"],["offshore","No — kept in a bank account outside Singapore"],["unsure","Not stated"]],def:"bank",stack:true}],
   ["exc","Has an exception been established?","",{radio:[["none","No"],["incentive","Yes — the seller has a Singapore tax incentive"],["substance","Yes — excluded entity with adequate economic substance in Singapore"],["unsure","Not established / not stated"]],def:"none",stack:true}]]}],
 compute(v){
  const notes=[SRC_TENL,"Core-rule screening tool only. The detailed definitions (who is caught, the excluded-entity and economic-substance tests) are in s 10L and the IRAS e-Tax Guide; the SILE materials give only the outline above. The statutory term ‘relevant group’ is not explained in the SILE materials, so this tool uses the lecture’s Singapore-nexus test."];
  const recv={bank:true,debt:true,movable:true,offshore:false,unsure:null}[v.receipt];
  const sgAsset=v.asset==="sg"||v.asset==="ipSg";
  const T=(ok)=>ok===true?"✓ Met":ok===false?"✗ Not met":"? Check";
  const assetOk=!sgAsset, dateOk=v.date!=="before", nexusOk=v.nexus==="yes"?true:v.nexus==="no"?false:null, excOk=v.exc==="none"?true:v.exc==="unsure"?null:false;
  const rows=[["Foreign asset",T(assetOk)],["Disposal on or after 1 January 2024",T(dateOk)],["Received in Singapore (s 10L(9) — same routes as s 10(25))",T(recv)],["Seller has a Singapore nexus",T(nexusOk)],["No exception (incentive / excluded entity with substance)",T(excOk)]];
  const tables=[{title:"Core requirements",rows}];
  const points=["Irrelevant under the lecture’s test: who the buyer is, and that the sale took place outside Singapore.","A capital gain is no longer automatically safe: s 10L taxes a foreign-asset gain received in Singapore even though it is capital.","Watch intragroup restructurings — transferring a foreign asset within a group can trigger s 10L.","Dates not to mix up: s 10L — disposals on or after 1 January 2024; Pillar 2 — financial years beginning on or after 1 January 2025."];
  const receiptWhy={bank:"remitted to or brought into Singapore (s 10(25)(a)-type route)",debt:"applied to a Singapore trade debt — counts even though no cash enters Singapore",movable:"used to buy movable property brought into Singapore"}[v.receipt];
  if(sgAsset)return {verdict:{tone:"no",title:"Outside section 10L — not a foreign asset",text:v.asset==="ipSg"?"IP is situated where its owner is tax resident (s 10L(15)). A Singapore tax-resident owner’s IP is a Singapore asset, so s 10L does not apply. As a capital gain it is not taxable: Singapore has no capital gains tax.":"Section 10L covers only foreign assets. A capital gain on a Singapore asset is not taxable: Singapore has no capital gains tax."},tables,points,notes};
  if(!dateOk)return {verdict:{tone:"no",title:"Outside section 10L — disposal before 1 January 2024",text:"Section 10L applies only to disposals on or after 1 January 2024. Before then, a foreign capital gain was not taxable even if received in Singapore."},tables,points,notes};
  if(v.nature==="revenue")return {verdict:{tone:"mixed",title:"Not a section 10L question — taxed under the general rules",text:"A revenue gain is income under s 10(1) (trading gains: s 10(1)(a)). If foreign-sourced, it is taxable when received in Singapore under s 10(25)"+(recv===true?" — on these facts it is received, so it is taxable.":recv===false?" — on these facts it is not received, so it is not taxable.":" — check receipt.")+" Section 10L reaches gains that would not otherwise be taxable."},tables,points,notes};
  if(recv===false)return {verdict:{tone:"no",title:"Outside section 10L — not received in Singapore",text:"A gain kept in a bank account outside Singapore is not received in Singapore under the s 10(25) routes, so s 10L does not apply. As a capital gain it is not otherwise taxable."},tables,points,notes};
  if(nexusOk===false)return {verdict:{tone:"no",title:"Outside section 10L — no Singapore nexus (e-Tax Guide)",text:"IRAS’s e-Tax Guide says a foreign business with no nexus to Singapore is outside s 10L. This is the tax authority’s view, not law."},tables,points,notes};
  if(excOk===false)return {verdict:{tone:"no",title:"Outside section 10L — exception applies",text:v.exc==="incentive"?"Section 10L does not apply to entities with certain Singapore tax incentives, which require real economic activity (headcount, business spending).":"Section 10L does not apply to an ‘excluded entity’ with adequate economic substance in Singapore."},tables,points,notes};
  const open=[];if(recv===null)open.push("receipt in Singapore");if(nexusOk===null)open.push("the seller’s Singapore nexus");if(excOk===null)open.push("whether an exception applies");if(v.nature==="unsure")open.push("capital or revenue (badges of trade)");
  if(open.length)return {verdict:{tone:"mixed",title:"Potentially within section 10L",text:"The facts given point to s 10L. Still to confirm: "+open.join("; ")+"."},tables,points,notes};
  return {verdict:{tone:"yes",title:"Section 10L applies — the gain is taxable",text:"A foreign asset was disposed of on or after 1 January 2024 and the gain was "+receiptWhy+". With a Singapore nexus and no exception, s 10L taxes the gain as income even though it is capital in nature."},tables,points,notes};
 },
 prefill(p){if(!p||p.kind!=="gain")return null;
  const o={};o.nature=p.nature==="revenue"?"revenue":p.nature==="unclear"?"unsure":"capital";
  o.asset=p.asset==="sgAsset"?"sg":p.asset==="ip"?(p.ipOwner==="foreign"?"ipForeign":"ipSg"):p.asset==="foreignAsset"?"foreign":"shares";
  o.date=p.disposal&&p.disposal<"2024-01-01"?"before":"after";
  o.receipt={remit:"bank",debt:"debt",movable:"movable",overseas:"offshore",unknown:"unsure"}[p.receipt]||"unsure";
  o.nexus=p.nexus==="sg"?"yes":p.nexus==="none"?"no":"unsure";
  o.exc=p.exception==="none"?"none":p.exception==="incentive"?"incentive":p.exception==="substance"?"substance":"unsure";
  return o;},
 clear(){return {nature:"unsure",nexus:"unsure",receipt:"unsure",exc:"unsure"};},
initialFor(){return this.example;}
};

const SRC_FAIR="SILE Copyright Lecture 2, slides ‘Exceptions’ and ‘Fair Use’; transcript 00:11:18–00:12:16: a permitted use is not an infringement (s 183(1)); permitted uses are independent (s 184); they may be excluded or restricted by contract (s 186), except the categories in s 187; fair use is a permitted use (s 190(1)); four non-exhaustive factors (s 191): (a) purpose and character, including whether commercial or for non-profit educational purposes; (b) nature of the work; (c) amount and substantiality of the portion used in relation to the whole; (d) effect on the potential market for, or value of, the work. Deemed fair uses (ss 193–194) do not need the s 191 factors (non-examinable). IP Contact Session 1 transcript 00:36:06–00:37:05 and 01:05:28–01:05:55 (four ‘malleable’ factors, not requirements).";
const FAIR={
 decision:true,clearable:true,key:"fair",
 title:"Fair use — weigh the four s 191 factors",
 lead:"Tap what the question says about each factor. The tool shows which way each factor tends to point; the answer always comes from weighing all four together.",
 example:{purpose:"edu",nature:"creative",amount:"whole",market:"significant",credit:"ns"},
 groups:[
  {title:"The four factors (s 191)",fields:[
   ["purpose","1. Purpose and character of the use","",{radio:[["edu","Non-profit educational use"],["commercial","Commercial use"],["other","Other purpose"],["ns","Not specified"]],def:"ns",stack:true}],
   ["nature","2. Nature of the copyright work","",{radio:[["factual","Predominantly factual"],["creative","Predominantly creative"],["ns","Not specified"]],def:"ns",pills:true}],
   ["amount","3. Amount and substantiality of the portion used","",{radio:[["small","Small, non-central portion"],["substantial","Substantial or important portion (e.g. the key chapter)"],["whole","Entire work"],["ns","Not specified"]],def:"ns",stack:true}],
   ["market","4. Effect on the potential market for, or value of, the work","",{radio:[["little","Little apparent adverse effect"],["significant","Significant adverse effect (e.g. replaces a sale)"],["ns","Not specified"]],def:"ns",stack:true}]]},
  {title:"Common exam traps",fields:[
   ["credit","Was the author acknowledged (given credit)?","",{radio:[["yes","Yes"],["no","No"],["ns","Not stated"]],def:"ns",pills:true}]]}],
 compute(v){
  const notes=[SRC_FAIR,"Learning tool, not a numerical test. The SILE slides list the four factors without saying how much each weighs; the ‘tends to’ readings below follow the wording of each factor and must be balanced in context. No single factor decides the result."];
  const F=[
   ["1. Purpose and character",{edu:[1,"Non-profit educational purpose may favour fair use, but is not conclusive."],commercial:[-1,"Commercial character is relevant and may weigh against, but commercial use is NOT excluded from fair use."],other:[0,"Examine the actual purpose and character of the use."],ns:[null,"Not specified — identify the purpose from the facts."]}[v.purpose]],
   ["2. Nature of the work",{factual:[1,"A predominantly factual work: consider this in the balance; not automatically fair."],creative:[-1,"A predominantly creative work: consider its creative nature in the balance."],ns:[null,"Not specified."]}[v.nature]],
   ["3. Amount and substantiality",{small:[1,"A small portion may favour fair use — but check it is not the heart of the work (quality as well as quantity)."],substantial:[-1,"A substantial or important portion may weigh against fair use (quality counts, not just quantity)."],whole:[-1,"Copying the entire work may weigh against fair use."],ns:[null,"Not specified — consider both how much and how important."]}[v.amount]],
   ["4. Market effect",{little:[1,"Little apparent adverse effect may favour fair use; consider the potential market too, not just actual sales."],significant:[-1,"Significant adverse effect on the potential market or value may weigh against fair use."],ns:[null,"Not specified — consider actual and potential market."]}[v.market]]];
  const lab=s=>s===1?"Tends to favour fair use":s===-1?"Tends to weigh against":s===0?"Neutral — depends on the facts":"Not stated";
  const tables=[{title:"Assessment of factors",rows:F.map(([l,[s]])=>[l,lab(s)])}];
  const points=F.map(([l,[,t]])=>l+": "+t);
  points.push("Exam traps: the four factors are non-exhaustive and are weighed together — they are factors, not requirements.","Commercial use is not excluded from fair use; non-profit education is not automatic permission.");
  if(v.credit==="yes")points.push("Giving credit does not make the four factors irrelevant — they must still be weighed.");
  points.push("Acknowledgement of the author is not one of the four s 191 factors. (Specific acknowledgement rules for particular purposes are not in the SILE slides.)","Permitted uses may be excluded or restricted by contract (s 186), except the categories in s 187. Deemed fair uses (ss 193–194) do not need the s 191 factors (non-examinable).");
  const sc=F.map(([,[s]])=>s).filter(s=>s!==null&&s!==0),pos=sc.filter(s=>s>0).length,neg=sc.filter(s=>s<0).length,known=F.filter(([,[s]])=>s!==null).length;
  let verdict;
  if(!known)verdict={tone:"mixed",title:"Enter the facts for each factor",text:"Fair use under s 191 weighs four non-exhaustive factors together. Tap what the question says about each."};
  else if(pos&&!neg)verdict={tone:"yes",title:"The factors entered lean towards fair use",text:"Balance all four factors in context; no single factor decides the result."+(known<4?" Some factors are not specified.":"")};
  else if(neg&&!pos)verdict={tone:"no",title:"The factors entered lean against fair use",text:"Balance all four factors in context; no single factor decides the result."+(known<4?" Some factors are not specified.":"")};
  else verdict={tone:"mixed",title:"The factors point both ways — balance them",text:"Balance all four factors in context. No single selected factor automatically determines the result."};
  return {verdict,tables,points,notes};
 },
 prefill(p){if(!p)return null;const o={};
  o.purpose={commercial:"commercial",education:"edu",other:"other"}[p.purpose]||"ns";
  o.nature={creative:"creative",factual:"factual"}[p.nature]||"ns";
  o.amount={small:"small",large:"substantial"}[p.amount]||"ns";
  o.market={yes:"significant",no:"little"}[p.market]||"ns";o.credit="ns";return o;},
 clear(){return {};},
 initialFor(){return this.example;}
};

const SRC_DL="SILE M&A Lecture 4 (Joint Ventures), slides ‘What is a deadlock?’, ‘How deadlocks arise’, ‘Dealing with deadlocks’, ‘Designs to avoid deadlocks’, ‘Mechanisms enabling continuity’, ‘“Divorce” mechanisms’; transcript 00:27:38–00:37:21 (deadlock = inability to agree on strategy or other important decisions, from genuine disagreement or a fundamental breakdown; board level, shareholder level, boycott of meetings; three basic ways; arbitration or court not appropriate because a deadlock is a business disagreement, not a breach or interpretation question; divorce measures act as a nuclear deterrent, often limited to a key deadlock with timing breaks; winding up is the residual remedy and a last resort).";
const DL_SETS={
 avoid:["Avoid the deadlock arising (design the structure)",["One party has clear voting and management control","A party has control or leadership over a particular area","Most decisions are made at executive level instead of board level","Restrict the matters that need board or shareholder approval"]],
 cont:["Mechanisms enabling the JV to continue",["Additional (second) vote in the event of a tie","Independent director’s swing vote","Internal escalation — up to the chairmen or chief executives of the JV parties","Standing dispute review panel (long-running or complex ventures)","Reference to mediation or expert determination (or other ADR)"]],
 div:["“Divorce” mechanisms",["Winding up","Sale of the JV company as a whole","Put/call options","“Shoot-out” procedures","“Multi-choice” procedures"]]};
const DEADLOCK={
 decision:true,key:"deadlock",
 title:"Joint venture deadlock — choose a mechanism",
 lead:"Tap what the parties want to achieve. The card lists the mechanisms the SILE JV lecture gives for that goal.",
 example:{goal:"all",kind:"business"},
 groups:[
  {title:"The deadlock",fields:[
   ["goal","What do the parties want to achieve?","",{radio:[["avoid","Prevent deadlock arising in the first place"],["cont","Resolve the disagreement while remaining partners"],["expert","Refer a specific issue to an independent expert or mediator"],["buyout","One partner acquires the other’s shares"],["end","Terminate the JV: sell it or wind it up"],["all","Identify all possible deadlock mechanisms"]],def:"all",stack:true}],
   ["kind","What is the dispute about?","",{radio:[["business","A business disagreement (strategy or an important decision)"],["legal","A breach of the agreement or its interpretation"]],def:"business",stack:true}]]}],
 compute(v){
  const notes=[SRC_DL,"Based on the SILE JV lecture. Actual implementation depends on the agreement. The mechanics of particular shoot-out procedures (e.g. ‘Russian roulette’ or ‘Texas shoot-out’) are not explained in the SILE materials."];
  const tables=[];const add=(k,hi)=>tables.push({title:DL_SETS[k][0],rows:DL_SETS[k][1].map(m=>[m,hi&&hi.includes(m)?"✓ Fits":""])});
  let verdict;
  if(v.kind==="legal"){
   verdict={tone:"mixed",title:"Not a deadlock in the lecture’s sense — use dispute resolution",text:"A deadlock is a business disagreement. For a breach of the agreement or a question of its interpretation, arbitration or court proceedings are the normal routes; deadlock mechanisms are designed for business disagreements."};
   add("cont");
  }else if(v.goal==="avoid"){verdict={tone:"yes",title:"Design the management structure to avoid deadlock",text:"Agree at the outset on clear control, area leadership, executive-level decisions or a shorter list of reserved matters. In practice each party is often reluctant to give up its right to agree major decisions."};add("avoid",DL_SETS.avoid[1]);}
  else if(v.goal==="cont"){verdict={tone:"yes",title:"Mechanisms enabling the JV to continue",text:"Additional vote, independent director’s swing vote, internal escalation, dispute review panel, mediation or expert determination. Arbitration or court proceedings are not appropriate for a deadlock: it is a business disagreement, not a breach or interpretation issue."};add("cont",DL_SETS.cont[1]);}
  else if(v.goal==="expert"){const hi=["Reference to mediation or expert determination (or other ADR)"];verdict={tone:"yes",title:"Reference to an independent expert or mediation",text:"A continuity mechanism: the deadlock is referred to an independent expert, mediation or other ADR — not arbitration or court, because a deadlock is a business disagreement."};add("cont",hi);}
  else if(v.goal==="buyout"){const hi=["Put/call options","“Shoot-out” procedures"];verdict={tone:"yes",title:"Divorce by buy-out: put/call options or a shoot-out",text:"A put option requires the other party to buy your shares; a call option requires it to sell its shares to you. Shoot-out procedures end with one party buying the other out. A sale to a third party is usually not realistic for an insoluble deadlock."};add("div",hi);}
  else if(v.goal==="end"){const hi=["Winding up","Sale of the JV company as a whole"];verdict={tone:"yes",title:"Divorce: sale of the JV company or winding up",text:"First check whether the express exit or termination provisions are enough. Winding up is the residual legal remedy if there is no satisfactory termination procedure — slow, costly and a last resort."};add("div",hi);}
  else{verdict={tone:"yes",title:"All recognised mechanisms",text:"Avoid: clear control, area leadership, executive-level decisions, fewer reserved matters. Continue: additional vote, swing vote, internal escalation, dispute review panel, mediation or expert determination. Divorce: winding up, sale of the JV company, put/call options, shoot-out and multi-choice procedures."};add("avoid");add("cont");add("div");}
  const points=["A deadlock is the parties’ inability to agree on strategy or other important decisions — from genuine disagreement or a fundamental breakdown in the relationship. It arises at board level, shareholder level or through a boycott of meetings (quorum).","Strong minority rights (vetoes) increase the risk of deadlock.","Divorce measures work mainly as a ‘nuclear deterrent’; they are often limited to a key deadlock (critical to the JV’s operation) and include timing breaks so the parties can still agree.","Detailed deadlock provisions are rarely operated in full; commercial pressure usually produces a compromise.","Winding up is the residual remedy where there is no satisfactory termination procedure — slow, costly and a last resort."];
  return {verdict,tables,points,notes};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};

const SRC_SST="SILE Taxation Lecture 2 slides 6–8 and transcript 00:03:29–00:06:18: carry-over of capital allowances (s 23 ITA) needs the ‘same business’ test (s 23(1)) and the ‘substantial shareholding’ test — the ultimate shareholders must be substantially the same (at least 50% of the issued shares held by or on behalf of the same persons) on (i) the last day of the YA in which the CA arose and (ii) the first day of the YA in which it is to be deducted (s 23(4), (7)); for unutilised losses/donations (s 37) the first date is the last day of the YEAR in which the loss was incurred or the donation made, not the YA (s 37(12), (14)); the Minister may exempt a change not made for a tax benefit (s 23(5), s 37(16)), but the same business test still applies (s 23(6), s 37(17)). Lecture 1: preceding-year basis — YA 2023 taxes the income of financial year 2022.";
const SST={
 decision:true,clearable:true,key:"sst",
 title:"Substantial shareholding test — comparison dates",
 lead:"Enter the years from the question. The card gives the two comparison dates and, if you add the facts, whether the attribute can be carried forward.",
 example:{attr:"ca",given:"ya",arose:2023,use:2027,same:"ns",biz:"ns",waiver:"ns"},
 groups:[
  {title:"Dates",fields:[
   ["attr","What is being carried forward?","",{radio:[["ca","Unutilised capital allowances (s 23)"],["loss","Unabsorbed trade losses or donations (s 37)"]],def:"ca",stack:true}],
   ["given","What year does the question give for the loss?","",{radio:[["ya","The YA in which the loss arose"],["year","The year (financial year) in which the loss was incurred"]],def:"ya",stack:true,when:v=>v.attr==="loss"}],
   ["arose","YA in which the capital allowances arose","",{plain:true,labelBy:["attr",{ca:"YA in which the capital allowances arose",loss:"Year shown above (YA the loss arose, or year it was incurred)"}]}],
   ["use","YA in which the allowances or losses will be used (deducted)","",{plain:true}]]},
  {title:"Optional eligibility check",fields:[
   ["pct","Shares held by the same persons on both dates (%)","Leave blank if the question gives no percentage",{pct:true}],
   ["same","Same persons hold at least 50% on both dates?","",{radio:[["yes","Yes"],["no","No"],["ns","Not specified"]],def:"ns",pills:true,when:v=>v.pct==null}],
   ["waiver","Has the Minister granted an exemption from the shareholding test?","Granted only if the change was not made for a tax benefit",{radio:[["yes","Yes"],["no","No"],["ns","Not specified"]],def:"ns",pills:true,when:v=>v.pct!=null?v.pct<50:v.same==="no"}],
   ["biz","Is the same business test satisfied?","",{radio:[["yes","Yes"],["no","No"],["ns","Not specified"]],def:"ns",pills:true,when:v=>v.attr==="ca"||(v.pct!=null?v.pct<50:v.same==="no")}]]}],
 compute(v){
  const notes=[SRC_SST,"Based on the SILE lecture rules. Assumes a 31 December financial year end. If the company’s accounting year ends on another date, the SILE materials do not say whether ‘year’ (for losses) means the accounting or the calendar year — check the question wording. The detailed exemption procedure is not covered."];
  const a=v.arose,u=v.use;
  if(a==null||u==null)return {verdict:null};
  if(!Number.isInteger(a)||!Number.isInteger(u)||a<1900||u<1900)return {verdict:{tone:"mixed",title:"Enter years as four-digit numbers",text:"For example 2023."},tables:[],points:[],notes};
  const loss=v.attr==="loss";const y1=loss&&v.given!=="year"?a-1:a;
  if(u<=y1||(!loss&&u<=a))return {verdict:{tone:"mixed",title:"Check the years",text:"The YA of use must be later than the year in which the "+(loss?"loss was incurred":"allowances arose")+"."},tables:[],points:[],notes};
  const d1="31 December "+y1,d2="1 January "+u;
  const figures=[["First comparison date",d1,loss?"Last day of the year in which the loss was incurred"+(v.given!=="year"?" — YA "+a+" taxes the income of "+(a-1)+" (preceding-year basis), so the loss was incurred in "+(a-1)+".":"."):"Last day of the YA in which the capital allowances arose (YA "+a+")."],
   ["Second comparison date",d2,"First day of the YA in which it is to be deducted (YA "+u+")."]];
  const points=["Compare these two dates — not the whole period between them. (‘31 December "+y1+" and 1 January "+u+"’, not ‘to’.)",loss?"Losses/donations: the first date uses the YEAR the loss was incurred, not the YA.":"Capital allowances: both dates refer to YAs — don’t step back a year as you would for losses."];
  const ssOk=v.pct!=null?v.pct>=50:v.same==="yes"?true:v.same==="no"?false:null;
  const tables=[];const rows=[["Substantial shareholding test (at least 50% on both dates)",ssOk===true?"✓ Met"+(v.pct!=null?" ("+v.pct+"%)":""):ssOk===false?"✗ Not met"+(v.pct!=null?" ("+v.pct+"%)":""):"? Not specified"]];
  let verdict;
  const bizTxt=v.biz==="yes"?"✓ Met":v.biz==="no"?"✗ Not met":"? Not specified";
  if(ssOk===false){
   rows.push(["Ministerial exemption (s "+(loss?"37(16)":"23(5)")+")",v.waiver==="yes"?"✓ Granted":v.waiver==="no"?"✗ Not granted":"? Not specified"]);
   if(v.waiver==="yes"){rows.push(["Same business test (s "+(loss?"37(17)":"23(6)")+")",bizTxt]);
    verdict=v.biz==="yes"?{tone:"yes",title:"Can be carried forward — against the same business only",text:"The shareholding test failed, but an exemption was granted. The "+(loss?"loss":"allowances")+" can be set off only against profits of the same trade or business."}
     :v.biz==="no"?{tone:"no",title:"Cannot be used against this income",text:"Even with an exemption, the same business test applies: it can be deducted only against profits of the same trade or business."}
     :{tone:"mixed",title:"Exemption granted — now check the same business test",text:"Even with an exemption, it can be deducted only against profits of the same trade or business."};}
   else verdict={tone:v.waiver==="no"?"no":"mixed",title:"Shareholding test failed",text:"It cannot be carried forward unless the Minister grants an exemption (change not made for a tax benefit). Even then, the same business test applies."};
  }else if(ssOk===true){
   if(!loss){rows.push(["Same business test (s 23(1))",bizTxt]);
    verdict=v.biz==="yes"?{tone:"yes",title:"The capital allowances can be carried forward",text:"Both tests are met: substantial shareholding on the two dates and the same business test."}
     :v.biz==="no"?{tone:"no",title:"Capital allowances cannot be carried forward",text:"The same business test (s 23(1)) is not met, even though the shareholding test is."}
     :{tone:"mixed",title:"Shareholding test met — check the same business test",text:"Capital allowances need both tests: substantial shareholding and same business (s 23(1))."};}
   else verdict={tone:"yes",title:"The "+(v.attr==="loss"?"loss":"")+" can be carried forward",text:"The substantial shareholding test — the main requirement for losses and donations — is met on both dates."};
  }else verdict={tone:"mixed",title:"Compare these two dates",text:d1+" and "+d2+". Add the shareholding facts to check eligibility."};
  tables.push({title:"Eligibility",rows});
  return {verdict,figures,tables,points,notes};
 },
 prefill(p){if(!p||!/^\d{4}$/.test(String(p.arose||""))||!/^\d{4}$/.test(String(p.use||"")))return null;
  return {attr:p.attr==="loss"?"loss":"ca",given:"year",arose:Number(p.arose),use:Number(p.use),same:p.same==="yes"?"yes":p.same==="no"?"no":"ns",waiver:p.same==="no"?(p.waiver==="yes"?"yes":"ns"):"ns",biz:"ns"};},
 initialFor(){return this.example;}
};

const SRC_XBM="SILE Competition Law Lecture 1 slide 8 and transcript 00:04:03–00:04:13, 00:08:34–00:09:03 (the Act applies to undertakings whether foreign- or Singapore-owned; CCS intervenes in foreign-to-foreign mergers and global cartel or monopoly cases so long as there is an appreciable effect in Singapore); Lecture 4 slide 4 (s 54: mergers that have resulted, or may be expected to result, in a substantial lessening of competition within any market in Singapore) and transcript 00:23:54–00:30:20 (voluntary regime: parties self-assess; CCCS may investigate unnotified mergers after 4 months or 6 years — no limitation period; it can injunct closing or look at unwinding; no suspensory effect, but notification before completion is strongly encouraged; CCCS has been the last agency to clear global deals approved elsewhere; Grab/Uber: CCCS investigated after completion, found an intentional or negligent infringement and imposed financial penalties and directions; it can reject a post-completion notification and investigate instead, and can find an intentional or negligent infringement where it disagrees with the parties’ self-assessment; the Competition Appeal Board dismissed Uber’s appeal on 29 December 2020, holding that a voluntary regime does not mean there are no risks in proceeding before notifying (transcript 00:29:47–00:31:45)); Lecture 4 slides 15–17 (voluntary regime does not mean filing is optional; parties decide what risk to take; risk of an order to unwind; penalties higher if thresholds crossed but not notified; no suspensory effect; proceeding before notifying carries the risk of infringing the competition laws and of commitments being rejected), slide 29 headline (Grab and Uber fined a combined S$13 million); Competition Contact Session 2 transcript 00:19:39–00:20:09 (clearances elsewhere are not binding on a regulator, at most persuasive).";
const XBM={
 decision:true,key:"xbm",
 title:"Cross-border merger — can CCCS look at it?",
 lead:"Tap the facts in the question. Foreign incorporation, no Singapore office and clearance elsewhere do not stop CCCS — the question is the effect on competition in Singapore.",
 example:{inc:"no",office:"no",effect:"yes",overseas:"approved",stage:"post"},
 groups:[
  {title:"The merging parties",fields:[
   ["inc","Are the merging companies incorporated in Singapore?","",{radio:[["yes","Yes"],["no","No"]],def:"no",pills:true}],
   ["office","Do they have physical offices or operations in Singapore?","",{radio:[["yes","Yes"],["no","No"]],def:"no",pills:true}],
   ["effect","Could the merger affect competition in a Singapore market?","e.g. revenue from customers in Singapore",{radio:[["yes","Yes — e.g. they supply customers in Singapore"],["no","No apparent effect in Singapore"],["ns","Insufficient information"]],def:"yes",stack:true}]]},
  {title:"Process",fields:[
   ["overseas","Status overseas","",{radio:[["approved","Approved by overseas authorities"],["review","Under review overseas"],["none","No overseas review"]],def:"approved",stack:true}],
   ["stage","Status in Singapore","",{radio:[["pre","Not yet completed"],["post","Completed without notifying CCCS"],["notified","Notified to CCCS"]],def:"post",stack:true}]]}],
 compute(v){
  const notes=[SRC_XBM,"Jurisdiction screening tool. It does not decide whether a substantial lessening of competition exists — use the merger market-share and theory-of-harm tools for that."];
  const rows=[["Foreign incorporation",v.inc==="no"?"Not a bar":"—"],["Physical office in Singapore",v.office==="no"?"Not required":"Not decisive"],
   ["Overseas clearance",v.overseas==="approved"?"Not binding":v.overseas==="review"?"CCCS does not defer":"—"],
   ["Effect on a Singapore market",v.effect==="yes"?"✓ Appreciable effect possible":v.effect==="no"?"✗ None shown":"? Check"],
   ["Time limit for CCCS review",v.stage==="post"?"None — no limitation period":"None"]];
  const tables=[{title:"Jurisdiction points",rows}];
  tables.push({title:"Merger control — keep these five points separate",rows:[
   ["1. Notification","Voluntary and non-suspensory: CCCS approval is not needed before completion. Not notifying is not, by itself, an infringement."],
   ["2. Self-assessment","‘Voluntary’ does not mean filing is optional: the parties must self-assess (e.g. indicative thresholds, likely SLC) and decide what risk to take if they do not notify."],
   ["3. Infringement","The s 54 prohibition is substantive: a merger that has resulted, or may be expected to result, in a substantial lessening of competition within a market in Singapore — notified or not."],
   ["4. Investigation","CCCS may investigate a completed, unnotified merger on its own initiative, with no limitation period and no timeline; it may reject a post-completion notification and investigate instead."],
   ["5. Penalties and remedies","A financial penalty requires an s 54 infringement committed intentionally or negligently. Not notifying where the thresholds are crossed can make the penalty higher, but is not the infringement. Directions can include unwinding the merger."]]});
  const points=["The Act applies to undertakings whether foreign- or Singapore-owned; incorporation or a physical presence in Singapore is not required.","CCCS makes its own assessment of the effect on competition in Singapore. Clearance by the UK, EU or US is not binding on it, and it does not simply defer — it has been the last agency to clear global deals approved elsewhere.","Singapore’s regime is voluntary and non-suspensory: CCCS approval is not needed before completion, but notifying before completion is strongly encouraged."];
  if(v.stage==="post")points.push("Completed without notifying: that is not itself an infringement, but CCCS can still investigate the merger on its own initiative — after 4 months or 6 years; there is no limitation period. If the merger is found to infringe s 54, CCCS can give directions (including unwinding) and, if the infringement was intentional or negligent, impose a financial penalty.");
  if(v.stage==="pre")points.push("Not yet completed: the parties self-assess. If a filing looks necessary, notifying before completion gives deal certainty and more scope to offer remedies; CCCS can injunct closing.");
  points.push("Grab/Uber: the deal was completed without notifying CCCS. CCCS investigated, found an intentional or negligent infringement of the competition law and imposed financial penalties (a combined S$13 million, per the SILE slide headline) and directions. Uber’s appeal was dismissed: a voluntary regime does not mean there are no risks in proceeding before notifying.");
  if(v.stage==="notified")points.push("Once notified, the review follows the filing timetable — unlike a CCCS-initiated investigation, which has no timeline.");
  let verdict;
  if(v.effect==="no")verdict={tone:"no",title:"No apparent basis for CCCS action on these facts",text:"CCCS intervenes in foreign-to-foreign mergers only where there is an appreciable effect in Singapore. Check again whether the parties supply customers in Singapore."};
  else if(v.effect==="ns")verdict={tone:"mixed",title:"Check the effect in Singapore",text:"Jurisdiction turns on an appreciable effect on competition in Singapore — not on where the companies are incorporated or have offices, or on clearance elsewhere."};
  else verdict={tone:"mixed",title:"Independent Singapore assessment may be required",text:"CCCS can review the merger and will make its own assessment: does it substantially lessen competition within a market in Singapore (s 54)?"+(v.stage==="post"?" It can do so even though the deal closed without notification.":"")};
  return {verdict,tables,points,notes};
 },
 prefill(){return null;},
 initialFor(){return this.example;}
};

const SRC_PAT="SILE IP Patents Part 1 transcript 00:05:00–00:05:18 (three positive criteria: novelty, inventive step, industrial applicability, plus sufficient disclosure), 00:06:27–00:16:29 (novelty: state of the art before the priority date; person skilled in the art; making available to the public; no mosaicing; enabling disclosure — a mere signpost does not anticipate; s 14(4) exceptions and the 12-month grace period), 00:17:45–00:26:16 (inventive step: not obvious to the person skilled in the art having regard to the state of the art; mosaicing allowed where obvious to the skilled person; common general knowledge is not the same as public knowledge; no hindsight; Windsurfing four-step test applied in Singapore; Vickers v Siddell and First Currency Choice; secondary indicators such as commercial success are not conclusive; simplicity does not prevent inventiveness); Patents Part 2 transcript 00:00:10–00:03:31 (industrial application — inventions, not mere discoveries; methods of treatment or diagnosis on the human or animal body excluded; drugs for use in such methods can still be capable of industrial application; second medical use; sufficiency two-step test; negative criterion: publication or exploitation generally expected to encourage offensive, immoral or antisocial behaviour — illegality alone is not enough). Section numbers in the transcript are garbled in places (e.g. ‘section 161’ for s 16(1)).";
const PAT={
 decision:true,clearable:true,key:"pat",
 title:"Patentability — three requirements",
 lead:"Tap what the question says about the claimed invention. All three positive requirements must be established; a ‘No’ on any one is fatal.",
 example:{subject:"process",novel:"yes",inventive:"unknown",industrial:"yes",suff:"ns",moral:"no"},
 groups:[
  {title:"What is claimed?",fields:[
   ["subject","What does the claim describe?","",{radio:[["process","A concrete product or process (e.g. a new method of disposing of e-waste)"],["discovery","A mere discovery (e.g. finding minerals at a location)"],["medical","A method of treatment or diagnosis practised on the human or animal body (e.g. surgery on animals)"],["drug","A substance or drug for use in such a method"],["other","Other or unclear"]],def:"process",stack:true}]]},
  {title:"The three requirements",fields:[
   ["novel","1. Is the invention novel?","Not part of the state of the art before the priority date — compare each prior art item individually (no mosaicing); only an enabling disclosure anticipates",{radio:[["yes","Yes"],["no","No"],["unknown","Unknown"]],def:"unknown",pills:true,when:v=>v.subject!=="discovery"}],
   ["inventive","2. Does it involve an inventive step?","Not obvious to the person skilled in the art — prior art may be read together if obvious to that person (Windsurfing)",{radio:[["yes","Yes"],["no","No"],["unknown","Unknown"]],def:"unknown",pills:true,when:v=>v.subject!=="discovery"}],
   ["industrial","3. Is it capable of industrial application?","",{radio:[["yes","Yes"],["no","No"],["unknown","Unknown"]],def:"unknown",pills:true,when:v=>!["discovery","medical"].includes(v.subject)}]]},
  {title:"Other points (optional)",fields:[
   ["suff","Is the invention disclosed in sufficient detail for a skilled person to perform it?","",{radio:[["yes","Yes"],["no","No"],["ns","Not stated"]],def:"ns",pills:true,when:v=>v.subject!=="discovery"}],
   ["moral","Would publication or exploitation be generally expected to encourage offensive, immoral or antisocial behaviour?","Being prohibited by law in Singapore is not enough on its own",{radio:[["yes","Yes"],["no","No"],["ns","Not stated"]],def:"ns",pills:true,when:v=>v.subject!=="discovery"}]]}],
 compute(v){
  const notes=[SRC_PAT,"Screening tool: it records your findings on each requirement; it does not decide novelty or obviousness for you."];
  const points=["Novelty: compare the claim with each item of prior art individually — no mosaicing. A vague disclosure or near miss does not anticipate; the prior art must be an enabling disclosure (a flag marking the invention, not a signpost).","Inventive step: judged by the person skilled in the art (not the inventor or an expert); mosaicing is allowed if obvious to that person; avoid hindsight; commercial success helps but is not conclusive; a simple invention can still be inventive.","Grace period: certain disclosures within the statutory exceptions are disregarded for novelty for 12 months."];
  if(v.subject==="discovery")return {verdict:{tone:"no",title:"Not patentable — a mere discovery is not an invention",text:"Patent protection is for inventions, not mere discoveries. A concrete process applying the discovery would need its own assessment."},tables:[],points,notes};
  const T=x=>x==="yes"?"✓ Established":x==="no"?"✗ Not met":"? Unknown";
  const med=v.subject==="medical";
  const ind=med?"no":v.industrial;
  const rows=[["Novelty",T(v.novel)],["Inventive step",T(v.inventive)],["Industrial application",med?"✗ Excluded (method of treatment or diagnosis)":T(ind)]];
  const tables=[{title:"Requirements",rows}];
  const req=[v.novel,v.inventive,ind],yes=req.filter(x=>x==="yes").length;
  const figures=[["Requirements confirmed",yes+"/3",""]];
  if(v.suff!=="ns")rows.push(["Sufficient disclosure",v.suff==="yes"?"✓ Yes":"✗ No"]);
  if(v.moral!=="ns")rows.push(["Offensive, immoral or antisocial (negative criterion)",v.moral==="yes"?"✗ Excluded":"✓ Not engaged"]);
  if(v.subject==="drug")points.unshift("A drug or substance for use in a method of treatment or diagnosis can still be capable of industrial application; a new second medical use of a known substance may also be patentable.");
  if(med)points.unshift("Methods of treatment or diagnosis practised on the human or animal body are excluded from industrial application (public policy) — but a drug for use in such a method can still qualify.");
  let verdict;
  const fail=[];if(v.novel==="no")fail.push("novelty");if(v.inventive==="no")fail.push("inventive step");if(ind==="no")fail.push(med?"industrial application (excluded method of treatment or diagnosis)":"industrial application");
  if(v.moral==="yes")fail.push("the negative criterion (offensive, immoral or antisocial)");
  if(fail.length)verdict={tone:"no",title:"Not patentable",text:"Fails: "+fail.join("; ")+". All three positive requirements must be met."};
  else if(yes<3)verdict={tone:"mixed",title:"Insufficient information",text:"All three requirements must be established. Still unknown: "+["novelty","inventive step","industrial application"].filter((_,i)=>req[i]!=="yes").join(", ")+"."};
  else verdict={tone:"yes",title:"Potentially patentable",text:"Novelty, inventive step and industrial application are all established."+(v.suff==="no"?" But the disclosure is not sufficient — the patent bargain requires enough detail for a skilled person to perform the invention.":v.suff==="ns"?" Also check sufficient disclosure.":"")};
  if(verdict.tone==="yes"&&v.suff==="no")verdict.tone="mixed";
  return {verdict,figures,tables,points,notes};
 },
 prefill(p){if(!p)return null;const o={};
  o.subject={process:"process",discovery:"discovery",medical:"medical",recipe:"other",unknown:"other"}[p.subject]||"process";
  for(const k of ["novel","inventive","industrial"])o[k]=p[k]==="yes"?"yes":p[k]==="no"?"no":"unknown";
  o.suff="ns";o.moral="ns";return o;},
 clear(){return {subject:"process",novel:"unknown",inventive:"unknown",industrial:"unknown",suff:"ns",moral:"ns"};},
 initialFor(){return this.example;}
};

const SRC_SWOT="SILE IP in Business lecture transcript 00:01:15–00:08:18: SWOT is a management tool for an industry, a company, a product line, a company’s IP position or an individual; strengths and weaknesses are internal, opportunities and threats are external to the subject of the study; ask two things — internal or external, positive or negative; examples: strengths — strong balance sheet, motivated employees, unique patented technology serving market demand, strong branding commanding a premium; weaknesses — poor cash flow, unstable supply chain, leaks of confidential information, failure to protect key IP; opportunities — impending tariff cuts in a target export market, government subsidies for a technology area, new consumer trends, international filing schemes such as the Madrid Protocol; threats — rising material costs, scarcity of skilled labour, increasing competition, a sunset industry, a change in IP posture in some countries; then SO/ST/WO/WT strategy questions.";
const SWOT_NAME={S:"Strength",W:"Weakness",O:"Opportunity",T:"Threat"};
const swotOf=(o,e)=>o==="internal"?(e==="positive"?"S":"W"):(e==="positive"?"O":"T");
const SWOT={
 decision:true,key:"swot",
 title:"SWOT answer finder",
 lead:"Ask two things about the factor: does it arise inside the company or outside it, and does it help or hurt? To check an exam statement, also tap the label the statement gives it.",
 example:{origin:"external",effect:"positive",claimed:"none",pair:"no"},
 groups:[
  {title:"The factor",fields:[
   ["origin","1. Where does the factor originate?","",{radio:[["internal","Within the company — internal factor"],["external","Outside the company — external factor"]],def:"external",stack:true}],
   ["effect","2. How does it affect the company’s position?","",{radio:[["positive","Positive — beneficial"],["negative","Negative — detrimental"]],def:"positive",stack:true}],
   ["claimed","Label the statement gives it (optional)","",{radio:[["none","No label to check"],["S","Strength"],["W","Weakness"],["O","Opportunity"],["T","Threat"]],def:"none",pills:true}],
   ["pair","Does the statement have a second half (a ‘pair of statements’ question)?","",{radio:[["no","No"],["yes","Yes"]],def:"no",pills:true}],
   ["origin2","Second factor: where does it originate?","",{radio:[["internal","Within the company"],["external","Outside the company"]],def:"external",pills:true,when:v=>v.pair==="yes"}],
   ["effect2","Second factor: effect","",{radio:[["positive","Positive"],["negative","Negative"]],def:"negative",pills:true,when:v=>v.pair==="yes"}],
   ["claimed2","Label the statement gives the second factor","",{radio:[["S","Strength"],["W","Weakness"],["O","Opportunity"],["T","Threat"]],def:"T",pills:true,when:v=>v.pair==="yes"}]]}],
 compute(v){
  const notes=[SRC_SWOT,"The classification depends on the subject of the study — here, the company (or its IP position)."];
  const c=swotOf(v.origin,v.effect);
  const grid=[["S","Internal + Positive"],["W","Internal + Negative"],["O","External + Positive"],["T","External + Negative"]];
  const tables=[{title:"SWOT grid",rows:grid.map(([k,d])=>[SWOT_NAME[k]+" — "+d,k===c?"✓ This factor":""])}];
  const figures=[["Correct classification",SWOT_NAME[c],(v.origin==="internal"?"Internal":"External")+" + "+(v.effect==="positive"?"Positive":"Negative")+" = "+SWOT_NAME[c]]];
  const points=["Strengths and weaknesses are internal; opportunities and threats are external. The classic trap: calling an internal problem (e.g. confidential documents left lying around, key IP not protected) a ‘threat’ — it is a weakness. Calling an internal advantage (e.g. expert staff) an ‘opportunity’ — it is a strength.",
   "Lecture examples — S: strong balance sheet, motivated employees, unique patented technology, strong branding. W: poor cash flow, unstable supply chain, leaks of confidential information, key IP not protected. O: tariff cuts in a target market, government subsidies, new consumer trends, international filing schemes (Madrid Protocol). T: rising material costs, scarce skilled labour, increasing competition, a sunset industry, a change in IP posture abroad.",
   "After the grid: strategy questions — use strengths to maximise opportunities and mitigate threats; use opportunities to minimise weaknesses; minimise weaknesses to avoid threats."];
  let verdict;
  const chk=(claim,actual)=>claim===actual;
  if(v.claimed==="none"&&v.pair!=="yes")verdict={tone:"yes",title:SWOT_NAME[c],text:figures[0][2]+"."};
  else{
   const ok1=v.claimed==="none"?null:chk(v.claimed,c);
   const parts=[];if(ok1!==null)parts.push("First: labelled "+SWOT_NAME[v.claimed]+", actually "+SWOT_NAME[c]+(ok1?" ✓":" ✗"));
   let ok2=null;
   if(v.pair==="yes"){const c2=swotOf(v.origin2,v.effect2);ok2=chk(v.claimed2,c2);parts.push("Second: labelled "+SWOT_NAME[v.claimed2]+", actually "+SWOT_NAME[c2]+(ok2?" ✓":" ✗"));
    tables.push({title:"Pair of statements",rows:[["First half",ok1===null?SWOT_NAME[c]:(ok1?"✓ Correct":"✗ Wrong — it is "+SWOT_NAME[c])],["Second half",ok2?"✓ Correct":"✗ Wrong — it is "+SWOT_NAME[c2]]]});}
   const all=[ok1,ok2].filter(x=>x!==null),good=all.every(Boolean);
   verdict={tone:good?"yes":"no",title:good?"The statement’s label is correct":"The statement’s label is wrong",text:parts.join(". ")+"."+(v.pair==="yes"?" A pair is correct only if both halves are correctly labelled.":"")};
  }
  return {verdict,figures,tables,points,notes};
 },
 prefill(p){if(!p||!p.origin||!p.effect)return null;
  const o={origin:p.origin,effect:p.effect,claimed:SWOT_NAME[p.claimed]?p.claimed:"none",pair:p.pair==="yes"?"yes":"no"};
  if(o.pair==="yes"){o.origin2=p.origin2||"external";o.effect2=p.effect2||"negative";o.claimed2=SWOT_NAME[p.claimed2]?p.claimed2:"T";}
  return o;},
 initialFor(){return this.example;}
};

const SRC_CONF="SILE IP Confidential Information slides (‘Breach of confidence’ — Coco v Clark three elements; ‘Wrongful loss + taker cases’ — Lim Oon Kuin v Rajah & Tann Singapore LLP [2022] SGCA 29: the I-Admin test applies only where (a) the interest protected is the loss of confidentiality of the information per se and (b) the information has been taken by the defendant; ‘Basis of damages’; Clearlab on Wrotham Park; ‘Recap’) and transcript 00:06:56–00:11:59 (I-Admin (2020): no unauthorised use or disclosure required; burden on the defendant to prove its conscience was unaffected; claimant proves only elements (a) and (b); Coco v Clark applies in wrongful gain cases; trivial information and gossip not protected; obligation where a reasonable person would understand the information was confidential — e.g. doctors, lawyers, bankers, employment; springboard doctrine; reverse engineering not prevented; Wrotham Park damages generally incompatible with an injunction).";
const CONF={
 decision:true,clearable:true,key:"conf",
 title:"Breach of confidence — which test, and who must prove what?",
 lead:"Tap the facts. The claimant must always establish elements (a) and (b); the I-Admin reverse burden applies only to wrongful-loss cases where the defendant took the information.",
 example:{quality:"ns",duty:"yes",conduct:"taken",interest:"loss",aware:"ns",nda:"ns"},
 groups:[
  {title:"Elements (a) and (b) — always for the claimant",fields:[
   ["quality","1. Does the information have the necessary quality of confidence?","e.g. trade, technical or business secrets, non-public personal or government information — not trivia or gossip",{radio:[["yes","Yes — confidentiality established"],["no","No — public, trivial or otherwise non-confidential"],["ns","Not yet established"]],def:"ns",stack:true}],
   ["duty","2. Was it imparted or acquired in circumstances importing an obligation of confidence?","Would a reasonable person understand it was confidential? (e.g. employment, doctors, lawyers, bankers)",{radio:[["yes","Yes"],["no","No"],["unknown","Unknown"]],def:"yes",pills:true}],
   ["nda","Was there a written NDA or confidentiality clause?","",{radio:[["yes","Yes"],["no","No"],["ns","Not stated"]],def:"ns",pills:true}]]},
  {title:"Conduct and interest",fields:[
   ["conduct","3. What did the defendant do?","",{radio:[["taken","Wrongfully copied, accessed or retained (took) the information"],["used","Used it without authorisation"],["disclosed","Disclosed it without authorisation"],["none","Conduct not established"]],def:"taken",stack:true}],
   ["interest","4. Which interest is being protected?","",{radio:[["loss","Wrongful loss of confidentiality — I-Admin"],["gain","Wrongful gain through exploitation — traditional Coco v Clark"]],def:"loss",stack:true}],
   ["aware","Did the defendant know the confidential material was included?","Relevant to rebutting the I-Admin presumption",{radio:[["yes","Yes"],["no","No — taken inadvertently"],["ns","Not stated"]],def:"ns",pills:true,when:v=>v.interest==="loss"&&v.conduct==="taken"}]]}],
 compute(v){
  const notes=[SRC_CONF,"Examination screening tool. Actual liability and remedies require a fuller assessment of the facts."];
  const T=x=>x==="yes"?"✓ Established":x==="no"?"✗ Not established":"? Not yet established";
  const iadmin=v.interest==="loss"&&v.conduct==="taken";
  const rows=[["(a) Quality of confidence — claimant",T(v.quality)],["(b) Obligation of confidence — claimant",T(v.duty==="unknown"?"ns":v.duty)],
   ["(c) Unauthorised use or disclosure",iadmin?"Not required — I-Admin reverses the burden":v.conduct==="used"||v.conduct==="disclosed"?"✓ Shown — claimant proves it":"? Claimant must prove it (Coco v Clark)"],
   ["Test applied",iadmin?"I-Admin (wrongful loss + taker)":"Coco v Clark"+(v.interest==="loss"?" — I-Admin needs the information to have been taken":"")]];
  const tables=[{title:"Elements",rows}];
  const points=["Lim Oon Kuin v Rajah & Tann [2022] SGCA 29: I-Admin applies only where (a) the interest protected is the loss of confidentiality per se and (b) the defendant took the information. Wrongful gain cases use the traditional Coco v Clark test.","Under I-Admin the claimant still proves (a) and (b); the defendant must then prove its conscience was unaffected. Copying alone does not relieve the claimant of proving the information was confidential.","An obligation of confidence can arise from the circumstances — a written NDA is useful but not essential.","Springboard doctrine: the benefit of information is protected even if it could be pieced together from public sources with effort; reverse engineering is not prevented.","Remedies: equitable remedies (the lecture assumes you know them) and damages — cost of obtaining the information, open market value, capitalised royalties, licence fees, lost profits, Wrotham Park (an alternative to an injunction, generally incompatible with one); for individuals, psychiatric injury and hurt feelings, distress or loss of dignity."];
  if(v.nda==="no")points.unshift("No written NDA: not fatal. Ask whether a reasonable person would have understood the information was confidential.");
  let verdict;
  if(v.quality==="no"||v.duty==="no")verdict={tone:"no",title:"Claim fails at the threshold",text:"The claimant must establish "+(v.quality==="no"?"(a) that the information has the quality of confidence":"(b) an obligation of confidence")+". Without it there is no breach of confidence under either test."};
  else if(v.quality!=="yes"||v.duty!=="yes")verdict={tone:"mixed",title:"Claimant must establish foundational elements",text:"The claimant must prove "+[v.quality!=="yes"?"(a) the quality of confidence":"",v.duty!=="yes"?"(b) the obligation of confidence":""].filter(Boolean).join(" and ")+". The burden cannot shift merely because information was copied or retained."};
  else if(iadmin)verdict=v.aware==="no"?{tone:"mixed",title:"Presumption arises — but may be rebutted",text:"Under I-Admin the defendant’s conscience is presumed affected and the defendant must show it was not. Inadvertent copying may help rebut the presumption; consider what the defendant did once aware."}
   :{tone:"yes",title:"I-Admin: the burden shifts to the defendant",text:"Wrongful loss + taker: the claimant has established (a) and (b). No unauthorised use or disclosure need be proved; the defendant must prove its conscience was unaffected."};
  else if(v.conduct==="used"||v.conduct==="disclosed")verdict={tone:"yes",title:"Coco v Clark: all three elements made out",text:"Confidential information, an obligation of confidence, and unauthorised "+(v.conduct==="used"?"use":"disclosure")+"."+(v.interest==="gain"?" Wrongful gain case — the claimant may pursue equitable remedies and damages.":"")};
  else verdict={tone:"mixed",title:"Coco v Clark: unauthorised use or disclosure still to be proved",text:v.conduct==="taken"?"In a wrongful gain case, copying or retention alone does not shift the burden — the claimant must prove unauthorised use or disclosure.":"Establish what the defendant did with the information."};
  return {verdict,tables,points,notes};
 },
 prefill(p){if(!p||!p.interest||p.interest==="unknown")return null;
  const yn=x=>x==="yes"?"yes":x==="no"?"no":"unknown";
  return {interest:p.interest,quality:p.quality==="yes"?"yes":p.quality==="no"?"no":"ns",duty:yn(p.duty),conduct:p.taken==="yes"?"taken":p.use==="yes"?"used":p.use==="no"||p.taken==="no"?"none":"taken",aware:p.awareness==="yes"?"yes":p.awareness==="no"?"no":"ns",nda:p.nda==="yes"?"yes":p.nda==="no"?"no":"ns"};},
 clear(){return {quality:"ns",duty:"unknown",conduct:"none",interest:"loss",aware:"ns",nda:"ns"};},
 initialFor(){return this.example;}
};
const SRC_VAL="SILE IP in Business lecture transcript 00:08:26–00:34:55: there are five main ways to extract value from IP — (1) working the IP (applying a trade mark or registered design to goods, applying patented technology; premium, brand and customer loyalty, barriers to entry); (2) licensing — non-exclusive, sole and exclusive licences; fully paid-up fee, running royalty, or upfront fee plus running royalty; franchising is a special kind of licensing (franchisor grants rights to sell a product or provide a service using its business system); cross-licensing (parties license each other’s IP; freedom to operate, avoids litigation costs); (3) collaboration / joint venture — background, foreground, sideground and postground IP; agree who owns the foreground IP; (4) sale — immediate returns, usually non-core IP (Kodak, Verizon/SoftBank); a licensor keeps a future interest and an income stream over time, a seller parts with the IP for more money upfront; (5) collateralisation (IP as collateral to secure a loan) and securitisation (royalty receivables transferred to an entity that issues securities; Bowie bonds); risks: IP may lose value, is harder to value and slower to sell. Patent renewal fees: Patents lecture 2 transcript 00:09:00–00:09:23.";
const VAL_GOALS=[["work","Use its own IP to manufacture and sell products"],["royalty","Earn royalties while retaining IP ownership"],["franchise","Allow another business to operate under its brand and business system"],["sell","Sell its IP for immediate financial returns"],["loan","Use IP as security for a loan"],["jointdev","Develop IP together with another company"],["cross","Exchange permission to use each other’s IP"],["renew","Reduce renewal costs for unnecessary patents"]];
const VAL_WAYS=[["work","1. Working the IP (direct exploitation)"],["lic","2. Licensing (incl. franchising and cross-licensing)"],["collab","3. Collaboration / joint venture"],["sale","4. Sale (assignment)"],["fin","5. Collateralisation / securitisation"]];
const VAL_MAP={work:"work",royalty:"lic",franchise:"lic",cross:"lic",jointdev:"collab",sell:"sale",loan:"fin",renew:null};
const VAL={
 decision:true,key:"val",
 title:"IP value extraction — answer finder",
 lead:"Tap what the company wants to achieve. The card names the way of extracting value from IP that SILE uses for it.",
 example:{goal:"work"},
 groups:[{title:"The goal",fields:[
  ["goal","What is the company seeking to achieve?","",{radio:VAL_GOALS,def:"work",stack:true}]]}],
 compute(v){
  const R={
   work:["yes","Working the IP — direct exploitation","The company uses the IP in its own operations, e.g. applying its trade mark or registered design to goods, or applying patented technology to make products. Revenue comes from the products; the IP’s exclusive rights keep barriers to entry and support a premium.",["Registration is not strictly needed to work the IP: IP rights are exclusionary — they stop others, rather than give the owner permission.","Working and licensing are not mutually exclusive: an owner can work the IP and also license it."]],
   royalty:["yes","Licensing","The owner gives permission to use the IP and keeps ownership. Revenue comes from licence fees.",["Licence types: non-exclusive (more than one licensee); sole (one licensee, but the licensor can still work the IP); exclusive (one licensee, and even the licensor is excluded).","Payment: a fully paid-up (one-shot) fee, a running royalty based on the licensee’s revenue, or an upfront fee plus a running royalty.","Licence vs sale: a licensor keeps a future interest in the IP and gets an income stream over time; a seller usually gets more money upfront but parts with the IP."]],
   franchise:["yes","Licensing — franchising","Franchising is a special kind of licensing: the franchisor grants the franchisee rights to sell a product or provide a service using the franchisor’s business system, brand and know-how, in return for franchise fees. The franchisor keeps ownership.",["In an exam question asking what a licensing arrangement may involve, ‘a franchising agreement’ fits (D25 Q17).","A franchise keeps the IP owner in control; an assignment does not (J26 Q8)."]],
   sell:["yes","Sale (assignment)","The owner sells the IP for immediate returns — usually non-core IP that the company will not work, or in distress (Kodak sold about 1,100 patents in bankruptcy).",["The seller parts with the IP: an assignment is not a way of retaining control (J26 Q8).","A buyer should consider whether it has the know-how to work the IP, and whether buying the company that owns the IP (with its staff, expertise and supply chains) is better than buying the IP alone.","A licence can turn into a sale: a licensee may take a licence first to test the risk, then buy the IP."]],
   loan:["yes","IP collateralisation","The IP asset is used as collateral to secure a loan (asset-based lending, like a mortgage over property). If the borrower defaults, the lender may sell the IP to offset its loss.",["Related: IP securitisation — rights in receivables such as royalties are transferred to an entity that issues securities to capital-market investors and passes the proceeds back to the IP owner (Bowie bonds).","Risks: the IP may not keep its value, it is harder to value, and it can take longer to sell than land."]],
   jointdev:["yes","Collaboration / joint venture","Each party brings something to the table and together they produce something worth more than the sum of the parts.",["Background IP: already exists and is supplied by a partner at the start. Foreground IP: produced under the collaboration during the project. Sideground: relevant, produced during the project but outside its scope. Postground: relevant, produced after the project ends.","The contract should say who owns the foreground IP — one party, both jointly, or one party with a free licence to the other.","Cross-licences are often found in collaborations, with each party licensing its background IP."]],
   cross:["yes","Cross-licensing","Two or more parties license each other’s IP. The value lies in the mutual licences rather than mainly in money: A licenses patent X to B in exchange for B licensing patent Y to A.",["Gives each party freedom to operate and avoids the high cost of litigation, especially where a competitor has IP of interest to you."]],
   renew:["no","Not a way of extracting value from IP","Letting unnecessary patents lapse to save renewal fees manages costs, but extracts no value from the IP. It is not one of the five ways SILE lists (working, licensing, collaboration, sale, collateralisation/securitisation).",["Exam trap: in D25 Q17 (‘In a licensing arrangement…’) the option about letting patents expire to save renewal costs is a distractor.","Patent renewal fees are payable annually from the end of the 4th year from filing (Patents lecture 2)."]]
  }[v.goal]||["mixed","Pick a goal","",[]];
  const way=VAL_MAP[v.goal];
  const tables=[{title:"SILE: five main ways to extract value from IP",rows:VAL_WAYS.map(([k,l])=>[l,k===way?"✓ This goal":""])}];
  const owner={work:"Keeps ownership and uses the IP itself",royalty:"Keeps ownership",franchise:"Keeps ownership",sell:"Gives up ownership",loan:"Keeps ownership, subject to the lender’s security",jointdev:"Keeps its background IP; foreground IP as the contract says",cross:"Keeps ownership",renew:"Loses the patent when it lapses"}[v.goal];
  const figures=[["Applicable commercial strategy",R[1],owner?"Ownership: "+owner:""]];
  return {verdict:{tone:R[0],title:R[1],text:R[2]},tables,figures,points:R[3],notes:[SRC_VAL]};
 },
 prefill(p){const m={franchise:"franchise",sale:"sell",license:"royalty",exclusive:"royalty",security:"loan"}[p&&p.route];return m?{goal:m}:null;},
 initialFor(){return this.example;}
};
const SRC_TT="SILE M&A Lecture 3 (Takeovers) slide 31, ‘Indicative Timetable for General Offers (Rule 22)’: D — offeror announces intention to make offer; D+1 — target holding announcement and IFA appointed; D+14 to D+21 = T — offeror posts the offer document; T+14 — offeree circular; T+28 — earliest possible closing date (offer closes unless extended); T+60 — latest date for the offer to become or be declared unconditional as to acceptances; settlement within 7 business days after the offer becomes unconditional in all respects. Transcript 00:19:41–00:19:48.";
const ttD=x=>{const [y,m,d]=x.split("-").map(Number);return Date.UTC(y,m-1,d);};
const ttAdd=(x,n)=>{const t=new Date(ttD(x)+n*864e5);return t.getUTCDate()+" "+QC_MON[t.getUTCMonth()]+" "+t.getUTCFullYear();};
const TT={
 decision:true,clearable:true,key:"tt",
 title:"General offer timetable — date calculator",
 lead:"Enter the announcement date (D) and the date the offer document was actually despatched (T). Count the later deadlines from T, not D.",
 example:{ann:"2026-06-01",post:"2026-06-18"},
 groups:[{title:"The two dates",fields:[
  ["ann","Announcement date (D)","Offeror announces its intention to make the offer",{date:true}],
  ["post","Actual offer document despatch date (T)","Leave blank to see only the despatch window",{date:true}]]}],
 compute(v){
  const notes=[SRC_TT,"Calendar-day arithmetic on the ordinary indicative timetable. Extensions, revisions and SIC variations need separate assessment."];
  if(!v.ann&&!v.post)return {verdict:null,tables:[],points:[],notes};
  const tables=[];let verdict=null;const figures=[];
  if(v.ann)tables.push({title:"Announcement-based deadlines",rows:[["Announcement date (D)",ttAdd(v.ann,0)],["Earliest ordinary despatch (D + 14 days)",ttAdd(v.ann,14)],["Latest ordinary despatch (D + 21 days)",ttAdd(v.ann,21)]]});
  if(v.ann&&v.post){const g=Math.round((ttD(v.post)-ttD(v.ann))/864e5);
   tables[0].rows.push(["Actual days to despatch","D + "+g+" days",2]);
   verdict=g<0?{tone:"no",title:"Check the dates",text:"The despatch date is before the announcement date."}
    :g<14?{tone:"no",title:"Earlier than the ordinary despatch window",text:"Despatched on D+"+g+": the indicative timetable has the offer document posted between D+14 and D+21."}
    :g>21?{tone:"no",title:"Later than the ordinary despatch window",text:"Despatched on D+"+g+": the indicative timetable has the offer document posted no later than D+21."}
    :{tone:"yes",title:"Within ordinary despatch window",text:"Despatched on D+"+g+", within D+14 to D+21."};}
  if(v.post){tables.push({title:"Despatch-based deadlines",rows:[["Offer document despatched (T)",ttAdd(v.post,0)],["Offeree circular (T + 14 days)",ttAdd(v.post,14)],["Earliest ordinary closing date (T + 28 days)",ttAdd(v.post,28)]]});
   figures.push(["Latest unconditional-as-to-acceptances date (T + 60)",ttAdd(v.post,60),"Settlement: within 7 business days after the offer becomes unconditional in all respects."]);}
  if(!verdict)verdict=v.post?{tone:"mixed",title:"Despatch-based deadlines only",text:"Enter the announcement date to check the despatch window."}:{tone:"mixed",title:"Despatch window",text:"Enter the actual despatch date (T) to get the circular, closing and Day 60 dates."};
  const points=["Trap: the circular (14), earliest closing (28) and Day 60 run from despatch of the offer document (T), not from the announcement (D). Only the D+14 to D+21 despatch window runs from D.","Day 60 is the last day to become or be declared unconditional as to acceptances. It is separate from the closing date: the offer can close at T+28 or later if extended."];
  return {verdict,tables,figures,points,notes};
 },
 prefill(p){if(!p||!p.announcement&&!p.posting)return null;const o={};if(p.announcement)o.ann=p.announcement;if(p.posting)o.post=p.posting;return o;},
 clear(){return {ann:"",post:""};},
 initialFor(){return this.example;}
};


/* ---------- v114: royalty/interest withholding with gross-up; borrowing-cost apportionment; deal GST amount ---------- */
const SRC_WHT="SILE Taxation Lecture 2 slides 22–23 (ss 12(7), 43(3A) ITA: a royalty borne by a Singapore resident or PE, or deductible against Singapore income, is deemed Singapore-sourced; withholding at 10% of the GROSS payment; the payer must withhold; the economic burden can be shifted by contract; a treaty may reduce the rate, e.g. Singapore–Germany 8%); Lecture 3 slide 17 and transcript 00:18:44–00:19:30 (interest, s 12(6), 15%).";
const WHT={
 example:{mode:'gross',kind:'royalty',amt:100000},
 key:"wht",title:"Withholding tax — gross payment or guaranteed net (gross-up)",
 lead:"Choose whether the question gives the gross payment or the net amount the recipient must receive, then enter the amount. The rate is 10% for royalties and 15% for interest unless you enter a treaty rate.",
 groups:[{title:"The payment",fields:[
  ["mode","What does the question give?","",{choice:[["gross","The gross payment (tax is withheld from it)"],["net","The net amount the recipient must receive (payer bears the tax — gross up)"]]}],
  ["kind","What is being paid?","",{choice:[["royalty","Royalty (10%)"],["interest","Interest (15%)"]]}],
  ["amt","Amount (S$)",""],
  ["rate","Treaty or other rate (%) — optional","Leave blank for the standard 10% (royalty) or 15% (interest)",{pct:true}]]}],
 compute(v){
  if(v.amt==null)return {steps:[],finals:[]};
  const std=v.kind==="interest"?15:10, r=(v.rate!=null?v.rate:std)/100;
  if(!(r>=0&&r<1))return {steps:[["Rate","The rate must be at least 0% and below 100%","—"]],finals:[]};
  const steps=[["Rate",(v.rate!=null?"rate entered":"standard "+(v.kind==="interest"?"interest rate (s 12(6))":"royalty rate (s 43(3A))"))+" — of the GROSS payment",(r*100).toLocaleString("en-SG",{maximumFractionDigits:4})+"%"]];
  let gross,tax,net;
  if(v.mode==="net"){net=v.amt;gross=net/(1-r);tax=gross-net;
   steps.push(["Gross-up","net ÷ (1 − rate) = "+fmt(net)+" ÷ "+(1-r).toLocaleString("en-SG",{maximumFractionDigits:4}),fmt(gross)]);
   steps.push(["Tax withheld","gross − net = "+fmt(gross)+" − "+fmt(net),fmt(tax)]);}
  else{gross=v.amt;tax=gross*r;net=gross-tax;
   steps.push(["Tax withheld","gross × rate = "+fmt(gross)+" × "+(r*100).toLocaleString("en-SG",{maximumFractionDigits:4})+"%",fmt(tax)]);
   steps.push(["Net paid to the recipient","gross − tax = "+fmt(gross)+" − "+fmt(tax),fmt(net)]);}
  return {steps,finals:[["Withholding tax",fmt(tax)],["Gross payment",fmt(gross)],["Net received by the non-resident",fmt(net)]],primary:tax,matchValues:[tax,gross,net],
   notes:[SRC_WHT,"Applies only if the payment is deemed Singapore-sourced and the recipient is non-resident — check that in the full checker above. The gross-up arithmetic (net ÷ (1 − rate)) is the standard way to compute a payment where the payer bears the tax; the SILE slides say only that the burden can be shifted by contract."]};
 },
 prefill(p){const v={mode:"gross"};let ok=true;for(const [k,val] of Object.entries(p||{})){if(val===""||val==null)continue;if(k==="gross")v.amt=val;else if(k==="payment"){if(val==="royalty"||val==="interest")v.kind=val;}else if(k==="treaty")v.rate=val;else if(k==="deemed"||k==="resident")continue;else ok=false;}return ok&&v.amt!=null?v:null;}
};
const SRC_BOR="SILE Taxation Lecture 3 slides 14–16 (interest and borrowing costs are deductible under s 14(1)(a) only where the borrowed money is used to produce income — a direct link to income-producing assets or the business; interest on money used for capital or non-income purposes is not deductible; other borrowing costs only if prescribed).";
const BOR={
 example:{principal:500000,irate:5,qpct:80,qother:2000,nq:1000},
 key:"bor",title:"Borrowing costs — how much is deductible?",
 lead:"Enter the loan and the share of it used to produce income. The tool splits the interest and adds any other borrowing costs that qualify.",
 groups:[{title:"The loan",fields:[
  ["principal","Loan principal (S$)",""],["irate","Annual interest rate (%)","",{pct:true}],["interest","OR interest for the year (S$), if given directly","Overrides principal × rate"],
  ["qpct","Part of the loan used to produce income (%)","Leave blank for 100%",{pct:true}]]},
  {title:"Other borrowing costs",fields:[["qother","Qualifying (prescribed) non-interest costs (S$)",""],["nq","Non-qualifying costs (S$)",""]]}],
 compute(v){
  const interest=v.interest!=null?v.interest:(v.principal!=null&&v.irate!=null?v.principal*v.irate/100:null);
  if(interest==null)return {steps:[],finals:[]};
  const q=(v.qpct!=null?v.qpct:100)/100, z=k=>v[k]??0;
  const steps=[];
  steps.push(["Interest for the year",v.interest!=null?"given":fmt(v.principal)+" × "+v.irate+"%",fmt(interest)]);
  const di=interest*q;
  steps.push(["Deductible interest","interest × income-producing share = "+fmt(interest)+" × "+(q*100)+"%",fmt(di)]);
  steps.push(["Non-deductible interest","the rest (capital or non-income use)",fmt(interest-di)]);
  const ded=di+z("qother"), exc=(interest-di)+z("nq");
  steps.push(["Total deductible","deductible interest + qualifying other costs = "+fmt(di)+" + "+fmt(z("qother")),fmt(ded)]);
  steps.push(["Total not deductible","non-deductible interest + non-qualifying costs = "+fmt(interest-di)+" + "+fmt(z("nq")),fmt(exc)]);
  return {steps,finals:[["Deductible borrowing costs",fmt(ded)],["Not deductible",fmt(exc)]],primary:ded,matchValues:[ded,exc,di],
   notes:[SRC_BOR,"The percentage split is an arithmetic illustration (simulation teaching): the SILE rule is the direct-link test — apportion only as the question's facts direct."]};
 },
 prefill(){return null;}
};
const DEALGST={
 example:{route:'togc',price:1000000},
 key:"dgst",title:"GST on the deal — shares, TOGC or ordinary asset sale",
 lead:"Choose how the business is sold and enter the price before GST.",
 groups:[{title:"The deal",fields:[
  ["route","How is it sold?","",{choice:[["shares","Sale of shares"],["togc","Sale of assets as a transfer of a going concern (TOGC)"],["assets","Ordinary sale of standard-rated assets (not a TOGC)"],["unknown","Assets — TOGC conditions not known"]]}],
  ["price","Price before GST (S$)",""]]}],
 compute(v){
  if(!v.route)return {steps:[],finals:[]};
  const p=v.price??0,g=p*0.09;
  if(v.route==="shares")return {steps:[["Supply","shares are an exempt supply (Tax L2 slides 4–5)","S$0"]],finals:[["GST","S$0 — share sale is exempt"]],primary:0,matchValues:[0],notes:[SRC_DEAL]};
  if(v.route==="togc")return {steps:[["TOGC","a transfer of a going concern is not treated as a supply (L2 slides 15–18)","S$0"],["Compare: ordinary asset sale",fmt(p)+" × 9%",fmt(g)]],finals:[["GST","S$0 — TOGC"],["GST if it were an ordinary asset sale",fmt(g)]],primary:0,matchValues:[0,g],notes:[SRC_DEAL]};
  if(v.route==="assets")return {steps:[["Standard-rated assets",fmt(p)+" × 9%",fmt(g)]],finals:[["GST",fmt(g)]],primary:g,matchValues:[g],notes:[SRC_DEAL]};
  return {steps:[["TOGC conditions","not known — the outcome cannot be settled","—"],["If TOGC","not a supply","S$0"],["If ordinary standard-rated sale",fmt(p)+" × 9%",fmt(g)]],finals:[["GST","Depends on whether the TOGC conditions are met"]],notes:[SRC_DEAL]};
 },
 prefill(){return null;}
};
const SRC_OVR="SILE Taxation Lecture 1 slide 18 (OVR registration threshold, First Schedule para 1A GSTA): an overseas supplier must register if (a) in a calendar year its global turnover has exceeded S$1 million AND the value of remote services and distantly taxable goods made to non-GST-registered customers belonging in Singapore has exceeded S$100,000 (retrospective basis; register within 30 days after the end of the quarter in which the threshold is reached), or (b) it reasonably expects both to be exceeded in the next 12 months (prospective basis; register within 30 days from the date of the forecast). Slides 17–19; transcript 00:21:37–00:24:11.";
const OVR_LIM1=1000000,OVR_LIM2=100000;
function ovrOne(g,rs,dtg){const rel=(rs??0)+(dtg??0);return {g:g??0,rel,ok1:(g??0)>OVR_LIM1,ok2:rel>OVR_LIM2};}
const OVR={
 decision:true,clearable:true,key:"ovr",
 title:"OVR registration checker — overseas vendor (remote services and distantly taxable goods)",
 lead:"Enter the figures the question gives. Both limbs must be EXCEEDED: global turnover above S$1m AND remote services + distantly taxable goods to non-GST-registered Singapore customers above S$100,000. Sales to GST-registered businesses are left out (reverse charge territory).",
 example:{mode:"one",basis:"retro",glob:"1800000",rs:"65000",dtg:"35000",b2b:"80000"},
 groups:[
  {title:"What does the question give?",fields:[["mode","","",{radio:[["one","One overseas supplier"],["compare","Compare up to four companies"]],tabs:true,def:"one"}]]},
  {title:"Assessment basis",fields:[["basis","Which test?","",{radio:[["retro","Retrospective — calendar year"],["pro","Prospective — reasonably expected in the next 12 months"]],def:"retro"}]]},
  {mode:"one",title:"The supplier’s figures",fields:[
   ["glob","Total global turnover (S$)","Worldwide turnover, all customers"],
   ["rs","Remote services to NON-GST-registered Singapore customers (S$)","e.g. downloads, streaming, software, online consultancy to consumers"],
   ["dtg","Distantly taxable goods to NON-GST-registered Singapore customers (S$)","Leave blank if none"],
   ["b2b","Supplies to GST-REGISTERED Singapore businesses (S$) — optional","Shown for completeness; NOT counted (the business customer accounts for GST under the reverse charge)"]]},
  {mode:"compare",title:"Company A",fields:[["g1","Global turnover (S$)",""],["r1","Remote services + distantly taxable goods to non-GST-registered SG customers (S$)",""]]},
  {mode:"compare",title:"Company B",fields:[["g2","Global turnover (S$)",""],["r2","Remote services + distantly taxable goods to non-GST-registered SG customers (S$)",""]]},
  {mode:"compare",title:"Company C",fields:[["g3","Global turnover (S$)",""],["r3","Remote services + distantly taxable goods to non-GST-registered SG customers (S$)",""]]},
  {mode:"compare",title:"Company D",fields:[["g4","Global turnover (S$)",""],["r4","Remote services + distantly taxable goods to non-GST-registered SG customers (S$)",""]]}
 ],
 exampleCompare:{mode:"compare",basis:"retro",g1:"5000000",r1:"250000",g2:"900000",r2:"300000",g3:"2000000",r3:"100000",g4:"1500000",r4:"100001"},
 resetExample(v){return v.mode==="compare"?this.exampleCompare:this.example;},
 compute(v){
  const pro=v.basis==="pro",when=pro?"in the next 12 months (prospective)":"in the calendar year (retrospective)";
  const deadline=pro?"Register within 30 days from the date of the forecast (para 1A(1)(b) and (5)).":"Register within 30 days after the end of the quarter in which the threshold is reached (para 1A(1)(a) and (5)).";
  const points=["“Exceeded” means MORE than the limit: exactly S$1,000,000 or exactly S$100,000 does not trigger registration.","Both limbs are needed. Failing either one means no OVR registration under this test.","Only supplies to NON-GST-registered customers belonging in Singapore count for the S$100,000 limb; supplies to GST-registered businesses fall under the reverse charge instead (L1 slides 19–20).",pro?"Prospective test: use the figures reasonably expected for the next 12 months.":"Retrospective test: use the figures for the calendar year."];
  if(v.mode==="compare"){
   const rows=[];let any=false,list=[];
   for(const i of [1,2,3,4]){const g=v["g"+i],r=v["r"+i];if(g==null&&r==null)continue;any=true;const o=ovrOne(g,r,0),name="Company "+"ABCD"[i-1];
    const why=o.ok1&&o.ok2?"MUST register":!o.ok1&&!o.ok2?"No — fails both limbs":!o.ok1?"No — global turnover not above S$1m":"No — Singapore B2C supplies not above S$100,000";
    rows.push([name+": global "+fmt(o.g).replace(".00","")+" "+(o.ok1?"✓":"✗")+" · SG B2C "+fmt(o.rel).replace(".00","")+" "+(o.ok2?"✓":"✗"),why,o.ok1&&o.ok2?2:0]);if(o.ok1&&o.ok2)list.push(name);}
   if(!any)return {verdict:null,points:[]};
   return {verdict:{tone:list.length?"yes":"no",title:list.length?"Must register under OVR: "+list.join(", "):"None of the companies must register under OVR",text:"Each company must exceed BOTH S$1m global turnover and S$100,000 of remote services and distantly taxable goods to non-GST-registered Singapore customers "+when+". "+deadline},
    tables:[{title:"Company by company",rows}],points,notes:[SRC_OVR]};
  }
  if(v.glob==null&&v.rs==null&&v.dtg==null)return {verdict:null,points:[]};
  const o=ovrOne(v.glob,v.rs,v.dtg);
  const tables=[{title:"Relevant Singapore supplies",rows:[["Remote services to non-GST-registered SG customers",fmt(v.rs??0)],["Distantly taxable goods to non-GST-registered SG customers","+ "+fmt(v.dtg??0)],["Relevant Singapore supplies",fmt(o.rel),2]].concat(v.b2b!=null?[["Supplies to GST-registered SG businesses (excluded)",fmt(v.b2b)],["Total Singapore supplies (for reference only)",fmt(o.rel+v.b2b)]]:[])},
   {title:"The two limbs",rows:[["Limb 1 — global turnover "+fmt(o.g)+" must exceed S$1,000,000",o.ok1?"✓ Exceeded":(o.g===OVR_LIM1?"✗ Exactly S$1m — does not exceed":"✗ Not exceeded")],["Limb 2 — relevant SG supplies "+fmt(o.rel)+" must exceed S$100,000",o.ok2?"✓ Exceeded":(o.rel===OVR_LIM2?"✗ Exactly S$100,000 — does not exceed":"✗ Not exceeded")]]}];
  const verdict=o.ok1&&o.ok2?{tone:"yes",title:"Must register for GST under OVR",text:"Both limbs are exceeded "+when+". "+deadline}:
   {tone:"no",title:"Registration not required under this test",text:(!o.ok1&&!o.ok2?"Neither limb is exceeded.":!o.ok1?"Global turnover does not exceed S$1m.":"Relevant Singapore supplies "+(o.rel===OVR_LIM2?"equal S$100,000 but do not exceed it.":"do not exceed S$100,000."))+" Both limbs must be exceeded "+when+"."};
  return {verdict,tables,points,notes:[SRC_OVR]};
 },
 prefill(){return null;}
};
const BY_TOOL={takeover:[TT],ipCommercial:[VAL],ipConfidence:[CONF],ipSWOT:[SWOT],ipPatentability:[PAT],compTriage:[XBM],taxCarry:[SST],deadlock:[DEADLOCK],ipFairUse:[FAIR],taxForeignGain:[TENL],tag:[TAG],mgo:[MGO],creep:[MGO],taxDealRoute:[DEAL,DEALGST],structure:[DEAL],accession:[ACC],amendment:[AMD],taxGstReg:[GST,OVR],gstNet:[GST],taxChargeable:[CIT,CITX],taxDeduction:[EXP,CA,BOR],taxWht:[WHT],taxStamp:[STAMP]};

const QC_MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const NONTAX_KEYS=new Set(["swot","pat","val","tt","xbm","conf","fair","deadlock","acc","amd","mgo","tag"]);
/* ---------- rendering ---------- */
function fieldHTML(card,f){const [k,label,hint,opt={}]=f,id="qc_"+card.key+"_"+k;
 if(opt.date){const days=Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join(""),mons=QC_MON.map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join("");
  return '<div data-field="'+k+'" class="qcField qcDate"><span class="qcLabel">'+esc(label)+'</span><div class="qcDateParts" style="display:grid;grid-template-columns:1fr 1.3fr 1.3fr;gap:8px;max-width:420px"><select aria-label="'+esc(label)+' — day" data-qc-dpart="d"><option value="">Day</option>'+days+'</select><select aria-label="'+esc(label)+' — month" data-qc-dpart="m"><option value="">Month</option>'+mons+'</select><input aria-label="'+esc(label)+' — year" data-qc-dpart="y" type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" autocomplete="off"></div><input type="hidden" data-qc="'+k+'" data-date="1">'+(hint?'<small>'+esc(hint)+'</small>':'')+'</div>';}
 if(opt.radio)return '<div data-field="'+k+'" class="qcField qcRadio'+(opt.tabs||opt.pills?' qcTabs':'')+(opt.pills?' qcPills':'')+(opt.stack?' qcStack':'')+'" role="radiogroup"'+(label?' aria-label="'+esc(label)+'"':'')+' data-def="'+esc(opt.def||opt.radio[0][0])+'">'+(label?'<span class="qcLabel">'+esc(label)+'</span>':'')+'<div class="qcRadioOpts">'+
  opt.radio.map(([v,l],i)=>'<label class="qcRadioOpt"><input type="radio" name="'+id+'" data-qc="'+k+'" value="'+esc(v)+'"><span>'+esc(l)+'</span></label>').join("")+'</div>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</div>';
 if(opt.choice)return '<label class="qcField" for="'+id+'"><span class="qcLabel">'+esc(label)+'</span><select id="'+id+'" data-qc="'+k+'">'+opt.choice.map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join("")+'</select>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</label>';
 return '<label data-field="'+k+'" class="qcField" for="'+id+'"><span class="qcLabel"'+(opt.labelBy?' data-label-by="'+esc(opt.labelBy[0])+'" data-labels="'+esc(JSON.stringify(opt.labelBy[1]))+'"':'')+'>'+esc(label)+'</span><span class="qcInputWrap">'+(opt.pct||opt.plain?'':'<span class="qcPrefix">S$</span>')+'<input id="'+id+'" data-qc="'+k+'" type="text" inputmode="decimal" autocomplete="off" placeholder="'+(opt.pct?"9":"0")+'"'+(opt.pct||opt.plain?' data-plain="1"':'')+(opt.signed?' data-signed="1"':'')+'>'+(opt.pct||opt.suffix?'<span class="qcSuffix">'+(opt.suffix||'%')+'</span>':'')+'</span>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</label>';}
function cardHTML(card,question){
 let body="";
 if(card.rows){body+='<fieldset class="qcGroup"><legend>Starting amount (optional)</legend>'+fieldHTML(card,["profit","Accounting profit before tax","Enter it to get chargeable income as well",{signed:true}])+'</fieldset><fieldset class="qcGroup"><legend>Expenses in the question</legend>';
  for(let i=0;i<card.rows;i++)body+='<div class="qcRow"><select data-qc="t'+i+'" aria-label="Expense '+(i+1)+'">'+EXP_ITEMS.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join("")+'</select><span class="qcInputWrap"><span class="qcPrefix">S$</span><input data-qc="a'+i+'" type="text" inputmode="decimal" placeholder="Amount" aria-label="Amount '+(i+1)+'"></span></div>';
  body+='</fieldset>';}
 else for(const g of card.groups){body+='<fieldset class="qcGroup"'+(g.mode?' data-mode="'+g.mode+'"':'')+'><legend>'+esc(g.title)+'</legend>'+g.fields.map(f=>fieldHTML(card,f)).join("")+
  (g.more?'<details class="qcMore"><summary>'+esc(g.more.label)+'</summary>'+g.more.fields.map(f=>fieldHTML(card,f)).join("")+'</details>':'')+'</fieldset>';}
 return '<section class="readSection quickCalc" data-qc-card="'+card.key+'"><h2>'+esc(card.title)+'</h2><p class="qcLead">'+esc(card.lead)+'</p>'+
  (question?'<p class="prefillNote qcFacts">Figures from '+esc(question.id)+' are filled in. Change any figure to practise.</p>':'')+
  '<form class="qcForm" autocomplete="off" onsubmit="return false">'+body+'</form>'+
  '<div class="dataActions qcActions"><button type="button" class="secondaryButton" data-qc-reset>'+(card.decision?(question?'Reset to question facts':'Reset to example scenario'):question?'Reset to question figures':'Reset to example')+'</button>'+(card.decision&&!card.clearable?'':'<button type="button" class="secondaryButton" data-qc-clear>Clear all</button>')+'</div>'+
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
 const read=()=>{const v={},bad=[];for(const el of inputs){const k=el.dataset.qc;if(el.closest("[hidden]"))continue;if(el.type==="radio"){if(el.checked)v[k]=el.value;continue;}if(el.tagName==="SELECT"){v[k]=el.value;continue;}if(el.dataset.date){const w=el.closest(".qcDate"),d=w.querySelector('[data-qc-dpart="d"]').value,m=w.querySelector('[data-qc-dpart="m"]').value,y=w.querySelector('[data-qc-dpart="y"]').value.trim();w.classList.remove("qcBad");if(!d||!m||!/^\d{4}$/.test(y))continue;const t=new Date(Date.UTC(+y,m-1,+d));if(t.getUTCDate()!==+d){bad.push(el);continue;}v[k]=t.toISOString().slice(0,10);continue;}const n=num(el.value);
  if(n===null)continue;if(Number.isNaN(n)||(!el.dataset.signed&&n<0)){bad.push(el);continue;}v[k]=n;}
  inputs.forEach(el=>(el.dataset.date?el.closest(".qcDate"):el).classList.toggle("qcBad",bad.includes(el)));return {v,bad};};
 const sync=v=>{for(const f of allFields)if(f[3]?.when){const w=root.querySelector('[data-field="'+f[0]+'"]');if(w)w.hidden=!f[3].when(v);}
  root.querySelectorAll("[data-mode]").forEach(g=>{g.hidden=!!v.mode&&g.dataset.mode!==v.mode;});
  root.querySelectorAll("[data-label-by]").forEach(l=>{const m=JSON.parse(l.dataset.labels);const t=m[v[l.dataset.labelBy]];if(t)l.textContent=t;});
  root.querySelectorAll(".qcRadioOpt").forEach(o=>o.classList.toggle("qcOn",o.querySelector("input").checked));};
 const allFields=(card.groups||[]).flatMap(g=>g.fields.concat(g.more?.fields||[]));
 const run=()=>{let {v,bad}=read();sync(v);({v,bad}=read());sync(v);
  if(bad.length){res.innerHTML=bad.some(b=>b.dataset.date)?'<p class="qcWarn">Check the highlighted date: that day does not exist in that month.</p>':'<p class="qcWarn">Check the highlighted box: enter a number (commas are fine'+(bad.some(b=>!b.dataset.signed)?"; amounts cannot be negative":"")+').</p>';return;}
  let r;try{r=card.compute(v,id);}catch(e){res.innerHTML='<p class="qcWarn">'+esc(e.message)+'</p>';return;}
  if(card.decision){if(!r.verdict){res.innerHTML='<p class="hint">Enter the facts from the question — the verdict appears here.</p>';return;}
   res.innerHTML='<div class="qcVerdict qcTone-'+r.verdict.tone+'" role="status"><div class="qcVerdictTitle">'+esc(r.verdict.title)+'</div><p>'+esc(r.verdict.text)+'</p></div>'+(r.tables?r.tables.map(t=>'<div class="qcTable"><div class="qcFigLabel">'+esc(t.title)+'</div>'+t.rows.map(([l,x,b])=>'<div class="qcTRow'+(b===2?' qcTTotal':b===1?' qcTSub':'')+'"><span>'+esc(l)+'</span><span>'+esc(x)+'</span></div>').join('')+'</div>').join(''):'')+(r.figures?r.figures.map(([l,x,t])=>'<div class="qcFigure"><div class="qcFigLabel">'+esc(l)+'</div><div class="qcFigValue">'+esc(x)+'</div>'+(t?'<p>'+esc(t)+'</p>':'')+'</div>').join(''):'')+(r.points.length?'<h3 class="qcStepsTitle">'+(r.figures?(NONTAX_KEYS.has(card.key)?'Key points':'Other tax considerations'):'Why')+'</h3><ul class="qcPoints">'+r.points.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(r.notes?'<details class="qcNotes"><summary>Legal basis and limits</summary>'+r.notes.map(n=>'<p class="sourceMeta">'+esc(n)+'</p>').join('')+'</details>':'');return;}
  if(!r.finals.length){res.innerHTML='<p class="hint">Enter the figures from the question — the answer appears here as you type.</p>';return;}
  const [main,...rest]=r.finals;
  res.innerHTML='<div class="qcAnswer"><div class="qcAnswerLabel">'+esc(main[0])+'</div><div class="qcAnswerValue">'+esc(main[1])+'</div></div>'+
   (rest.length?'<dl class="qcSecondary">'+rest.map(([l,x])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(x)+'</dd></div>').join("")+'</dl>':'')+
   optionMatch(question,r.primary!=null?[r.primary]:[])+
   (r.steps.length?'<h3 class="qcStepsTitle">How it is worked out</h3><ol class="qcSteps">'+r.steps.map(([l,w,x])=>'<li><span class="qcStepLabel">'+esc(l)+'</span><span class="qcStepWork">'+esc(w)+'</span><span class="qcStepValue">'+esc(x)+'</span></li>').join("")+'</ol>':'')+
   (r.notes?'<details class="qcNotes"><summary>Legal basis and limits</summary>'+r.notes.map(n=>'<p class="sourceMeta">'+esc(n)+'</p>').join("")+'</details>':'');
 };
 const setAll=vals=>{for(const el of inputs){const k=el.dataset.qc,val=vals?.[k];
  if(el.type==="radio"){el.checked=el.value===(val??el.closest("[data-def]").dataset.def);continue;}
  if(el.tagName==="SELECT"){el.value=val??el.options[0].value;continue;}
  if(el.dataset.date){const w=el.closest(".qcDate"),mm=/^(\d{4})-(\d{2})-(\d{2})$/.exec(val||"");w.querySelector('[data-qc-dpart="d"]').value=mm?String(+mm[3]):"";w.querySelector('[data-qc-dpart="m"]').value=mm?String(+mm[2]):"";w.querySelector('[data-qc-dpart="y"]').value=mm?mm[1]:"";continue;}
  el.value=val==null||val===""?"":el.dataset.plain?String(val):groupDigits(raw(val));}run();};
 root.querySelectorAll("[data-qc-dpart]").forEach(el=>{el.addEventListener("change",run);el.addEventListener("input",run);});
 inputs.forEach(el=>{if(el.dataset.date){}else if(el.tagName==="SELECT"||el.type==="radio")el.addEventListener("change",run);else{
  el.addEventListener("input",()=>{const t=raw(el.value);if(!el.dataset.plain&&/^-?\d*\.?\d*$/.test(t)&&t!==""&&t!=="-"){const atEnd=el.selectionStart===el.value.length;const f=groupDigits(t);if(f!==el.value){el.value=f;if(atEnd)el.setSelectionRange(f.length,f.length);}}run();});}});
 const hasFigures=o=>Object.entries(o||{}).some(([k,x])=>typeof x==="number"||k!=="mode"&&/^\d/.test(String(x)));
 root.querySelector("[data-qc-reset]").onclick=()=>setAll(card.decision&&card.resetExample?card.resetExample(read().v):hasFigures(initial)?initial:card.resetExample?card.resetExample(read().v):card.example);
 const clr=root.querySelector("[data-qc-clear]");if(clr)clr.onclick=()=>setAll(card.clear?card.clear(read().v):{});
 setAll(initial);
}


/* ---------- usability helpers for every tool screen ---------- */
function labelFor(el){const id=el.id&&document.querySelector('label[for="'+CSS.escape(el.id)+'"]');const l=id||el.closest("label");
 let t=(l?l.innerText:el.getAttribute("aria-label")||el.name||"a field").split("\n")[0].trim();return t.length>90?t.slice(0,87)+"…":t;}
let missTimer=null;
document.addEventListener("invalid",e=>{const el=e.target,form=el.form;if(!form||form.id!=="simulationForm")return;
 const box=form.querySelector(".qcMissing")||(()=>{const d=document.createElement("p");d.className="qcMissing qcWarn";d.setAttribute("role","alert");const b=form.querySelector("button[type=submit]");(b?b.parentNode:form).insertBefore(d,b||null);return d;})();
 if(!missTimer){box.dataset.list="";}
 const list=(box.dataset.list?box.dataset.list.split("|"):[]);const t=labelFor(el);if(!list.includes(t))list.push(t);box.dataset.list=list.join("|");
 box.textContent="Answer this first: "+list.slice(0,3).join("; ")+(list.length>3?" (and "+(list.length-3)+" more)":"")+". If the question does not say, choose the closest option or “not stated”.";
 clearTimeout(missTimer);missTimer=setTimeout(()=>{missTimer=null;},300);
},true);
document.addEventListener("change",()=>setTimeout(()=>{try{addSelectFilters();}catch(_){}},0));
document.addEventListener("submit",e=>{const b=e.target.querySelector&&e.target.querySelector(".qcMissing");if(b)b.remove();},true);
function addSelectFilters(){
 document.querySelectorAll("#screen .toolScreen select").forEach(sel=>{
  if(sel.dataset.filtered||sel.options.length<=25||sel.matches("[data-qc-dpart],[data-date-day]"))return;sel.dataset.filtered="1";
  const all=[...sel.options].map(o=>[o.value,o.text]);
  const inp=document.createElement("input");inp.type="search";inp.className="qcFilter";inp.placeholder="Type words to filter this list ("+all.length+" items)";inp.setAttribute("aria-label","Filter the list below");
  sel.parentNode.insertBefore(inp,sel);
  inp.addEventListener("input",()=>{const words=inp.value.toLowerCase().split(/\s+/).filter(Boolean),cur=sel.value;
   const keep=all.filter(([v,t])=>!v||v===cur||words.every(w=>t.toLowerCase().includes(w)));
   sel.innerHTML="";keep.forEach(([v,t])=>{const o=document.createElement("option");o.value=v;o.textContent=t;sel.appendChild(o);});sel.value=cur;
   inp.title=(keep.length-1)+" matching";});
 });
}

function enhance(id,question){
 try{addSelectFilters();}catch(_){}
 let cards=BY_TOOL[id];if(!cards)return;
 if(id==="taxGstReg"){const t=JSON.stringify([question?.stem,question?.options]||"");cards=/\bOVR\b|overseas vendor|overseas supplier|remote services|distantly taxable|global turnover/i.test(t)?[OVR,GST]:[GST,OVR];}
 const reader=document.querySelector("#screen .toolScreen");if(!reader||reader.querySelector(".quickCalc"))return;
 const pre=question?.toolPrefill20261209?.[id];
 const qcp=question?.quickCardPrefill20261210?.[id]||null;
 const mapped=cards.map(c=>qcp&&qcp[c.key]?{...qcp[c.key]}:pre?c.prefill(pre):(c.initialFor?c.initialFor(id):{}));
 const unmappable=!!pre&&mapped.every(m=>m===null);
 const anchor=reader.querySelector(".toolLegalName")||reader.querySelector("h1");
 const wrap=document.createElement("div");wrap.className="quickCalcs";
 wrap.innerHTML=(unmappable?'<p class="prefillNote">'+(cards.every(c=>c.decision)?'This question\'s facts are loaded in the full checker below. Use the decision tool here to test each fact pattern.':'This question needs options the quick calculator does not cover — its facts are loaded in the full checker below.')+'</p>':'')+
  cards.map((c,i)=>cardHTML(c,(pre||qcp&&qcp[c.key])&&mapped[i]?question:null)).join("");
 anchor.after(wrap);
 // Everything else on the tool screen goes into a collapsible "full checker" section.
 const det=document.createElement("details");det.className="advancedTool";
 let keepOpen=unmappable;try{keepOpen=keepOpen||localStorage.getItem("sileAdvancedOpen")==="1";}catch(_){}
 det.open=keepOpen;
 det.innerHTML='<summary>Full checker, legal notes and worked examples</summary>';
 let node=wrap.nextSibling;const move=[];while(node){move.push(node);node=node.nextSibling;}
 move.forEach(n=>det.appendChild(n));wrap.after(det);
 cards.forEach((c,i)=>bindCard(wrap.querySelector('[data-qc-card="'+c.key+'"]'),c,id,question,mapped[i]||(c.initialFor?c.initialFor(id):{})));
}
window.SILETAXQ={enhance,_cards:{OVR,WHT,BOR,DEALGST,TT,VAL,CONF,SWOT,PAT,XBM,SST,DEADLOCK,FAIR,TENL,TAG,CITX,GST,SINGLE,CIT,EXP,CA,STAMP,ACC,AMD,DEAL,MGO},fmt,num};
})();
