/* CCP Paper 1 insolvency and Admiralty tools. Never evaluate formulas from imported question data. */
(() => {
  "use strict";
  const {tools,fields:{select,number,date},yes,has,money,amount,whole,row,percent,assertion}=window.SILEEXAM;
  const icr="Schemes and insolvency";
  const irda=(sections,url="https://sso.agc.gov.sg/Act/IRDA2018")=>["IRDA "+sections,url];
  const ca=["Companies Act s 210","https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr210-"];
  const hc=["HCAJA ss 3–4","https://sso.agc.gov.sg/Act/HCAJA1961?ViewType=Within"];
  const model=irda("Third Schedule","https://sso.agc.gov.sg/Act/IRDA2018?Phrase=General+Law&ProvIds=Sc3-&ViewType=Advance&WiAl=1");
  const day=86400000;
  const iso=value=>new Date(value).toISOString().slice(0,10);
  function dateValue(v,key){
    const value=v[key], t=/^\d{4}-\d{2}-\d{2}$/.test(value)?Date.parse(value+"T00:00:00Z"):NaN;
    assertion(Number.isFinite(t)&&iso(t)===value,"Enter valid dates in the fields shown.");
    return t;
  }
  function minusYears(t,years){
    const d=new Date(t), month=d.getUTCMonth(), year=d.getUTCFullYear()-years;
    const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    return Date.UTC(year,month,Math.min(last,d.getUTCDate()));
  }
  const classOptions=Array.from({length:6},(_,i)=>[String(i+1),String(i+1)]);
  const schemeFields=[select("classCount","Number of creditor classes","3",classOptions),
    ...classOptions.flatMap(([index],i)=>{
      const values=[[8,2,3,6,2,2,false],[5,5,2,8,2,3,true],[6,2,2,5.9,2.1,2,false]][i]||[0,0,0,0,0,0,false];
      const names=["yes","no","ab","yv","nv","av"];
      const labels=["Creditors for","Creditors against","Creditors abstaining","Admitted voting value for","Admitted voting value against","Value abstaining"];
      return [...names.map((name,j)=>number(index+name,labels[j],values[j])),yes(index+"waive","Court waived the headcount requirement?",values[6]?"yes":"no")]
        .map(f=>({...f,when:v=>Number(v.classCount)>=Number(index),section:"Class "+String.fromCharCode(65+i)}));
    })
  ];
  const connectionFlags=[
    ["comi","COMI in Singapore"],["business","Business carried on or place of business in Singapore"],
    ["registration","Registered foreign company in Singapore"],["assets","Substantial assets in Singapore"],
    ["law","Relevant Singapore governing law"],["jurisdiction","Submission to Singapore jurisdiction"]
  ];
  Object.assign(tools,{
    schemeClasses:{
      group:icr,title:"Multi-class scheme voting calculator",questions:[74,86],topics:["ICR-T10"],
      match:/scheme vot|scheme.*class|class vot|headcount|abstention|75%|three[ -]quarters/i,
      keywords:"scheme · class voting · abstentions · headcount waiver · three-fourths in value",
      plain:"Each class votes separately. Compare the people who actually voted and the admitted value they represent. One failing class prevents ordinary all-class approval.",
      source:"Companies Act s 210(3AA)–(3AB) and (5). Court sanction and lodgment are separate. IRDA s 70 cross-class cram-down and alternative statutory routes require further checks.",
      links:[ca,irda("s 70")],trap:"Exactly 75% by value passes. Exactly 50% by headcount fails unless dispensed with. A waiver affects headcount only, and the tool assumes no substituted requirement.",
      fields:schemeFields,
      exampleInput:({classes}={})=>classes?.length?{classCount:String(classes.length),
        ...Object.fromEntries(classes.flatMap((c,i)=>Object.entries(c).map(([key,v])=>[String(i+1)+key,v])))}:{},
      calculate(v){
        const count=whole(v,"classCount",6);
        assertion(count>0,"Choose at least one creditor class.");
        const checks=Array.from({length:count},(_,i)=>{
          const p=String(i+1), forCount=whole(v,p+"yes"), againstCount=whole(v,p+"no");
          const forValue=amount(v,p+"yv"),againstValue=amount(v,p+"nv"),abstain=whole(v,p+"ab"),abstainValue=amount(v,p+"av");
          assertion((forCount>0||!forValue)&&(againstCount>0||!againstValue)&&(abstain>0||!abstainValue),
            "Check class "+String.fromCharCode(65+i)+": value cannot be attributed to a voting group with zero members.");
          const cast=forCount+againstCount,value=forValue+againstValue,waive=has(v,p+"waive");
          const countPass=waive||forCount>againstCount,valuePass=value>0&&BigInt(forValue)>=3n*BigInt(againstValue);
          return row("Class "+String.fromCharCode(65+i),cast>0&&countPass&&valuePass,
            "Headcount "+percent(forCount,cast)+(waive?" (waived)":"")+" · value "+percent(forValue,value)+
            " · excluded abstentions: "+abstain+" creditor(s), "+money(abstainValue)+(cast>0&&value>0?".":". No valid voting denominator."));
        });
        const passed=checks.every(r=>r[2]==="pass");
        return [...checks,row("Ordinary class voting",passed,passed?"All classes pass. Court sanction and lodgment remain separate.":"At least one class fails. Check whether a distinct court route is available.")];
      }
    },
    lookback:{
      group:icr,title:"Antecedent transaction look-back calculator",questions:[75],topics:["ICR-T08"],
      match:/look[ -]?back|antecedent|undervalue|connected preference|unfair preference|s\s*226/i,
      keywords:"s 217 · s 226 · undervalue · connected preference · filing · qualifying moratorium",
      plain:"Find the statutory commencement date before counting backwards. The transaction type decides whether the starting period is one, two or three years.",
      source:"IRDA ss 217 and 226. Court winding up and court judicial management generally use the relevant application date for this Part. Distinct commencement routes and qualifying moratorium extensions require checking.",
      links:[irda("ss 217 and 226","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=P19-")],
      trap:"Do not use the order date merely because it is later. This is a timing check. Insolvency, desire to prefer, statutory presumptions and other elements must be assessed separately.",
      fields:[date("ref","Statutory commencement date under s 217","2026-10-01"),date("order","Later order or entry date, if given","2026-12-01",true),
        select("route","Proceeding","winding",[["winding","Winding up"],["jm","Judicial management"]]),
        select("type","Transaction type","connected",[["undervalue","Transaction at an undervalue"],["connected","Preference to a connected person (other than employee-only connection)"],["unconnected","Other unfair preference"]]),
        date("tx","Transaction date","2024-11-15"),date("start","Qualifying moratorium start, if applicable","",true),date("end","Qualifying moratorium end, if applicable","",true)],
      exampleInput:v=>({ref:v.filing,order:v.order||"",tx:v.transaction,type:({3:"undervalue",2:"connected",1:"unconnected"})[v.kind_years]}),
      calculate(v){
        const ref=dateValue(v,"ref"),tx=dateValue(v,"tx"),years=({undervalue:3,connected:2,unconnected:1})[v.type];
        const order=v.order?dateValue(v,"order"):null;
        assertion(order===null||order>=ref,"Order or entry must be on or after the entered commencement date.");
        const base=minusYears(ref,years);
        let overlap=0;
        if(v.start||v.end){
          const a=dateValue(v,"start"),b=dateValue(v,"end");
          assertion(a<=b,"Enter the qualifying moratorium dates in chronological order.");
          overlap=Math.max(0,Math.min(b,ref)-Math.max(a,base));
        }
        const cut=base-overlap;
        return [["Ordinary cutoff",iso(base)+" · "+years+" calendar year(s)"],["Moratorium adjustment",overlap/day+" days of illustrated overlap. One qualifying period only."],
          ["Illustrated cutoff",iso(cut)],row("Timing screen",tx>ref&&v.route==="jm"?order===null?null:tx<=order:tx>=cut&&tx<=ref,
            tx>ref?v.route==="jm"?order===null?"Enter the judicial management entry date to check s 226(4).":tx<=order?"Within commencement-to-entry period under s 226(4).":"After entry into judicial management.":"After commencement. Check any other applicable route independently.":tx<cut?"Before the illustrated cutoff.":"On or after the cutoff and no later than commencement.")];
      }
    },
    setoff:{
      group:icr,title:"Insolvency set-off calculator",questions:[76],topics:["ICR-T03"],
      match:/set[ -]?off|mutual debts|mutuality|provable debt|s\s*219/i,
      keywords:"insolvency set-off · same parties · same capacity · net proof · dividend",
      plain:"Net only qualifying amounts owed in both directions between the same parties in the same capacities. An owner’s company and spouse are separate persons.",
      source:"IRDA s 219. Lau Lee Sheng [2026] SGCA 28 at [147] and [156] tests mutuality at commencement of winding up, generally the application date under s 126(2). BP Singapore [2020] SGCA 9 discusses mutuality and security. Check any applicable SILE cut-off or fact assumptions.",
      links:[irda("s 219"),["Lau Lee Sheng [2026] SGCA 28","https://www.elitigation.sg/gd/s/2026_SGCA_28"],["BP Singapore [2020] SGCA 9","https://www.elitigation.sg/gd/s/2020_SGCA_9"]],
      trap:"A net proof and the cash dividend are different results. The older amended Contact Session slide uses the order-date approach. Apply the commencement-date authority where it governs, and follow any examination cut-off or assumptions specified.",
      fields:[number("claim","Company owes this creditor",380000),number("debt","This creditor owes the company",120000),
        number("company","Separate company owes the insolvent company (excluded)",80000),number("relative","Company owes a different person (excluded)",40000),
        yes("eligible","Same parties/capacities and both amounts qualify?","yes"),number("dividend_percent","Illustrative dividend rate (%)",20)],
      calculate(v){
        const claim=amount(v,"claim"),debt=amount(v,"debt"),rate=amount(v,"dividend_percent");
        assertion(rate<=10000,"Enter a dividend percentage from 0 to 100.");
        const offset=has(v,"eligible")?Math.min(claim,debt):0;
        return [["Qualifying offset",money(offset)],["Net provable claim",money(claim-offset)],["Remaining debt owed to company",money(debt-offset)],
          ["Excluded separate-party amounts",money(amount(v,"company"))+" and "+money(amount(v,"relative"))],
          ["Illustrative dividend",money(Number((BigInt(claim-offset)*BigInt(rate)+5000n)/10000n))+" at "+(rate/100)+"%."]];
      }
    },
    judicialEligibility:{
      group:icr,title:"Judicial management eligibility checker",questions:[78],topics:["ICR-T07"],
      match:/judicial management eligib|judicial management order|judicial management purpose|better realisation|rescue as a going concern|s\s*(?:89|91)\b/i,
      keywords:"s 89 · s 91 · unable to pay · likely unable · rescue · scheme · better realisation",
      plain:"Check the company’s payment position. Then identify which statutory objective the order would likely achieve.",
      source:"IRDA ss 89 and 91. The court decides whether to make an order. Check eligibility, any appointed or appointable receiver and opposition, and any public-interest route.",
      links:[irda("s 89","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr89-"),irda("s 91")],
      trap:"Only one statutory purpose needs to be likely under the ordinary route. A public-interest route and objections cannot be resolved by ticking a purpose.",
      fields:[yes("insolvent","Company is unable or likely to become unable to pay debts?","yes"),
        yes("rescue","Likely survival as a going concern?"),yes("scheme","Likely approval of a scheme?"),yes("better","Likely more advantageous realisation than winding up?","yes"),
        yes("objection","A qualifying receiver appointment or opposition issue is flagged?"),yes("publicInterest","Public-interest facts raised?")],
      calculate(v){
        const purpose=[["rescue","Survival as a going concern"],["scheme","Scheme approval"],["better","More advantageous realisation"]]
          .filter(([key])=>has(v,key)).map(([,name])=>name);
        const basic=has(v,"insolvent")&&purpose.length>0;
        return [["Likely purposes",purpose.join(" · ")||"None entered."],
          row("Ordinary eligibility conditions",basic,basic?"Inability or likely inability and one purpose indicated. Decision remains with the court.":"One of the two ordinary gateway conditions is missing."),
          ["Additional checks",has(v,"objection")||has(v,"publicInterest")?"Review s 91’s qualifying opposition, prejudice and public-interest provisions on the facts. This screen gives no final order prediction.":"Check applicant and company eligibility, notices and any opposition before concluding."]];
      }
    },
    judicialStay:{
      group:icr,title:"Judicial management moratorium checker",questions:[79],topics:["ICR-T07"],
      match:/judicial management moratorium|judicial manager.*consent|s\s*(?:95|96)\b|enforce security.*judicial management/i,
      keywords:"s 95 · s 96 · repeat filing · court permission · judicial manager consent",
      plain:"A company’s application or qualifying interim notice is the pending stage. After entry into judicial management, the restrictions and permission routes change.",
      source:"IRDA ss 95 and 96. Statutory restrictions and express exceptions. The separate scheme moratorium is under s 64.",
      links:[irda("s 95","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr95-"),irda("s 96","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr96-")],
      trap:"Court permission is the pending-stage route for the listed acts. Judicial manager consent can be effective after entry. A prior filing matters under s 95(2) only if it attracted s 95(1) protection.",
      fields:[select("stage","Stage","pending",[["none","Neither protected stage is in force"],["pending","Company application / qualifying interim notice in its statutory period"],["ordered","Company has entered judicial management"]]),
        select("action","Proposed act","security",[["winding","Winding-up order or resolution"],["receiver","Appoint receiver or manager"],["security","Enforce security or repossess specified goods"],["proceedings","Start or continue other proceedings"],["enforcement","Execute legal process or levy distress"],["lease","Enforce premises re-entry or forfeiture"]]),
        yes("court","Court permission for this act?"),yes("jm","Judicial manager consent for this act?"),
        yes("repeat","Earlier filing or notice attracted s 95(1) in preceding 12 months?"),yes("prescribed","Prescribed arrangement or proceeding exception established?")],
      calculate(v){
        const entered=v.stage==="ordered",pending=v.stage==="pending"&&!has(v,"repeat");
        const result=[["Applicable stage",entered?"s 96 after entry":pending?"s 95 automatic moratorium":"No s 95(1) or s 96 protection established on inputs."]];
        if(!entered&&!pending)return result.concat([row("Next step",null,"Check other orders, stays and substantive rights.")]);
        if(has(v,"prescribed"))return result.concat([row("Prescribed exception",null,"Check the regulation and exact scope under s "+(entered?"96(5)":"95(3)")+".")]);
        if(v.action==="winding"||(entered&&v.action==="receiver"))return result.concat([row("Proposed act",false,"Prohibited by the selected statutory stage.")]);
        if(pending&&(v.action==="receiver"||v.action==="lease"))return result.concat([row("Proposed act",null,"No express standalone prohibition for this label in s 95. Check s 95(1)(b)–(d) if it involves security or process and any separate restraint.")]);
        const allowed=has(v,"court")||(entered&&has(v,"jm"));
        return result.concat([row("Permission screen",allowed,allowed?"Permitted on the input, subject to the scope and terms of consent or permission.":entered?"Requires judicial manager consent or court permission.":"Requires court permission. Judicial manager consent is not the pending-stage route.")]);
      }
    },
    cashflow:{
      group:icr,title:"Cash-flow insolvency calculator",questions:[80],topics:["ICR-T01"],
      match:/cash[ -]?flow insolvency|ability to pay|cannot pay debts|six.month debt|balance sheet insolvency/i,
      keywords:"cash-flow test · debts as they fall due · collectibility · immediate shortfall · Sun Electric",
      plain:"A balance sheet can show positive assets even if money cannot be raised before debts fall due. Compare cash actually available with payment dates.",
      source:"IRDA s 125(1)(e), (2)(c). Sun Electric [2021] SGCA 60. Cash-flow insolvency is a legal assessment of realistic resources and liabilities as they fall due.",
      links:[irda("s 125"),["Sun Electric [2021] SGCA 60","https://www.elitigation.sg/gdviewer/s/2021_SGCA_60"]],
      trap:"Do not use all book assets as available cash or count the same funding twice. The example’s 6- and 12-month buckets are adjustable fact buckets with no universal statutory horizon.",
      fields:[number("cash","Cash available immediately",150000),number("receivables","Realistically collectible receivables within assessed horizon",250000),
        number("other_assets","Other assets at book value",4600000),number("realisable_other","Cash from other assets within assessed horizon",0),
        number("additional_funding","Additional funding within assessed horizon",0),number("immediate_debt","Debts due immediately",700000),
        number("six_month_debt","Additional debts due in earlier bucket",500000),number("twelve_month_debt","Additional debts due in later bucket",300000),
        number("long_term_debt","Other liabilities outside assessed horizon",1500000)],
      calculate(v){
        const a=Object.fromEntries(this.fields.map(f=>[f.name,amount(v,f.name)]));
        const available=a.cash+a.receivables+a.realisable_other+a.additional_funding, due=a.immediate_debt+a.six_month_debt+a.twelve_month_debt;
        const immediately=Math.max(0,a.immediate_debt-a.cash), gap=Math.max(0,due-available);
        return [["Illustrative balance-sheet net assets",money(a.cash+a.receivables+a.other_assets-due-a.long_term_debt)],
          ["Immediate gap (cash only)",money(immediately)],["Resources in assessed horizon",money(available)],["Debts in assessed horizon",money(due)],
          row("Illustrated funding comparison",!gap&&!immediately,money(gap)+" aggregate shortfall. Check exact maturity and receipt dates independently.")];
      }
    },
    demand:{
      group:icr,title:"Corporate and personal statutory demand calculator",questions:[81],topics:["ICR-T01","ICR-T05"],
      match:/statutory demand|bankruptcy demand|21 days|three weeks|15,000|15000/i,
      keywords:"corporate · personal bankruptcy · S$15,000 · valid service · three weeks · set aside",
      plain:"At S$15,000 the two tests diverge. A corporate demand route requires more than S$15,000. For personal bankruptcy, S$15,000 can meet the minimum.",
      source:"IRDA ss 125(2)(a), 311 and 312(a). These are ordinary demand routes. Jurisdiction, valid service, prescribed exceptions and the final court determination are separate.",
      links:[irda("s 125"),irda("ss 311–312","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr311-%2Cpr312-%2Cpr313-")],
      trap:"For a corporate demand check service at the registered office, and payment, security or composition to reasonable satisfaction. A personal set-aside application can affect the presumption.",
      fields:[select("type","Regime","corporate",[["corporate","Corporate winding up"],["personal","Personal bankruptcy"]]),
        number("amount","Qualifying debt then due",15000),select("clock","Timing input","elapsed",[["elapsed","Elapsed days already given"],["dates","Use service and assessment dates"]]),
        {...number("days","Elapsed calendar days since valid service",28),when:v=>v.clock==="elapsed"},
        {...date("served","Date of service","2026-11-10"),when:v=>v.clock==="dates"},{...date("asof","Assessment date","2026-12-08"),when:v=>v.clock==="dates"},
        yes("unpaid","Debt remains unpaid, unsecured and uncompounded as applicable?","yes"),yes("service","Service valid for this regime?","yes"),
        {...yes("challenge","Pending or successful application to set aside?"),when:v=>v.type==="personal"}],
      calculate(v){
        const sum=amount(v,"amount"),corp=v.type==="corporate",limit=1500000;
        const served=v.clock==="dates"?dateValue(v,"served"):null;
        const days=served===null?whole(v,"days",100000):(dateValue(v,"asof")-served)/day;
        assertion(days>=0,"Assessment date must be on or after service.");
        const amountPass=corp?sum>limit:sum>=limit, pass=amountPass&&days>=21&&has(v,"unpaid")&&has(v,"service")&&(corp||!has(v,"challenge"));
        return [row("Debt threshold",amountPass,corp?"Corporate: strictly more than S$15,000.":"Personal: at least S$15,000."),
          row("Elapsed period",days>=21,days+" day(s)"+(served===null?".":". Calendar three-week point: "+iso(served+21*day)+".")),
          row("Ordinary demand screen",pass,pass?"Entered facts support the presumption route. Confirm exact timing and remaining statutory conditions.":"Check debt, expiry, valid service and satisfaction or set-aside facts.")];
      }
    },
    recognition:{
      group:icr,title:"Cross-border COMI, recognition and relief checker",questions:[83,84],topics:["ICR-T11"],
      match:/cross[ -]?border insolvency|\bcomi\b|foreign (?:main|non.main|proceeding)|establishment|articles?\s*(?:19|20|21)|recognition and relief/i,
      keywords:"COMI · establishment · Article 16 presumption · Article 17 · Articles 19, 20, 21 · local proceeding",
      plain:"Main follows the debtor’s centre of main interests. A foreign proceeding elsewhere can be non-main if there is an establishment there. Recognition then determines which relief route to check.",
      source:"IRDA Third Schedule, Articles 2, 6, 16–17, 19–22 and 29–30. Article 20 follows actual main recognition, subject to its limits and coordination.",
      links:[model],trap:"An incorporation address is a rebuttable starting point. Article 19 is court-ordered provisional relief. Article 21 can follow recognition of either type. Relief for non-main proceedings has scope limits.",
      fields:[yes("qualified","Qualifying foreign proceeding and other recognition requirements established?","yes"),
        select("centre","COMI evidence about the proceeding’s State","elsewhere",[["here","Evidence locates COMI in that State"],["elsewhere","Evidence locates COMI elsewhere"],["unknown","No evidence sufficient to displace the registered-office presumption"]]),
        yes("registered","Registered office in the proceeding’s State?"),yes("est","Local establishment in that State?","yes"),
        select("stage","Stage","recognised",[["before","No recognition application"],["pending","Recognition application pending"],["recognised","Court has recognised the proceeding"]]),
        yes("request","Foreign representative requested the relevant relief?","yes"),yes("need","Urgent protection (Art 19) or necessity (Art 21) established?","yes"),
        yes("protect","Affected interests adequately protected?","yes"),yes("local","Singapore insolvency proceeding already active at filing of foreign recognition application?"),
        {...yes("laterLocal","Singapore insolvency proceeding commenced after recognition application was filed?"),when:v=>!has(v,"local")},yes("policy","Singapore public policy objection raised?")],
      exampleInput:v=>({...v,centre:v.comi?"here":"elsewhere"}),
      calculate(v){
        const main=v.centre==="here"||(v.centre==="unknown"&&has(v,"registered")),est=has(v,"est"),established=has(v,"qualified");
        const classified=established&&(main||est),done=v.stage==="recognised",pending=v.stage==="pending",criteria=has(v,"request")&&has(v,"need")&&has(v,"protect");
        const policy=has(v,"policy"),local=has(v,"local"),later=!local&&has(v,"laterLocal");
        return [["COMI",v.centre==="unknown"?"Use registered-office presumption unless rebutted.":main?"COMI in the proceeding’s State on the evidence entered.":"COMI is elsewhere on the evidence entered."],
          ["Classification",!classified?"Recognition not established by the entered facts.":main?"Foreign main proceeding route.":"Foreign non-main proceeding route."],
          ...(policy?[row("Public policy",null,"The court must evaluate the Article 6 issue. This screen does not determine it.")]:[]),
          row("Article 19 · provisional, discretionary",pending&&established&&criteria&&!policy?null:false,pending&&established&&criteria&&!policy?"Court may grant urgent relief pending recognition. It ordinarily ends on determination unless extended under Article 21.":"The entered facts do not establish the ordinary pending-stage relief screen."),
          row("Article 20 · automatic after main recognition",done&&classified&&main&&!local,done&&classified&&main?(local?"Article 20 does not apply under Article 29(a)(ii) where the Singapore proceeding is already taking place at filing.":later?"Ordinary automatic relief follows main recognition. Article 29(b)(ii) requires modification or termination if inconsistent with the later Singapore proceeding.":"Ordinary automatic relief indicated, subject to Article 20 scope, limits and modification."):"Actual main recognition is required."),
          ...((local||later)?[row("Article 29 · coordination",null,local?"Relief under Articles 19 and 21 must be consistent with the existing Singapore proceeding.":"Review relief already granted under Articles 19 and 21 and modify or terminate it if inconsistent with the later Singapore proceeding.")]:[]),
          row("Article 21 · post-recognition, discretionary",done&&classified&&criteria&&!policy?null:false,done&&classified&&criteria&&!policy?(main?"Court may grant appropriate relief.":"Court may grant relief relating to assets or information appropriate to the non-main proceeding."):"Ordinary post-recognition relief conditions not all shown.")];
      }
    },
    connection:{
      group:icr,title:"Foreign company substantial connection checker",questions:[85],topics:["ICR-T11","ICR-T01"],
      match:/foreign company|substantial connection|singapore governing law|s\s*246/i,
      keywords:"s 246(3) · foreign company · Singapore assets · place of business · governing law",
      plain:"Pick out the facts connecting the foreign company to Singapore. The court evaluates the connection and any winding-up ground separately.",
      source:"IRDA s 246(1)(d) and (3). The listed connections are illustrative considerations. The court decides substantial connection.",
      links:[irda("s 246","https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr246-")],
      trap:"A foreign COMI does not rule out a substantial Singapore connection. This is not a score-based test.",
      fields:connectionFlags.map(([key,label])=>yes(key,label,["business","assets","law","jurisdiction"].includes(key)?"yes":"no")),
      calculate(v){
        const selected=connectionFlags.filter(([key])=>has(v,key));
        return [["Indicated statutory factors",selected.length+" identified"],...connectionFlags.map(([key,label])=>[label,has(v,key)?"Indicated":"Not entered"]),
          row("Court assessment",null,selected.length?"Consider the strength of the indicated facts and the separate winding-up ground.":"No listed factors entered. Consider other relevant evidence. No conclusion on jurisdiction.")];
      }
    },
    arrestTutor:{
      group:"Admiralty",title:"Action in rem and sister-ship checker",questions:[82],topics:["ADM-T02","ADM-T03"],
      match:/action in rem|ship arrest|sister ship|offending ship|maritime lien|demise charter|beneficial ownership|s\s*4\(4\)/i,
      keywords:"HCAJA s 4 · in personam · time of accrual · all shares · demise charter · maritime lien",
      plain:"First identify the claim and potential gateway. For an ordinary s 4(4) claim, identify the liable person and check the vessel relationship at accrual and when the action is brought.",
      source:"High Court (Admiralty Jurisdiction) Act ss 3 and 4, including the wage limitation in s 4(6). Separate procedural appointment, filing, disclosure and arrest checks apply.",
      links:[hc],trap:"For a sister ship, the relevant person must beneficially own all shares at action. A demise charter works only as an alternative for the offending ship. A lien follows the relevant property.",
      fields:[select("claim","Nature of claim","supplies",[["direct","s 3(1)(a), (b), (c) or (r) against the property in question"],["damage","Damage, employment, hire or other established s 3(1)(d)–(q) claim"],["supplies","Supplies or repairs under s 3(1)(l) or (m)"],["wages","Crew or master claim wholly or partly for wages under s 3(1)(n)"],["nonWageCrew","Master or crew claim without wage element"],["unknown","Unclear or outside an established s 3(1) claim"]]),
        yes("linked","Claim connected to offending ship / direct claim concerns selected property?","yes"),
        yes("liable","Relevant person would be liable in personam?","yes"),
        select("historic","Relationship with offending ship when cause of action arose","charterer",[["owner","Owner"],["charterer","Charterer"],["control","In possession or control"],["none","None / not established"]]),
        select("vessel","Selected vessel","sister",[["offending","Offending ship / property in question"],["sister","Another vessel (sister ship)"]]),
        yes("owner","Relevant person beneficially owns all selected ship shares at action?","yes"),yes("demise","Relevant person is demise charterer of the selected ship at action?"),
        yes("lien","Qualifying maritime lien or charge for this claim on this selected vessel?")],
      exampleInput:v=>({claim:v.claim?"damage":"unknown",linked:v.claim,liable:v.liable,historic:v.historic?"charterer":"none",vessel:v.vessel,owner:v.status==="owner",demise:v.status==="demise"}),
      calculate(v){
        const direct=v.claim==="direct", ordinary=["damage","supplies","wages"].includes(v.claim), target=v.vessel==="offending";
        const connection=has(v,"linked"),liable=has(v,"liable"), historic=["owner","charterer","control"].includes(v.historic);
        const current=has(v,"owner")||(target&&has(v,"demise"));
        const lien=has(v,"lien")&&v.claim!=="nonWageCrew"&&v.claim!=="unknown";
        const pass=direct?target&&connection:ordinary&&connection&&liable&&historic&&current;
        const route=lien?"s 4(3) against property subject to the lien or charge":direct?"s 4(2) against the property in question":ordinary?target?"s 4(4)(c) · offending ship":"s 4(4)(d) · another ship":"No listed route established";
        return [["Applicable route",route],...(ordinary?[row("Claim connected with offending ship",connection,"Check the particular s 3 claim limb and facts."),
          row("In personam liability and relationship at accrual",liable&&historic,"At accrual the liable person must be owner, charterer, possessor or controller."),
          row("Relationship when action is brought",current,target?"Beneficial owner of all shares or demise charterer.":"Beneficial owner of all shares only.")]:[]),
          row("Jurisdiction screen",lien||pass,lien||pass?"The indicated gateway is supported by the stated assumptions.":v.claim==="nonWageCrew"?"s 4(6) requires a claim wholly or partly for wages.":"Check the missing claim, lien or relevant-person elements."),
          ["Arrest procedure","A jurisdictional gateway does not confirm satisfaction of the procedure for arrest."]];
      }
    }
  });
})();
