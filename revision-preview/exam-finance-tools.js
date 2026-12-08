/* CCP Paper 1 exam tools. Formula inputs are local. Question examples come from the imported bank. */
(() => {
  "use strict";
  const fields = {
    select: (name, label, example, options) => ({name, label, example, options, type:"select"}),
    number: (name, label, example) => ({name, label, example, type:"amount"}),
    text: (name, label, example) => ({name, label, example, type:"text"}),
    date: (name, label, example, optional=false) => ({name, label, example, optional, type:"date"})
  };
  const {select,number,text}=fields;
  const yes = (name,label,example="no") => select(name,label,example,[["yes","Yes"],["no","No"]]);
  const has = (v,key) => v[key]==="yes";
  const money = cents => new Intl.NumberFormat("en-SG",{style:"currency",currency:"SGD",currencyDisplay:"code"}).format(cents/100);
  function amount(v,key){
    const raw=String(v[key]??"").trim();
    if(!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2})?$/.test(raw))throw Error("Enter each amount as a non-negative number with up to two decimal places.");
    return Math.round(Number(raw.replaceAll(",",""))*100);
  }
  function whole(v,key,max=10000){
    const n=amount(v,key);
    if(n%100||n>max*100)throw Error("Enter whole counts from 0 to "+max+".");
    return n/100;
  }
  const majority=n=>Math.floor(n/2)+1;
  const row=(label,flag,reason)=>[label,(flag===null?"Check":flag?"Met":"Unmet")+" · "+reason,flag===null?"check":flag?"pass":"fail"];
  const percent=(a,b)=>b?(a*100/b).toFixed(2)+"%":"—";
  const assertion=(condition,reason)=>{if(!condition)throw Error(reason);};
  const bank="Banking & Fundraising", cg="Corporate Governance";
  const code="Code of Corporate Governance 2018 (2023 revision)";
  const rule210=["SGX Mainboard Rule 210","https://rulebook.sgx.com/rulebook/210"];
  const rule710=["SGX Mainboard Rule 710","https://rulebook.sgx.com/rulebook/710-0"];
  const codeLink=["MAS Code of Corporate Governance","https://rulebook.sgx.com/rulebook/code-corporate-governance-2018"];
  const ca=["Companies Act 1967","https://sso.agc.gov.sg/Act/CoA1967"];
  const chargeCase=["Diablo Fortune [2018] SGCA 26","https://www.elitigation.sg/gdviewer/s/2018_SGCA_26"];
  const chargeScope=["Jurong Aromatics [2018] SGHC 215","https://www.elitigation.sg/gd/s/2018_SGHC_215"];
  const contract="SILE Bank Lending official transcript and BF-T02–T05. Apply the wording of the executed facility and security documents. Contractual and fact-dependent.";
  const directorFields=({prefix="",examples=[2,2,4],when,section}={})=>[
    number(prefix+"ed","Executive directors (ED)",examples[0]),
    number(prefix+"nined","Non-independent non-executive directors (NINED)",examples[1]),
    number(prefix+"ined","Independent non-executive directors (INED)",examples[2])
  ].map(f=>({...f,when,section}));
  const chair=(name="chair",example="dependent")=>select(name,"Chair’s director category",example,[
    ["independent","Independent non-executive"],["dependent","Non-independent non-executive"],["executive","Executive"]
  ]);
  function board(v,prefix="",chairKey="chair"){
    const ed=whole(v,prefix+"ed",500), nonind=whole(v,prefix+"nined",500), ind=whole(v,prefix+"ined",500);
    const total=ed+nonind+ind, ned=nonind+ind, status=v[chairKey], chairIndependent=status==="independent";
    assertion(total>0,"A board needs at least one director.");
    assertion(status==="independent"?ind>0:status==="dependent"?nonind>0:status==="executive"&&ed>0,"The chair must be counted once in their selected director category.");
    const oneThird=Math.ceil(total/3), listing=Math.max(2,oneThird), codeIndependent=chairIndependent?0:majority(total), codeNed=majority(total);
    const nedShortfall=Math.max(0,codeNed-ned);
    const missing=Math.max(0,listing-ind,codeIndependent-ind,nedShortfall);
    const fixedChairFeasible=missing<=total-ind-(chairIndependent?0:1)&&nedShortfall<=ed-(status==="executive"?1:0);
    let added=0;
    while(ind+added<Math.max(2,Math.ceil((total+added)/3))||
        (!chairIndependent&&ind+added<majority(total+added))||ned+added<majority(total+added)) added++;
    return {ed,nonind,ind,ned,total,oneThird,listing,codeIndependent,codeNed,chairIndependent,missing,added,fixedChairFeasible,
      listingPass:ind>=listing,independencePass:ind>=codeIndependent,nedPass:ned>=codeNed};
  }
  const boardReport=b=>[
    ["Director counts",b.total+" total · "+b.ned+" non-executive · "+b.ind+" independent"],
    ["Percentages",percent(b.ind,b.total)+" independent · "+percent(b.ned,b.total)+" non-executive"],
    row("SGX Rule 210(5)(c) · Mandatory",b.listingPass,b.ind+" independent, minimum "+b.listing+" (at least two, and one-third rounded up to "+b.oneThird+")."),
    row("Code 2.2 · Comply or explain",b.chairIndependent?null:b.independencePass,b.chairIndependent?"Independent chair. This provision’s majority trigger is inactive.":b.ind+" independent, minimum "+b.codeIndependent+"."),
    row("Code 2.3 · Comply or explain",b.nedPass,b.ned+" non-executive, minimum "+b.codeNed+"."),
    ["Same board size",b.fixedChairFeasible?b.missing+" replacement(s) or valid changes of status to INED, keeping the chair category and counting an ED replacement towards both tests where needed.":"A same-size fix cannot keep the current chair category. Change the chair or resize the board."],
    ["Increase board size",b.added+" new INED appointment(s), recomputing each minimum for the larger board."]
  ];

  const clauses=[
    ["cp","Condition precedent","Deliver the signed guarantee before first utilisation.","before drawdown, first utilisation, conditions satisfied","A gate that must be cleared before funds become available.","A delivery promise due after funding may instead be a covenant."],
    ["rep","Representation and warranty","On signing, the borrower confirms that no litigation is pending.","represents, warrants, confirmation, true at","A statement about facts at a stated time, potentially repeated on drawdown.","An ongoing obligation to report later litigation is a covenant."],
    ["general","General covenant","The borrower must not grant security except as expressly permitted.","shall not create security, permitted disposal, maintain insurance","An ongoing promise to do something or refrain from doing it.","A negative pledge restricts the borrower and does not grant security."],
    ["info","Information covenant","Deliver audited financial statements within 120 days of year-end.","deliver accounts, notify, report, give notice","An ongoing requirement to give lenders information.","Supplying data to check a ratio is different from meeting the ratio."],
    ["financial","Financial covenant","Maintain net leverage at or below 3.5 times at each testing date.","maintain ratio, leverage, interest cover, test date","A measurable financial test the borrower promises to meet.","A covenant can be breached before a separate default provision is triggered."],
    ["default","Event of default","Failure to pay a sum due for three business days constitutes an event of default.","non-payment, grace period, event of default, acceleration","A trigger that may unlock remedies under a separate remedies clause.","Read the cure period and acceleration notice provisions separately."]
  ];
  const guess=["unknown","Start with the wording"];
  const comparisons=["A","B","C","D"];
  const comparing=v=>v.mode==="compare";
  const partial=v=>v.mode==="partial";
  const single=v=>v.mode==="single";
  const boardFieldList=[
    select("mode","View","single",[["single","One board"],["compare","Compare A–D with all director categories"],["partial","Compare A–D using total and independent counts only"]]),
    ...directorFields({when:single,section:"Board composition"}),{...chair(),when:single,section:"Board composition"},
    ...comparisons.flatMap((letter,i)=>[
      ...directorFields({prefix:letter,examples:[[2,3,3],[2,2,4],[2,1,5],[4,1,3]][i],when:comparing,section:"Option "+letter}),
      {...chair(letter+"chair"),when:comparing,section:"Option "+letter}
    ]),
    {...yes("independentChair","Chair independent in the stated question?"),when:partial},
    ...comparisons.flatMap((letter,i)=>[
      number(letter+"total","Total directors",[9,8,7,5][i]),number(letter+"ids","Independent directors",[3,4,4,2][i])
    ].map(f=>({...f,when:partial,section:"Option "+letter})))
  ];

  function independenceOnly(v){
    const chairIndependent=has(v,"independentChair");
    const checks=comparisons.map(letter=>{
      const total=whole(v,letter+"total",1500),ind=whole(v,letter+"ids",1500);
      assertion(total>0&&ind<=total&&(chairIndependent?ind>0:ind<total),"Option "+letter+": check total directors, independent count and the stated chair status.");
      const oneThird=Math.ceil(total/3),listing=Math.max(2,oneThird),codeMin=majority(total);
      return {letter,total,ind,listing,codeMin,listingPass:ind>=listing,codePass:chairIndependent||ind>=codeMin};
    });
    const passed=checks.filter(b=>b.listingPass&&b.codePass).map(b=>b.letter).join(", ");
    return [["Options meeting the assessable independence tests",passed||"None."],
      ["Code 2.3 · NED majority","Cannot be determined from total seats and independent counts alone unless independents already form a majority. Count any other NEDs separately."],
      ...checks.flatMap(b=>[
        ["Option "+b.letter+" · independence",b.ind+" of "+b.total+" · "+percent(b.ind,b.total)],
        row("Option "+b.letter+" · Rule 210(5)(c)",b.listingPass,"Minimum "+b.listing+" independent non-executive directors."),
        row("Option "+b.letter+" · Code 2.2",chairIndependent?null:b.codePass,chairIndependent?"Independent chair. Majority trigger inactive.":"Minimum "+b.codeMin+" independent directors."),
        row("Option "+b.letter+" · Code 2.3",b.ind>=b.codeMin?true:null,b.ind>=b.codeMin?"Known independent directors already form a non-executive majority.":"NINED count is needed to determine whether there is a non-executive majority.")
      ])];
  }

  const tools={
    facility:{
      group:bank,title:"Loan facility calculator",questions:[87],topics:["BF-T02","BF-T03"],
      match:/loan facil|term loan|revolving|redraw|redrawn|uncommitted|utilisation|availability period/i,
      keywords:"term loan · revolving · drawdown · redraw · uncommitted · availability period",
      plain:"Repaying a term loan usually reduces debt without restoring drawing capacity. Repayment can restore capacity under a revolving facility.",
      source:contract,trap:"Separate outstanding debt from the cumulative amount drawn. A commitment remains subject to the agreed utilisation conditions.",
      fields:[select("type","Facility type","term",[["term","Term loan"],["revolver","Revolving credit facility"]]),
        select("commit","Commitment","committed",[["committed","Committed"],["uncommitted","Uncommitted"]]),
        number("limit","Facility limit",10000000),number("draw","Amount drawn (cumulative for a term loan)",8000000),
        number("repay","Amount repaid",3000000),number("request","New utilisation request",4000000),
        yes("cp","Applicable utilisation conditions satisfied?","yes"),yes("period","Availability period open?","yes")],
      exampleInput:v=>({...v,type:v.type==="term"?"term":"revolver"}),
      calculate(v){
        const limit=amount(v,"limit"),draw=amount(v,"draw"),repay=amount(v,"repay"),request=amount(v,"request");
        const term=v.type==="term", outstanding=draw-repay;
        assertion(limit>0&&repay<=draw&&(term?draw<=limit:outstanding<=limit),"Check the limit, drawings and repayments. Revolving cumulative drawings may exceed the limit only if outstanding drawings stay within it.");
        const headroom=limit-(term?draw:outstanding),capacity=has(v,"period")?headroom:0;
        const eligible=request>0&&request<=capacity&&has(v,"cp");
        return [["Outstanding loan",money(outstanding)],["Remaining borrowing capacity",money(capacity)],
          ["Undrawn headroom before availability restrictions",money(headroom)],
          row("Requested utilisation",eligible,request===0?"Enter a positive request to test a draw.":!has(v,"period")?"Availability has ended.":request>capacity?"The request exceeds capacity.":!has(v,"cp")?"The stated conditions are unmet.":"The figures and conditions permit a request."),
          ["Redraw",term?"Repaid term principal is ordinarily unavailable to redraw. A fresh draw can use any remaining undrawn term commitment.":eligible?"The requested amount is within illustrated revolving capacity.":"The revolving request is unavailable on the facts entered."],
          ["Funding obligation",eligible?v.commit==="committed"?"Ordinarily obliged on the stated terms.":"The lender retains discretion.":"A present obligation to fund this request is not established."]];
      }
    },
    negativePledge:{
      group:bank,title:"Negative pledge and security checker",questions:[88],topics:["BF-T04","BF-T05"],match:/negative pledge|proprietary security|uncovered exposure/i,
      keywords:"negative pledge · breach · coverage · acceleration · proprietary security",
      plain:"A negative pledge is the borrower’s promise to restrict other security. Check separately whether this lender took a valid security interest.",
      source:contract,links:[chargeCase],trap:"Breach is a contractual fact. Check the default clause, cure period, notice and separate security document before asserting remedies.",
      fields:[number("loan","Outstanding loan",1000000),number("assets","Net realisable collateral value",600000),
        select("security","Valid security held for the debt?","no",[["no","None"],["yes","Effective over the entered assets"],["floating","Uncrystallised floating charge"]]),
        yes("pledge","Negative pledge exists?","yes"),yes("breach","Negative pledge breached?","yes"),
        yes("event","Does the breach constitute a continuing event of default?","yes"),yes("accelerated","Acceleration rights exercised?")],
      calculate(v){
        const loan=amount(v,"loan"),assets=amount(v,"assets"),effective=v.security!=="no";
        const coverage=effective?Math.min(loan,assets):0,breach=has(v,"pledge")&&has(v,"breach"),event=breach&&has(v,"event");
        return [["Illustrative secured coverage",money(coverage)],["Illustrative uncovered exposure",money(loan-coverage)],
          ["Proprietary security",v.security==="floating"?"Present floating security. No attached proprietary interest in specific assets before crystallisation.":effective?"Separate valid security is assumed over the entered assets.":"No security interest shown. A negative pledge alone does not create one."],
          ["Contractual consequences",event?"Continuing default indicated on the stated terms.":breach?"Breach indicated. A continuing event of default is not established.":"No negative-pledge breach established by the facts entered."],
          ["Acceleration",event?(has(v,"accelerated")?"Reported as exercised. Confirm the notice and contractual conditions.":"Potentially available if the agreement permits. Exercise is not shown."):"Not established through this breach."],
          ["Other remedies",breach?"Check contractual damages, any available injunction and the agreement’s cancellation or default remedies. Enforce only separate valid security on its terms.":"Check other independent contractual or security triggers separately."]];
      }
    },
    defaultRemedies:{
      group:bank,title:"Events of default and remedies",questions:[89],topics:["BF-T04","BF-T05"],match:/events? of default|acceleration|undrawn commitment|security enforcement/i,
      keywords:"continuing default · accelerate · cancel undrawn · secured · receiver",
      plain:"A default may let the lender demand existing debt early and cancel funds it has not yet advanced. Enforcement requires separate security.",
      source:contract,trap:"Facility limit minus outstanding is an illustration of undrawn commitment. Use actual undrawn availability for a non-redrawable loan or one with cancellations.",
      fields:[number("facility","Total facility amount",10000000),number("drawn","Outstanding loan",6000000),
        number("collateral","Net realisable collateral value",4000000),yes("secured","Valid security for this facility?"),yes("defaulted","Continuing event of default?","yes"),
        {...number("undrawn","Actual undrawn commitment, if known",null),optional:true}],
      calculate(v){
        const limit=amount(v,"facility"),loan=amount(v,"drawn"),asset=amount(v,"collateral");
        assertion(loan<=limit,"This illustration assumes principal outstanding does not exceed the facility limit.");
        const undrawn=v.undrawn?amount(v,"undrawn"):limit-loan, event=has(v,"defaulted"), secured=has(v,"secured");
        assertion(undrawn<=limit-loan,"The undrawn commitment cannot exceed the unused headroom in this illustration.");
        return [["Potential acceleration",money(event?loan:0)],["Potential cancellation",money(event?undrawn:0)+(v.undrawn?" (actual commitment entered).":" (limit minus outstanding, illustrative).")],
          ["Collateral coverage",money(secured?Math.min(loan,asset):0)],["Contractual remedies",event?"Check the notice, cure periods, acceleration and cancellation rights under the agreement.":"No continuing default entered. Check other express rights separately."],
          row("Security enforcement",!secured?false:null,!secured?"No security enforcement route shown. Ordinary debt recovery may remain.":event?"Potential route. Confirm enforceability, trigger, documentation, priority and applicable stays.":"Valid security is assumed, but an enforcement trigger is not established here.")];
      }
    },
    chargePool:{
      group:bank,title:"Fixed and floating charge simulator",questions:[90],topics:["BF-T05"],match:/fixed charge|floating charge|crystallisation|crystallization|stock disposal/i,
      keywords:"fixed · floating · crystallisation · ordinary course · future stock · consent",
      plain:"A floating charge covers a changing pool as the business deals in stock. Crystallisation attaches the charge to assets within its scope.",
      source:"Contractual and fact-dependent. Diablo Fortune [2018] SGCA 26 at [47]–[55] and Jurong Aromatics [2018] SGHC 215 at [89]–[95].",
      links:[chargeCase,chargeScope],trap:"Check the instrument and when stock was acquired. Fixed or crystallised security does not automatically include every later acquisition.",
      fields:[select("type","Charge type","floating",[["fixed","Fixed"],["floating","Floating"]]),number("stock","Opening covered asset pool",500000),
        number("purchased","Additional stock purchased",200000),number("sold","Proposed disposal of covered assets",300000),
        yes("crystal","Floating charge has crystallised?"),yes("consent","Lender consent for disposal?"),
        yes("ordinary","Disposal ordinary and within the instrument’s permissions?","yes"),yes("includesNew","Instrument and timing establish coverage for new stock?")],
      calculate(v){
        const start=amount(v,"stock"),stock=amount(v,"purchased"),sold=amount(v,"sold");
        const floating=v.type==="floating", circulating=floating&&!has(v,"crystal"), add=circulating||has(v,"includesNew")?stock:0;
        assertion(sold<=start+add,"Proposed covered disposal exceeds the illustrated covered asset pool. Check whether the new stock is covered.");
        const allowed=has(v,"consent")||(circulating&&has(v,"ordinary"));
        return [["Nature",circulating?"Uncrystallised floating charge over the described class.":floating?"Crystallised floating charge over assets to which it attaches.":"Fixed charge over identified assets within its terms."],
          row("Disposal ordinarily permitted",allowed,allowed?(has(v,"consent")?"Specific lender consent entered.":"Ordinary permitted dealing before crystallisation."):"Check consent or an express permission."),
          ["Additional stock counted",money(add)],["Illustrative remaining asset pool",money(start+add-(allowed?sold:0))],
          ["Effect of crystallisation","A floating charge attaches to assets within scope at crystallisation. Check the instrument to determine whether later assets attach."]];
      }
    },
    clauseFinder:{
      group:bank,title:"Facility agreement clause identifier",questions:[91],topics:["BF-T03","BF-T04"],match:/clause identifier|condition precedent|representations?|information covenant|financial covenant|general covenant|covenants|events? of default/i,
      keywords:"CP · representation · warranty · general covenant · information covenant · leverage ratio · event of default",
      plain:"Ask what the clause does. Does it open the door to funding, state a fact, impose an ongoing promise, or trigger remedies?",
      source:contract,trap:"The same document can have an information covenant, a financial covenant and a separate event of default about the same ratio.",
      fields:[select("scenario","Practise with an original sample clause","cp",[...clauses.map(x=>[x[0],x[2]]),["custom","Classify my own clause"]]),
        {...text("words","Paste clause wording",""),when:v=>v.scenario==="custom"},
        select("guess","Your first classification","unknown",[guess,...clauses.map(x=>[x[0],x[1]])])],
      calculate(v){
        if(v.scenario==="custom"){
          const patterns=[/conditions? precedent|before (?:first )?(?:utilisation|drawdown)|prior to (?:first )?drawdown/i,/represent(?:s|ation)|warrant(?:s|y)/i,
            /negative pledge|shall not (?:create|grant) security|maintain insurance|permitted disposal/i,/(?:deliver|provide|supply|furnish).*(?:accounts|statements|reports)|notify|reporting/i,
            /leverage|interest cover|financial ratio|debt service coverage/i,/event of default|accelera|grace period|cessation of business/i];
          assertion(v.words?.trim(),"Enter the clause wording.");
          const hits=clauses.filter((_,i)=>patterns[i].test(v.words));
          return hits.length?[["Possible classifications",hits.map(x=>x[1]).join(" · ")],...hits.map(x=>[x[1],x[4]+" "+x[5]]),
            ["Next step","Read the full clause and any cross-references. Several functions can coexist."]]:[["Further reading needed","The wording does not show a reliable keyword match. Classify it by its function and timing."]];
        }
        const item=clauses.find(x=>x[0]===v.scenario);
        return [["Classification",item[1]],["Keyword triggers",item[3]],["In plain English",item[4]],["Common distractor",item[5]],
          ...(v.guess==="unknown"?[]:[row("Your classification",v.guess===item[0],"Compare your selection with the clause’s function.")])];
      }
    },
    governanceCompliance:{
      group:cg,title:"Corporate governance compliance checker",questions:[77],topics:["CG-T07"],match:/comply or explain|comply-or-explain|practice guidance|rule 710|code principle|code provision|corporate governance compliance/i,
      keywords:"Rule 710 · Code Principle · Provision · Practice Guidance · explain variation",
      plain:"Identify the source of the requirement. Some rules bind outright. The Code permits a variation from a Provision if Rule 710’s disclosure and explanation requirements are satisfied.",
      source:"SGX Mainboard Rule 710 and "+code+". Mandatory Listing Rule and Principles; Provisions operate on comply or explain. Practice Guidance is voluntary.",
      links:[rule710,codeLink],trap:"Explain how the changed practice remains consistent with the Principle. Saying only why the company varied is insufficient.",
      fields:[select("type","Type of requirement","provision",[["law","Legislation or mandatory Listing Rule"],["principle","Code Principle"],["provision","Code Provision"],["guidance","Practice Guidance"]]),
        yes("complies","Company follows this requirement?"),yes("identify","Variation identified in annual report?","yes"),
        yes("reason","Reason for variation explained?","yes"),yes("intent","Alternative practice and consistency with the Principle explained?"),
        yes("principle","Relevant Principle is satisfied on the facts?","yes")],
      calculate(v){
        const provision=v.type==="provision", voluntary=v.type==="guidance", satisfied=has(v,"complies");
        const gaps=[["identify","Identify the Provision varied"],["reason","Explain the reason"],["intent","Explain how the alternative remains consistent"],["principle","Satisfy the underlying Principle"]].filter(([key])=>!has(v,key));
        const pass=voluntary||(provision?satisfied?has(v,"principle"):!gaps.length:satisfied);
        return [["Obligation",voluntary?"Voluntary guidance.":provision?"Comply with the Provision or satisfy the Rule 710 variation requirements.":"Mandatory compliance on the selected basis."],
          ["Variation",voluntary?"Guidance may be departed from.":provision?"Permitted on the stated conditions.":"No general comply-or-explain exemption for this requirement."],
          ["Disclosure",provision?(satisfied?"Describe corporate governance practices with reference to the Code in the annual report.":"Identify the Provision, explain reasons and show how the alternative practice respects the Principle."):"Apply any disclosure rules that independently apply."],
          row("Compliance screen",pass,pass?"The entered facts meet this screen.":provision?(satisfied?"Check the underlying Principle.":gaps.map(([,label])=>label).join(" · ")):"The selected mandatory requirement is not met.")];
      }
    },
    boardCount:{
      group:cg,title:"Board composition and option comparison",questions:[92],topics:["CG-T03","CG-T05"],
      match:/board composition|independent director|non[ -]executive director|independent chair|rule 210|board independence|\bined\b|\bnined\b/i,
      keywords:"ED · NINED · INED · Rule 210 · independent chair · strict majority",
      plain:"Executive status asks whether a director runs the business. Independence asks whether the director can exercise independent judgement. Every INED is already a non-executive director.",
      source:"Mandatory SGX Mainboard Rule 210(5)(c). "+code+", Provisions 2.2 and 2.3 (comply or explain).",
      links:[rule210,codeLink],trap:"Meet both Listing Rule floors: at least two independent non-executive directors and at least one-third of the board. Exactly half falls short of a strict majority. Increasing the board changes the denominator.",
      fields:boardFieldList,diagram:v=>partial(v)?[]:single(v)?[board(v)]:comparisons.map(letter=>board(v,letter,letter+"chair")),
      calculate(v){
        if(single(v))return boardReport(board(v));
        if(partial(v))return independenceOnly(v);
        const results=comparisons.map(letter=>[letter,board(v,letter,letter+"chair")]);
        const compliant=results.filter(([,b])=>b.listingPass&&b.independencePass&&b.nedPass);
        return [["Options meeting every tested requirement",compliant.length?compliant.map(([letter])=>letter).join(", "):"None. Compare mandatory Listing Rule compliance and Code variations separately."],
          ...results.flatMap(([letter,b])=>boardReport(b).map(([label,value,status])=>["Option "+letter+" · "+label,value,status]))];
      }
    },
    committees:{
      group:cg,title:"Board committee composition checker",questions:[93,94],topics:["CG-T04"],
      match:/audit committee|nominating committee|remuneration committee|committee composition|\b(?:ac|nc|rc) chair|lead independent/i,
      keywords:"AC · NC · RC · CFO · lead independent director · financial expertise",
      plain:"First decide which committee you are checking. An independent majority, an entirely non-executive committee and relevant accounting expertise are distinct tests.",
      source:"Companies Act s 201B and SGX Mainboard Rule 210(5)(e) (mandatory). "+code+" Provisions 4.2, 6.2 and 10.2 (comply or explain).",
      links:[ca,rule210,rule710,codeLink],trap:"A CFO who is not a director may attend by invitation but cannot fill an AC member seat. NC can include an ED if other conditions are met. An appointed lead ID is to be on the NC and need not chair it. Overlap is not an automatic failure. Check workload and conflicts.",
      fields:[select("kind","Committee","ac",[["ac","Audit (AC)"],["nc","Nominating (NC)"],["rc","Remuneration (RC)"]]),
        ...directorFields({examples:[0,1,2]}),number("outsiders","Committee members who are not directors",0),chair("chair","independent"),
        yes("writtenTerms","Written terms of reference clearly set out authority and duties?","yes"),
        {...select("eligibility","Section 201B(2) majority facts checked?","yes",[
          ["yes","Yes — related-company executive status, family links and judgment-impairing relationships checked"],
          ["unknown","These facts are missing or incomplete"]]),when:v=>v.kind==="ac"},
        {...number("excluded","Directors caught by any s 201B(2) exclusion (include EDs)",0),when:v=>v.kind==="ac"&&v.eligibility==="yes"},
        {...select("employee","Chair is an employee of the company or a related corporation?","no",[
          ["yes","Yes"],["no","No"],["unknown","Unknown"]]),when:v=>v.kind==="ac"},
        {...number("experts","Members with recent relevant accounting or related financial management expertise",2),when:v=>v.kind==="ac"},
        {...yes("chairExpert","AC chair has that expertise?","yes"),when:v=>v.kind==="ac"},
        {...yes("lid","Lead independent director appointed?"),when:v=>v.kind==="nc"},
        {...yes("lidMember","Lead independent director is a member of the NC?"),when:v=>v.kind==="nc"}],
      calculate(v){
        const ed=whole(v,"ed"),nonind=whole(v,"nined"),ind=whole(v,"ined"),outsiders=whole(v,"outsiders"),directors=ed+nonind+ind,total=directors+outsiders;
        const ac=v.kind==="ac",nc=v.kind==="nc", independent=v.chair==="independent", minimum=majority(total);
        assertion(total>0&&(independent?ind:v.chair==="executive"?ed:nonind)>0,"Count the chair in the selected director category and enter a non-empty committee.");
        const mandatory=[], expected=[];
        const add=(list,label,flag,reason)=>list.push(row(label,flag,reason));
        const check=(label,flag,reason)=>add(expected,label,flag,reason);
        add(mandatory,"SGX Rule 210(5)(e) · written terms",has(v,"writtenTerms"),"The committee functions need terms of reference setting out authority and duties.");
        if(ac){
          const eligibilityKnown=has(v,"eligibility"), excluded=eligibilityKnown?whole(v,"excluded"):null, experts=whole(v,"experts");
          assertion((!eligibilityKnown||excluded>=ed&&excluded<=directors)&&experts<=total&&(!has(v,"chairExpert")||experts>0),"Check excluded directors and expert counts. Include all EDs in the statutory exclusions.");
          const majorityEligible=directors-ed<minimum?false:eligibilityKnown?directors-excluded>=minimum:null;
          const chairEligible=v.chair==="executive"?false:v.employee==="unknown"?null:!has(v,"employee");
          add(mandatory,"AC · statute: appointed directors",outsiders===0&&directors>=3,"At least three directors from the board.");
          add(mandatory,"AC · statute: eligible majority",majorityEligible,eligibilityKnown?(directors-excluded)+" members clear of all s 201B(2) exclusions, minimum "+minimum+".":"At least "+minimum+" eligible members needed. Check the s 201B(2) exclusions.");
          add(mandatory,"AC · statute: chair",chairEligible,"Chair must be a member and neither an executive director nor employee of the company or related corporation.");
          check("AC · Code 10.2: expertise",experts>=2&&has(v,"chairExpert"),"At least two members, including the chair, need recent relevant accounting or related financial management expertise.");
        }
        check("Code: director membership and minimum size",outsiders===0&&directors>=3,"At least three directors.");
        check("Code: independent majority",ind>=minimum,ind+" independent out of "+total+". Strict majority is "+minimum+".");
        check("Code: independent chair",independent,"The chair is included in the independent count.");
        if(!nc)check("Code: all members non-executive",ed===0&&outsiders===0,"Applies to the AC and RC.");
        if(nc&&has(v,"lid"))check("NC · Code 4.2: lead ID membership",has(v,"lidMember")&&ind>0,"An appointed lead ID belongs on the NC. The provision does not require the lead ID to chair it.");
        const statutoryFail=mandatory.some(check=>check[2]==="fail"), statutoryUnknown=mandatory.some(check=>check[2]==="check"), codeFail=expected.some(check=>check[2]==="fail");
        return [["Committee members",total+" total · "+ind+" independent · "+(nonind+ind)+" non-executive directors"],
          ["Executive directors",nc?"Permitted under the tested NC composition provision.":"Code expects all members to be non-executive. For AC, s 201B separately tests majority eligibility and the chair."],
          ...mandatory,...expected,row("Overall screen",statutoryFail||codeFail?false:statutoryUnknown?null:true,
            statutoryFail?"At least one mandatory test is unmet.":statutoryUnknown?"AC statutory facts are incomplete."+(codeFail?" A Code provision is also unmet.":""):codeFail?"A Code provision is unmet. Check Rule 710 variation and disclosure.":"All tested conditions met. Check other applicable requirements.")];
      }
    }
  };
  tools.disclosure703={
    group:cg,title:"Continuous disclosure checker",questions:[103],topics:["CG-T01"],
    match:/continuous disclosure|material disclosure|announce.*acquisition|leaked|false market|rule 70[234]|sgxnet/i,
    keywords:"material information · confidentiality · reasonable person · incomplete negotiations · Rule 703 · SGXNET",
    plain:"Check an independent announcement duty first. Then ask if the information is material or needed to avoid a false market. Withholding under Rule 703(3) requires all three conditions at the same time.",
    source:"SGX Mainboard Rules 702, 703 and 704, and Appendix 7.1. Rule 703(2) addresses disclosure that would breach the law.",
    links:[["SGX immediate announcement rules","https://rulebook.sgx.com/rulebook/part-ii-equity-securities-immediate-announcements-0"]],
    trap:"Pending approvals do not necessarily make a signed deal an incomplete negotiation. Losing confidentiality removes one necessary condition. Apply Rule 704 and Chapter 10 separately as relevant.",
    fields:[yes("specified","Separate immediate announcement duty established (e.g. Rule 704)?"),
      select("material","Material to price/value or needed to avoid a false market?","yes",[["yes","Yes"],["no","No"],["unknown","Unclear"]]),
      yes("unlawful","Would disclosure breach the law?"),
      select("reasonable","A reasonable person would not expect disclosure?","no",[["yes","Yes"],["no","No"],["unknown","Unclear"]]),
      select("confidential","Still confidential?","no",[["yes","Yes"],["no","No"],["unknown","Unclear"]]),
      select("category","Rule 703(3) category","none",[["none","None shown"],["incomplete","Incomplete proposal or negotiation"],["supposition","Supposition or insufficiently definite"],["internal","Internal management information"],["trade","Trade secret"],["unknown","Unclear"]])],
    calculate(v){
      const category=v.category==="unknown"?null:v.category!=="none";
      const conditions=[v.reasonable==="unknown"?null:has(v,"reasonable"),v.confidential==="unknown"?null:has(v,"confidential"),category];
      const separate=has(v,"specified"), illegal=has(v,"unlawful");
      const outcome=separate&&illegal?[null,"Check the separate announcement requirement against the legal prohibition."]
        :separate?[true,"Announce immediately under the stated separate duty. Use SGXNET unless specified otherwise."]
        :illegal?[false,"Rule 703(1) does not apply if disclosure would breach the law. Check independent obligations."]
        :v.material==="unknown"?[null,"Assess materiality and false-market risk."]
        :!has(v,"material")?[false,"No Rule 703(1) trigger on the entered facts."]
        :conditions.includes(false)?[true,"Announce via SGXNET. At least one Rule 703(3) condition is absent."]
        :conditions.includes(null)?[null,"Withholding is not established. Check the missing condition promptly."]
        :[false,"May withhold under Rule 703(3) while all three conditions continue to apply."];
      return [row("Reasonable-person condition",conditions[0],"Would a reasonable person expect disclosure?"),
        row("Confidentiality condition",conditions[1],"Check leaks, market rumours and unusual trading."),
        row("Eligible information category",conditions[2],"Check the applicable Rule 703(3) category."),
        ["Immediate announcement screen",outcome[1],outcome[0]===null?"check":outcome[0]?"pass":""]];
    }
  };

  tools.shareholdingCarryForward={
    group:"Taxation",title:"Substantial shareholding and same-business tests",questions:[],topics:[],
    match:/shareholding test|same.business|sst waiver|unutilised (?:trade )?loss|carry.forward.*(?:capital allowance|loss)/i,
    keywords:"corporate tax · carry forward · 50% common shareholders · same business · waiver",
    plain:"Test the common shareholders at the two relevant dates. An approved waiver is relevant only if the company fails the ordinary shareholding test.",
    source:"Income Tax Act ss 23(4)–(7) and 37(12)–(17). IRAS guidance on unutilised capital allowances and trade losses.",
    links:[["IRAS guidance on unutilised items","https://www.iras.gov.sg/taxes/corporate-income-tax/income-deductions-for-companies/unutilised-items-%28capital-allowances-trade-losses-donations%29"]],
    trap:"Use the proper two dates for the claim. Carry-forward of capital allowances ordinarily also requires the same principal activities. Under a shareholding waiver, check the same-trade restriction and waiver terms.",
    fields:[select("kind","Amount carried forward","loss",[["loss","Trade losses"],["ca","Capital allowances"]]),
      number("earlier","Common shareholders at the first relevant date (%)",51),number("later","Common shareholders at the second relevant date (%)",51),
      yes("waiver","Shareholding waiver actually granted?"),yes("business","Same trade or business condition met?","yes")],
    calculate(v){
      const earlier=amount(v,"earlier"),later=amount(v,"later"),ca=v.kind==="ca",approved=has(v,"waiver");
      assertion(earlier<=10000&&later<=10000,"Enter percentages from 0 to 100.");
      const ordinary=earlier>=5000&&later>=5000, usesWaiver=!ordinary&&approved, needsBusiness=ca||usesWaiver;
      return [["First relevant date",ca?"Last day of the YA in which the allowance arose.":"Last day of the year in which the loss was incurred."],
        ["Second relevant date","First day of the YA of deduction."],
        row("Ordinary shareholding test",ordinary,"At least 50% at both dates."),
        ["Route",ordinary?"Ordinary shareholding test. No waiver needed.":usesWaiver?"Approved waiver. Check same-trade restriction and waiver conditions.":"Shareholding threshold missed and no waiver entered."],
        row("Same-business condition",needsBusiness?has(v,"business"):null,needsBusiness?"Applies on this route.":"No same-business condition for ordinary trade loss carry-forward."),
        row("Stated tests",(ordinary||usesWaiver)&&(!needsBusiness||has(v,"business")),"Check other eligibility and how the amount may be used.")];
    }
  };

  window.SILEEXAM={tools,fields,yes,has,money,amount,whole,majority,row,percent,assertion};
})();
