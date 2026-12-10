/* Paper 2 practice examples and calculators. No network access is needed to run them. */
(() => {
  "use strict";

  function build(api) {
    const { amountField, dateField, choice, prompt, yesNo, amount, whole, pct, percent, money, date, plusDays, list, spec } = api;
    const ip = "Intellectual Property", competition = "Competition Law", taxation = "Taxation";
    const iposMark = "https://www.ipos.gov.sg/about-ip/trade-marks/managing-trade-marks/managing-trade-marks-overview/";
    const marksAct = "https://sso.agc.gov.sg/Act/TMA1998?ProvIds=pr15-,pr18-,pr22-";
    const patentAct = "https://sso.agc.gov.sg/Act/PA1994?ProvIds=pr36-";
    const cccs = "https://www.ccs.gov.sg/get-in-touch/for-businesses/notify-a-merger/merger-assessment-process/";
    const irasGST = "https://www.iras.gov.sg/taxes/goods-services-tax-%28gst%29/basics-of-gst/current-gst-rates";
    const irasCIT = "https://www.iras.gov.sg/taxes/corporate-income-tax/basics-of-corporate-income-tax/corporate-income-tax-rate-rebates-and-tax-exemption-schemes";
    const withTutor = (tool, { facts, method, memory, question, options, key, links = tool.links || [] }) => ({
      ...tool, paperTwo: true, tutor: { facts, method, memory, question, options, key }, links: []
    });

    function anniversary(timestamp, years) {
      const d = new Date(timestamp);
      const m = d.getUTCMonth(), day = d.getUTCDate();
      const target = d.getUTCFullYear() + years;
      d.setUTCDate(1);
      d.setUTCFullYear(target);
      d.setUTCMonth(m + 1, 0);
      const last = d.getUTCDate();
      d.setUTCDate(Math.min(day, last));
      return +d;
    }

    function markRenewal(v) {
      const filed = date(v.filed, "application filing date"), done = date(v.complete, "completion of registration");
      const asOf = date(v.asOf, "date to review"), renewals = whole(v,"renewed");
      if (done < filed || asOf < done || renewals > 25 || new Date(filed).getUTCFullYear() + 10 * (renewals + 1) > 9999) {
        throw new Error("Check filing, registration and review dates, and the renewal count.");
      }
      const laterCycle = anniversary(filed, 10 * (renewals+1)), firstNonUse = anniversary(done,5);
      const suggestion = asOf <= firstNonUse ? "The first five-year window has not yet fully elapsed." :
        v.used === "yes" ? "The first-window ground is not shown on the facts entered. Check later non-use periods separately." :
        v.used === "no" ? "A possible initial non-use ground. Check proper reasons for non-use and relevant goods or services." :
        "You need evidence of genuine use. The passage of time alone does not settle revocation.";
      return [["Ordinary term anniversary",plusDays(laterCycle,0)+" (filing date plus "+10*(renewals+1)+" years)."],
        ["Initial non-use period",plusDays(done,1)+" to "+plusDays(firstNonUse,0)+" inclusive."],
        ["Earliest application under s 22(1)(a)",plusDays(firstNonUse,1)+" — subject to genuine use, proper reasons for non-use and resumption rules."],
        ["Subsequent non-use","Section 22(1)(b): a separate uninterrupted five-year suspension; do not automatically use the completion date."],
        ["Non-use screen",suggestion],
        ["Renewal check",asOf >= laterCycle?"The review date is on or after the calculated anniversary. Check the register and renewal or restoration status.":"The review date is before the calculated anniversary. Verify the actual register entry."]];
    }

    function patentTerm(v) {
      const filed = date(v.filed,"patent filing date"), earliest = v.priority ? date(v.priority,"priority date") : null;
      const asOf = v.asOf ? date(v.asOf,"date to review") : null;
      if (asOf !== null && asOf < filed || earliest !== null && earliest > filed || new Date(filed).getUTCFullYear() > 9979) {
        throw new Error("Check the dates. A claimed earlier priority date cannot be after filing.");
      }
      const term = anniversary(filed,20);
      return [["Ordinary 20-year anniversary",plusDays(term,0)],
        ["Working",plusDays(filed,0)+" (filing) + 20 years"+(earliest===null?".":". Earlier priority date entered: "+plusDays(earliest,0)+".")],
        ["At the review date",asOf===null?"Not entered; ordinary anniversary calculated above.":asOf>=term?"At or beyond the ordinary 20-year anniversary. Verify the actual patent record and any extension.":
          "Before the ordinary anniversary. Check grant, maintenance and any other facts affecting enforceability."]];
    }

    function calendarMonths(t,n){
      const d=new Date(t), day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
      d.setUTCDate(Math.min(day,last));return +d;
    }
    function claimsDeadline(v){
      const f=date(v.filed,"filing date"), p=v.priority?date(v.priority,"priority date"):null;
      if(p!==null&&p>f)throw Error("Priority cannot follow filing.");
      const a=calendarMonths(p===null?f:p,12), b=calendarMonths(f,2);
      return [["Claims filing deadline",plusDays(p===null?a:Math.max(a,b),0)],["12-month date",plusDays(a,0)],["Two months after filing",p===null?"Not applicable without declared priority.":plusDays(b,0)],["Rule",p===null?"Twelve months from filing.":"Later of twelve months from declared priority and two months from filing."],["Warning","Failure to file claims in time may result in abandonment. Check applicable procedural adjustments."]];
    }
    function markTermOnly(v){
      const filed=date(v.filed,"application filing date"), renewals=whole(v,"renewed");
      if(renewals<0||new Date(filed).getUTCFullYear()+10*(renewals+1)>9999)throw Error("Check the renewal count.");
      return [["Ordinary expiry anniversary",plusDays(anniversary(filed,10*(renewals+1)),0)],["Working",plusDays(filed,0)+" + "+10*(renewals+1)+" years"],["Remember","Use filing date, not registration completion. Verify actual renewal and register status."]];
    }
    function markNonUseOnly(v){
      const start=date(v.start,"relevant starting date"), end=anniversary(start,5);
      return [["Ground",v.basis==="initial"?"Section 22(1)(a): following completion of registration":"Section 22(1)(b): uninterrupted suspension of genuine use"],["Five-year anniversary",plusDays(end,0)],["Earliest application — course date convention",plusDays(end,1)],["Qualifications","Check genuine use, proper reasons, resumption and partial revocation for particular goods/services. For subsequent non-use, establish exactly when suspension began."]];
    }
    function concentration(v) {
      const a = pct(v,"first"), b = pct(v,"second");
      if (!a || !b) throw new Error("Enter a positive market share for each merging supplier.");
      const other = String(v.others || "").trim() ? list(v.others,"other supplier shares").map(value=>pct({value},"value")) : [];
      const all = [a,b,...other];
      if (all.reduce((sum,n)=>sum+n,0)!==10000) throw new Error("The merging firms and remaining suppliers must total 100%.");
      const fringe = v.fringe==="yes" && other.length>0;
      const named = fringe ? other.slice(0,-1) : other;
      const combined = a+b, before = all.reduce((sum,n)=>sum+n*n,0)/10000, increase = 2*a*b/10000;
      const after=[combined,...named].sort((x,y)=>y-x);
      const topThree=after.slice(0,3).reduce((sum,n)=>sum+n,0);
      const crUnknown = fringe && after.length<3 && topThree<7000;
      const met = combined>=4000||(combined>=2000&&topThree>=7000);
      const rows=[["Combined market share",percent(combined)],
        ["Top three after the merger",percent(topThree)+(fringe?" (the last entry, "+percent(other[other.length-1])+", is several small firms added together, so it is left out of CR3"+(after.length<3?"; CR3 is at least this figure":"")+")":"")]];
      if(!fringe)rows.push(["HHI before / after (not in SILE materials)",before.toFixed(2)+" → "+(before+increase).toFixed(2)+". Arithmetic only: the SILE materials use the 40% and 20%/CR3 70% indicators, not an HHI threshold."],
        ["Change in HHI (not in SILE materials)",increase.toFixed(2)+" points. Working: 2 × "+(a/100).toFixed(2)+" × "+(b/100).toFixed(2)+"."]);
      else rows.push(["HHI","Not calculated: an aggregate of several firms cannot be squared as if it were one firm. HHI is not a SILE test in any event."]);
      rows.push(["CCS indicative market-share screen",combined>=4000?"Indicator met: combined share is 40% or more. CCS is more likely to examine the merger closely.":
          combined>=2000?(topThree>=7000?"Indicator met: combined share is 20% to under 40% and the three largest firms after the merger hold 70% or more (CR3).":
          crUnknown?"Cannot tell from these figures: combined share is 20% to under 40%, and CR3 depends on the largest firm inside the aggregated 'others'.":
          "Indicator not met: combined share is 20% to under 40%, but CR3 after the merger is below 70%."):
          "Indicator not met: combined share is below 20%.",met||crUnknown?"check":"pass"],
        ["Limits of the screen","The thresholds are indicative only and do not create a presumption of a substantial lessening of competition (SLC) under s 54. Falling below them is not a safe harbour: an SLC can still be found (L4 transcript 00:03:48–00:04:22; Contact Session 1 00:45:54–00:46:09). Notification in Singapore is voluntary."],
        ["Filing and timing","Voluntary does not mean optional, and self-assessment is mandatory (L4 slides 15–16; Contact Session 2 00:06:09–00:06:16). There is no suspensory effect: CCS approval is not needed before completion, but notifying before completion is strongly encouraged (slide 17). An unnotified merger risks investigation with no limitation period, an order to unwind, and higher penalties if thresholds are crossed but not notified (slides 16–17; Grab/Uber, slides 18 and 29)."],
        ["What the numbers tell you","They describe concentration in the market you entered. Check market definition, closest alternatives, entry, expansion and buyer power before reaching a legal conclusion."]);
      return rows;
    }

    function mergerEffects(v) {
      const horizontal = ["horizontal","both"].includes(v.route), vertical = ["vertical","both"].includes(v.route);
      const rows=[];
      if (v.route==="both") rows.push(["Type of merger","Both horizontal and vertical: the firms compete in one market and one supplies the other in another. Test each theory of harm; more than one can apply (L4 slides 7 and 10)."]);
      if (horizontal) {
        const close=v.close||"unknown", capacity=v.capacity||"unknown";
        const independent = close==="yes" && capacity==="no";
        rows.push(["Issue to examine",independent?"Horizontal unilateral effects are a strong starting point.":"Check each horizontal theory against the facts."],
          ["Unilateral (non-coordinated) effects",close==="unknown"||capacity==="unknown"?"Find out where customers switch and whether rivals could expand.":independent?
            "The merger removes close rivalry and remaining suppliers cannot readily replace the lost constraint: lost sales are likely to be recaptured by the merged entity (L4 slide 11).":"The stated facts do not by themselves establish that the merged firm could worsen its offer."],
          ["Coordinated effects",v.coordination==="yes"?"Also examine whether the merger makes coordination easier or more stable. Factors: concentration, homogeneous products, buyer power, entry barriers, stable demand and costs (L4 slide 12).":"Look for a separate factual basis for easier or more stable coordination (L4 slide 12)."]);
      }
      if (vertical) {
        rows.push([v.route==="both"?"Vertical issue":"Issue to examine","Foreclosure is a starting question for the vertical link."],
          ["Working","Identify the upstream input or customer access at risk. Ask whether the merged firm can restrict access, has the incentive to do so, and what effect would follow. Example: a car maker buys a tyre maker and rival car makers can no longer obtain tyres (L4 slide 7; transcript 00:08:59–00:09:37)."+
            (v.access==="yes"?" On your facts rivals depend on the merged firm, so foreclosure needs close examination.":v.access==="no"?" On your facts rivals have alternatives, which weakens a foreclosure theory.":"")]);
      }
      if (v.route==="conglomerate") {
        rows.push(["Issue to examine","Conglomerate (portfolio) effects."],
          ["Working","The firms operate in different product markets. Where the products share enough characteristics to be a discrete group, customers may prefer to buy the whole portfolio from the merged entity to cut transaction costs. Competition may be substantially lessened if rivals with only one or a few brands cannot constrain it (L4 slide 7; transcript 00:09:41–00:10:19: jet engines and avionics)."+
            (v.portfolio==="yes"?" Your facts show portfolio buying and narrower rivals, so this theory needs close examination.":v.portfolio==="no"?" Your facts do not show portfolio buying, so this theory is weak.":"")]);
      }
      if (v.route==="unknown"||!v.route) {
        return [["Issue to examine","More facts are needed."],["Working","Find the firms’ activities and where they compete or supply one another. Horizontal: same market and level. Vertical: different but complementary levels. Conglomerate: different product markets (L4 slide 7)."],
          ["Next check","Choose the theory once you can explain the relationship."]];
      }
      rows.push(["Next check",horizontal?"Consider entry, buyer power and any properly supported countervailing factors.":"Check market power, alternative suppliers or customers, and whether the effect could substantially lessen competition.",],
        ["Then","Compare with the counterfactual (competition without the merger) and weigh any net economic efficiencies, which need detailed and verifiable evidence (L4 slides 9 and 13)."]);
      return rows;
    }

    function compSection34(v) {
      if(v.form==="single")return [["Result","Section 34 needs two or more independent undertakings. A single economic unit cannot agree with itself, e.g. a parent and its wholly owned subsidiaries (L2 transcript 00:04:55–00:05:10).","pass"],
        ["Instead","If the group is dominant, its unilateral conduct is tested under s 47."]];
      const rel=v.relation||"horizontal";
      if(rel==="vertical")return [["Step 1 — relationship","Pure vertical: the parties operate at different levels of the same production or distribution chain (e.g. manufacturer and distributor, distributor and retailer)."],
        ["Vertical agreements exclusion","Consider the vertical agreements exclusion first: s 34 does not apply to a pure vertical agreement, whatever its content. The exclusion is narrow — only a pure vertical agreement qualifies — and the nature of the agreement, not the relationship, decides it (L2 slide 11; transcript 00:09:11–00:10:25).","pass"],
        ["Check","Make sure the vertical link is not being used to coordinate competitors (hub and spoke), and that the parties do not also compete. If either applies, choose that relationship instead."],
        ["Other prohibitions","Vertical restraints imposed by a dominant undertaking can still be an abuse under s 47 (L3 slide 9)."],
        ["Likely outcome","Infringement depends on the effects and exclusion analysis: a pure vertical agreement falls outside s 34. There is no by-object presumption to apply."]];
      const coord={yes:"Present. An agreement need not be written or legally enforceable; an oral, informal or gentlemen's agreement or a meeting of minds is enough (L2 slide 7; transcript 00:03:03–00:04:01).",
        concerted:"Present if all three elements are shown: (1) direct or indirect contact that reduces uncertainty, (2) subsequent conduct on the market, and (3) a causal link between them ([2025] SGCAB 1; Contact Session 1 slide 5).",
        oneway:"One-way contact can be enough. Even one-way provision of information, or mere receipt without any reciprocal exchange, raises a presumption that the recipient's future market conduct is not independent (Batam ferries, L2 slide 13). Unilateral disclosure is a captured type (L2 slide 7).",
        parallel:"Establish the agreement or concerted practice first. Parallel pricing alone, such as matching prices that are visible to everyone, is not a cartel without contact (Contact Session 1 transcript 00:16:12–00:17:30).",
        unknown:"Establish the agreement or concerted practice first."}[v.form]||"Establish the agreement or concerted practice first.";
      const rows=[["Coordination",coord]];
      rows.push(["Vertical agreements exclusion",rel==="hub"?"Hub and spoke: vertical links do not prevent a finding of a horizontal agreement or concerted practice. A non-horizontal agreement is not automatically an excluded vertical agreement (L2 slide 11).":
        rel==="diagonal"?"Diagonal agreement (neither competitors nor a pure vertical chain, e.g. a car showroom and a motor insurer): it does not benefit from the exclusion. A non-horizontal agreement is not automatically an excluded vertical agreement (L2 slide 11; transcript 00:11:04–00:12:13).":
        "Not available between competitors."]);
      let object=["price","bid","share","output"].includes(v.type), objectText;
      if(v.type==="info"){
        const n=v.infoNature||"";
        object=n==="future"||n==="current";
        objectText=n==="future"?"By object: presumed to always have an appreciable adverse effect on competition. Information exchanges on individual future prices, output or production are hard-core (L2 slide 7), and sharing particularly sensitive information is in the presumed-appreciable list (L2 slide 8).":
          n==="current"?"By object: presumed to always have an appreciable adverse effect on competition. Sharing particularly sensitive information (price, cost, capacity, proprietary data, commercial plans) is in the presumed-appreciable list (L2 slide 8).":
          ["historic","aggregated","public"].includes(n)?"Needs an assessment of effects. Publicly available or non-commercially sensitive information (non-strategic, sufficiently historic, sufficiently aggregated) is generally exchangeable. An exchange is harmful only where it reduces or removes uncertainty in competition (L2 slides 9–10).":
          "Depends on the information. Exchanges of individual future prices or output can be by object; other exchanges need an assessment of effects. Particularly sensitive information (price, cost, capacity, proprietary data, commercial plans) is presumed appreciable (L2 slide 8). Public, sufficiently historic or sufficiently aggregated information is generally exchangeable (L2 slide 9).";
      } else objectText=object?"By object: presumed to always have an appreciable adverse effect on competition, regardless of the parties’ intent (L2 slide 8). No proof of market effects is needed."+(v.type==="price"?" Price-fixing includes components of price (e.g. surcharges, promotions) and minimum or maximum prices.":""):
        "Needs an assessment of effects: is there an appreciable adverse effect on competition? Risk areas include information sharing, standardisation and conduct in industry associations (L2 slide 7).";
      rows.push(["Object or effect",objectText]);
      const part=v.participation||"";
      if(part)rows.push(["This undertaking's participation",{took:"It took part. Attending and going along, even without speaking, is participation.",
        silent:"Staying silent, leaving quietly (e.g. 'going to the toilet') or later undercutting the agreed price does not end liability. Only public distancing does: openly objecting at the time that the discussion is illegal, and having it recorded that you leave and are no part of it (Contact Session 1 transcript 01:03:02–01:06:29, 01:10:19–01:11:09).",
        distanced:"Public distancing: it openly objected at the time and had its departure recorded. This can take it out of the infringement (Contact Session 1 transcript 01:05:08–01:06:24, 01:10:19–01:11:09). Keep evidence of it.",
        absent:"No participation shown: it did not attend or receive anything. Establish its own contact or receipt before treating it as a party."}[part]]);
      rows.push(["Net economic benefit",v.neb==="yes"?"Check the net economic benefit exclusion (Third Schedule para 9). It is hard to prove; the SIA/ANA cooperation was cleared with commitments (L2 slides 15–16; transcript 00:16:08–00:21:54).":"No exclusion identified on these facts."]);
      const established=["yes","concerted","oneway"].includes(v.form);
      const out=part==="distanced"||part==="absent";
      const likely=established&&!out&&object&&v.neb!=="yes";
      rows.push(["Likely outcome",!established?"Not established yet. Parallel conduct alone is not enough: a concerted practice needs (1) direct or indirect contact reducing uncertainty, (2) subsequent market conduct, and (3) a causal link between them ([2025] SGCAB 1, Contact Session 1 slide 5).":
        out?"Not shown for this undertaking on these facts. Others who took part may still infringe.":
        likely?"Likely infringement of s 34."+(v.form==="oneway"?" The presumption from receipt applies unless the recipient rebuts it, for example by publicly distancing itself.":""):"Infringement depends on the effects and exclusion analysis.",likely?"check":"pass"]);
      return rows;
    }

    function gstPrice(v) {
      const grossOrNet = amount(v,"price"), input = amount(v,"input");
      const isInclusive = v.basis==="gross";
      const taxable = isInclusive ? Math.round(grossOrNet*100/109) : grossOrNet;
      const output = isInclusive ? grossOrNet-taxable : Math.round(taxable*9/100);
      return [["GST on the sale",money(output)],["Price before / after GST",money(taxable)+" → "+money(taxable+output)],
        ["Working",money(grossOrNet)+(isInclusive?" × 9/109 to extract GST.":" × 9% to add GST.")],
        ["Net GST for the entered figures",money(output)+" − "+money(input)+" = "+money(output-input)+"."]];
    }

    function corporateTax(v) {
      const income = amount(v,"income");
      const band1 = Math.min(income,1000000), band2 = Math.min(Math.max(0,income-1000000),19000000);
      const exemption = (band1*0.75)+(band2*0.50), chargeable = income-exemption;
      return [["Illustrative tax before rebates and credits",money(Math.round(chargeable*0.17))],
        ["First band",money(band1)+" × 75% exempt = "+money(Math.round(band1*0.75))],
        ["Second band",money(band2)+" × 50% exempt = "+money(Math.round(band2*0.50))],
        ["Income after partial exemption",money(income)+" − "+money(Math.round(exemption))+" ≈ "+money(Math.round(chargeable))],
        ["Apply rate","17% to the amount left. Figures are displayed to cents."]];
    }

    const newTools = {
      patentPriorityDeadline:spec(ip,"Patent priority — 12-month deadline",/patent priority|priority date|priority deadline|priority period|first filing|paris convention|earlier application/i,"Enter the earlier qualifying filing date.",[dateField("first","Earlier qualifying filing date","2026-02-01"),dateField("later","Subsequent filing date (optional)","2027-01-31",true)],v=>{
        const first=date(v.first,"earlier filing"),end=calendarMonths(first,12),later=v.later?date(v.later,"subsequent filing"):null;
        if(later!==null&&later<first)throw Error("Subsequent filing cannot precede earlier filing.");
        return [["Ordinary priority deadline",plusDays(end,0)],["Working",plusDays(first,0)+" + 12 calendar months"],["Timing",later===null?"No subsequent date entered.":later<=end?"Within ordinary period.":"Outside ordinary period; check applicable restoration or procedural adjustments."],["Qualification","Timing alone does not establish entitlement to priority; check qualifying application, applicant and subject matter."]];
      },"Distinguish priority deadline, claims filing deadline and patent term.","Patents Act s 17; applicable Patents Rules and Paris Convention priority framework."),
      markTermOnly:spec(ip,"Trade mark expiry — filing date only",/trade.?mark.*(?:expiry|duration|renewal)|registration certificate|ten.year term/i,"Use the filing date and completed renewals when the question asks only for expiry.",[dateField("filed","Application filed","2025-01-03"),amountField("renewed","Completed ten-year renewals","0")],markTermOnly,"Do not count from the registration certificate.","Trade Marks Act ss 15(2), 18(1); TM slides p48."),
      markNonUseOnly:spec(ip,"Trade mark non-use — initial or subsequent",/non.use|genuine use|revocation date|use stopped|suspended use/i,"Choose the ground and enter only its relevant starting date.",[choice("basis","Ground","initial",[["initial","Initial non-use after completion"],["later","Subsequent suspension of genuine use"]]),dateField("start","Registration completion / suspension date","2019-08-09")],markNonUseOnly,"The day-after-anniversary result follows the course convention. Check the precise period and statutory exceptions.","Trade Marks Act s 22; IP-R15 and IP-R16; private package IP-TMNONUSE."),
      patentClaimsDeadline:spec(ip,"Patent claims filing deadline",/claims deadline|filing without claims|provisional application|12 months.*priority|two months.*filing/i,"Calculate the deadline to supply claims after obtaining a filing date without them.",[dateField("filed","Filing date","2026-01-15"),dateField("priority","Declared priority date (optional)","2025-03-15",true)],claimsDeadline,"Do not confuse the claims filing deadline with patent duration, infringement or the priority claiming period.","Patents Act s 26(12)(a); Patents Rules and IPOS filing guidance."),
      markDates:withTutor(spec(ip,"Trade mark renewal and non-use dates",/\b(?:trade[ -]?mark (?:renewal|duration|expiry|non[ -]?use)|mark registration|initial non[ -]?use|non[ -]?use)\b/i,
        "A registered mark has two different clocks. The ordinary ten-year term is counted from filing. The first five-year non-use period begins after actual completion of registration.",
        [dateField("filed","Application filed","2020-06-15"),dateField("complete","Registration procedure completed","2021-02-10"),
         dateField("asOf","Date to review","2026-04-01"),amountField("renewed","Completed ten-year renewals","0"),
         yesNo("used","Any genuine use in Singapore during the first five-year period?","no")],markRenewal,
        "Keep term and revocation separate. This checks the initial post-registration period and gives calendar anniversaries. Check actual register dates, goods or services, proper reasons, later non-use and any genuine resumption.",
        "Trade Marks Act 1998, sections 15, 18 and 22. IPOS Managing Trade Marks."),{
          facts:"The application was filed on 15 June 2020 and registration completed on 10 February 2021. Assume no renewal and no genuine use.",
          method:["Start the ordinary ten-year term at filing.","Start the initial five-year non-use period at completion of registration.","Check evidence before concluding that revocation is available."],
          memory:"Filing starts the term. Completed registration starts the initial non-use clock.",
          question:"Which date starts the first five-year non-use period here?",
          options:[["15 June 2020","This is filing, which is relevant to the ordinary duration."],
                   ["10 February 2021","Correct. The initial period runs following completion of the registration procedure."],
                   ["The tenth anniversary of filing","That is the ordinary term anniversary, not the initial non-use start."]],key:1,
          links:[["IPOS trade mark duration and renewal",iposMark],["Trade Marks Act",marksAct]]
        }),
      patentDates:withTutor(spec(ip,"Patent term: filing versus priority",/\b(?:patent term|patent expiry|patent duration|patent renewal|patent filing|patent priority)\b/i,
        "An earlier priority date can matter when comparing the invention with earlier material. The ordinary patent-term calculation starts at filing. Grant and keeping the patent in force are separate checks.",
        [dateField("filed","Patent application filed","2020-05-20"),dateField("priority","Earlier priority claimed (optional)","2019-06-01",true),
         dateField("asOf","Date to review (optional)","2040-06-01",true)],patentTerm,
        "The result is the ordinary calendar anniversary, subject to special filings, extensions, renewal and actual register status. A date before the anniversary does not show that a patent is enforceable.",
        "Patents Act 1994, section 36, ordinary term of a patent."),{
          facts:"A Singapore patent application was filed on 20 May 2020 and claims priority from 1 June 2019.",
          method:["Identify the filing date used for the patent term.","Add twenty years for the ordinary anniversary.","Verify grant, renewal and any term adjustment on the register."],
          memory:"Priority can matter for prior art. Filing anchors the ordinary term.",
          question:"Which is the ordinary 20-year anniversary on these dates?",
          options:[["1 June 2039","That adds twenty years to the priority date."],
                   ["20 May 2040","Correct. Add twenty years to 20 May 2020."],
                   ["Twenty years from the grant date","Grant status matters, but grant is not the starting date for this calculation."]],key:1,
          links:[["Patents Act, section 36",patentAct],["IPOS patent duration and renewal","https://www.ipos.gov.sg/about-ip/patents/managing-patents/renew-restore-patents/"]]
        }),
      mergerShares:withTutor(spec(competition,"Merger market shares and concentration",/\b(?:merger concentration|market shares|merger shares|\bhhi\b|combined share|\bcr3\b)\b/i,
        "Add the merging firms’ shares. Then see how the combined firm changes concentration in the market you defined. Concentration is a starting clue. A competition assessment also looks at how rivals, customers and entry constrain the combined firm.",
        [amountField("first","First merging firm’s market share (%)","28"),amountField("second","Second merging firm’s market share (%)","22"),
         {...prompt("others","Remaining firms’ market shares (%, separate with semicolons)","25; 15; 10"), optional:true},
         {...choice("fringe","Is the last 'remaining' figure several small firms added together (e.g. 'others 20%')?","",[["no","No — each figure is one firm"],["yes","Yes — the last figure is an aggregate of several firms"]]),optional:true}],concentration,
        "Singapore’s regime is voluntary, but self-assessment is mandatory and voluntary does not mean optional: an anticompetitive merger can still be investigated and unwound (Lecture 4 slides 15–16). Singapore uses the CCS market-share indicators (40%, or 20% or more with CR3 of 70% or more). They neither clear nor condemn a transaction. HHI is not in the SILE materials. An aggregated 'others' figure is not one firm, so do not count it as one of the three largest. Check the relevant product and geographic market before using the shares.",
        "SILE Competition Law Lecture 4 slide 5 and transcript 00:03:24–00:04:22, 00:10:58–00:12:33 (indicative thresholds: 40%, or 20% or more with CR3 of 70% or more; indicative only, no presumption, SLC possible below them); slides 14–17 (voluntary regime, mandatory self-assessment, risk of unwinding and higher penalties, no suspensory effect); slides 18 and 29 (Grab/Uber); Contact Session 2 transcript 00:05:48–00:06:42, 00:16:04–00:16:34 (call-ins, no limitation period). HHI arithmetic is shown for reference only and is not in the SILE materials."),{
          facts:"Two suppliers with 28% and 22% merge. The other suppliers have 25%, 15% and 10%.",
          method:["Check that all entered shares add up to 100%.","Add the two merging shares and compare the result with the 40% indicator; if it is 20% or more but under 40%, also check CR3 against 70%.","Treat the indicators as a screen only. Then ask what real constraints remain, and whether to notify given mandatory self-assessment."],
          memory:"40%, or 20%+ with CR3 70%+: indicative, not a presumption and not a safe harbour.",
          question:"The merged firm will hold 50%. What follows?",
          options:[["The indicative threshold is met, so CCS is more likely to look closely, but an SLC still has to be shown","Correct. 28 + 22 = 50%, which is 40% or more. The thresholds are indicative only (L4 slide 5; transcript 00:03:48–00:04:22)."],
                   ["The merger is presumed to substantially lessen competition","The thresholds do not create a presumption of an SLC."],
                   ["Nothing to consider, because notification is voluntary","Voluntary does not mean optional; self-assessment is mandatory and an unnotified merger can be investigated and unwound (L4 slides 15–16)."]],key:0,
          links:[["CCCS merger assessment process",cccs]]
        }),
      mergerTheory:withTutor(spec(competition,"Merger effects: unilateral, coordinated or foreclosure",/\b(?:merger effects|unilateral effects|coordinated effects|foreclosure|horizontal merger|vertical merger|closest rivals|theor(?:y|ies) of harm)\b/i,
        "Imagine what could change after the merger. Could the combined business worsen its offer on its own? Could the remaining firms coordinate more easily? Could a vertical merger make access to something rivals need harder?",
        [choice("route","Relationship between the firms","horizontal",[["horizontal","They compete with each other (horizontal)"],["vertical","One supplies an input or route to market for the other (vertical)"],["both","Both: they compete AND one supplies the other"],["conglomerate","Different product markets, e.g. a portfolio of related products (conglomerate)"],["unknown","Relationship unclear"]]),
         {...yesNo("close","Are they close alternatives for customers?"),when:v=>["horizontal","both"].includes(v.route)},
         {...yesNo("capacity","Can remaining firms readily expand?","no"),when:v=>["horizontal","both"].includes(v.route)},
         {...yesNo("coordination","Is there evidence that coordination could become easier or more stable?","unknown"),when:v=>["horizontal","both"].includes(v.route)},
         {...yesNo("access","Do rivals depend on the merged firm for an input or for access to customers?","unknown"),optional:true,when:v=>["vertical","both"].includes(v.route)},
         {...yesNo("portfolio","Do customers buy the products as a group, while rivals offer only one or a few brands?","unknown"),optional:true,when:v=>v.route==="conglomerate"}],mergerEffects,
        "Several theories can be relevant, and a merger can be horizontal and vertical at the same time. This tool helps identify questions to investigate. It does not conclude that competition is substantially lessened.",
        "SILE Competition Law Lecture 4 slides 7 and 9–13 (types of merger: horizontal, vertical, conglomerate; counterfactual; theories of harm: foreclosure, coordinated and non-coordinated effects; net economic efficiencies) and transcript 00:08:27–00:10:19; Competition Act 2004, s 54."),{
          facts:"Two suppliers compete closely for the same customers. Other suppliers cannot expand quickly after the merger.",
          method:["Identify how the firms interact.","Find the competitive constraint that changes.","Ask whether the harm requires the merged firm acting alone, other firms coordinating, or rivals losing access."],
          memory:"Alone, together, or denied access.",
          question:"What is the strongest starting theory on the worked facts?",
          options:[["Unilateral effects","Correct. The combined firm loses a close competitive constraint."],
                   ["Foreclosure only","The worked facts do not identify an upstream input or route to market being cut off."],
                   ["Coordination necessarily follows","Loss of rivalry is not itself proof that coordination becomes easier."]],key:0,
          links:[["CCCS merger assessment process",cccs]]
        }),
      compPenalty:withTutor(spec(competition,"Financial penalty — CCCS six-step calculation",/\b(?:financial penalt(?:y|ies)|six.step|6.step|base penalty|starting percentage|penalty calculation|section 69|statutory maximum)\b/i,
        "The penalty starts from the infringer’s Singapore turnover in the affected market in its last business year: the financial year before the year in which the infringement ended. Multiply by the seriousness percentage, then by duration, then adjust for aggravating or mitigating factors and deterrence. Cap it at the statutory maximum, and only then apply leniency or fast-track discounts.",
        [amountField("relevant","Step 1: relevant Singapore turnover in the affected market, last business year (S$)","70000000"),
         amountField("start","Step 1: starting percentage for seriousness (%)","12"),
         amountField("years","Step 2: duration, whole years","2"),amountField("months","Step 2: duration, extra months","6"),
         amountField("aggravate","Step 3: aggravating increase (%)","0"),amountField("mitigate","Step 3: mitigating reduction (%)","5"),
         amountField("other","Step 4: other adjustment such as deterrence (%, 0 if none)","0"),
         amountField("capBase","Step 5: Singapore turnover in the business year before the CCCS decision date (S$)","80000000"),
         amountField("lenient","Step 6: leniency or fast-track reduction (%)","0")],
        v=>{const t=amount(v,"relevant")/100, s=pct(v,"start")/10000, y=whole(v,"years"), mo=whole(v,"months");
          if(mo>11)throw new Error("Enter 0 to 11 extra months.");
          const dur=y+mo/12; if(!dur)throw new Error("Enter the duration of the infringement.");
          const ag=pct(v,"aggravate")/10000, mi=pct(v,"mitigate")/10000, ot=pct(v,"other")/10000, le=pct(v,"lenient")/10000, capT=amount(v,"capBase")/100;
          const f=n=>"S$"+Math.round(n).toLocaleString("en-SG");
          const base=t*s, s2=base*dur, s3=s2*(1+ag-mi), s4=s3*(1+ot), cap=0.10*capT*Math.min(dur,3), s5=Math.min(s4,cap), fin=s5*(1-le);
          return [["Step 1 — base",f(t)+" × "+(s*100).toFixed(2)+"% = "+f(base)],
            ["Step 2 — duration",f(base)+" × "+dur.toFixed(4).replace(/0+$/,"").replace(/\.$/,"")+" years = "+f(s2)],
            ["Step 3 — aggravating / mitigating",f(s2)+" × (1 + "+(ag*100)+"% − "+(mi*100)+"%) = "+f(s3)],
            ["Step 4 — other factors",f(s3)+" × (1 + "+(ot*100)+"%) = "+f(s4)],
            ["Step 5 — statutory maximum","10% × "+f(capT)+" × "+Math.min(dur,3).toFixed(2)+" years (maximum 3) = "+f(cap)+(s4>cap?". Penalty reduced to the cap.":". Not exceeded.")],
            ["Step 6 — leniency / fast track",f(s5)+" × (1 − "+(le*100)+"%) = "+f(fin)],
            ["Final penalty",f(fin),"check"]];},
        "Use the turnover year the slides use: the financial year before the year the infringement ENDED (slide 32: ended June 2024, so use 2023). Duration counts part-years as fractions (2.5 years; 3 years 3 months = 3.25). The step 5 cap uses a different year: Singapore turnover in the business year preceding the date of the CCCS decision (Order 3(1); Contact Session 2: decision 28 Feb 2025, so 2024 turnover of S$80m). It is Singapore turnover, not global turnover (s 69(4)). When both aggravating and mitigating factors are given, this tool nets them in one step; check the question's wording.",
        "SILE Competition Law Lecture 4 slides 28 and 30–32 and transcript 01:00:42–01:05:04 (six-step approach, s 69, cap of 10% of Singapore turnover for up to 3 years). Contact Session 2 slides 9–12 (s 69(4) cap; Competition (Financial Penalties) Order 3(1): business year preceding the decision). Note that the transcript says '9.95 million' at 01:04:50; slide 32 gives S$19,950,000."),{
          facts:"Slide 31: relevant Singapore turnover S$70m in 2023 (the infringement ran from 1 Jan 2022 to 30 Jun 2024), a 12% starting percentage, and a 5% reduction for voluntary notification.",
          method:["Pick the last business year: the year before the infringement ended, so 2023.","S$70m × 12% = S$8.4m; × 2.5 years = S$21m; × 95% = S$19.95m.","Cap: 10% × S$80m × 2.5 = S$20m, which is not exceeded."],
          memory:"Turnover × % × years ± factors, then cap, then leniency.",
          question:"What is the final penalty in the slide example?",
          options:[["S$19,950,000","Correct (slide 32)."],["S$21,000,000","That stops before the mitigating reduction."],["S$9,950,000","A caption slip in the transcript; the slide gives S$19.95m."]],key:0
        }),
      compS34:withTutor(spec(competition,"Section 34 — anti-competitive agreement check",/\b(?:section 34|s ?34|anti.competitive agreement|concerted practice|price.fixing|bid.rigging|market.sharing|output limitation|information exchange|hub.and.spoke|cartel)\b/i,
        "Section 34 catches agreements, decisions of associations of undertakings and concerted practices that have the object or effect of preventing, restricting or distorting competition in Singapore. Work in order. First, is there coordination between independent undertakings? Second, is it a pure vertical agreement, which is excluded before any 'by object' question arises? Third, is it by object (price-fixing, bid-rigging, market-sharing, output limitation, sharing particularly sensitive information) or does it need an effects analysis? Then check participation and the net economic benefit exclusion.",
        [choice("form","Is there coordination between undertakings?","yes",[["yes","Yes — an agreement or decision of an association (written, oral, formal or informal)"],["concerted","Contact between competitors followed by matching market conduct (possible concerted practice)"],["oneway","Only one-way disclosure or receipt of sensitive information, with no reply"],["parallel","Only parallel conduct, e.g. similar prices, with no contact shown"],["single","No — one undertaking or a single economic unit"],["unknown","Unclear"]]),
         choice("relation","Relationship of the parties","horizontal",[["horizontal","Competitors (same level of the market)"],["vertical","Pure vertical: different levels of the same production or distribution chain"],["diagonal","Neither: different, distinct markets (diagonal, e.g. car showroom and insurer)"],["hub","Vertical links used to pass information between or coordinate competitors (hub and spoke)"]]),
         {...choice("type","What does the arrangement do?","price",[["price","Fixes prices or price components (surcharges, promotions, minimum or maximum prices)"],["bid","Rigs bids"],["share","Shares markets or customers"],["output","Limits output"],["info","Exchanges or discloses information"],["other","Something else, e.g. standard terms or association conduct (needs effects analysis)"]]),when:v=>v.relation!=="vertical"},
         {...choice("infoNature","What kind of information?","",[["future","Individual (firm-specific) future prices, output, capacity or plans"],["current","Other particularly sensitive data: current prices, costs, capacity, proprietary data"],["historic","Sufficiently historic data"],["aggregated","Sufficiently aggregated data"],["public","Publicly available data"]]),optional:true,when:v=>v.type==="info"&&v.relation!=="vertical"},
         {...choice("participation","What did the undertaking you are advising do? (optional)","",[["took","Took part, or attended and went along"],["silent","Kept quiet, left without objecting, or later undercut"],["distanced","Publicly distanced itself at the time (objected openly; departure recorded)"],["absent","Did not attend or receive anything"]]),optional:true,when:v=>["yes","concerted","oneway"].includes(v.form)&&v.relation!=="vertical"},
         yesNo("neb","Is there evidence of a net economic benefit (Third Schedule para 9)?","no")],
        compSection34,
        "Apply the pure vertical exclusion before the by-object presumption. A non-horizontal agreement is not automatically an excluded vertical agreement: diagonal and hub-and-spoke arrangements are not excluded. Hard-core restrictions need no proof of market effects. Even one-way disclosure or mere receipt of information can be enough. Staying silent or undercutting afterwards is not a defence; only public distancing is.",
        "SILE Competition Law Lecture 2 slides 6–11, 13 and 15–16 (s 34; types captured incl. unilateral disclosure; by object list; exchangeable information; vertical agreements exclusion; Batam ferries one-way disclosure; NEB) and transcript 00:03:03–00:05:10, 00:09:11–00:12:13, 00:16:08–00:21:54; Lecture 3 slide 9 (vertical restraints under s 47); Contact Session 1 slides 4–6 (concerted practices, [2025] SGCAB 1) and transcript 00:16:12–00:17:30, 01:03:02–01:06:29, 01:10:19–01:11:09 (parallel pricing; conscientious objector; public distancing)."),{
          facts:"Four competing airlines agree at an industry dinner to add the same fuel surcharge.",method:["Coordination between competitors?","Price-related, so by object.","No exclusion applies."],memory:"Price, bid, share, output: by object.",
          question:"Is proof of actual market effects required?",options:[["No","Correct. Price-fixing is by object and presumed appreciable."],["Yes","Effects analysis is only needed for restrictions that are not by object."]],key:0}),
      compS47:withTutor(spec(competition,"Section 47 — abuse of dominance check",/\b(?:section 47|s ?47|abuse of (?:a )?dominan\w*|dominant position|dominance|predat\w*|refusal to supply|tying|bundling|margin squeeze|exclusive dealing|loyalty rebates?)\b/i,
        "Three questions: what is the relevant market (SSNIP)? Is the undertaking dominant there (60% is an indicative presumption, not a rule)? Has it abused that position? Being dominant is not an offence. The CCS Guidelines list examples of abuse, and an objective justification can answer an allegation.",
        [amountField("share","Market share in the relevant market (%)","65"),
         yesNo("barriers","Other indicators of dominance (sunk costs, economies of scale, barriers to entry)?","unknown"),
         choice("conduct","Conduct alleged","exclusive",[["exclusive","Exclusive dealing or loyalty rebates"],["predation","Predatory pricing"],["tying","Tying or bundling"],["refusal","Refusal to supply"],["squeeze","Margin squeeze"],["discrimination","Price discrimination"],["none","Ordinary competition on the merits"]]),
         yesNo("justify","Objective justification shown?","no")],
        v=>{const s=pct(v,"share");const dom=s>=6000;
          return [["Dominance",dom?"At or above 60%: indicative presumption of dominance (slide 8). Confirm with other factors.":"Below 60%: dominance is not presumed; it may still be shown through factors such as sunk costs, economies of scale and scope, and network effects (slide 8)."+(v.barriers==="yes"?" Such indicators are present.":""),dom||v.barriers==="yes"?"check":"pass"],
            ["Abuse",v.conduct==="none"?"Competing on the merits is not abuse.":"Recognised category of abuse: "+({exclusive:"exclusive dealing / loyalty rebates (foreclosure)",predation:"predatory behaviour",tying:"tying and bundling",refusal:"refusal to supply",squeeze:"margin squeeze",discrimination:"price discrimination"})[v.conduct]+". Assess its effect on competition."+(v.conduct==="predation"?" Cost benchmarks listed in the CCS Guidelines: pricing below AVC; pricing above AVC but below ATC (slide 9).":"")],
            ["Objective justification",v.justify==="yes"?"An objective justification may defeat the allegation (examples on slide 15: Ramsey pricing; long-run incremental costs).":"None shown."],
            ["Reminder","Dominance is not an offence in itself. Define the market first (SSNIP test)."]];},
        "A high share is only a presumption. The SISTIC case shows exclusive agreements by a dominant firm infringing s 47.",
        "SILE Competition Law Lecture 3 slides 6–9 and 15 (three-step test, SSNIP, 60% indicative presumption, examples of abuse incl. AVC/ATC benchmarks, objective justification)."),{
          facts:"A ticketing platform with a 65% share requires venues to use it exclusively.",method:["Market defined.","65% ≥ 60%, so dominance is presumed (indicative).","Exclusive dealing is foreclosure abuse; check for any justification."],memory:"Market → dominance → abuse → justification.",
          question:"Is dominance alone a breach?",options:[["No","Correct. Abuse is required."],["Yes","Dominance is not an offence in itself."]],key:0}),
      compTriage:withTutor(spec(competition,"Competition law triage — scope, merger filing and enforcement",/\b(?:competition act (?:apply|applies|scope)|schedule [34]|third schedule|fourth schedule|sectoral regulator|imda|\bema\b|foreign.to.foreign|merger notification|notify (?:the )?cc(?:c)?s|voluntary (?:merger|regime|notification)|self.assessment|suspensory|unwind|call.in|commitments|interim measures|leniency|immunity|whistleblow\w*|dawn raid|section 6[345]|powers of investigation|competition appeal board|\bcab\b|private action|civil action|right of action|decisive influence|de facto control|joint venture|grab.?uber|delivery hero)\b/i,
        "Use this to route a competition question before doing the detailed analysis. Scope: does the Act apply to this undertaking and conduct, or does an exclusion apply? Mergers: is there a merger, and what are the filing and timing risks in a voluntary regime? Enforcement: how does CCS find and investigate cases, and what happens on appeal and in private actions?",
        [choice("mode","What is the question about?","merger",[["scope","Does the Act apply? (undertakings, foreign links, exclusions)"],["merger","Merger process: is it a merger, must we notify, what if we don't?"],["enforce","Enforcement: detection, leniency, investigation powers, decisions, appeals, private actions"]]),
         {...choice("entity","Who is involved?","company",[["company","A company or business (Singapore- or foreign-owned)"],["govco","A government-owned company carrying on commercial activity"],["govbody","A ministry or statutory board"],["individual","An individual carrying on economic activity"]]),when:v=>v.mode==="scope"},
         {...choice("territory","Where is the conduct or merger?","local",[["local","In Singapore, or affecting a market in Singapore"],["foreignEffect","Between foreign parties, but with an appreciable effect in Singapore"],["foreignNone","Between foreign parties, with no effect in Singapore"]]),when:v=>v.mode==="scope"},
         {...choice("sector","Sector","general",[["general","Ordinary sector"],["regulated","A sector with its own competition regime, e.g. telecoms and media (IMDA) or electricity and gas (EMA)"],["other","Another activity listed in the Third or Fourth Schedule"]]),when:v=>v.mode==="scope"},
         {...choice("prohibition","Which prohibition is in issue?","s34",[["s34","s 34 — agreements and concerted practices"],["s47","s 47 — abuse of dominance"],["s54","s 54 — mergers"]]),when:v=>v.mode==="scope"},
         {...choice("control","What is acquired?","over50",[["over50","More than 50% of the voting rights"],["b30","30% to 50% of the voting rights"],["minority","A minority stake below 30%"],["jv","Joint control of a joint venture"],["assets","Assets or goodwill enabling the buyer to replace the seller's business"],["none","No change in control"]]),when:v=>v.mode==="merger"},
         {...yesNo("decisive","Do other facts give decisive influence (e.g. vetoes, dependency)?","unknown"),when:v=>v.mode==="merger"&&v.control==="minority"},
         {...yesNo("fullFunction","Does the joint venture perform, on a lasting basis, all the functions of an autonomous economic entity?","yes"),when:v=>v.mode==="merger"&&v.control==="jv"},
         {...choice("thresholds","Indicative market-share thresholds","met",[["met","Met: 40% or more, or 20% or more with CR3 of 70% or more"],["notmet","Not met"],["unknown","Not known"]]),when:v=>v.mode==="merger"&&v.control!=="none"},
         {...choice("stage","Where is the deal?","pre",[["pre","Not yet completed and not notified"],["post","Completed without notifying CCS"],["notified","Notified to CCS"],["talks","Only talks; no agreement yet"]]),when:v=>v.mode==="merger"&&v.control!=="none"},
         {...choice("topic","Which enforcement stage?","appeal",[["detect","How CCS detects cases (complaints, horizon scanning, leniency)"],["leniency","Leniency, immunity and whistleblowing"],["powers","Investigation powers (ss 63, 64, 65)"],["outcome","Infringement decision: directions and penalties"],["appeal","Appeals"],["private","Private (civil) action for damages"]]),when:v=>v.mode==="enforce"}],
        v=>{
          if(v.mode==="scope"){
            const rows=[["Undertaking",{company:"Covered. An undertaking is any person or entity capable of commercial and economic activity, whether foreign- or Singapore-owned (L1 slide 8).",
              govco:"Covered if it is engaged in commercial and economic activity (L1 slide 8; transcript 00:09:09–00:09:27).",
              govbody:"The slides deal only with government-owned companies, which are covered if engaged in commercial and economic activity. Not otherwise covered in SILE materials — check the question wording.",
              individual:"Covered: individuals engaged in economic activity are undertakings (L1 slide 8)."}[v.entity]||"Identify the undertaking."],
              ["Territory",{local:"The prohibitions concern competition or markets in Singapore.",foreignEffect:"Covered. CCS intervenes in foreign-to-foreign mergers and global cartel or monopoly cases where there is an appreciable effect in Singapore (L1 transcript 00:04:03–00:04:13).",
                foreignNone:"No appreciable effect in Singapore is shown, so on these facts there is nothing for CCS to act on (L1 transcript 00:04:03–00:04:13)."}[v.territory]||"Check the effect in Singapore."],
              ["Sector exclusions",{general:"No sector exclusion indicated.",regulated:"Excluded. Sectors with their own competition regime, such as telecoms and media (IMDA) and electricity and gas (EMA), are carved out by the Third and Fourth Schedules and handled by the sector regulator (L1 slide 6; transcript 00:05:47–00:06:22).",
                other:"Check the specific exclusion. Schedule 3 excludes matters from ss 34 and 47; Schedule 4 excludes matters from s 54 (L1 slide 9)."}[v.sector]||"Check Schedules 3 and 4."],
              ["Prohibition-specific exits",{s34:"s 34: the vertical agreements exclusion (pure vertical only) and the net economic benefit exclusion (Third Schedule para 9) (L2 slides 11 and 15). Use the s 34 tool.",
                s47:"s 47: Schedule 3 exclusions. An objective justification answers an abuse allegation but is not an exclusion (L3 slide 15). Dominance alone is not an offence (L3 slide 6).",
                s54:"s 54: the s 54(7) carve-outs and the Fourth Schedule, then net economic efficiencies (L4 slides 5 and 13)."}[v.prohibition]||""]];
            const inScope=v.territory!=="foreignNone"&&v.sector!=="regulated"&&v.entity!=="govbody";
            rows.push(["Result",inScope?"The Act can apply. Go on to the substantive test.":"The Act may not apply on these facts. Check the point flagged above.",inScope?"check":"pass"]);
            return rows;
          }
          if(v.mode==="merger"){
            const ctl={over50:"Legal control: decisive influence is generally deemed where more than 50% of the voting rights are held (L4 slide 6; transcript 00:06:47–00:07:05). It is a merger.",
              b30:"Between 30% and 50% of voting rights gives a rebuttable presumption of decisive influence (L4 transcript 00:07:05–00:07:14). It is likely to be a merger.",
              minority:v.decisive==="yes"?"De facto control: a minority stake can confer decisive influence, assessed case by case (L4 slide 6; transcript 00:07:16–00:07:46). It may be a merger.":"A minority stake is a merger only if it confers decisive influence on a legal or de facto basis, assessed case by case (L4 transcript 00:07:16–00:07:46).",
              jv:v.fullFunction==="no"?"A joint venture is a merger only if it performs, on a lasting basis, all the functions of an autonomous economic entity (s 54(5); L4 transcript 00:07:46–00:08:23). That is not shown.":"Full-function joint venture: a merger under s 54(5) (L4 slide 6; transcript 00:07:46–00:08:23).",
              assets:"Acquiring assets, including goodwill, so that the buyer can replace or substantially replace the seller's business is a merger (L4 transcript 00:05:54–00:06:41).",
              none:"No acquisition of control is shown, so there is no merger situation."}[v.control];
            const rows=[["Is it a merger?",ctl]];
            if(v.control==="none")return rows.concat([["Result","Section 54 is not engaged on these facts.","pass"]]);
            rows.push(["Exclusions","Check the s 54(7) carve-outs and the Fourth Schedule (L4 slide 5)."],
              ["Must the parties notify?","Notification is voluntary, but voluntary does not mean optional. Self-assessment is mandatory (L4 slides 15–16; Contact Session 2 transcript 00:06:09–00:06:16, 00:08:34–00:08:40)."+
                (v.thresholds==="met"?" The indicative thresholds are met. CCS is more likely to look closely, notification is the prudent course if an SLC is possible, and penalties are higher if thresholds are crossed but not notified (L4 slide 16; Contact Session 2 slide 4).":
                 v.thresholds==="notmet"?" Being below the thresholds is not a safe harbour: an SLC can still be found (L4 transcript 00:04:11–00:04:22; Contact Session 1 transcript 00:45:54–00:46:09).":" Work out market shares in a properly defined market first.")],
              ["Can they complete before clearance?","Yes. There is no suspensory effect: express CCS approval is not needed before completion, even while a notification is being reviewed. Notifying before completion is strongly encouraged because it leaves more scope for remedies (L4 slide 17; transcript 00:28:37–00:29:13)."],
              ["Risk of not notifying","There is an evergreen risk: CCS may look at the merger after 4 months or after 6 years, with no limitation period and no fixed timeline for its own investigation. It can injunct completion and order the merger to be unwound (L4 transcript 00:26:48–00:27:37; Contact Session 2 transcript 00:16:04–00:16:34). Call-ins range from a reminder letter to a request for information to an investigation with an injunction (Contact Session 2 transcript 00:05:48–00:06:42)."]);
            if(v.stage==="post")rows.push(["Completed without notifying","CCS may refuse a post-completion filing and investigate instead, and commitments offered may be rejected (L4 slide 17). Not notifying is not itself an infringement; the question is whether the merger infringes s 54, and a financial penalty requires that infringement to be intentional or negligent. Grab/Uber: the deal was completed without notification; CCS investigated, found an intentional or negligent infringement and imposed penalties and directions; the Competition Appeal Board dismissed Uber's appeal in 2020, holding that a voluntary regime does not mean there are no risks in proceeding before notifying (L4 transcript 00:29:47–00:31:45; slides 18 and 29).","check"]);
            if(v.stage==="talks")rows.push(["Before any agreement","CCS can investigate an anticipated merger and issue interim measures directions even before the parties have reached or announced any agreement (Grab/Delivery Hero, L4 slide 25; transcript 00:50:18–00:53:59).","check"]);
            if(v.stage==="notified")rows.push(["After notification","CCS assesses the merger. It may accept commitments at any time before its decision if they are sufficient to address the adverse effects and proportionate; clearance can be conditional on them (L4 transcript 00:34:54–00:35:59; Pathology Asia and Times/PRH, slides 20–21)."]);
            rows.push(["Foreign clearances","Clearances elsewhere are not binding on CCS, but are at least persuasive (Contact Session 2 transcript 00:19:39–00:20:12)."],
              ["Next tool","Use the market share and merger harm tools for the substantive SLC question."]);
            return rows;
          }
          const sequence="Sequence: complaint, horizon scanning or leniency → reasonable grounds to suspect an infringement of s 34, 47 or 54 → investigation (ss 63–65) → infringement decision (directions; penalty) → appeal to the Competition Appeal Board → General Division of the High Court and Court of Appeal (point of law or penalty quantum only) → private action once the decision and any appeals are final (L4 slides 24–28; transcript 00:47:37–00:59:52).";
          const detail={detect:["How CCS detects cases","Complaints from the public or competitors (no fee), horizon scanning including AI tools, and leniency applications. CCS opens a formal investigation if there are reasonable grounds to suspect an infringement (L4 slide 24; transcript 00:48:08–00:49:21, 00:54:08–00:54:17). Cases successfully defended stay confidential (L1 transcript 00:03:32–00:03:54)."],
            leniency:["Leniency","A cartel member that reports a cartel or concerted practice can get reduced penalties if it cooperates fully (L4 transcript 00:49:24–00:50:11). The first applicant can get 100% immunity (Contact Session 1 transcript 00:29:41–00:29:54, 00:33:00–00:33:24). Leniency reductions are applied at step 6 of the penalty calculation (L4 slide 30). A whistleblower who was not involved can receive a reward; S$120,000 was mentioned (Contact Session 1 transcript 00:33:24–00:34:34). Percentages for later applicants and marker rules: not covered in SILE materials — check the question wording."],
            powers:["Investigation powers","s 63: written requirement to produce documents and information. Most investigations start this way, and failing to comply can have criminal consequences. s 64: entry without a warrant, with more limited powers. s 65: entry and search under a warrant (dawn raids). Powers include entering using reasonable force, searching premises, searching a person on reasonable grounds, taking copies or possession of documents, requiring explanations and removing equipment (L4 slides 26–27; transcript 00:54:26–00:57:04). Notice periods, privilege and self-incrimination: not covered in SILE materials — check the question wording."],
            outcome:["Decision","CCS can direct that the agreement, conduct or merger be modified, terminated or ceased. A direction can be registered, and breaching it is then punishable as contempt of court. Financial penalty: up to 10% of Singapore turnover for each year of infringement, up to 3 years (s 69(4); L4 slide 28; transcript 00:57:12–00:58:34). Use the penalty tool for the six steps. Individuals may also face criminal sanctions for non-compliance with the Act (L1 transcript 00:07:35–00:07:41)."],
            appeal:["Appeals","An infringement decision can be appealed to the Competition Appeal Board, an independent body whose members are appointed by the Minister for Trade and Industry. A further appeal lies to the General Division of the High Court and then the Court of Appeal, but only on a point of law or on the amount of a financial penalty (L4 slide 28; transcript 00:58:34–00:59:21)."],
            private:["Private action","Anyone who suffers loss or damage directly from an infringement may sue the infringing firms. The action can only be brought after CCS has made an infringement decision and, where the decision is appealed, after all appeal periods are exhausted (L4 slide 28; transcript 00:59:21–00:59:52). There is no stand-alone action before a CCS decision."]}[v.topic]||["Detail","Choose an enforcement stage."];
          return [detail,["Where this fits",sequence]];
        },
        "Do not treat 'voluntary' merger notification as optional, or the indicative thresholds as a safe harbour. Completion does not need CCS approval, but an unnotified merger carries an evergreen risk of investigation and unwinding. A private damages claim follows a CCS infringement decision; it does not come before one. Appeals from the Competition Appeal Board are limited to points of law and penalty amount.",
        "SILE Competition Law Lecture 1 slides 6–9 and transcript 00:03:32–00:09:27 (scope, undertakings, government-owned companies, foreign-to-foreign cases, Schedules 3 and 4, IMDA/EMA); Lecture 4 slides 5–7, 14–21 and 24–30 and transcript 00:05:54–00:08:23, 00:26:48–00:31:45, 00:34:54–00:35:59, 00:47:37–00:59:52 (merger situation and control, filing, no suspensory effect, Grab/Uber, commitments, detection, leniency, interim measures, powers, directions, penalties, appeals, private actions); Contact Session 1 transcript 00:29:41–00:34:34, 00:45:54–00:46:09; Contact Session 2 slide 4 and transcript 00:05:48–00:08:40, 00:16:04–00:16:34, 00:19:39–00:20:12."),{
          facts:"Two ride-hailing firms complete an acquisition without notifying CCS. Their combined share is above 40%.",
          method:["Is there a merger (control, joint venture, assets)?","Is it excluded? If not, self-assess: thresholds and SLC.","No suspensory effect. Not notifying is not itself a breach, but carries the risk of investigation and, if the merger infringes s 54, directions (including unwinding) and penalties."],
          memory:"Voluntary is not optional. No suspensory effect, but an evergreen risk.",
          question:"Which statement is correct?",
          options:[["CCS can investigate the completed merger and order it to be unwound, even though notification is voluntary","Correct. Grab/Uber shows the risk (L4 slides 16–17; transcript 00:29:47–00:31:45)."],
                   ["The parties had to obtain CCS approval before completing","There is no suspensory effect (L4 slide 17)."],
                   ["A competitor can sue for damages now, before any CCS decision","A private action comes only after an infringement decision and any appeals (L4 slide 28)."]],key:0}),
      marketDefinition:withTutor(spec(competition,"Market definition — SSNIP, substitutes and geography",/\b(?:market definition|relevant market|define the market|ssnip|hypothetical monopolist|substitut\w*|focal product|geographic market|product market|supply.side|demand.side|sats|singapore food industries|cherry.pick\w*)\b/i,
        "Market definition starts with the product under examination (the focal product). Ask which products buyers regard as reasonable substitutes, and apply the SSNIP test: if the price rose by a small but significant, non-transitory amount (around 10% in the examples), would enough buyers switch to make the rise unprofitable? If yes, widen the market and ask again. Then define the geographic market. The market you choose drives the market shares used for dominance (s 47) and the merger thresholds (s 54).",
        [choice("switching","If the focal product's price rose by about 10% for a sustained period, would enough buyers switch to another product?","yes",[["yes","Yes — buyers would switch to other products"],["no","No — buyers would stay with the focal product"],["unknown","No evidence yet"]]),
         {...yesNo("supplyGap","Do rival suppliers lack something buyers need, e.g. specialist expertise (supply side)?","unknown"),optional:true},
         {...yesNo("selfSupply","Could customers supply themselves (e.g. hospitals' own kitchens)?","unknown"),optional:true},
         {...choice("geography","Would buyers turn to suppliers in other areas if local prices rose?","",[["no","No — the area is a separate market"],["yes","Yes — the geographic market is wider"],["unknown","No evidence yet"]]),optional:true},
         {...choice("argument","Is there a particular argument to test? (optional)","",[["wide","A party says the market is wide, so its share is small"],["loyalty","A fact about loyalty or preference that says nothing about reactions to a price rise"]]),optional:true}],
        v=>{
          const rows=[["Method","1. Take the focal product. 2. Identify the products buyers regard as reasonable substitutes (demand side). 3. Identify all suppliers of the focal and substitute products. 4. Apply the SSNIP test. 5. Define the geographic market (L3 slide 7; CCS Guidelines on Market Definition para 2.7)."],
            ["SSNIP result",{yes:"The market is wider than the focal product. Add the products buyers switch to and repeat the test with the wider group (Contact Session 2 transcript 00:36:07–00:37:18: soft drinks and tea, coffee or water).",
              no:"A hypothetical monopolist of the focal product could profitably sustain the price rise, so the focal product (with any substitutes already included) is the relevant product market (L3 transcript 00:04:21–00:04:53).",
              unknown:"Gather evidence of how buyers react to a price rise. Market definition is technical, so an economist is advisable (L3 transcript 00:04:53–00:05:10)."}[v.switching]]];
          if(v.supplyGap==="yes")rows.push(["Supply side","A separate, narrower market or segment may exist where other providers lack what buyers need. In SATS/SFI, CCS split contract catering into segments; healthcare caterers needed specialist expertise such as dieticians (L3 slides 16–17; transcript 00:17:35–00:19:07)."]);
          if(v.supplyGap==="no")rows.push(["Supply side","Rival suppliers can serve the same buyers, so count them among the suppliers of the focal and substitute products (L3 slide 7)."]);
          if(v.selfSupply==="yes")rows.push(["Self-supply","Customers' ability to supply themselves can constrain the merged or dominant firm. In SATS/SFI, hospitals' own kitchens were a constraint and the merger was cleared (L3 transcript 00:19:14–00:19:37)."]);
          if(v.geography)rows.push(["Geographic market",{no:"The area is the geographic market: buyers would not turn to suppliers elsewhere.",yes:"Widen the geographic market to include suppliers buyers would turn to.",unknown:"Define the geographic market as a separate step (L3 slide 7)."}[v.geography]]);
          if(v.argument==="wide")rows.push(["Wide-market argument","Market definition is not cherry-picking. A wider market means smaller shares, so parties prefer it, but the market follows the substitutability evidence (L4 transcript 00:11:21–00:12:15; Contact Session 2 transcript 00:37:18–00:38:13). In SATS/SFI, CCS rejected the parties' broad markets (L3 slide 16).","check"]);
          if(v.argument==="loyalty")rows.push(["Loyalty facts","The SSNIP test asks how buyers react to a price increase (L3 transcript 00:04:21–00:04:53). A fact that says nothing about switching in response to price does not itself define the market.","check"]);
          rows.push(["Why it matters","A wrong market gives the wrong shares, and so the wrong answer on dominance (60% indicative presumption, s 47) and the merger thresholds (40%, or 20% or more with CR3 of 70% or more, s 54) (L4 transcript 00:12:00–00:12:15; L3 slide 8)."]);
          return rows;
        },
        "Do not pick the widest market to make shares small: market definition is not cherry-picking. A fact about brand loyalty alone does not answer the SSNIP question. Remember supply-side points and self-supply (SATS/SFI).",
        "SILE Competition Law Lecture 3 slides 6–8 and 16–17 and transcript 00:03:46–00:05:10, 00:17:35–00:19:37 (three-step test; product and geographic market; SSNIP; CCS Guidelines on Market Definition para 2.7; SATS/SFI); Lecture 4 transcript 00:11:21–00:12:15 (not cherry-picking; shares drive ss 47 and 54); Contact Session 2 transcript 00:33:43–00:38:13 (SSNIP worked through with beer and soft drinks)."),{
          facts:"SATS argued that the market was contract food services generally. Hospitals need caterers with dieticians and hospital experience, but hospitals also have their own kitchens.",
          method:["Start with the focal product and its demand-side substitutes.","Check supply-side gaps that may create a narrower segment.","Check constraints such as self-supply before concluding."],
          memory:"Focal product → substitutes → suppliers → SSNIP → geography.",
          question:"What did the SATS/SFI case show?",
          options:[["CCS used narrower segments than the parties proposed, but hospitals' self-catering was a constraint and the merger was cleared","Correct (L3 slides 16–17; transcript 00:17:35–00:19:37)."],
                   ["The parties may choose the widest plausible market","Market definition is not cherry-picking (L4 transcript 00:11:21–00:12:15)."],
                   ["Supply-side factors are irrelevant to market definition","Supply-side expertise was decisive in defining the healthcare segment."]],key:0}),
      taxYA:withTutor(spec(taxation,"Year of assessment and basis period",/\b(?:year of assessment|\bya ?20\d\d|\bya\b|basis period|preceding year basis|financial year end|fye|chargeable income|corporate (?:income )?tax|\bcit\b)\b/i,
        "Singapore taxes a company on a preceding-year basis. Income of the financial year that ENDS in one calendar year is assessed in the following year, which is the Year of Assessment (YA).",
        [choice("direction","What do you know?","fy",[["fy","The financial year end; find the YA"],["ya","The YA and the year-end date; find the basis period"]]),
         choice("day","Financial year-end day","30",Array.from({length:31},(_,i)=>[String(i+1),String(i+1)])),choice("month","Financial year-end month","6",[["1","January"],["2","February"],["3","March"],["4","April"],["5","May"],["6","June"],["7","July"],["8","August"],["9","September"],["10","October"],["11","November"],["12","December"]]),amountField("year","Calendar year of that year end, or the YA","2024")],
        v=>{const dd=whole(v,"day"),mm=whole(v,"month"),yy=whole(v,"year");if(mm<1||mm>12||dd<1||dd>31)throw new Error("Enter a valid day and month.");
          const fyEnd=v.direction==="fy"?yy:yy-1;const end=new Date(Date.UTC(fyEnd,mm-1,dd));if(end.getUTCDate()!==dd)throw new Error("That day does not exist in that month.");
          const start=new Date(end);start.setUTCFullYear(start.getUTCFullYear()-1);start.setUTCDate(start.getUTCDate()+1);
          const fmt=x=>x.toLocaleDateString("en-SG",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
          return [["Basis period",fmt(start)+" to "+fmt(end)],["Year of assessment","YA "+(fyEnd+1),"check"],["Rule","The YA is the calendar year after the year in which the financial year ENDS (slide 3: FY2023 income is taxed in YA2024)."]];},
        "Count from the year in which the financial year ends, not the year it starts. A 30 June 2024 year end gives YA 2025.",
        "SILE Taxation Lecture 1 (CIT and GST) slide 3 and transcript 00:06:30–00:07:03."),{
          facts:"Company Beta's financial year ends on 30 June. Find the basis period for YA 2024.",method:["YA 2024, so look for the year end in 2023.","30 June 2023.","Basis period: 1 July 2022 to 30 June 2023."],memory:"YA = year the FY ends + 1.",
          question:"Basis period for YA 2024?",options:[["1 Jul 2022 – 30 Jun 2023","Correct (TAX-SQ-02 official key C)."],["1 Jul 2023 – 30 Jun 2024","That is the basis period for YA 2025."]],key:0}),
      taxCarry:withTutor(spec(taxation,"Carry-forward of capital allowances and losses — shareholding test dates",/\b(?:substantial shareholding|shareholding test|same business test|unutilised (?:capital allowances|losses)|carry.?(?:forward|over)|section 23|section 37|tax attributes)\b/i,
        "To carry forward unutilised capital allowances or losses, the company's ultimate shareholders must be substantially the same (at least 50% held by the same persons) on two comparison dates. The dates differ for capital allowances and for losses.",
        [choice("attr","Tax attribute","ca",[["ca","Unutilised capital allowances (s 23)"],["loss","Unutilised trade losses or donations (s 37)"]]),
         amountField("arose","CA: YA in which it arose. Loss: year in which it was incurred","2023"),amountField("use","YA in which it is to be deducted","2025"),
         choice("same","Same persons hold at least 50% on both dates?","yes",[["yes","Yes"],["no","No"],["unknown","Unclear"]]),
         {...yesNo("waiver","The test failed: has the Minister granted an exemption (no tax-benefit purpose)?","no"),when:v=>v.same==="no"}],
        v=>{const a=whole(v,"arose"),u=whole(v,"use");if(u<=a)throw new Error("The YA of use must be later.");
          const rows=[["Comparison date 1","31 December "+a+(v.attr==="ca"?" (last day of the YA in which the capital allowance arose)":" (last day of the year in which the loss was incurred)")],
            ["Comparison date 2","1 January "+u+" (first day of the YA in which it is to be deducted)"]];
          if(v.attr==="loss")rows.push(["Uncertain point","Slide 7 says 'the last day of the year in which the loss was incurred'. This tool shows 31 December. If the company's accounting year does not end on 31 December, the SILE materials do not say whether 'year' means the accounting year or the calendar year — check the question wording."]);
          if(v.same==="yes")rows.push(["Shareholding test","Satisfied."+(v.attr==="ca"?" The same business test (s 23(1)) must also be met.":""),"pass"]);
          else if(v.same==="no")rows.push(["Shareholding test",v.waiver==="yes"?"Failed, but an exemption was granted (s 23(5) / s 37(16)). The same business test then applies (s 23(6) / s 37(17)).":"Failed, so the attribute cannot be carried forward unless an exemption is granted.","check"]);
          else rows.push(["Shareholding test","Check shareholdings on both dates."]);
          return rows;},
        "For capital allowances both dates refer to the YA in which the allowance arose; for losses the first date is the year the loss was incurred, not the YA (slide 7). Give two snapshot dates, not a period. A share sale keeps the attributes subject to these tests; an asset sale does not carry them over, and a liquidation loses them (L2 slide 19; L3 slide 4).",
        "SILE Taxation Lecture 2 slides 6–8 (ss 23(1), (4)–(7), 37(12), (14), (16)–(17) ITA) and slide 19; Lecture 3 slides 4 and 7."),{
          facts:"Unutilised capital allowances from YA 2023 are to be used in YA 2025.",method:["CA: last day of YA 2023 = 31 Dec 2023.","First day of YA 2025 = 1 Jan 2025."],memory:"Last day of the year it arose → first day of the YA of use.",
          question:"Comparison dates?",options:[["31 Dec 2023 and 1 Jan 2025","Correct (TAX-D25-52 C)."],["31 Dec 2022 and 1 Jan 2025","That uses the year before the YA, which is the losses approach."]],key:0}),
      taxGstReg:withTutor(spec(taxation,"GST registration — compulsory, voluntary and OVR",/\b(?:gst registration|register for gst|registered for gst|compulsory registration|voluntary registration|retrospective basis|prospective basis|overseas vendor|\bovr\b|remote services|taxable supplies)\b/i,
        "A business must register for GST if its taxable supplies made in Singapore exceeded S$1m in a calendar year (retrospective basis) or are reasonably expected to exceed S$1m in the next 12 months (prospective basis). An overseas vendor must register under OVR if its global turnover exceeds S$1m AND its B2C remote services to Singapore exceed S$100,000. Voluntary registration lasts at least 2 years.",
        [choice("who","Who is supplying?","local",[["local","A business making supplies in Singapore"],["overseas","An overseas vendor of remote services"]]),
         amountField("past","Local: taxable supplies in the last calendar year (S$). OVR: global turnover (S$)","1200000"),
         amountField("next","Local: expected taxable supplies in the next 12 months (S$). OVR: B2C remote services to Singapore (S$)","800000"),
         {...choice("ending","Is a registered business being liquidated or struck off? (optional)","",[["no","No"],["yes","Yes — the company is being wound up or struck off"]]),optional:true}],
        v=>{const p=amount(v,"past")/100,n=amount(v,"next")/100;
          const end=v.ending==="yes"?[["Liquidation or striking off","If the company is GST-registered, it must also be deregistered for GST purposes (L3 slide 4). Before striking off, all assets and liabilities must be distributed or novated (L3 slide 5).","check"]]:[];
          if(v.who==="overseas"){const req=p>1000000&&n>100000;return [["OVR test","Global turnover "+(p>1000000?"exceeds":"does not exceed")+" S$1m; B2C remote services and distantly taxable goods to non-GST-registered customers in Singapore "+(n>100000?"exceed":"do not exceed")+" S$100,000."],["Result",req?"Must register under OVR. Both limbs are exceeded.":"OVR registration is not required (both limbs must be exceeded).",req?"check":"pass"],
            ["Deadline","Retrospective basis (a calendar year): register within 30 days after the end of the quarter in which the threshold is reached. Prospective basis (the next 12 months): within 30 days from the date of the forecast (L1 slide 19; First Schedule paras 1A(1) and (5))."]].concat(end);}
          const r=p>1000000,q=n>1000000;
          return [["Retrospective basis",r?"Exceeded S$1m in the calendar year: liable.":"Not exceeded."],["Prospective basis",q?"Expected to exceed S$1m in the next 12 months: liable.":"Not expected to exceed."],["Result",r||q?"Compulsory registration (First Schedule para 1(1) GSTA).":"Not liable. Voluntary registration is possible (para 8), for at least 2 years.",r||q?"check":"pass"],
            ["What counts","Taxable supplies made in Singapore, including zero-rated supplies such as exported goods (L1 transcript 00:19:55–00:20:20). Exempt supplies are not taxable supplies (L1 slide 14). The examiner said zero-rating and exemption details will not be examined (Contact Session 2 transcript 00:02:51–00:05:13)."]].concat(end);},
        "'Exceeded' means more than S$1m; exactly S$1m does not trigger registration. Zero-rated supplies still count towards the threshold. OVR needs BOTH limbs, and its deadline runs from the end of the quarter (retrospective) or from the date of the forecast (prospective), not from the end of the year.",
        "SILE Taxation Lecture 1 (CIT and GST) slides 14–19 (s 8 GSTA, First Schedule paras 1(1), 1A and 8, OVR thresholds and registration deadlines) and transcript 00:19:22–00:20:53; GST rate 9% from 1 Jan 2024 (slide 12); Lecture 3 slides 4–5 (deregistration on liquidation, striking off)."),{
          facts:"An overseas streaming service has S$5m global turnover and S$80,000 of B2C sales to Singapore.",method:["Global > S$1m: yes.","Remote services > S$100,000: no.","Both limbs are needed."],memory:"OVR: S$1m global AND S$100k Singapore B2C.",
          question:"Must it register under OVR?",options:[["No","Correct. The S$100,000 limb is not met."],["Yes","Both limbs must be exceeded."]],key:0}),
      taxStamp:withTutor(spec(taxation,"Stamp duty on shares — transfer or new issue",/\b(?:stamp duty|stamp duties|additional conveyance duty|\bacd\b|new shares|allot(?:ment|ted)|issue of shares|share issuance|0\.2%)\b/i,
        "Stamp duty is a tax on instruments. A transfer of existing shares in a Singapore company is stamped at 0.2% of the higher of the consideration and the market value. An issue (allotment) of new shares is not a transfer, so ordinary share-transfer duty does not arise. Additional conveyance duty (ACD) can apply on top where the company holds Singapore residential property.",
        [choice("kind","What happens to the shares?","transfer",[["transfer","Existing shares are transferred (sold or moved within a group)"],["issue","New shares are issued (allotted)"],["liquidation","A holding company is liquidated and its shares in a subsidiary pass to its parent (distribution in specie)"],["assets","Business assets are sold"]]),
         {...choice("target","Whose shares are they?","",[["sg","Shares in a Singapore company"],["foreignReg","Shares in a foreign company with a share or branch register in Singapore"],["foreignNo","Shares in a foreign company with no Singapore share or branch register"]]),optional:true,when:v=>["transfer","liquidation"].includes(v.kind)},
         {...amountField("price","Consideration (S$)","5000000"),when:v=>v.kind!=="issue"&&v.kind!=="liquidation"},
         {...amountField("value","Market value of the shares (S$; net asset value if there is no market value)","6250000"),when:v=>v.kind!=="issue"},
         {...yesNo("residential","Does the company (directly or through >50% subsidiaries) hold Singapore residential property?","no"),when:v=>v.kind!=="issue"&&v.kind!=="assets"},
         {...choice("executed","Where was the instrument signed? (optional)","",[["sg","In Singapore"],["abroad","Outside Singapore"]]),optional:true,when:v=>v.kind!=="issue"},
         {...dateField("signed","Date signed (optional)","2026-03-02",true),when:v=>v.kind!=="issue"},
         {...dateField("received","Date first received in Singapore, if signed abroad (optional)","2026-03-10",true),when:v=>v.kind!=="issue"},
         {...choice("relief","Is stamp duty relief for a restructuring being considered? (optional)","",[["no","No"],["yes","Yes — intra-group reconstruction, amalgamation or transfer between associated entities"]]),optional:true,when:v=>v.kind==="transfer"||v.kind==="assets"}],
        v=>{
          if(v.kind==="issue")return [["Ordinary share duty","None. An allotment of new shares is not a transfer of shares.","pass"],["Reminder","Compare a transfer: 0.2% × the higher of consideration and market value."]];
          const deadline=()=>{
            const s=v.signed?date(v.signed,"date signed"):null, r=v.received&&v.executed==="abroad"?date(v.received,"date received"):null;
            if(r!==null&&s!==null&&r<s)throw new Error("The date received in Singapore cannot be before the date signed.");
            const base=[["When payable (s 46 SDA)",v.executed==="sg"?"Within 14 days after it is signed in Singapore"+(s!==null?": by "+plusDays(s,14)+".":"."):
              v.executed==="abroad"?"Within 30 days after it is received in Singapore"+(r!==null?": by "+plusDays(r,30)+".":" (enter the date received to calculate).")+" Signing abroad does not avoid duty.":
              "Signed in Singapore: within 14 days after signing. Signed abroad: within 30 days after it is received in Singapore (L2 slide 9)."]];
            if(v.relief==="yes")base.push(["Restructuring relief (s 15 SDA)","Relief under the Reconstruction Rules or the Associated Permitted Entities Rules may remove the duty if their highly prescriptive conditions are met. Apply within 14 days of signing in Singapore, or 30 days from signing if signed entirely outside Singapore, whether or not it is received in Singapore"+
              (s!==null?": by "+plusDays(s,v.executed==="abroad"?30:14)+(v.executed?"":" (if signed in Singapore)"):"")+". Post-relief conditions apply, e.g. a 2-year moratorium (L3 slides 10–13; transcript 00:13:35–00:15:39). Relief is available for share or asset transfers if the conditions are met (L3 slide 13)."]);
            if(v.kind!=="assets")base.push(["Until duty is paid or relief granted","The share transfer cannot be completed: the register of members cannot be updated (Contact Session 2 transcript 00:13:40–00:13:52)."]);
            return base;};
          if(v.kind==="assets")return [["Duty","Depends on whether chargeable property is transferred in the asset sale: shares in a Singapore company (or a foreign company with a Singapore register) or Singapore immovable property (L2 slides 9 and 19). Other assets, such as plant or IP, are not on that list."]].concat(deadline());
          if(v.target==="foreignNo")return [["Ordinary share duty","Outside the charge. Duty applies to instruments transferring shares in a Singapore company, or in a foreign company that keeps a share or branch register in Singapore (L2 slide 9). Check whether Singapore immovable property also moves.","pass"]];
          const m=amount(v,"value");
          if(v.kind==="liquidation")return [["Duty","Stamp duty is triggered on the transfer of the subsidiary's Singapore shares to the parent: 0.2% of market value (there is no consideration) = "+money(Math.round(m*0.002))+" (Contact Session 2 transcript 00:09:28–00:10:18).","check"],
            ["Relief","Not available. Stamp duty relief does not apply where no consideration is given, as in a liquidation distribution in specie (Contact Session 2 transcript 00:09:28–00:10:18). A liquidation is not a duty-free route.","check"],
            ["ACD",v.residential==="yes"?"Additional conveyance duty may also apply (in addition to stamp duty).":"Not indicated."]].concat(deadline().filter(r=>!/relief/i.test(r[0])));
          const p=amount(v,"price"), base=Math.max(p,m);
          return [["Dutiable value","Higher of "+money(p)+" and "+money(m)+" = "+money(base)+(v.target?"":". Assumes shares in a Singapore company or a foreign company with a Singapore share register.")],["Stamp duty at 0.2%",money(Math.round(base*0.002)),"check"],["ACD",v.residential==="yes"?"Additional conveyance duty may also apply (in addition to stamp duty).":"Not indicated."]].concat(deadline());},
        "Watch for a new issue disguised as a 'transfer' question. 'Higher of' means you never stamp on a lower price. Shares in a foreign company with no Singapore register are outside the charge, but a foreign holding company does not take Singapore shares outside it. A liquidation in specie still triggers duty, and relief is not available because there is no consideration. For relief applications on documents signed abroad, the 30 days run from signing, not from receipt.",
        "SILE Taxation Lecture 2 slides 9–10 and 19 (chargeable instruments: shares in a Singapore company or a foreign company with a Singapore share or branch register, Singapore immovable property; s 46 SDA 14/30-day payment; 0.2% of the higher of consideration or market value, NAV proxy; ACD); Lecture 3 slides 9–13 and transcript 00:13:35–00:15:39 (s 32C; s 15 SDA relief, application deadlines, moratorium); Contact Session 2 transcript 00:09:28–00:10:18, 00:13:40–00:13:52 (liquidation in specie: duty and no relief; no transfer without duty or relief); SILE M&A Lecture 1 transcript 00:13:54."),{
          facts:"Ultimate Pte Ltd issues 10,000 new shares to Mighty Pte Ltd for S$5m.",method:["Is this a transfer of existing shares? No, it is a new issue.","No ordinary share-transfer duty."],memory:"Issue ≠ transfer.",
          question:"Stamp duty?",options:[["None","Correct (TAX-D25-56 D)."],["S$10,000","That treats the issue as a transfer at S$5m."],["S$12,500","That uses a 25% × NAV transfer value."]],key:0}),
      taxWht:withTutor(spec(taxation,"Withholding tax on royalties paid to non-residents",/\b(?:withholding tax|withhold|royalt(?:y|ies)|section 12\(7\)|section 43\(3a\)|non.resident)\b/i,
        "A royalty for the use of movable property is deemed Singapore-sourced if it is borne by a Singapore resident or permanent establishment, or is deductible against Singapore income. Paying it to a non-resident attracts withholding tax at 10% of the gross amount. The payer must withhold it, and a tax treaty may reduce the rate.",
        [{...choice("payment","What is being paid? (optional; royalty if blank)","",[["royalty","A royalty for the use of movable property (incl. IP)"],["interest","Interest on a loan"]]),optional:true},
         amountField("gross","Gross payment (S$)","100000"),yesNo("deemed","Deemed Singapore-sourced? (Royalty: borne by a Singapore resident or PE, or deductible against Singapore income.)","yes"),yesNo("resident","Is the recipient a Singapore tax resident?","no"),
         {...amountField("treaty","Treaty rate if the treaty conditions are met (%; leave blank if none)",""),optional:true}],
        v=>{const interest=v.payment==="interest", g=amount(v,"gross"), std=interest?1500:1000;
          if(v.resident==="yes")return [["Result","No withholding: the recipient is resident.","pass"]];
          if(v.deemed!=="yes")return [["Result",interest?"Not deemed Singapore-sourced under s 12(6) on these facts. The detailed s 12(6) conditions are not set out in the SILE slides — check the question wording.":"Not deemed Singapore-sourced under s 12(7) on these facts, so check the source rules.","pass"]];
          const blank=String(v.treaty??"").trim()==="";
          const t=blank?null:pct(v,"treaty"), r=t===null?std:Math.min(t,std);
          return [["Rate",(r/100)+"% of the gross payment ("+(interest?"interest, s 12(6); L3 slide 17":"royalty, s 43(3A); L2 slide 22")+(t!==null&&t<std?"; reduced treaty rate":"; a treaty may reduce it")+")"],
            ["Tax to withhold",money(Math.round(g*r/10000)),"check"],
            ["Who pays","The payer withholds and pays IRAS; the economic burden can be shifted by contract (L2 slide 23)."],
            ["Treaty",t===null?"No treaty rate entered, so the standard "+(std/100)+"% applies. A treaty may reduce it if its conditions are met (e.g. Singapore–Germany 8% on royalties, L2 slide 23).":t>=std?"The treaty rate entered is not lower than the standard "+(std/100)+"%, so the standard rate is used.":"Treaty rate "+(t/100)+"% used: check that the recipient is resident in the treaty country and meets the conditions."]];},
        "The rate applies to the GROSS payment. Royalties: 10%. Interest: 15%. 17% is the corporate rate, not a withholding rate. The payer must withhold even if the contract shifts the economic cost.",
        "SILE Taxation Lecture 2 slides 22–23 (ss 12(7), 43(3A) ITA: royalties deemed sourced, 10% of the gross payment, payer's obligation, treaty reduction, Germany 8%); Lecture 3 slide 17 and transcript 00:18:44–00:19:30 (interest, s 12(6), 15%, treaty reduction)."),{
          facts:"A Singapore company pays a S$100,000 royalty to a non-resident licensor.",method:["Deemed Singapore-sourced (borne by a resident).","10% of the gross amount."],memory:"Royalty WHT = 10% gross.",
          question:"Withholding?",options:[["S$10,000","Correct."],["S$17,000","17% is the corporate tax rate."]],key:0}),
      tax13W:withTutor(spec(taxation,"Share disposal gains — section 13W safe harbour",/\b(?:13w|safe harbour|disposal of (?:ordinary )?shares|gain on (?:the )?(?:sale|disposal) of shares|capital gains?|badges of trade)\b/i,
        "Singapore does not tax capital gains, but deciding whether a gain is capital or income is fact-sensitive (badges of trade). Section 13W gives certainty: a company's gain on disposing of ordinary shares is exempt if, for a continuous period of at least 24 months before the disposal, it legally and beneficially owned at least 20% of the ordinary shares (disposals from 1 June 2012 to 31 December 2027, among other conditions).",
        [amountField("holding","Shareholding legally and beneficially owned (%)","25"),amountField("months","Continuous months held immediately before disposal","30"),dateField("disposal","Disposal date","2026-03-01"),
         {...choice("shareType","Type of shares (optional; ordinary if blank)","",[["ordinary","Ordinary shares"],["preference","Preference shares"]]),optional:true}],
        v=>{const h=pct(v,"holding"),m=whole(v,"months"),dd=date(v.disposal,"disposal date");const inWindow=dd>=Date.UTC(2012,5,1)&&dd<=Date.UTC(2027,11,31);
          const amended=dd>=Date.UTC(2026,0,1), pref=v.shareType==="preference";
          if(pref)return [["Preference shares",amended?"Disposal on or after 1 January 2026: the amended s 13W also covers preference shares (Contact Session 1 transcript 00:03:40–00:05:06, 00:07:39–00:08:06). The conditions for preference shares are not covered in SILE materials — check the question wording.":"Disposal before 1 January 2026: s 13W covered ordinary shares only, so it does not apply. Use the badges of trade (L2 slides 4–5).",amended?"check":"pass"],
            ["Exam note","The examiner said s 13W will not be examined (Contact Session 1 transcript 00:04:24–00:04:40)."]];
          const ok=h>=2000&&m>=24&&inWindow;
          return [["20% test",h>=2000?"Met.":"Not met (below 20%)."],["24-month test",m>=24?"Met.":"Not met."],["Disposal window",inWindow?"Within 1 Jun 2012 – 31 Dec 2027.":"Outside the window."],["Result",ok?"The safe harbour may apply (subject to the other statutory conditions).":"The safe harbour does not apply, so a badges-of-trade analysis is needed. For foreign assets, also check s 10L.",ok?"pass":"check"],
            ["2026 amendment","From 1 January 2026 s 13W also covers preference shares and applies a group basis to who holds the shares (Contact Session 1 transcript 00:03:40–00:05:06, 00:07:39–00:08:06). The slide (L2 slide 5) still states the ordinary-shares version."+(amended?" This disposal is after the amendment, so check the amended conditions.":"")],
            ["Exam note","The examiner said s 13W will not be examined because the slides were not updated (Contact Session 1 transcript 00:04:24–00:04:40). Exam questions on share gains turn on capital versus revenue (badges of trade) and s 10L."]];},
        "s 13W is a safe harbour, not the only way a gain can be capital. Foreign-situs share gains received in Singapore may fall under s 10L. The examiner has said s 13W itself is not examinable.",
        "SILE Taxation Lecture 2 slides 4–5 (capital vs revenue on a share sale; s 13W) and Lecture 1 slide 5 (income vs capital, badges of trade); Contact Session 1 transcript 00:03:40–00:08:06 (2026 amendment: preference shares, group basis; s 13W not examined)."),{
          facts:"A company sells a 25% stake held for 30 months, disposing on 1 March 2026.",method:["At least 20%: yes.","At least 24 months: yes.","Within the window: yes."],memory:"20% for 24 months.",
          question:"Safe harbour?",options:[["Yes, subject to other conditions","Correct."],["No, capital gains are taxed","Singapore has no capital gains tax."]],key:0}),
      gstNet:withTutor(spec(taxation,"GST inclusive price, output tax and net GST",/\b(?:gst inclusive|gst exclusive|gst fraction|gst calculation|\bgst\b|output tax|input tax|9\/109)\b/i,
        "For a standard-rated sale, add GST to a price stated before tax. If the price already contains GST, extract the tax part. Subtract only input tax you have already checked is claimable.",
        [amountField("price","Supply price","10900"),choice("basis","Is that price before or after GST?","gross",[["gross","GST-inclusive"],["net","GST-exclusive"]]),
         amountField("input","Claimable input GST for this illustration","540")],gstPrice,
        "This tool assumes the 9% standard rate for the stated supply. Establish the correct rate, registration and claimability before using the numbers. Zero-rated, exempt and special cases are separate. The examiner said there are no computational questions, so use this to check your understanding of the rate.",
        "SILE Taxation Lecture 1 slide 12 (GST rate 9% from 1 January 2024) and slides 13–14 (when GST is charged: a taxable supply by a taxable person in Singapore in the course of business). The 9/109 fraction is arithmetic from the 9% rate. Input tax rules are not set out in the SILE slides. Contact Session 1 transcript 00:14:24–00:14:35 (no computational questions)."),{
          facts:"A standard-rated price of S$10,900 already includes GST. Assume S$540 of input tax can be claimed.",
          method:["Determine whether the price includes tax.","Use 9/109 to extract GST or 9% to add it.","Subtract claimable input GST from output GST."],
          memory:"Already inside the price: 9/109. Going on top: 9%.",
          question:"How much output GST is inside S$10,900?",
          options:[["S$981","That multiplies an already tax-inclusive figure by 9%."],
                   ["S$900","Correct. S$10,900 × 9/109 = S$900."],
                   ["S$360","That is net GST after deducting the given claimable input tax."]],key:1,
          links:[["IRAS current GST rates",irasGST]]
        }),
      taxForeignGain:withTutor(spec(taxation,"Is it taxable in Singapore? Source, receipt and s 10L",/\b(?:section 10\(1\)|s ?10\(1\)|section 10\(25\)|s ?10\(25\)|10\(25\)|section 10l|s ?10l|\b10l\b|foreign.sourced|foreign source|received in singapore|remitted|remittance|foreign assets?|charging provision|accruing in or derived from|economic substance|excluded entity|capital gains? tax)\b/i,
        "Singapore taxes income, not capital gains. Singapore-sourced income is taxed whether or not it is received here. Foreign-sourced income is taxed only if it is received, or treated as received, in Singapore under s 10(25). Section 10L adds a charge on gains from disposing of foreign assets on or after 1 January 2024 when the gain is received in Singapore, even if the gain is capital, unless an exception applies.",
        [choice("kind","What is it?","gain",[["income","Income: trading profits, interest, dividends, royalties, rent and similar"],["gain","A gain on disposal of an asset"]]),
         {...choice("source","Where does the income come from?","foreign",[["sg","Singapore-sourced: the activities that earn it take place in Singapore"],["foreign","Foreign-sourced"]]),when:v=>v.kind==="income"||(v.kind==="gain"&&v.nature==="revenue")},
         {...choice("nature","Is the gain capital or revenue?","capital",[["revenue","Revenue: e.g. made in the course of a trade in such assets"],["capital","Capital"],["unclear","Unclear: apply the badges of trade"]]),when:v=>v.kind==="gain"},
         {...choice("asset","What was disposed of?","foreignShares",[["sgAsset","An asset situated in Singapore"],["foreignAsset","Movable or immovable property situated outside Singapore"],["foreignShares","Shares in a foreign company (e.g. a foreign subsidiary)"],["ip","Intellectual property rights"]]),when:v=>v.kind==="gain"&&v.nature!=="revenue"},
         {...choice("ipOwner","Where is the owner of the IP tax resident?","sg",[["sg","Singapore"],["foreign","Outside Singapore"]]),when:v=>v.kind==="gain"&&v.nature!=="revenue"&&v.asset==="ip"},
         {...dateField("disposal","Disposal date (optional)","2026-03-01",true),when:v=>v.kind!=="income"&&v.nature!=="revenue"},
         {...choice("receipt","What happened to the money?","remit",[["remit","Remitted to, transmitted or brought into Singapore (e.g. paid into a Singapore bank account)"],["debt","Used to pay a debt of a trade or business carried on in Singapore"],["movable","Used to buy movable property that is brought into Singapore"],["overseas","Kept in, or paid into, a bank account outside Singapore only"],["unknown","Not known"]]),
           when:v=>(v.kind==="income"&&v.source==="foreign")||(v.kind==="gain"&&v.nature==="revenue"&&v.source==="foreign")||(v.kind==="gain"&&v.nature!=="revenue"&&!(v.asset==="sgAsset"||(v.asset==="ip"&&v.ipOwner==="sg")))},
         {...choice("nexus","Who is the seller? (optional)","",[["sg","Incorporated, registered or operating in Singapore"],["none","A foreign entity not incorporated, registered or operating in or from Singapore"]]),optional:true,when:v=>v.kind==="gain"&&v.nature!=="revenue"},
         {...choice("exception","Any s 10L exception? (optional)","",[["none","None"],["incentive","The seller has a Singapore tax incentive (requires real economic activity)"],["substance","The seller falls within the 'excluded entity' definition and has adequate economic substance in Singapore"]]),optional:true,when:v=>v.kind==="gain"&&v.nature!=="revenue"}],
        v=>{
          const receiptRow=(rule)=>({remit:["Received in Singapore","Yes: remitted to, transmitted or brought into Singapore ("+rule+"(a); L1 slide 7).",true],
            debt:["Received in Singapore","Yes: applied to a debt of a trade or business carried on in Singapore ("+rule+"(b); L1 slide 7). This counts even though no money enters Singapore (L1 transcript 00:13:05–00:14:06).",true],
            movable:["Received in Singapore","Yes: used to buy movable property brought into Singapore ("+rule+"(c); L1 slide 7).",true],
            overseas:["Received in Singapore","No. A bank account outside Singapore is not one of the s 10(25) routes. 'Remitted to a bank account anywhere in the world' is not receipt in Singapore.",false],
            unknown:["Received in Singapore","Check the three s 10(25) routes: (a) remitted or brought in; (b) applied to a Singapore trade debt; (c) used to buy movable property brought into Singapore.",null]})[v.receipt]||["Received in Singapore","Check the s 10(25) routes.",null];
          const dates=["Dates not to mix up","s 10L: disposals on or after 1 January 2024. Pillar 2 in Singapore: financial years beginning on or after 1 January 2025 (L4 transcript 00:01:26–00:03:13)."];
          const incomePath=(label)=>{
            if(v.source==="sg")return [["Charge",label+" Charged under s 10(1) (L1 slide 4). The corporate rate is 17% (L1 slide 3)."],["Source","Singapore-sourced income is taxed regardless of receipt. Source is a question of fact: where did the activities that earned it take place (Comptroller v HY; L1 slide 6)?"],["Result","Taxable in Singapore.","check"]];
            const [l,t,ok]=receiptRow("s 10(25)");
            return [["Charge",label+" Foreign-sourced income is taxed only if received or treated as received in Singapore (s 10(1); L1 slides 4 and 7)."],[l,t],["Result",ok===true?"Taxable in Singapore (received under s 10(25)).":ok===false?"Not taxable in Singapore on these facts: foreign-sourced and not received in Singapore.":"Depends on receipt.",ok===true?"check":ok===false?"pass":undefined]];
          };
          if(v.kind==="income")return incomePath("Income (s 10(1)(a)–(g), e.g. trading profits (a), interest (d), royalties and rent (f), other income-type gains (g)).");
          if(v.nature==="revenue")return incomePath("A revenue gain is income: trading gains fall under s 10(1)(a), other gains of an income nature under s 10(1)(g).").concat([dates]);
          const rows=[];
          if(v.nature==="unclear")rows.push(["Capital or revenue?","Apply the badges of trade (NP v Comptroller; L1 slide 5; L2 slide 4). If revenue, it is income: taxable if Singapore-sourced, or if foreign-sourced and received. If capital, there is no capital gains tax, but s 10L may still apply to a foreign asset. The rows below assume the gain is capital."]);
          if(v.asset==="sgAsset"||(v.asset==="ip"&&v.ipOwner==="sg")){
            rows.push(["Asset",v.asset==="ip"?"IP is situated where its owner is tax resident (s 10L(15); L4 transcript 00:07:05–00:07:38). A Singapore-resident owner's IP is a Singapore asset.":"A Singapore asset."],
              ["s 10L","Does not apply: s 10L covers only foreign assets."],["Result","Not taxable: Singapore has no capital gains tax (L1 slide 5; L2 slide 4).","pass"],dates);
            return rows;
          }
          rows.push(["Asset",{foreignAsset:"Movable or immovable property situated outside Singapore at the time of disposal is a foreign asset (L4 transcript 00:06:43–00:07:05).",
            foreignShares:"Shares in a foreign company: treat as a foreign asset unless the situs rules in s 10L(15) say otherwise. The lecture explains only the IP rule (L4 transcript 00:06:43–00:07:38).",
            ip:"IP owned by a non-Singapore-resident owner is situated outside Singapore, so it is a foreign asset (s 10L(15); L4 transcript 00:07:05–00:07:38)."}[v.asset]]);
          const d=v.disposal?date(v.disposal,"disposal date"):null, early=d!==null&&d<Date.UTC(2024,0,1);
          rows.push(["Disposal date",d===null?"s 10L applies to disposals on or after 1 January 2024. Enter the date to check.":early?"Before 1 January 2024: s 10L does not apply, and a foreign capital gain was not taxable even if received (L4 transcript 00:02:46–00:03:13).":"On or after 1 January 2024: within the s 10L period."]);
          const [l,t,ok]=receiptRow("s 10L(9), which mirrors s 10(25):");
          rows.push([l,t+" The s 10L receipt rules are the same as s 10(25) (L4 transcript 00:03:24–00:04:28)."]);
          if(v.nexus==="none")rows.push(["Singapore nexus","IRAS's e-Tax Guide says a foreign business with no nexus to Singapore is outside s 10L. This is administrative guidance, not law (L4 transcript 00:04:28–00:05:03; Contact Session 2 transcript 00:10:39–00:10:58)."]);
          if(v.exception==="incentive"||v.exception==="substance")rows.push(["Exception","Section 10L does not apply to entities with certain Singapore tax incentives, or to entities within the 'excluded entity' definition that have adequate economic substance in Singapore (L4 transcript 00:05:06–00:06:40). The detailed definitions are in s 10L and the e-Tax Guide; the SILE materials give only this outline — check the question wording."]);
          const outside=early||ok===false||v.nexus==="none"||v.exception==="incentive"||v.exception==="substance";
          rows.push(["Result",outside?"Not taxed under s 10L on these facts. As a capital gain it is not otherwise taxable.":ok===true?"Section 10L: the gain is taxable as income even though it is capital in nature (L4 transcript 00:02:30–00:03:24; 00:07:41–00:08:34).":"Section 10L may apply: confirm receipt in Singapore.",outside?"pass":ok===true?"check":undefined],
            ["Irrelevant facts","Under the lecture's test, it does not matter who the buyer is or that the sale took place outside Singapore. What matters is: a foreign asset, a disposal on or after 1 January 2024, receipt in Singapore, and no exception."],dates);
          return rows;
        },
        "Receipt means one of the s 10(25) routes. A bank account outside Singapore is not one, but paying a Singapore trade debt counts even though no cash enters Singapore. A capital gain is no longer automatically safe: s 10L can tax a foreign-asset gain received in Singapore. Section 10L does not reach Singapore assets. Under the e-Tax Guide, a foreign entity with no Singapore nexus is outside s 10L (administrative guidance, not law). Do not mix up the dates: s 10L from 1 January 2024; Pillar 2 from financial years beginning on or after 1 January 2025.",
        "SILE Taxation Lecture 1 slides 3–7 and transcript 00:13:05–00:14:06 (17% rate; s 10(1)(a)–(g); no capital gains tax, badges of trade; Singapore-sourced income taxed regardless of receipt; s 10(25)); Lecture 2 slide 4; Lecture 4 transcript 00:02:00–00:08:34 (s 10L: foreign assets, disposals from 1 January 2024, receipt under s 10(25)-type rules, IRAS e-Tax Guide on nexus, incentive and excluded-entity exceptions, s 10L(15) IP situs); Contact Session 2 transcript 00:10:27–00:11:09."),{
          facts:"Singapore HoldCo sells shares in its foreign subsidiary in 2026. The gain is capital in nature and is paid into its Singapore bank account.",
          method:["Capital or revenue? Here, capital, so there is no ordinary charge.","Foreign asset, disposed of on or after 1 January 2024?","Received in Singapore under the s 10(25) routes? Any exception (incentive, excluded entity with substance, no nexus)?"],
          memory:"Foreign asset + on/after 1 Jan 2024 + received in Singapore + no exception = s 10L.",
          question:"Is the gain taxable?",
          options:[["Yes, s 10L may tax it even though it is a capital gain","Correct (L4 transcript 00:02:30–00:04:28)."],
                   ["No, because capital gains are never taxed in Singapore","Section 10L changed this for foreign-asset gains received in Singapore."],
                   ["No, because the sale took place outside Singapore","The lecture's test turns on receipt, not on where the sale takes place."]],key:0}),
      taxDeduction:withTutor(spec(taxation,"Can this cost be deducted or relieved? (ss 14, 15, 19, 19A, 19B)",/\b(?:deduct\w*|deduction|section 14|s ?14\(1\)|section 15|s ?15\(1\)|wholly and exclusively|capital allowances?|plant (?:or|and) machinery|section 19a?|s ?19a?\b|section 19b|s ?19b|writing.down allowance|balancing charge|tax written down|twdv|interest expense|borrowing costs?|direct link|andermatt|jd ltd|\bzf\b|repairs?|renewal)\b/i,
        "A revenue expense is deductible under s 14(1) if it is wholly and exclusively incurred in producing the income, and s 15(1) does not bar it (e.g. as capital). Specific deductions in s 14(1) include interest, rent, repairs, bad debts and CPF contributions. Capital spending is not deductible, but plant or machinery can attract capital allowances (s 19 or s 19A), and IP rights can attract s 19B writing-down allowances. Selling an asset for more than its tax written down value triggers a balancing charge.",
        [choice("item","What is the cost?","interest",[["expense","A revenue (running) expense"],["rent","Rent for business premises"],["repair","Repair or renewal of tools or equipment"],["interest","Interest on money borrowed"],["otherBorrow","Another borrowing cost (e.g. a fee)"],["plant","Buying plant or machinery"],["building","Buying or building a building"],["ip","Buying IP rights"],["goodwill","Goodwill, customer lists or work-process information"],["disposal","Selling an asset on which allowances were claimed"]]),
         {...yesNo("wholly","Was it wholly and exclusively incurred in producing the income?","yes"),when:v=>v.item==="expense"},
         {...yesNo("capital","Is it capital in nature (an enduring asset, or capital employed)?","no"),when:v=>v.item==="expense"},
         {...yesNo("caClaimed","Has a capital allowance been claimed on this expenditure?","no"),when:v=>v.item==="repair"},
         {...yesNo("permanent","Does it reconstruct or rebuild premises, buildings or works of a permanent nature?","no"),when:v=>v.item==="repair"},
         {...choice("loanUse","What was the borrowed money used for?","asset",[["asset","To buy an asset or business that produces the income in question"],["capitalAsset","To buy a capital asset used in the trade (e.g. machinery)"],["onlent","On-lent interest-free, or used for something that produces no income"],["changed","To buy one asset (e.g. shares) when the income now comes from a different asset (e.g. property)"]]),when:v=>v.item==="interest"},
         {...yesNo("prescribed","Is it prescribed by regulations as payable in lieu of interest, or to reduce interest?","unknown"),when:v=>v.item==="otherBorrow"},
         {...yesNo("trade","Is a trade, profession or business carried on, and the asset acquired for it?","yes"),when:v=>v.item==="plant"||v.item==="ip"},
         {...amountField("cost","Original cost (S$)","500000"),when:v=>v.item==="disposal"},
         {...amountField("claimed","Allowances claimed so far (S$)","300000"),when:v=>v.item==="disposal"},
         {...amountField("proceeds","Disposal value (S$)","350000"),when:v=>v.item==="disposal"},
         {...yesNo("related","Sale between related parties, with both electing under s 24?","no"),optional:true,when:v=>v.item==="disposal"}],
        v=>{
          const ok=(t,src)=>[["Result",t,"pass"],["Rule",src]], no=(t,src)=>[["Result",t,"check"],["Rule",src]];
          switch(v.item){
            case "expense":
              if(v.wholly!=="yes")return no("Not deductible: it is not wholly and exclusively incurred in producing the income.","s 14(1) general deduction formula; s 15(1)(b) bars expenses not wholly and exclusively laid out to acquire the income (L1 slides 8 and 10).");
              if(v.capital==="yes")return no("Not deductible: capital expenditure is barred by s 15(1)(c), even if the asset is used wholly in the business. Look for a capital allowance (plant or machinery) or a s 19B allowance (IP) instead.","s 15(1)(c) (L1 slide 10); capital allowances (L1 slide 11).");
              return ok("Deductible under s 14(1) if it is a revenue expense wholly and exclusively incurred in producing the income.","s 14(1); s 15(1)(b), (c) (L1 slides 8 and 10).");
            case "rent":return ok("Deductible: rent for premises occupied to acquire the income is a specific deduction.","s 14(1)(b) (L1 slide 9).");
            case "repair":
              if(v.caClaimed==="yes")return no("Not deductible under s 14(1)(c): a capital allowance has been claimed on this expenditure.","s 14(1)(c): repair or renewal of tools and equipment is deductible only if no capital allowance is claimed (L1 slide 9).");
              if(v.permanent==="yes")return no("Not deductible under s 14(1)(c): it relates to reconstructing or rebuilding premises, buildings or works of a permanent nature.","s 14(1)(c) (L1 slide 9).");
              return ok("Deductible under s 14(1)(c): repair or renewal of tools and equipment, with no capital allowance claimed.","s 14(1)(c) (L1 slide 9).");
            case "interest":{
              const rule="s 14(1)(a): interest on money borrowed is deductible where it is payable on capital employed in acquiring the income. That requires a direct link between the money borrowed and the income produced (Andermatt), assessed against the particular income, not income generally (JD Ltd). The s 15(1)(c) capital bar does not apply to s 14(1)(a), so interest on a loan for a capital purchase can be deductible (L3 slides 14–16).";
              const wht=["If paid to a non-resident","Check interest withholding tax at 15% (s 12(6); L3 slide 17)."];
              if(v.loanUse==="onlent")return no("Not deductible: money on-lent interest-free, or used for something that produces no income, has no direct link to the income (JD Ltd: only interest attributable to income-producing assets).",rule).concat([wht]);
              if(v.loanUse==="changed")return no("Not deductible: as in Andermatt, the loan bought shares, but the income later came from property. Both the asset and the nature of the income (dividends to rent) changed, so the link is insufficient.",rule).concat([wht]);
              return ok(v.loanUse==="capitalAsset"?"Deductible under s 14(1)(a), even though the loan financed a capital asset, provided there is a direct link to the income the asset produces.":"Deductible under s 14(1)(a): a direct link exists between the borrowing and the income.",rule).concat([wht]);}
            case "otherBorrow":
              if(v.prescribed==="yes")return ok("Deductible under s 14(1)(a)(ii): a sum prescribed by regulations as payable in lieu of interest or for its reduction, if the direct link test is also met.","s 14(1)(a)(ii) (L3 slide 14).");
              return no(v.prescribed==="no"?"Not deductible under s 14(1)(a)(ii): only sums prescribed by regulations qualify. Other routes are not covered in SILE materials — check the question wording.":"Check the regulations: only prescribed sums in lieu of interest, or for its reduction, qualify under s 14(1)(a)(ii).","s 14(1)(a)(ii) (L3 slide 14).");
            case "plant":
              if(v.trade==="no")return no("No capital allowance: plant or machinery must be acquired for a trade, profession or business. The cost is capital, so it is not deductible either.","ss 19 and 19A; s 15(1)(c) (L1 slides 10–11).");
              return ok("Not deductible as an expense (capital, s 15(1)(c)), but capital allowances are available: s 19, or s 19A on an accelerated basis over three years in lieu of s 19.","ss 19 and 19A (L1 slide 11). Selling it later may trigger a balancing charge (L2 slide 18).");
            case "building":return no("No capital allowance: capital allowances are for plant or machinery, not buildings (ZF v Comptroller). As capital expenditure it is not deductible.","L1 slides 10–11.");
            case "ip":
              if(v.trade==="no")return no("No s 19B allowance: it is available only to a company carrying on a trade or business that acquires the IP rights for use in it.","s 19B (L2 slide 20).");
              return ok("s 19B writing-down allowance on the capital cost of acquiring IP rights for use in the trade or business, on a straight-line basis over 5, 10 or 15 years by election. 'IP rights' means rights in patents, copyright, trade marks, registered designs, geographical indications, layout-designs, trade secrets or commercially valuable information, and plant varieties (s 19B(11)).","s 19B(11) and (11A) (L2 slides 20–21). On a sale or assignment, no further allowance is given and a balancing charge may arise.");
            case "goodwill":return no("No s 19B allowance. Customer information, customer lists and work-process information are excluded from 'IP rights' (s 19B(11A)), and goodwill is not in the s 19B(11) list. Not every intangible is qualifying IP.","s 19B(11), (11A) (L2 slide 20).");
            case "disposal":{
              const c=amount(v,"cost"),a=amount(v,"claimed"),p=amount(v,"proceeds");if(a>c)throw new Error("Allowances claimed cannot exceed cost.");
              const tw=c-a;
              if(v.related==="yes")return [["Tax written down value",money(c)+" − "+money(a)+" = "+money(tw)],["Result","s 24 election: for certain sales between related parties, buyer and seller can elect to treat the TWDV as the sale price, so the seller has no balancing charge.","pass"],["Rule","L2 slide 18."]];
              return [["Tax written down value",money(c)+" − "+money(a)+" = "+money(tw)],
                ["Result",p>tw?"Balancing charge: "+money(p)+" − "+money(tw)+" = "+money(p-tw)+", taxable as income. It claws back excess allowances.":"No balancing charge: the disposal value does not exceed the TWDV.",p>tw?"check":"pass"],
                ["Rule","A balancing charge arises when the disposal value exceeds the TWDV (L2 slide 18). The slides give no cap on the charge and do not cover balancing allowances — check the question wording."]];}
          }
          return [["Result","Choose the cost."]];
        },
        "Using an asset wholly in the business does not make its capital cost deductible. Interest on a loan for a capital purchase can still be deductible under s 14(1)(a), because the s 15(1)(c) bar does not apply to it. Not all IP qualifies for s 19B: customer lists and work-process information do not. Plant and machinery can attract capital allowances; buildings cannot.",
        "SILE Taxation Lecture 1 slides 8–11 (s 14(1), specific deductions in s 14(1)(a)–(e), s 15(1)(b) and (c), capital allowances under ss 19 and 19A, ZF); Lecture 2 slides 18 and 20–21 (balancing charge, s 24 election, s 19B and s 19B(11), (11A)); Lecture 3 slides 14–17 (s 14(1)(a) and the direct link test: Andermatt, JD Ltd; s 15(1)(c) not applicable; interest WHT 15%)."),{
          facts:"A company borrows to buy machinery used in its trade. It also on-lends part of the loan interest-free to a sister company.",
          method:["Machinery is capital: no s 14(1) deduction, but capital allowances under s 19 or s 19A.","Interest on the machinery loan: s 14(1)(a) with a direct link; the s 15(1)(c) bar does not apply.","Interest on the on-lent part: no direct link (JD Ltd), so it is not deductible."],
          memory:"Capital is not deductible, but interest on capital can be. Plant gets capital allowances; buildings do not.",
          question:"Is interest on the part on-lent interest-free deductible?",
          options:[["No, there is no direct link to income","Correct (JD Ltd; L3 slide 15)."],["Yes, all interest is deductible","Only interest with a direct link to 'the income' is deductible."],["No, because the loan is capital","The s 15(1)(c) bar does not apply to s 14(1)(a) (L3 slide 16)."]],key:0}),
      taxDealRoute:withTutor(spec(taxation,"Tax map for a deal: share sale, asset sale, liquidation or amalgamation",/\b(?:share sale|asset sale|business sale|share (?:deal|acquisition)|asset (?:deal|acquisition)|transfer of (?:a )?business|going concern|\btogc\b|liquidat\w*|in specie|striking.off|struck off|amalgamat\w*|section 34c|s ?34c|section 32c|reconstruction|restructur\w*|stamp duty relief|tax due diligence|tax (?:warrant(?:y|ies)|indemnit(?:y|ies))|indirect (?:share )?transfer|section 32|trading stock)\b/i,
        "Choose the deal route, then run through four taxes: income tax for the seller, the buyer's tax attributes, GST and stamp duty. A share sale moves the company with its history (and its tax problems). An asset sale moves selected assets and can trigger tax for the seller. A liquidation returns value to shareholders but loses tax attributes. A short-form amalgamation under s 34C can be tax-neutral.",
        [choice("route","Route","share",[["share","Share sale"],["asset","Asset or business sale"],["liquidation","Liquidation (members' voluntary winding up) or striking off"],["amalgamation","Short-form amalgamation (Companies Act s 215D)"]]),
         {...choice("targetCo","Shares in which kind of company? (optional)","",[["sg","A Singapore company"],["foreignReg","A foreign company with a share or branch register in Singapore"],["foreignNo","A foreign company with no Singapore share or branch register"]]),optional:true,when:v=>v.route==="share"},
         {...yesNo("revenueAccount","Does the seller hold the shares on revenue account (e.g. it trades in shares)?","no"),optional:true,when:v=>v.route==="share"},
         {...yesNo("chargeable","Do Singapore shares or Singapore immovable property pass to someone else?","yes"),optional:true,when:v=>v.route!=="share"},
         {...yesNo("gstRegistered","Is the seller (or the company being wound up) GST-registered?","yes"),optional:true,when:v=>v.route==="asset"||v.route==="liquidation"},
         {...yesNo("togc","Does the sale qualify as a transfer of a business as a going concern (all prescribed conditions met)?","unknown"),optional:true,when:v=>v.route==="asset"},
         {...yesNo("related","Is it a sale between related parties who can elect under s 24?","no"),optional:true,when:v=>v.route==="asset"},
         {...yesNo("s34c","Is a valid s 34C election made?","yes"),optional:true,when:v=>v.route==="amalgamation"},
         {...yesNo("bothGst","Are both companies GST-registered, with the survivor not joining a GST group?","yes"),optional:true,when:v=>v.route==="amalgamation"},
         {...yesNo("foreignAssets","Are foreign assets disposed of, with the proceeds received in Singapore?","no"),optional:true}],
        v=>{
          const r=v.route, rows=[];
          const income={share:v.revenueAccount==="yes"?"The seller holds the shares on revenue account, so the gain is income and taxable (L2 slide 4).":"No income tax if the gain is capital: Singapore has no capital gains tax. Capital or revenue is a question of fact (badges of trade). Shares held on revenue account, e.g. by a share trader, give a taxable gain (L2 slide 4). (Section 13W is not examinable: Contact Session 1.)",
            asset:"There is no exit tax on a business transfer. Each asset is looked at separately (L2 slide 16). Trading stock: valued at the price paid if the buyer carries on a trade in Singapore and can deduct the cost; otherwise at open market value (s 32; L2 slide 17). Plant and machinery: a balancing charge if the disposal value exceeds the tax written down value"+(v.related==="yes"?", but related parties can elect under s 24 to use the TWDV and avoid it (L2 slide 18).":"; s 24 relief is available only for certain related-party sales (L2 slide 18)."),
            liquidation:"There is no Singapore case or provision on liquidating distributions. Based on persuasive UK cases, a liquidating distribution is a return of capital, so it is not taxable (L3 slide 4).",
            amalgamation:v.s34c==="no"?"Without a valid s 34C election the amalgamation is not tax-neutral: look at each asset and liability transferred (L3 slide 6).":"With a valid s 34C election the amalgamation is generally tax-neutral. Assets and liabilities pass at net book value, and the survivor steps into the amalgamating company's shoes. Shares in an amalgamating company that are cancelled are treated as disposed of at cost. Trading stock can pass at net book value (L3 slides 6–7)."}[r];
          rows.push(["Income tax",income]);
          rows.push(["Tax attributes",{share:"They stay with the company. They can be used after the sale only if the shareholding test (and, for capital allowances, the same business test) is met; use the carry-forward tool (L2 slides 6–8, 19).",
            asset:"There is no carry-over of tax attributes to the buyer (L2 slide 19).",liquidation:"They are lost: unutilised capital allowances and losses are not carried over to the surviving group entities (L3 slide 4).",
            amalgamation:v.s34c==="no"?"No transfer without the s 34C election.":"Unabsorbed capital allowances, donations and losses can transfer to the survivor, subject to the same business and shareholding tests in ss 23 and 37. The survivor also inherits all outstanding tax liabilities (L3 slide 7)."}[r]]);
          rows.push(["GST",{share:"A transfer of shares is generally an exempt supply (L2 slide 5). The examiner said exemption and zero-rating details are not examined.",
            asset:v.gstRegistered==="no"?"A seller that is not registered (or required to be) is not a taxable person, so it does not charge GST (L1 slide 14).":v.togc==="yes"?"A transfer of a business as a going concern is an excluded transaction, so no GST is charged (L2 slide 16). There are six prescribed conditions (Contact Session 2 transcript 00:11:31–00:11:49).":"A GST-registered seller charges GST (9%) on asset sales in the course of business, unless the sale qualifies as a transfer of a business as a going concern, which is an excluded transaction (L2 slide 16; L1 slide 12).",
            liquidation:v.gstRegistered==="no"?"Not GST-registered: no deregistration needed.":"The company must also be deregistered for GST purposes (L3 slide 4). Before striking off, all assets and liabilities must be distributed or novated (L3 slide 5).",
            amalgamation:v.bothGst==="no"?"Ordinarily GST is charged on the transfer of assets between registered entities. The administrative TOGC concession for s 34C amalgamations needs both companies to be GST-registered and the survivor not to be in a GST group (L3 slide 8).":"No adverse GST: with a s 34C election and both companies GST-registered, the amalgamation generally qualifies automatically as a transfer of a going concern by administrative concession, unless the survivor will be in a GST group (L3 slide 8)."}[r]]);
          let duty;
          if(r==="share")duty=v.targetCo==="foreignNo"?"Outside the charge: duty applies to shares in a Singapore company, or a foreign company with a Singapore share or branch register (L2 slide 9).":"0.2% of the higher of the consideration and the market value (net asset value as a proxy by practice). Additional conveyance duty may also apply if residential property is held (L2 slides 9–10). Use the stamp duty tool.";
          if(r==="asset")duty=v.chargeable==="no"?"No duty unless chargeable property moves (L2 slide 19). Plant, stock and IP are not chargeable property on L2 slide 9.":"Duty applies to the chargeable property that moves, such as Singapore immovable property or shares (L2 slides 9 and 19).";
          if(r==="liquidation")duty=v.chargeable==="no"?"No chargeable property passes, so no duty on these facts.":"A distribution in specie of shares in a Singapore company triggers stamp duty, and relief is not available because there is no consideration (Contact Session 2 transcript 00:09:28–00:10:18). A liquidation is not a duty-free route.";
          if(r==="amalgamation")duty=v.chargeable==="no"?"No chargeable property vests, so no duty on these facts.":"Section 32C SDA: the notice of amalgamation is a deemed conveyance of chargeable property (Singapore immovable property, or shares registered in Singapore) vested in the survivor, so duty is triggered. Relief is most straightforward for a short-form amalgamation (L3 slides 9 and 13).";
          rows.push(["Stamp duty",duty,(r==="liquidation"&&v.chargeable!=="no")?"check":undefined]);
          if(r!=="liquidation"&&!(r==="share"&&v.targetCo==="foreignNo")&&v.chargeable!=="no")rows.push(["Timing and relief","Pay within 14 days of signing in Singapore, or 30 days after receipt in Singapore if signed abroad (s 46 SDA; L2 slide 9). Restructuring relief under s 15 SDA (Reconstruction Rules or APE Rules) may be available for share or asset transfers if the prescriptive conditions are met. Apply within 14 days of signing in Singapore, or 30 days from signing if signed entirely abroad, regardless of receipt (L3 slides 10–13). Without duty paid or relief granted, a share transfer cannot be registered (Contact Session 2 transcript 00:13:40–00:13:52)."]);
          rows.push(["Deal protection",{share:"Tax issues follow the sale, so the buyer needs tax due diligence, tax warranties and a tax indemnity, and the price may be affected (L2 slides 11–14, 19). Some countries, e.g. China and Indonesia, may tax an indirect transfer of a foreign subsidiary (L2 slide 15).",
            asset:"Tax issues generally do not follow the sale (L2 slide 19). Still check the specific assets and any indirect transfer issues abroad (L2 slide 15).",
            liquidation:"Order the steps carefully: a company that still holds shares in another entity should not disappear first (Contact Session 2 transcript 00:13:00–00:13:28).",
            amalgamation:"Short-form amalgamation applies only between a Singapore parent and its wholly owned Singapore subsidiary, or between wholly owned Singapore subsidiaries of the same parent. Pre-positioning share transfers may be needed, and they can have tax consequences (L3 slide 6)."}[r]]);
          if(v.foreignAssets==="yes")rows.push(["Foreign assets","A gain on a foreign asset disposed of on or after 1 January 2024 and received in Singapore may be taxed under s 10L even if capital. Use the s 10L tool (L4 transcript 00:02:00–00:08:34; Contact Session 2 transcript 00:10:27–00:11:09).","check"]);
          rows.push(["Also check","Pillar 2 for groups with more than €750 million of revenue: will the deal affect the effective tax rate or top-up tax (Contact Session 2 transcript 00:12:07–00:12:37)?"]);
          return rows;
        },
        "A foreign holding company does not take Singapore shares outside stamp duty when those shares move. A liquidation is not a duty-free route: a distribution in specie of Singapore shares triggers duty with no relief. The 0.2% rate is for shares; IP and plant are not chargeable property. An asset deal avoids inherited tax liabilities, but the seller may face a balancing charge or trading-stock valuation at market value. A share sale keeps the attributes only if the shareholding test is met.",
        "SILE Taxation Lecture 2 slides 4–19 (share sale vs asset sale: income tax, s 13W, GST exempt supply, ss 23/37, stamp duty and s 46 SDA, tax due diligence, warranties, indemnity, indirect transfer, no exit tax, TOGC, s 32, balancing charge and s 24, summary); Lecture 3 slides 4–13 (liquidation, striking off, s 34C amalgamation, short-form s 215D, GST TOGC concession, s 32C SDA, s 15 SDA relief and deadlines); Contact Session 1 (s 13W not examinable); Contact Session 2 transcript 00:09:28–00:13:52 (liquidation in specie; restructuring order of issues; six TOGC conditions; no transfer without duty or relief)."),{
          facts:"A group wants to remove an intermediate Singapore holding company by liquidating it. The holding company owns shares in a Singapore operating subsidiary.",
          method:["Income tax: is the liquidating distribution capital? Attributes are lost.","GST: deregister the liquidated company if registered.","Stamp duty: the in-specie transfer of the subsidiary's shares triggers duty, and relief is not available."],
          memory:"Liquidation: capital distribution, attributes lost, GST deregistration, duty with no relief.",
          question:"Can stamp duty relief be claimed on the in-specie transfer?",
          options:[["No, relief is not available where no consideration is given","Correct (Contact Session 2 transcript 00:09:28–00:10:18)."],["Yes, any intra-group transfer qualifies","Relief has prescriptive conditions and is not available here."],["No duty arises on a liquidation","Duty is triggered on the transfer of the subsidiary's shares."]],key:0}),
      pillar2Scope:withTutor(spec(taxation,"Pillar 2 — global minimum tax scope",/\b(?:pillar (?:2|two)|global minimum tax|minimum effective tax|\biir\b|income inclusion rule|qdmtt|domestic top.up|top.up tax|\butpr\b|undertaxed payments? rule|750 million|€750|globe)\b/i,
        "Pillar 2 is an OECD project for a global minimum effective tax rate of 15% for multinational groups with global revenue of more than €750 million. If a group's profits in a country are taxed below 15%, a top-up tax is collected, either in that country (domestic top-up tax) or by the parent's country (income inclusion rule). Singapore applies its rules from financial years beginning on or after 1 January 2025.",
        [amountField("revenue","Group's annual global revenue (€ million)","800"),
         {...dateField("fyStart","Start of the financial year in question (optional)","2025-07-01",true)},
         {...amountField("etr","Effective tax rate in Singapore for the group's Singapore entities (%, optional)","0"),optional:true},
         {...choice("parent","Where is the ultimate parent? (optional)","",[["foreign","Outside Singapore, in a country applying the IIR (e.g. France)"],["foreignNo","Outside Singapore, in a country without Pillar 2 rules (e.g. the US)"],["sg","Singapore"]]),optional:true}],
        v=>{
          const rev=amount(v,"revenue");const inScope=rev>75000;
          const fy=v.fyStart?date(v.fyStart,"financial year start"):null, sgOn=fy===null?null:fy>=Date.UTC(2025,0,1);
          const etrBlank=String(v.etr??"").trim()==="", etr=etrBlank?null:pct(v,"etr");
          const rows=[["Scope",inScope?"In scope: global revenue of more than €750 million (L4 transcript 00:09:08–00:09:31).":"Not in scope: the threshold is global revenue of more than €750 million (exactly €750 million is not more). Watch for an acquisition that takes the group over it (L4 transcript 00:14:12–00:14:44).",inScope?"check":"pass"]];
          if(!inScope)return rows.concat([["Other scope rules","Detailed scope rules (e.g. how many years are tested) are not covered in SILE materials — check the question wording."]]);
          rows.push(["Singapore start date",sgOn===null?"Financial years beginning on or after 1 January 2025. A company with a 1 July year starts on 1 July 2025 (L4 transcript 00:01:26–00:01:57).":sgOn?"This financial year begins on or after 1 January 2025, so Singapore's rules apply (L4 transcript 00:01:26–00:01:57).":"This financial year begins before 1 January 2025, so Singapore's rules do not yet apply (L4 transcript 00:01:26–00:01:57)."],
            ["Singapore's rules","Singapore implements the income inclusion rule (IIR) and a domestic top-up tax (QDMTT). It does not implement the undertaxed payments rule (UTPR) (L4 transcript 00:09:48–00:10:06)."]);
          if(etr!==null){
            if(etr>=1500)rows.push(["Top-up","Effective rate "+(etr/100)+"% is at least 15%: no top-up on this figure.","pass"]);
            else{const gap=(1500-etr)/100;
              rows.push(["Top-up rate","15% − "+(etr/100)+"% = "+gap+" percentage points."],
                ["Who collects it",sgOn===false?(v.parent==="foreign"?"Before Singapore's domestic top-up tax applies, the parent's country can collect the top-up under its IIR (France example: 15% collected in France in 2024; L4 transcript 00:12:19–00:13:25).":v.parent==="foreignNo"?"Singapore's rules do not yet apply and the parent's country has no Pillar 2 rules, so no top-up arises on these facts.":"Singapore's rules do not yet apply; check whether the parent's country applies an IIR."):
                  v.parent==="sg"?"A Singapore parent: Singapore's domestic top-up tax applies to the Singapore entities, and the Singapore IIR applies to low-taxed foreign subsidiaries.":
                  "Singapore's domestic top-up tax (QDMTT) collects it in Singapore. Because it is a qualified regime, the parent's country recognises it and its IIR is switched off (France example, L4 transcript 00:13:25–00:14:06).","check"]);}
          }
          rows.push(["What Pillar 2 is","A top-up tax to reach a 15% minimum effective rate, collected at the parent or subsidiary level. It works alongside the ordinary 17% corporate income tax and incentives (L4 transcript 00:10:40–00:11:00, 00:12:35–00:13:03)."],
            ["M&A","Check whether an acquisition takes the group over €750 million, or whether a target's group is already subject to Pillar 2 legislation elsewhere (L4 transcript 00:14:12–00:14:44)."],
            ["Dates not to mix up","Pillar 2: financial years beginning on or after 1 January 2025. Section 10L: disposals on or after 1 January 2024."]);
          return rows;
        },
        "The threshold is global revenue of more than €750 million, not Singapore revenue. Singapore applies the IIR and a domestic top-up tax, not the UTPR. Pillar 2 is a top-up to 15%, not a replacement for corporate income tax. Its start date (financial years beginning on or after 1 January 2025) is not the s 10L date (1 January 2024).",
        "SILE Taxation Lecture 4 transcript 00:01:26–00:01:57 (start date), 00:08:45–00:10:30 (OECD Pillar 2; 15% minimum; groups over €750 million; IIR, QDMTT, UTPR; Singapore implements IIR and QDMTT only), 00:10:40–00:14:06 (top-up tax; France/Singapore example), 00:14:12–00:14:44 (M&A); Contact Session 2 transcript 00:12:07–00:12:37."),{
          facts:"A French-parented group with €900 million of revenue has a Singapore manufacturing subsidiary with a 0% incentive rate. Its financial year starts on 1 January 2025.",
          method:["Revenue over €750 million: in scope.","Financial year beginning on or after 1 January 2025: Singapore's rules apply.","Top-up of 15% is collected in Singapore by the domestic top-up tax, which switches off France's IIR."],
          memory:"Over €750m → 15% minimum → Singapore QDMTT first, parent IIR otherwise. No UTPR in Singapore.",
          question:"Where is the top-up tax collected for 2025?",
          options:[["In Singapore, under its domestic top-up tax","Correct (L4 transcript 00:13:25–00:14:06)."],["In France, under its IIR","That was the 2024 position, before Singapore's domestic top-up tax applied."],["Nowhere, because Singapore does not apply the UTPR","The UTPR is not needed: the domestic top-up tax applies."]],key:0})
    };

    /* ===== COMP/TAX usability layer (9 Dec 2026). Raw question facts in; every intermediate step shown; F. Answer rows.
       Sources: SILE Competition L1–L4 slides/transcripts, Contact Sessions 1–2; SILE Taxation L1–L4, Contact Sessions 1–2. ===== */
    const isBlank=(v,k)=>String(v[k]??"").trim()==="";
    const optAmt=(v,k)=>isBlank(v,k)?null:amount(v,k)/100;
    const optPct=(v,k)=>isBlank(v,k)?0:pct(v,k)/100;
    const sgd=n=>"S$"+Math.round(n).toLocaleString("en-SG");
    const shortDate=t=>new Date(t).toLocaleDateString("en-SG",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
    const yearsText=d=>String(+d.toFixed(4));
    function addMonthsUTC(t,n){const d=new Date(t),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return +d;}
    function inclusiveSpan(s,e){
      const e1=e+86400000, a=new Date(s), b=new Date(e1);
      let months=(b.getUTCFullYear()-a.getUTCFullYear())*12+(b.getUTCMonth()-a.getUTCMonth());
      if(b.getUTCDate()<a.getUTCDate())months--;
      const days=Math.round((e1-addMonthsUTC(s,months))/86400000);
      return {months,days,years:months/12+days/365};
    }
    function yearFigures(raw,label){
      const out={}, s=String(raw??"");
      const re=/((?:19|20)\d\d)\s*[:=]\s*(?:S\$|SGD|US\$|\$|€)?\s*(\d[\d,]*(?:\.\d+)?)\s*(billion|bn|b|million|mn|m)?/gi;
      let m, n=0;
      while((m=re.exec(s))){const unit=(m[3]||"").toLowerCase();const mult=unit.startsWith("b")?1e9:unit.startsWith("m")?1e6:1;out[m[1]]=Number(m[2].replace(/,/g,""))*mult;n++;}
      if(s.trim()&&!n)throw new Error("Enter "+label+" as year: amount pairs separated by semicolons, e.g. 2023: 120000000; 2024: 140000000 (120m also works).");
      return out;
    }
    function optionAmounts(raw){
      const out=[], re=/\b([A-E])\s*[:.)\-]\s*(?:S\$|SGD)?\s*(\d[\d,]*(?:\.\d+)?)\s*(million|m)?/gi;let m;
      while((m=re.exec(String(raw??""))))out.push([m[1].toUpperCase(),Number(m[2].replace(/,/g,""))*(/^m/i.test(m[3]||"")?1e6:1)]);
      return out;
    }

    // ---------- Competition: financial penalty from raw facts (L4 slides 28–32; CS2 slides 7–12) ----------
    function penaltyFromFacts(v){
      const rows=[];
      // Step 2 facts first: the end date fixes the step-1 year.
      let dur=null, endYear=null;
      if(!isBlank(v,"infStart")||!isBlank(v,"infEnd")){
        if(isBlank(v,"infStart")||isBlank(v,"infEnd"))throw new Error("Enter both the date the infringement started and the date it ended.");
        const s=date(v.infStart,"infringement start date"), e=date(v.infEnd,"infringement end date");
        if(e<s)throw new Error("The infringement cannot end before it started.");
        const sp=inclusiveSpan(s,e);dur=sp.years;endYear=new Date(e).getUTCFullYear();
        rows.push(["Step 2 — how long it lasted","Duration = "+shortDate(s)+" to "+shortDate(e)+" (both days counted) = "+sp.months+" months"+(sp.days?" + "+sp.days+" days":"")+" = "+sp.months+"/12"+(sp.days?" + "+sp.days+"/365":"")+" = "+yearsText(dur)+" years. Part-years count as fractions (L4 slide 32: 1 Jan 2022–30 Jun 2024 = 2.5 years)."]);
      }
      if(!isBlank(v,"years")||!isBlank(v,"months")){
        const y=isBlank(v,"years")?0:whole(v,"years"), mo=isBlank(v,"months")?0:whole(v,"months");
        if(mo>11)throw new Error("Enter 0 to 11 extra months.");
        const d2=y+mo/12;
        if(dur!==null&&Math.abs(d2-dur)>0.0001)rows.push(["Duration entered directly","You also typed "+y+" years "+mo+" months = "+yearsText(d2)+" years. The typed figure is used; the dates give "+yearsText(dur)+" years — check which the question means.","check"]);
        else if(dur===null)rows.push(["Step 2 — how long it lasted",y+" years "+mo+" months = "+y+" + "+mo+"/12 = "+yearsText(d2)+" years (entered directly)."]);
        dur=d2;
      }
      if(!dur)throw new Error("Enter the dates the infringement started and ended (or its duration in years and months).");
      // Step 1: relevant turnover in the last business year.
      const rel=yearFigures(v.relevantByYear,"relevant Singapore turnover by year");
      let t;
      if(!isBlank(v,"relevant")){t=amount(v,"relevant")/100;rows.unshift(["Step 1 — which turnover","Relevant Singapore turnover in the affected market, last business year, entered directly: "+sgd(t)+"."]);}
      else if(Object.keys(rel).length){
        if(endYear===null)throw new Error("Enter the infringement end date: step 1 uses the financial year BEFORE the year in which the infringement ended.");
        const fy=String(endYear-1);
        if(!(fy in rel))throw new Error("Step 1 needs the relevant Singapore turnover for FY"+fy+" (the infringement ended in "+endYear+", so the last business year is "+fy+"). Years entered: "+Object.keys(rel).join(", ")+".");
        t=rel[fy];
        const unused=Object.keys(rel).filter(y=>y!==fy);
        rows.unshift(["Step 1 — which turnover","The infringement ended in "+endYear+", so the last business year is FY"+fy+" (the financial year preceding the year the infringement ended; L4 slide 30). Relevant Singapore turnover in the affected market, FY"+fy+" = "+sgd(t)+"."+(unused.length?" Not used in step 1: "+unused.map(y=>"FY"+y+" "+sgd(rel[y])).join(", ")+" (wrong year).":"")]);
      } else throw new Error("Step 1: enter the relevant Singapore turnover in the affected market — year by year (with the end date) or the last-business-year figure directly.");
      const s=pct(v,"start")/10000;
      const base=t*s;
      rows.splice(1,0,["Step 1 — base",sgd(t)+" × "+(s*100).toFixed(2)+"% = "+sgd(base)]);
      const s2=base*dur;
      rows.push(["Step 2 — duration",sgd(base)+" × "+yearsText(dur)+" years = "+sgd(s2)]);
      const ag=optPct(v,"aggravate")/100, mi=optPct(v,"mitigate")/100, ot=optPct(v,"other")/100, le=optPct(v,"lenient")/100;
      const s3=s2*(1+ag-mi), s4=s3*(1+ot);
      rows.push(["Step 3 — aggravating / mitigating",sgd(s2)+" × (1 + "+(+(ag*100).toFixed(2))+"% − "+(+(mi*100).toFixed(2))+"%) = "+sgd(s3)+(ag&&mi?" (both adjustments applied together to the step-2 figure).":"")]);
      rows.push(["Step 4 — other factors",sgd(s3)+" × (1 + "+(+(ot*100).toFixed(2))+"%) = "+sgd(s4)+(ot?" (e.g. deterrence).":" (none stated).")]);
      // Step 5: statutory maximum.
      const capYears=Math.min(dur,3);
      let sileCap=null, sileText="";
      const sg=yearFigures(v.sgByYear,"Singapore total turnover by year");
      if(!isBlank(v,"capBase")){const c=amount(v,"capBase")/100;sileCap=0.10*c*capYears;sileText="10% × "+sgd(c)+" × "+capYears.toFixed(2)+" years (maximum 3) = "+sgd(sileCap);}
      else if(Object.keys(sg).length){
        if(isBlank(v,"decision"))throw new Error("Enter the date of the CCS decision: the cap uses Singapore turnover in the business year BEFORE the decision.");
        const dy=new Date(date(v.decision,"CCS decision date")).getUTCFullYear();
        let y=String(dy-1), fallback=false;
        if(!(y in sg)){y=String(dy-2);fallback=true;}
        if(!(y in sg))throw new Error("Step 5 needs Singapore turnover for FY"+(dy-1)+" (the business year before the "+dy+" decision) or, if unavailable, FY"+(dy-2)+".");
        sileCap=0.10*sg[y]*capYears;
        sileText="10% × "+sgd(sg[y])+" × "+capYears.toFixed(2)+" years (maximum 3) = "+sgd(sileCap);
        rows.push(["Step 5 — which turnover for the cap","Decision dated "+shortDate(date(v.decision,"CCS decision date"))+" → business year preceding the decision = FY"+(dy-1)+(fallback?"; no figure for it, so the business year immediately preceding (FY"+y+") is used":"")+" (Competition (Financial Penalties) Order 3(1); Contact Session 2 slides 10–12). Singapore turnover of the business, not only the affected market, and not global (s 69(4)). FY"+y+" = "+sgd(sg[y])+"."]);
      }
      let cap=null, capRow;
      if((v.capMode||"sile")==="stated"){
        let qc;
        if(!isBlank(v,"statedCapAmount"))qc=amount(v,"statedCapAmount")/100;
        else{const p=isBlank(v,"statedCapPct")?10:pct(v,"statedCapPct")/100, base2=optAmt(v,"statedCapTurnover");
          if(base2===null)throw new Error("Enter the cap the question states: an amount, or a % and the turnover it applies to.");qc=base2*p/100;}
        cap=qc;
        capRow="Cap as stated in the question = "+sgd(qc)+(s4>qc?". Penalty reduced to the cap.":". Not exceeded.")+
          (sileCap!==null?" For comparison, the SILE s 69(4) cap is "+sileText+(Math.min(s4,sileCap)!==Math.min(s4,qc)?" — it would give a different result, so say which cap you applied.":" — same result."):" SILE frames the cap as 10% of SINGAPORE turnover per year of infringement, up to 3 years (s 69(4)); the question gives no Singapore total turnover, so its own cap is applied.");
      } else if(sileCap!==null){cap=sileCap;capRow=sileText+(s4>cap?". Penalty reduced to the cap.":". Not exceeded.");}
      else capRow="Not checked: enter Singapore total turnover by year and the decision date (or the cap turnover directly), or choose 'the question states the cap'.";
      const s5=cap===null?s4:Math.min(s4,cap);
      rows.push(["Step 5 — statutory maximum",capRow,cap===null?"check":undefined]);
      const fin=s5*(1-le);
      rows.push(["Step 6 — leniency / fast track",sgd(s5)+" × (1 − "+(+(le*100).toFixed(2))+"%) = "+sgd(fin)+(le?" (applied last, after the cap; L4 slide 30).":" (none stated).")]);
      if(!isBlank(v,"globalByYear")||!isBlank(v,"globalNote"))rows.push(["Figures ignored","Global turnover is not used: step 1 uses Singapore turnover in the affected market, and the s 69(4) cap uses turnover in Singapore (L4 slide 30; CS2 slide 9)."+(isBlank(v,"globalByYear")?"":" Ignored: "+Object.entries(yearFigures(v.globalByYear,"global turnover")).map(([y,a])=>"FY"+y+" "+sgd(a)).join(", ")+".")]);
      rows.push(["Final penalty",sgd(fin),"final"],["Final penalty",sgd(fin)]);
      const opts=optionAmounts(v.options);
      if(opts.length){const hit=opts.filter(([,a])=>Math.abs(a-fin)<1);
        rows.push(["Which option",hit.length?"Option "+hit.map(h=>h[0]).join("/")+" ("+sgd(hit[0][1])+") matches the calculated penalty.":"No option matches "+sgd(fin)+" — re-check the year chosen, the duration and whether the cap applies.",hit.length?"meaning":"check"]);
        const traps=[[s2,"stops after step 2 (no step-3/4 adjustment)"],[base*(1+ag-mi)*(1+ot),"leaves out duration"],[s4,"ignores the cap or leniency"]];
        if(cap!==null)traps.push([cap,"is the cap, not the penalty"]);
        const pre=s4*(1-le);
        const alt=[["relevant turnover",rel],["Singapore total turnover",sg],["global turnover",isBlank(v,"globalByYear")?{}:yearFigures(v.globalByYear,"global turnover")]];
        for(const [lab,figs] of alt)for(const [y,a] of Object.entries(figs))if(Math.abs(a-t)>=1)traps.push([pre*a/t,"uses "+lab+" FY"+y+" ("+sgd(a)+") in step 1 instead of "+sgd(t)]);
        const miss=opts.filter(([,a])=>Math.abs(a-fin)>=1).map(([k,a])=>{const hit2=traps.find(([x])=>Math.abs(a-x)<1);return hit2?k+" "+hit2[1]:"";}).filter(Boolean);
        if(miss.length)rows.push(["Distractors",miss.join("; ")+".","meaning"]);
      }
      rows.push(["How to read it","The final figure is the penalty after all six steps. Step 5 only ever reduces the figure to the cap; leniency (step 6) comes after the cap.","meaning"]);
      return rows;
    }
    Object.assign(newTools.compPenalty,{
      fields:[
        {...dateField("infStart","Infringement START date (e.g. 'from 1 January 2023')","2022-01-01",true),section:"Step 2 facts — when did the infringement run?"},
        {...dateField("infEnd","Infringement END date (e.g. 'to 30 June 2024')","2024-06-30",true),section:"Step 2 facts — when did the infringement run?"},
        {...amountField("years","OR duration typed directly: whole years",""),optional:true,section:"Step 2 facts — when did the infringement run?"},
        {...amountField("months","OR duration typed directly: extra months (0–11)",""),optional:true,section:"Step 2 facts — when did the infringement run?"},
        {...prompt("relevantByYear","Relevant SINGAPORE turnover in the affected market, by year (e.g. 2023: 120000000; 2024: 140000000)","2023: 70000000; 2024: 80000000"),optional:true,section:"Step 1 facts — turnover and seriousness"},
        {...amountField("relevant","OR I already know the last-business-year relevant turnover (S$)",""),optional:true,section:"Step 1 facts — turnover and seriousness"},
        {...amountField("start","Starting percentage for seriousness (%)","12"),section:"Step 1 facts — turnover and seriousness"},
        {...amountField("aggravate","Aggravating increase (%; blank = none)","0"),optional:true,section:"Steps 3–4 facts — adjustments"},
        {...amountField("mitigate","Mitigating reduction (%; blank = none)","5"),optional:true,section:"Steps 3–4 facts — adjustments"},
        {...amountField("other","Other adjustment, e.g. deterrence (%; blank = none)","0"),optional:true,section:"Steps 3–4 facts — adjustments"},
        {...choice("capMode","How is the statutory maximum given? (blank = normal rule)","sile",[["sile","Normal rule: 10% of Singapore turnover × years (max 3) — s 69(4)"],["stated","The question states the maximum itself (e.g. '10% of global turnover')"]]),optional:true,section:"Step 5 facts — statutory maximum"},
        {...dateField("decision","Date of the CCS decision (e.g. 'On 12 August 2025 … found to have infringed')","2025-02-28",true),section:"Step 5 facts — statutory maximum"},
        {...prompt("sgByYear","Singapore TOTAL turnover of the business, by year (e.g. 2023: 250000000; 2024: 280000000)","2023: 70000000; 2024: 80000000"),optional:true,section:"Step 5 facts — statutory maximum"},
        {...amountField("capBase","OR I already know the cap turnover (S$, year before the decision)",""),optional:true,section:"Step 5 facts — statutory maximum"},
        {...amountField("statedCapAmount","Question's stated maximum as an amount (S$; optional)",""),optional:true,when:v=>v.capMode==="stated",section:"Step 5 facts — statutory maximum"},
        {...amountField("statedCapPct","Question's stated maximum as a % (e.g. 10)","10"),optional:true,when:v=>v.capMode==="stated",section:"Step 5 facts — statutory maximum"},
        {...amountField("statedCapTurnover","…of this turnover (S$; e.g. global turnover 300000000)",""),optional:true,when:v=>v.capMode==="stated",section:"Step 5 facts — statutory maximum"},
        {...amountField("lenient","Leniency, immunity or fast-track reduction (%; blank = none)","0"),optional:true,section:"Step 6 facts — leniency"},
        {...prompt("globalByYear","Global or other turnover figures given as distractors (optional; e.g. 2023: 550000000)",""),optional:true,section:"Check the answer"},
        {...prompt("options","Answer options (optional), e.g. A: 61,875,000; B: 29,700,000","A: 19950000; B: 21000000; C: 9950000"),optional:true,section:"Check the answer"}],
      calculate:penaltyFromFacts,
      guide:{
        when:"Any question that gives turnover figures, a starting percentage, dates of an infringement and aggravating or mitigating factors and asks for the financial penalty under the CCS 6-step approach (s 69 Competition Act). Also use it to test which turnover year or which cap applies.",
        keywords:"financial penalty; 6-step / six-step approach; starting percentage; relevant turnover; aggravating; mitigating; leniency; statutory maximum; 10% of turnover",
        inputs:{infStart:"The date the infringement began — e.g. 'From 1 January 2023 to 30 June 2024' → 1 Jan 2023.",infEnd:"The date it ended — '… to 30 June 2024' → 30 Jun 2024. The year it ended decides the step-1 turnover year.",
          years:"Only if the question gives the duration itself, e.g. '3 years and 3 months' → 3 here and 3 in extra months. Leave blank when you enter dates.",months:"Extra months beyond whole years (0–11).",
          relevantByYear:"Copy every 'relevant turnover in the affected market (Singapore)' figure with its year, e.g. 'SGD 120 million in 2023 and SGD 140 million in 2024' → 2023: 120000000; 2024: 140000000. The tool picks the right year.",
          relevant:"Use instead of the year list when the question gives a single relevant-turnover figure, e.g. 'relevant turnover: S$50 million' → 50000000.",
          start:"'Starting percentage based on severity: 15%' → 15.",aggravate:"Total aggravating increase, e.g. 'increase by 10%' → 10.",mitigate:"Total mitigating reduction, e.g. 'significant cooperation (10% reduction)' → 10; 'voluntarily notified (reduction by 5%)' → 5.",
          other:"Any step-4 adjustment such as deterrence, as a % increase.",capMode:"Choose 'question states the maximum' only if the stem itself says e.g. 'Statutory maximum: 10% of global turnover'.",
          decision:"The date CCS found the infringement — 'On 12 August 2025, FreshMart was found to have infringed' → 12 Aug 2025.",
          sgByYear:"The company's TOTAL turnover in Singapore by year (not the affected-market figure, not global), e.g. 'total turnover in the affected market (Singapore): SGD 250 million in 2023 and SGD 280 million in 2024'.",
          capBase:"Use only if you already know the Singapore turnover for the business year before the decision.",
          statedCapAmount:"If the question gives the maximum as a figure.",statedCapPct:"The % the question states (usually 10).",statedCapTurnover:"The turnover the question applies that % to, e.g. 'global turnover: S$300 million' → 300000000.",
          lenient:"Leniency (first applicant up to 100%), later cooperating applicants, or fast-track discount, as a %.",
          globalByYear:"Paste global figures here so they are shown as ignored — never use them in steps 1 or 5.",options:"Optional: paste the answer options to see which one matches."},
        formula:["Step 1 — base = relevant Singapore turnover in the affected market in the LAST BUSINESS YEAR × starting % (seriousness). Last business year = the financial year preceding the year in which the infringement ENDED (L4 slide 30).",
          "Step 2 — × duration in years; part-years are fractions (months ÷ 12): 18 months = 1.5; 3 years 3 months = 3.25 (L4 slide 32).",
          "Step 3 — × (1 + aggravating % − mitigating %) (L4 slides 30–32).","Step 4 — × (1 + other %), e.g. deterrence (L4 slide 30).",
          "Step 5 — cap: penalty cannot exceed 10% × Singapore turnover × years of infringement (maximum 3 years) (s 69(4)); the turnover is for the business year preceding the CCS DECISION, or the year before that if unavailable (Competition (Financial Penalties) Order 3(1); Contact Session 2 slides 9–12).",
          "Step 6 — × (1 − leniency / immunity / fast-track %), applied after the cap (L4 slide 30)."],
        interpret:"The F. Answer figure is the penalty. If you paste the options, the tool names the matching option and explains common distractors (stopping before step 3, using the cap figure, using global turnover or the wrong year).",
        worked:{qid:"COMP-J26-43",label:"COMP-J26-43 FreshMart egg cartel: 15% start, 1 Jan 2023–30 Jun 2024, FY2023 relevant turnover S$120m, +10% aggravation, decision 12 Aug 2025, cap on FY2024 S$280m → S$29,700,000 (B)",
          inputs:{infStart:"2023-01-01",infEnd:"2024-06-30",years:"",months:"",relevantByYear:"2023: 120000000; 2024: 140000000",relevant:"",start:"15",aggravate:"10",mitigate:"0",other:"0",capMode:"sile",decision:"2025-08-12",sgByYear:"2023: 250000000; 2024: 280000000",capBase:"",statedCapAmount:"",statedCapPct:"10",statedCapTurnover:"",lenient:"0",globalByYear:"2023: 550000000; 2025: 550000000",options:"A: 61875000; B: 29700000; C: 34650000; D: 69300000"}}
      },
      trap:"Two different years: step 1 uses the year before the infringement ENDED; step 5 uses the year before the CCS DECISION. Use Singapore turnover only — global figures are distractors. Duration counts part-years as fractions, but the cap counts at most 3 years. Leniency comes after the cap. If the question states its own maximum (e.g. 10% of global turnover), apply it but note that s 69(4) refers to Singapore turnover.",
      source:"SILE Competition Law Lecture 4 slides 28 and 30–32 and transcript 01:00:42–01:05:04 (six-step approach; last business year = financial year preceding the year the infringement ended; S$70m × 12% × 2.5 × 95% = S$19.95m); Contact Session 2 slides 7–12 and transcript 00:24:27–00:28:40 (s 69(4): 10% of turnover in Singapore for each year of infringement, up to 3 years; Competition (Financial Penalties) Order 3(1): business year preceding the decision, or the one before if figures unavailable; decision 28 Feb 2025 → 2024 turnover S$80m → cap S$20m)."
    });

    // ---------- Competition: merger shares from sales figures (L4 slide 5; 00:03:24–00:04:22, 00:10:58–00:12:33) ----------
    function namedFigures(raw,label){
      const out=[];
      for(const part of String(raw??"").split(/[;\n]+/).flatMap(x=>/^\s*\d[\d.]*\s*(?:,\s+\d[\d.]*\s*)+$/.test(x)?x.split(/,\s+/):x.split(/,\s+(?=[A-Za-z])/)).map(x=>x.trim()).filter(Boolean)){
        const m=part.match(/^(.*?)[\s:=]*(?:S\$|SGD|US\$|\$|€)?\s*(\d[\d,]*(?:\.\d+)?)\s*(billion|bn|million|mn|m|%)?\s*$/i);
        if(!m)throw new Error("Enter "+label+" as name: figure pairs separated by semicolons, e.g. NeoAlu: 200; others: 100.");
        const unit=(m[3]||"").toLowerCase();
        out.push([m[1].replace(/[:=\s]+$/,"").trim()||"Firm "+(out.length+1),Number(m[2].replace(/,/g,""))*(unit.startsWith("b")?1e9:unit==="%"?1:unit.startsWith("m")?1e6:1)]);
      }
      return out;
    }
    const fmtNum=n=>Number(n).toLocaleString("en-SG",{maximumFractionDigits:2});
    function mergerFromFacts(v){
      const pre=[];
      let vv=v;
      if(!isBlank(v,"firstSales")||!isBlank(v,"secondSales")){
        if(isBlank(v,"firstSales")||isBlank(v,"secondSales"))throw new Error("Enter the sales (or capacity) figure for both merging firms.");
        const a=amount(v,"firstSales")/100, b=amount(v,"secondSales")/100;
        const rivals=namedFigures(v.rivalSales,"rivals' sales");
        const named=a+b+rivals.reduce((x,[,n])=>x+n,0);
        const total=isBlank(v,"marketTotal")?named:amount(v,"marketTotal")/100;
        if(total<named-0.005)throw new Error("The total market entered is smaller than the firms' sales added together.");
        const gap=total-named;
        const parts=[["First merging firm",a],["Second merging firm",b],...rivals];
        if(gap>0.005)parts.push(["Unidentified rest of the market (several firms)",gap]);
        const bps=parts.map(([,n])=>Math.round(n/total*10000));
        const diff=10000-bps.reduce((x,y)=>x+y,0);
        if(diff){const i=bps.length>2?2+bps.slice(2).indexOf(Math.max(...bps.slice(2))):1;bps[i]+=diff;}
        pre.push(["Total market",isBlank(v,"marketTotal")?"Add every firm's figure: "+parts.map(([,n])=>fmtNum(n)).join(" + ")+" = "+fmtNum(total)+".":"Total market as stated in the question = "+fmtNum(total)+(gap>0.005?"; the named firms add up to "+fmtNum(named)+", so "+fmtNum(gap)+" belongs to firms not named.":".")],
          ["Each firm's share","Share = firm's figure ÷ total market × 100: "+parts.map(([n,x],i)=>n+" "+fmtNum(x)+" ÷ "+fmtNum(total)+" = "+(bps[i]/100).toFixed(2)+"%").join("; ")+"."+(diff?" (Rounded so that the shares total 100%.)":"")],
          ["Combined share","First + second = "+(bps[0]/100).toFixed(2)+"% + "+(bps[1]/100).toFixed(2)+"% = "+((bps[0]+bps[1])/100).toFixed(2)+"%."]);
        vv={...v,first:(bps[0]/100).toFixed(2),second:(bps[1]/100).toFixed(2),others:bps.slice(2).map(x=>(x/100).toFixed(2)).join(";"),fringe:gap>0.005?"yes":(v.fringe||"no")};
        if(bps.slice(2).length===0)vv.others="";
      } else if(isBlank(v,"first")||isBlank(v,"second"))throw new Error("Enter each merging firm's market share (%), or their sales figures.");
      const rows=concentration(vv);
      const screen=(rows.find(r=>r[0]==="CCS indicative market-share screen")||["",""])[1];
      const combined=rows[0][1];
      const met=/^Indicator met/.test(screen), unclear=/^Cannot tell/.test(screen);
      const fin=[["Combined share after the merger",combined,"final"],
        ["Indicative thresholds (40%, or 20%+ with CR3 ≥ 70%)",met?"MET — CCS is more likely to look closely. This is not a presumption of SLC and not a prohibition.":unclear?"CANNOT TELL from these figures (CR3 depends on the aggregated 'others').":"NOT MET — but this is not a safe harbour: an SLC can still be found.","final"],
        ["What the parties must do","Notification is voluntary, but self-assessment is mandatory: the parties must assess whether the merger may substantially lessen competition (s 54). No CCS approval is needed before completion (no suspensory effect), but an unnotified merger can be investigated at any time (no limitation period) and unwound (L4 slides 15–17; transcript 00:26:48–00:27:37).","final"]];
      const mean=[["What this result means","The legal test is s 54: has the merger resulted, or may it be expected to result, in a substantial lessening of competition in a market in Singapore? The shares are a screen for that question. Next: theories of harm (merger effects tool), entry, buyer power, counterfactual and efficiencies.","meaning"]];
      return fin.concat(pre,rows,mean);
    }
    Object.assign(newTools.mergerShares,{
      fields:[
        {...amountField("first","First merging firm’s market share (%) — or leave blank and enter sales below","28"),optional:true,section:"Route 1 — shares given in the question"},
        {...amountField("second","Second merging firm’s market share (%)","22"),optional:true,section:"Route 1 — shares given in the question"},
        {...prompt("others","Remaining firms’ market shares (%, separate with semicolons)","25; 15; 10"),optional:true,section:"Route 1 — shares given in the question"},
        {...choice("fringe","Is the last 'remaining' figure several small firms added together (e.g. 'others 20%')?","",[["no","No — each figure is one firm"],["yes","Yes — the last figure is an aggregate of several firms"]]),optional:true,section:"Route 1 — shares given in the question"},
        {...amountField("firstSales","First merging firm’s sales / revenue / capacity","",),optional:true,section:"Route 2 — raw sales figures (the tool works out the shares)"},
        {...amountField("secondSales","Second merging firm’s sales / revenue / capacity",""),optional:true,section:"Route 2 — raw sales figures (the tool works out the shares)"},
        {...prompt("rivalSales","Each rival's sales, name: figure; e.g. NeoAlu: 200; Others: 100",""),optional:true,section:"Route 2 — raw sales figures (the tool works out the shares)"},
        {...amountField("marketTotal","Total market size, if the question states it (optional)",""),optional:true,section:"Route 2 — raw sales figures (the tool works out the shares)"}],
      calculate:mergerFromFacts,
      guide:{when:"A merger question that gives market shares or each firm's sales, and asks whether CCS is likely to be concerned, whether to notify, or what the combined share/CR3 is.",
        keywords:"merge; acquire; combined market share; CR3; three largest; 40%; 20%; notify CCS; self-assessment; substantially lessen competition",
        inputs:{first:"The acquirer's share, e.g. 'TechMetals: 40%' → 40.",second:"The target's share.",others:"Every other firm's share in order, e.g. '20; 10'. They must add up to 100% with the two merging firms.",fringe:"Choose 'Yes' if the last figure is 'remaining small firms' — it cannot be one of the three largest.",
          firstSales:"If the question gives sales instead of shares: the acquirer's sales, e.g. 'S$400m' → 400000000.",secondSales:"The target's sales.",rivalSales:"Rivals' sales as name: figure pairs; any unnamed balance is calculated if you give the total market.",marketTotal:"Only if the question states the total market size."},
        formula:["Share = firm's sales ÷ total market sales × 100.","Combined share = first share + second share.","CR3 after the merger = combined share + the two largest remaining single firms.","Indicative thresholds: combined share ≥ 40%, OR 20% ≤ combined < 40% AND CR3 ≥ 70% (L4 slide 5; transcript 00:03:24–00:04:22).","Thresholds are indicative only: no presumption of SLC, no safe harbour below them (L4 00:03:48–00:04:22; CS1 00:45:54–00:46:09).","Regime: voluntary notification, mandatory self-assessment, no suspensory effect, no limitation period for CCS review of unnotified mergers (L4 slides 15–17; 00:26:48–00:27:37; CS2 00:16:04–00:16:34)."],
        interpret:"F. Answer gives the combined share, whether the indicative thresholds are met, and what the parties must do. Use it to eliminate options such as 'CCS will block the merger because the share exceeds 50%' (thresholds are indicative; the test is SLC) or 'notification is voluntary so nothing to consider' (self-assessment is mandatory).",
        worked:{qid:"COMP-D25-37",label:"COMP-D25-37 TechMetals 40% + AlloyCore 30%; NeoAlu 20%; others 10% → 70% combined, threshold met",inputs:{first:"40",second:"30",others:"20;10",fringe:"yes",firstSales:"",secondSales:"",rivalSales:"",marketTotal:""}}}
    });

    // ---------- Competition: s 47 with share from sales and predation cost test (L3 slides 6–10, 15) ----------
    const oldS47=newTools.compS47.calculate;
    Object.assign(newTools.compS47,{
      fields:[
        {...amountField("share","Market share in the relevant market (%) — or leave blank and enter sales below","65"),optional:true},
        {...amountField("ownSales","OR: the firm's sales in the relevant market",""),optional:true},
        {...amountField("marketSales","…and total sales in the relevant market",""),optional:true},
        yesNo("barriers","Other indicators of dominance (sunk costs, economies of scale or scope, network effects, barriers to entry)?","unknown"),
        choice("conduct","Conduct alleged","exclusive",[["exclusive","Exclusive dealing or loyalty rebates"],["predation","Predatory pricing / pricing below cost"],["tying","Tying or bundling"],["refusal","Refusal to supply (incl. constructive refusal: terms so bad they amount to refusal)"],["squeeze","Margin squeeze (dominant input supplier squeezes rivals' margin downstream)"],["discrimination","Price discrimination"],["none","Ordinary competition on the merits"]]),
        {...amountField("price","Predation: the dominant firm's price per unit",""),optional:true,when:v=>v.conduct==="predation"},
        {...amountField("avc","Predation: average variable cost (AVC) per unit",""),optional:true,when:v=>v.conduct==="predation"},
        {...amountField("atc","Predation: average total cost (ATC) per unit",""),optional:true,when:v=>v.conduct==="predation"},
        yesNo("justify","Objective justification shown?","no")],
      calculate(v){
        const pre=[];let vv=v;
        if(!isBlank(v,"ownSales")&&!isBlank(v,"marketSales")){const o=amount(v,"ownSales"),m=amount(v,"marketSales");if(!m||o>m)throw new Error("The firm's sales must be positive and not exceed the market total.");
          const sh=Math.round(o/m*10000);vv={...v,share:(sh/100).toFixed(2)};pre.push(["Market share","Share = "+fmtNum(o/100)+" ÷ "+fmtNum(m/100)+" × 100 = "+(sh/100).toFixed(2)+"%."]);}
        const noShare=isBlank(vv,"share");
        if(noShare)vv={...vv,share:"0"};
        let rows=oldS47(vv);const s=pct(vv,"share"), dom=(!noShare&&s>=6000)||v.barriers==="yes";
        if(noShare)rows=rows.map(r=>r[0]==="Dominance"?["Dominance","No market share given. Dominance must be shown from the facts (e.g. the question calls the firm 'dominant') and factors such as sunk costs, economies of scale or scope and network effects (L3 slide 8)."+(v.barriers==="yes"?" Such indicators are present: treat as dominant.":" Answer 'Yes' to the indicators question if the question says the firm is dominant."),dom?"check":"pass"]:r);
        if(v.conduct==="predation"&&!isBlank(v,"price")&&(!isBlank(v,"avc")||!isBlank(v,"atc"))){
          const p=amount(v,"price"),avc=optAmt(v,"avc"),atc=optAmt(v,"atc"),P=p/100;
          const txt=avc!==null&&P<avc?"Price "+fmtNum(P)+" < AVC "+fmtNum(avc)+": pricing below AVC — the first CCS cost benchmark for predation (L3 slide 9; transcript 00:09:35–00:09:57: below AVC the firm loses money on every unit, consistent with sacrificing short-run profit to force exit).":
            atc!==null&&P<atc?"Price "+fmtNum(P)+(avc!==null?" ≥ AVC "+fmtNum(avc):"")+" but < ATC "+fmtNum(atc)+": pricing above AVC but below ATC — the second CCS benchmark (L3 slide 9). Look for evidence of a strategy to eliminate a competitor.":
            "Price "+fmtNum(P)+" is not below "+(atc!==null?"ATC "+fmtNum(atc):"AVC "+fmtNum(avc))+": neither CCS cost benchmark for predation is met on these figures.";
          pre.push(["Predation cost test",txt,/neither/.test(txt)?"pass":"check"]);
        }
        const abuse=v.conduct!=="none"&&!(v.conduct==="predation"&&pre.some(r=>r[0]==="Predation cost test"&&r[2]==="pass"));
        const costTest=pre.find(r=>r[0]==="Predation cost test");
        const noCosts=v.conduct==="predation"&&!costTest;
        const band=costTest&&/above AVC but below ATC/.test(costTest[1]);
        const out=band&&dom&&v.justify!=="yes"?"Possible abuse of dominance: a price above AVC but below ATC is predatory only if it is part of a strategy to eliminate a competitor (L3 slide 9). Look for evidence of that intent.":
          noCosts&&dom&&v.justify!=="yes"?"Possible abuse of dominance: discounts or low prices by a dominant firm are an abuse only if they are predatory — below AVC, or above AVC but below ATC as part of a strategy to eliminate a competitor (L3 slide 9). Enter price, AVC and ATC if the question gives them.":
          dom&&abuse&&v.justify!=="yes"?"Likely abuse of dominance (s 47) — dominance plus a recognised abusive conduct with no objective justification.":
          !dom?"No presumption of dominance on these facts: below 60% and no other indicator shown. Without dominance there is no s 47 infringement.":
          !abuse?"Dominant, but no abuse shown: dominance alone is not an infringement.":"Possible abuse, but the objective justification must be weighed.";
        const kind={exclusive:"Exclusive dealing / exclusive purchasing or loyalty (fidelity) rebates that tie customers and foreclose rivals (L3 slide 9).",
          predation:"Predatory pricing: price below AVC, or above AVC but below ATC with a plan to eliminate a competitor (L3 slide 9).",tying:"Tying or bundling (L3 slide 9).",
          refusal:"Refusal to supply, including constructive refusal (terms so poor they amount to a refusal) and essential facilities (L3 slide 9).",
          squeeze:"Margin squeeze: a dominant firm that also competes with its customers downstream raises their charges (or lowers its own) so that their margin is squeezed (L3 slide 9).",
          discrimination:"Price discrimination (L3 slide 9).",none:"No abusive conduct: competing on the merits is not an abuse."}[v.conduct];
        const fin=[["Likely outcome",out,"final"],["Type of conduct",kind,"final"]];
        if(costTest)fin.push(["Predation cost test",costTest[1],"final"]);
        if(v.barriers==="yes")fin.push(["Dominance factors / barriers to entry","Present on the facts. L3 slide 8 lists sunk costs, economies of scale and scope, and network effects. For a multi-sided platform, network effects (each side prefers the platform with the most users on the other side) entrench the incumbent and are a strong barrier to a new entrant.","final"]);
        return fin.concat(pre.filter(r=>r!==costTest),rows,[["What this result means","s 47 needs BOTH dominance in a defined market AND abuse. A high share alone is never enough; an objective justification can answer an allegation.","meaning"]]);
      },
      guide:{when:"Abuse-of-dominance questions: a firm with a large share does something to customers or rivals (exclusive deals, predatory pricing, refusals, margin squeeze, tying). Also 'is dominance alone enough?'.",
        keywords:"dominant; market share above 60%; abuse; exclusive; predatory; below cost; AVC; ATC; refuse to supply; margin squeeze; tying; network effects",
        inputs:{share:"The firm's share, e.g. 'market share of 65%' → 65.",ownSales:"If the question gives sales instead of a share.",marketSales:"Total sales in the relevant market.",barriers:"Yes if the facts mention sunk costs, economies of scale/scope, network effects or barriers to entry (L3 slide 8).",conduct:"Pick what the dominant firm did.",price:"Predation: the price charged per unit.",avc:"Average variable cost per unit.",atc:"Average total cost per unit.",justify:"Yes only if the facts give a legitimate reason (e.g. efficiency, credit risk)."},
        formula:["Step 1 — define the relevant market (SSNIP) (L3 slide 7).","Step 2 — dominance: share ≥ 60% gives an indicative presumption; other factors: sunk costs, scale/scope economies, network effects (L3 slide 8). Share = firm's sales ÷ market sales.","Step 3 — abuse: Annex C examples — predation (price < AVC; AVC ≤ price < ATC), fidelity discounts, price discrimination, margin squeeze, exclusive purchasing, tying, refusal to supply, essential facilities (L3 slide 9).","Objective justification may answer the allegation (L3 slide 15). Dominance itself is not an offence (L3 slide 6)."],
        interpret:"F. Answer states whether s 47 is likely infringed on the facts. The working names the abuse category — use it to choose between theories of harm in options (e.g. margin squeeze vs refusal to supply vs predation).",
        worked:{qid:"COMP-SQ-07",label:"COMP-SQ-07 MediLink 85–95% share, exclusive 3–5 year agreements",inputs:{share:"90",ownSales:"",marketSales:"",barriers:"yes",conduct:"exclusive",justify:"no",price:"",avc:"",atc:""}}}
    });

    // ---------- Statement checkers: for "which statements are correct/incorrect" questions ----------
    // Each rule: [id, label shown in the list, kind ("num" | "set" | "date" | "bool" | "open"), truth, rule text, SILE source].
    // num/set/date: the user types the figure the statement uses; the tool compares it with the rule.
    // bool: the label is a proposition; the user says whether the statement says the same or the opposite.
    // open: the SILE materials do not settle it; the tool says what the materials and answer keys show.
    function looseNumber(raw){const s=String(raw??"").replace(/,/g,"").toLowerCase();const m=s.match(/-?\d+(?:\.\d+)?/);if(!m)return null;let n=Number(m[0]);if(/\b(million|m)\b/.test(s.slice(m.index+m[0].length,m.index+m[0].length+9)))n*=1e6;return n;}
    function looseDate(raw){const s=String(raw??"").trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s))return Date.parse(s+"T00:00:00Z");
      const m=s.match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/);if(!m)return null;const mi=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m[2].slice(0,3).toLowerCase());return mi<0?null:Date.UTC(+m[3],mi,+m[1]);}
    const romans=["i","ii","iii","iv"], letters=["A","B","C","D"];
    function statementTool(group,title,match,plain,bank,trap,source,guide){
      const byId=Object.fromEntries(bank.map(r=>[r[0],r]));
      const kindOf=id=>byId[id]?.[2];
      const fields=[{...choice("numbering","How are the statements labelled in the question?","roman",[["roman","i, ii, iii, iv (or I–IV) — options are combinations"],["letters","A, B, C, D — each option is one statement"]]),optional:true}];
      for(let i=0;i<4;i++){
        const sec="Statement "+(i+1)+" (i.e. "+romans[i]+" / "+letters[i]+")";
        fields.push({...choice("st"+(i+1),"What is the statement about? Pick the closest rule","",[["","— not used —"],...bank.map(r=>[r[0],r[1]])]),optional:true,section:sec},
          {...prompt("val"+(i+1),"The figure or date the statement uses (e.g. 3 years, 30 days, 8%, 1 January 2025)",""),optional:true,section:sec,when:v=>["num","set","date"].includes(kindOf(v["st"+(i+1)]))},
          {...choice("neg"+(i+1),"Does the statement say the same as the rule you picked?","same",[["same","Yes — same as the label"],["opposite","No — it says the opposite"]]),optional:true,section:sec,when:v=>["bool","open"].includes(kindOf(v["st"+(i+1)]))});
      }
      fields.push({...choice("ask","What does the question ask for?","incorrect",[["incorrect","The INCORRECT statement(s)"],["correct","The CORRECT / MOST ACCURATE statement(s)"]]),optional:true,section:"Match the answer"},
        {...prompt("choices","Answer options for roman-numeral questions (optional), e.g. A: i and iv; B: All of the statements; C: ii and iii",""),optional:true,section:"Match the answer"});
      function judge(v,i){
        const id=v["st"+(i+1)];if(!id)return null;const r=byId[id];if(!r)throw new Error("Unknown rule.");
        const [,label,kind,truth,rule,src]=r;let ok, how;
        if(kind==="num"||kind==="set"){const n=looseNumber(v["val"+(i+1)]);if(n===null)throw new Error("Statement "+(i+1)+": type the figure the statement uses.");
          const t=Array.isArray(truth)?truth:[truth];ok=t.some(x=>Math.abs(x-n)<1e-9);how="Statement uses "+fmtNum(n)+"; the rule is "+t.map(fmtNum).join(" / ")+".";}
        else if(kind==="date"){const d=looseDate(v["val"+(i+1)]);if(d===null)throw new Error("Statement "+(i+1)+": type the date the statement uses, e.g. 1 January 2025.");
          ok=d===truth;how="Statement uses "+shortDate(d)+"; the rule is "+shortDate(truth)+".";}
        else{const same=(v["neg"+(i+1)]||"same")==="same";ok=same?truth===true:truth===false;
          if(truth===null)ok=null;
          how="Rule: '"+label.replace(/^[^·]*·\s*/,"")+"' is "+(truth===true?"TRUE":truth===false?"FALSE":"NOT SETTLED by the SILE materials")+"; the statement says "+(same?"the same":"the opposite")+".";}
        return {ok,how,rule,src,label,open:kind==="open"};
      }
      function calculate(v){
        const tag=v.numbering==="letters"?letters:romans, rows=[], res=[], openNotes=[];
        for(let i=0;i<4;i++){const j=judge(v,i);if(!j)continue;res.push([i,j.ok]);
          rows.push(["Statement "+tag[i],(j.open&&j.ok!==null?"Treated as "+(j.ok?"CORRECT":"INCORRECT")+" (not settled by the SILE notes — see why). ":j.ok===true?"CORRECT. ":j.ok===false?"INCORRECT. ":"CANNOT BE SETTLED from the SILE materials. ")+j.how+" "+j.rule+" ("+j.src+")",j.open?"check":j.ok===true?"pass":j.ok===false?"fail":"check"]);
          if(j.open)openNotes.push(tag[i]);}
        if(!res.length)throw new Error("Pick the rule for at least one statement.");
        const want=(v.ask||"incorrect")==="correct";
        const good=res.filter(([,o])=>o===true).map(([i])=>tag[i]), bad=res.filter(([,o])=>o===false).map(([i])=>tag[i]), open=res.filter(([,o])=>o===null).map(([i])=>tag[i]);
        const target=(want?good:bad);
        const fin=[["Correct statements",good.length?good.join(", "):"none","final"],["Incorrect statements",bad.length?bad.join(", "):"none","final"]];
        if(open.length)fin.push(["Not settled by SILE materials",open.join(", ")+" — decide by elimination from the other statements.","final"]);
        if(openNotes.length)fin.push(["Caution",openNotes.join(", ")+": the SILE notes do not state this rule; the result follows the answer key / statutory reading shown in the working.","meaning"]);
        if(v.numbering==="letters"){
          fin.push(["Answer",target.length===1?"Option "+target[0]+" is the only "+(want?"correct":"incorrect")+" statement.":target.length?"More than one "+(want?"correct":"incorrect")+" statement ("+target.join(", ")+"): choose the one that is MOST "+(want?"accurate":"clearly wrong")+", or recheck the rules picked.":"No statement is "+(want?"correct":"incorrect")+" on the rules picked — recheck.","final"]);
        } else if(!isBlank(v,"choices")){
          const used=res.map(([i])=>i), set=new Set(target.map(x=>romans.indexOf(x)));
          const parsed=String(v.choices).split(/[;\n]+/).map(x=>x.match(/^\s*([A-E])\s*[:.)\-]\s*(.*)$/)).filter(Boolean).map(m=>{
            const txt=m[2].toLowerCase();let ids;
            if(/\ball\b/.test(txt))ids=used;else if(/\bnone\b/.test(txt))ids=[];else ids=(txt.match(/\b(iv|iii|ii|i)\b/g)||[]).map(x=>romans.indexOf(x));
            return [m[1].toUpperCase(),new Set(ids),m[2].trim()];});
          const hit=parsed.filter(([,s])=>s.size===set.size&&[...s].every(x=>set.has(x)));
          fin.push(["Answer",hit.length?"Option "+hit.map(h=>h[0]+" ("+h[2]+")").join(" / ")+" lists exactly the "+(want?"correct":"incorrect")+" statements.":"No option lists exactly "+(target.join(", ")||"none")+"."+(open.length?" Treat the unsettled statement(s) as needed to match an option.":""),"final"]);
        } else fin.push(["Answer","Pick the option listing exactly the "+(want?"correct":"incorrect")+" statements: "+(target.join(", ")||"none")+".","final"]);
        return fin.concat(rows,[["How to use this","Each statement is compared with the SILE rule it is about. A figure, date or 'always/only/never' that does not match the rule makes the statement incorrect.","meaning"]]);
      }
      return withTutor({...spec(group,title,match,plain,fields,calculate,trap,source),guide},{facts:guide.factsExample,method:guide.formula.slice(0,3),memory:guide.memory,question:guide.practiceQ,options:guide.practiceOptions,key:0});
    }
    const D=(y,m,d)=>Date.UTC(y,m-1,d);
    const taxBank=[
      ["cit","CIT · Corporate income tax rate (%)","num",17,"The corporate income tax rate is 17% of chargeable income.","Tax L1 slide 3"],
      ["yaBasis","CIT · Income of the financial year ending in year N is assessed in YA N+1 (preceding-year basis)","bool",true,"Preceding-year basis: YA = the year after the year in which the financial year ends; a 30 Jun 2024 year end → YA 2025.","Tax L1 slide 3; transcript 00:06:30–00:07:09"],
      ["onlySg","CIT · Only income of Singapore-incorporated companies is taxable in Singapore","bool",false,"Any person (company, individual, foreign or local) is chargeable on income accruing in or derived from Singapore, or received in Singapore from outside (s 10(1)).","Tax L1 slide 4"],
      ["foreignReceipt","CIT · Foreign-sourced income is taxable in Singapore when received (or treated as received) in Singapore","bool",true,"Foreign-sourced income is chargeable only when received in Singapore under s 10(25).","Tax L1 slides 4 and 7"],
      ["receiptAnywhere","CIT · Remitting foreign income to a bank account anywhere in the world counts as receipt in Singapore","bool",false,"s 10(25) routes: remitted/brought into Singapore; applied to a debt of a Singapore trade or business; used to buy movable property brought into Singapore. An overseas account is not one of them.","Tax L1 slide 7; transcript 00:13:05–00:14:06"],
      ["receiptDebt","CIT · Foreign income used to settle a debt of a trade or business carried on in Singapore is received in Singapore","bool",true,"s 10(25)(b): applied to a Singapore trade debt — counts even though no money enters Singapore.","Tax L1 slide 7"],
      ["receiptPhysical","CIT · Foreign income brought physically into Singapore is received in Singapore","bool",true,"s 10(25)(a): remitted to, transmitted or brought into Singapore.","Tax L1 slide 7"],
      ["allGains17","CIT · All gains derived from Singapore are taxed at 17%","bool",false,"Singapore taxes income, not capital gains; capital gains are not taxed (subject to s 10L for foreign assets).","Tax L1 slides 3 and 5"],
      ["capGains","CIT · Singapore taxes capital gains","bool",false,"No capital gains tax: capital vs revenue is decided by the badges of trade; s 10L is a targeted exception for foreign-asset gains received in Singapore.","Tax L1 slide 5; L2 slide 4; L4 transcript 00:02:30–00:03:24"],
      ["royaltyNonTrade","CIT · Royalty income not derived from a trade in Singapore is not taxable","bool",false,"Royalties are chargeable under s 10(1)(f) whether or not a trade is carried on.","Tax L1 slide 4"],
      ["s10g","CIT · Gains of an income nature are chargeable under s 10(1)(g) even if not from a trade","bool",true,"s 10(1)(g) catches gains or profits of an income nature not within (a)–(f).","Tax L1 slide 4"],
      ["s10a","CIT · Trading gains are taxed under s 10(1)(a)","bool",true,"s 10(1)(a): gains or profits from any trade or business.","Tax L1 slide 4"],
      ["s10scope","CIT · Only income accruing in or derived from Singapore, or received in Singapore from outside, is chargeable under s 10(1)","bool",true,"That is the territorial-and-remittance scope of s 10(1).","Tax L1 slide 4"],
      ["capexDeduct","Deductions · Capital expenditure is deductible (e.g. against s 10(1) income, or because the asset is used wholly in the business)","bool",false,"s 15(1)(c) bars capital expenditure, even on an asset used wholly and exclusively in the business; plant and machinery may get capital allowances instead.","Tax L1 slides 10–11"],
      ["s14alone","Deductions · An expense is deductible once it meets the s 14(1) general deduction rule","bool",false,"s 14(1) is subject to the s 15 prohibitions (e.g. capital, not wholly and exclusively incurred).","Tax L1 slides 8 and 10"],
      ["interestMachine","Deductions · Interest on a loan used to buy machinery producing goods for sale is deductible","bool",true,"s 14(1)(a): interest on capital employed in acquiring the income, with a direct link (Andermatt); the s 15(1)(c) capital bar does not apply to s 14(1)(a).","Tax L3 slides 14–16"],
      ["interestOnlent","Deductions · Interest on a loan that is on-lent interest-free is deductible","bool",false,"No direct link to income: JD Ltd — only interest attributable to income-producing assets is deductible.","Tax L3 slide 15"],
      ["interestAcq","Deductions · Interest on a loan to acquire business assets is not deductible because the acquisition is a capital transaction","bool",false,"s 15(1)(c) does not apply to s 14(1)(a): interest on a loan for a capital purchase can be deductible with a direct link.","Tax L3 slide 16"],
      ["interestLender","Deductions · Interest is deductible only if the lender is a Singapore company","bool",false,"The test is the direct link between the borrowing and the income (s 14(1)(a); Andermatt; JD Ltd); the lender's residence is not part of it.","Tax L3 slides 14–16"],
      ["otherBorrow","Deductions · Apart from interest, no other loan-related borrowing cost can be deducted","bool",false,"s 14(1)(a)(ii): sums prescribed by regulations as payable in lieu of interest or to reduce interest are deductible.","Tax L3 slide 14"],
      ["borrowAuto","Deductions · All borrowing costs are automatically deductible once incurred","bool",false,"Interest needs a direct link (s 14(1)(a)); other borrowing costs only if prescribed (s 14(1)(a)(ii)).","Tax L3 slides 14–15"],
      ["rentRevenue","Deductions · Rent for premises used in the trade is a revenue (deductible) expense","bool",true,"s 14(1)(b): rent for premises occupied to acquire the income.","Tax L1 slide 9"],
      ["machineAuto","Deductions · Factory rent and a new production machine are both automatically deductible revenue expenses","bool",false,"The machine is capital (s 15(1)(c)); capital allowances are a separate inquiry for plant.","Tax L1 slides 9–11"],
      ["machineCapital","Deductions · Buying a production machine (an enduring asset) is capital expenditure","bool",true,"An enduring asset is capital; s 15(1)(c) bars a deduction.","Tax L1 slides 10–11"],
      ["caSeparate","Capital allowances · Capital allowances are a separate inquiry for qualifying plant or machinery","bool",true,"Capital cost is not deductible, but plant/machinery may attract allowances under s 19/19A.","Tax L1 slide 11"],
      ["caNonTrade","Capital allowances · Not available to a taxpayer that does not carry on a trade or business","bool",true,"Plant or machinery must be acquired for a trade, profession or business.","Tax L1 slide 11"],
      ["caAnyTangible","Capital allowances · Available on any tangible asset used in the trade (incl. buildings)","bool",false,"The main class is plant or machinery; not buildings (ZF v Comptroller).","Tax L1 slide 11"],
      ["caChoice","Capital allowances · A taxpayer can choose to claim under s 19 or s 19A","bool",true,"s 19A allowances are made in lieu of s 19 allowances — an alternative.","Tax L1 slide 11"],
      ["s19aYears","Capital allowances · s 19A accelerated write-off period (years)","num",3,"s 19A: accelerated basis over three years.","Tax L1 slide 11; transcript 00:17:27–00:17:33"],
      ["s19aCertain","Capital allowances · s 19A is available only for certain types of plant or machinery","bool",false,"The slide states s 19A gives allowances for machinery or plant on an accelerated basis in lieu of s 19 — not limited to certain types. (Dataset marks TAX-D25-51 as provisional on this point.)","Tax L1 slide 11"],
      ["caDefer","Capital allowances · A company can choose to defer its capital allowance claim","open",true,"Not stated in the lecture text; the official keys (TAX-SQ-04 statement I, TAX-D25-51 statement iv) treat it as correct.","Official key TAX-SQ-04 D; Tax L1 slide 11 silent"],
      ["balancingFull","Capital allowances · Sale proceeds of plant on which allowances were claimed are taxable in full","bool",false,"Only the excess of the disposal value over the tax written down value is clawed back as a balancing charge.","Tax L2 slide 18"],
      ["renewalCA","Capital allowances · A deduction is available for the renewal cost of an asset on which capital allowances were claimed","bool",false,"s 14(1)(c): repair/renewal is deductible only if no capital allowance is claimed.","Tax L1 slide 9"],
      ["s19bAll","s 19B · Capital expenditure on ALL intellectual property rights qualifies for s 19B writing-down allowance","bool",false,"Only 'IP rights' as defined (patents, copyright, trade marks, designs, GIs, layout-designs, trade secrets, plant varieties); customer lists and work-process information are excluded (s 19B(11), (11A)).","Tax L2 slide 20"],
      ["s19bGoodwill","s 19B · No writing-down allowance is available for goodwill","bool",true,"Goodwill is not in the s 19B(11) list.","Tax L2 slide 20"],
      ["s19bYears","s 19B · Writing-down period (years, by election)","set",[5,10,15],"Straight line over 5, 10 or 15 years by election.","Tax L2 slides 20–21"],
      ["s24Unrelated","Asset sale · A s 24 election is NOT available between unrelated parties","bool",true,"s 24 applies only to certain sales between related parties.","Tax L2 slide 18"],
      ["stockOMV","Asset sale · Trading stock must always be transferred at open market value","bool",false,"s 32: at the price paid if the buyer carries on a trade in Singapore and can deduct the cost; otherwise at open market value.","Tax L2 slide 17"],
      ["shareSaleBetter","Deal · A share sale is ALWAYS more beneficial to the seller than an asset sale","bool",false,"It depends on the facts (capital vs revenue, balancing charges, attributes, stamp duty); 'always' overstates the comparison.","Tax L2 slides 4–19"],
      ["ddCommercial","Deal · Tax due diligence identifies liabilities, but whether to proceed is ultimately a commercial decision for the buyer","bool",true,"Due diligence, warranties and indemnities inform the buyer's commercial decision and price.","Tax L2 slides 11–14"],
      ["assetNoDD","Deal · An asset acquisition needs no tax due diligence and has no tax implications","bool",false,"Asset deals have their own tax consequences (trading stock, balancing charges, GST, stamp duty on chargeable property).","Tax L2 slides 16–19"],
      ["indirect","Deal · Indirect transfer tax issues (e.g. China, Indonesia) may need to be anticipated in the documents","bool",true,"Some countries may tax an indirect transfer of a local subsidiary.","Tax L2 slide 15"],
      ["auction","Deal · In an auction sale bidders cannot negotiate any tax warranties or indemnities","open",false,"Not covered in SILE materials; the key (TAX-J26-58 A) treats it as incorrect.","Official key TAX-J26-58"],
      ["rulingsTime","Deal · Allow sufficient time to obtain tax rulings, waivers or exemptions before closing","bool",true,"Timing of rulings/waivers (e.g. SST waiver, stamp duty relief) must be built into the timetable.","Tax L3 slides 10–13; CS2 00:11:01–00:11:16"],
      ["sst","Carry-forward · Shareholding test: the same shareholders must hold at least this % on both dates","num",50,"Substantially the same shareholders: at least 50% on the two comparison dates.","Tax L2 slides 6–7"],
      ["gstRate","GST · Standard rate in force (%)","num",9,"9% from 1 January 2024.","Tax L1 slide 12"],
      ["gstRateDate","GST · Date from which the current 9% rate applies","date",D(2024,1,1),"9% from 1 January 2024.","Tax L1 slide 12"],
      ["gstThreshold","GST · Compulsory registration threshold: taxable supplies made in Singapore (S$)","num",1000000,"Liable if taxable supplies exceeded S$1m in a calendar year (retrospective) or are expected to exceed S$1m in the next 12 months (prospective).","Tax L1 slide 15; First Schedule para 1(1)"],
      ["gstGlobal","GST · The local registration test is based on GLOBAL turnover","bool",false,"The local test counts taxable supplies made in Singapore; global turnover is only one limb of the OVR test.","Tax L1 slides 15 and 17–18"],
      ["ovrGlobal","GST · OVR: global turnover threshold (S$)","num",1000000,"OVR applies if global turnover exceeds S$1m AND B2C remote services/distantly taxable goods to Singapore exceed S$100,000.","Tax L1 slides 17–18"],
      ["ovrB2C","GST · OVR: B2C remote services / distantly taxable goods to Singapore threshold (S$)","num",100000,"Both OVR limbs must be exceeded.","Tax L1 slides 17–18"],
      ["volPossible","GST · A business can register for GST voluntarily","bool",true,"Voluntary registration is possible (para 8(1), First Schedule).","Tax L1 slide 16"],
      ["volYears","GST · Minimum period of voluntary registration (years)","num",2,"Not less than two years, unless the Comptroller allows a shorter period (para 8(2)).","Tax L1 slide 16"],
      ["volPermanent","GST · Voluntary registration is permanent unless the company is dissolved","bool",false,"It lasts at least two years (unless shortened); it is not permanent.","Tax L1 slide 16"],
      ["reverseCharge","GST · Singapore has a reverse charge regime as well as the OVR regime","bool",true,"Two regimes apply to imported services, remote services and distantly taxable goods: OVR and reverse charge.","Tax L1 slides 17 and 20; transcript 00:21:37–00:21:52"],
      ["gstAutoCease","GST · GST registration ceases automatically when a company is wound up or struck off","bool",false,"A GST-registered entity must be deregistered for GST purposes.","Tax L3 slide 4"],
      ["gstShares","GST · A transfer of shares is subject to GST at the standard rate","bool",false,"A transfer of shares is generally an exempt supply.","Tax L2 slide 5"],
      ["togc","GST · A transfer of a business as a going concern can be an excluded transaction (no GST) if the prescribed conditions are met","bool",true,"TOGC is an excluded transaction; six prescribed conditions.","Tax L2 slide 16; CS2 00:11:31–00:11:49"],
      ["gstBusinessSaleAlways","GST · GST is always chargeable on the sale of a business","bool",false,"Not if it qualifies as a TOGC (excluded transaction).","Tax L2 slide 16"],
      ["gstExport","GST · A qualifying export is a taxable supply at 0% (zero-rated)","bool",true,"Zero-rated supplies are taxable supplies at 0% and count towards registration. (Examiner: zero-rating detail not examined.)","Tax L1 slide 14; transcript 00:19:55–00:20:20; CS2 00:02:51–00:05:13"],
      ["gstExemptZero","GST · An exempt supply is also a zero-rated taxable supply","bool",false,"Exempt supplies are not taxable supplies; zero-rated supplies are.","Tax L1 slide 14"],
      ["gstInputExport","GST · Input GST attributable to a zero-rated export may be recoverable","bool",true,"Zero-rated supplies are taxable supplies, so related input tax is in principle claimable subject to the usual conditions. (Input tax detail is not set out in the slides.)","Tax L1 slide 14; P2-TAX-03 key B"],
      ["gstTaxableSupply","GST · GST is chargeable only on a taxable (not an exempt) supply","bool",true,"GST is charged on a taxable supply made in Singapore by a taxable person in the course of business; exempt supplies are not taxable supplies.","Tax L1 slides 13–14"],
      ["gstNeverAssets","GST · GST is never chargeable on the sale of business assets","bool",false,"A GST-registered seller charges GST on asset sales in the course of business unless the sale is a TOGC.","Tax L2 slide 16; L1 slides 12–14"],
      ["gstBuyerStatus","GST · GST on a business sale is payable only if the purchaser is not GST-registered","bool",false,"GST turns on the seller being a taxable person making a taxable supply (and TOGC), not on the buyer's registration.","Tax L1 slides 13–14; L2 slide 16"],
      ["sdRate","Stamp duty · Rate on a transfer of shares (% of the higher of consideration and market value)","num",0.2,"0.2% of the higher of the consideration and the market value (NAV as a proxy).","Tax L2 slides 9–10"],
      ["sdDaysSG","Stamp duty · Payment deadline when the instrument is signed IN Singapore (days after signing)","num",14,"Within 14 days after signing in Singapore (s 46 SDA).","Tax L2 slide 9"],
      ["sdDaysAbroad","Stamp duty · Payment deadline when signed OUTSIDE Singapore (days after it is received in Singapore)","num",30,"Within 30 days after receipt in Singapore (s 46 SDA).","Tax L2 slide 9"],
      ["sdIssue","Stamp duty · An issue (allotment) of new shares attracts share-transfer stamp duty","bool",false,"An allotment is not a transfer of shares.","Tax L2 slides 9–10"],
      ["sdForeignNoReg","Stamp duty · A transfer of shares in a foreign company with no Singapore share register attracts Singapore stamp duty","bool",false,"Duty is on shares in a Singapore company or a foreign company with a share or branch register in Singapore.","Tax L2 slide 9"],
      ["sdForeignHold","Stamp duty · A foreign (e.g. Hong Kong) intermediate holding company takes the transfer of Singapore shares outside stamp duty","bool",false,"The shares transferred are shares in a Singapore company, so duty applies; relief may be available if the conditions are met.","Tax L2 slide 9; L3 slides 10–13"],
      ["sdIP","Stamp duty · Acquisition of IP rights is subject to stamp duty at 0.2%","bool",false,"IP is not chargeable property: duty is on shares (Singapore company / Singapore register) and Singapore immovable property.","Tax L2 slides 9 and 19"],
      ["sdLiquidation","Stamp duty · Liquidating a holding company passes its Singapore subsidiary's shares to the parent free of stamp duty","bool",false,"A distribution in specie triggers duty and relief is not available (no consideration).","CS2 00:09:28–00:10:18"],
      ["sdRelief","Stamp duty · Relief may be available for a restructuring if the prescribed conditions are met","bool",true,"s 15 SDA: Reconstruction Rules / Associated Permitted Entities Rules; highly prescriptive; 2-year moratorium.","Tax L3 slides 10–13"],
      ["whtRoyalty","Withholding · Rate on royalties paid to a non-resident (% of gross)","num",10,"10% of the gross payment, reducible by treaty (e.g. Germany 8%).","Tax L2 slides 22–23"],
      ["whtInterest","Withholding · Rate on interest paid to a non-resident (% of gross)","num",15,"15% of the gross payment (s 12(6)), reducible by treaty.","Tax L3 slide 17"],
      ["whtRoyaltyNever","Withholding · Royalty payments are never subject to withholding tax","bool",false,"Deemed Singapore-sourced royalties paid to non-residents attract 10% withholding.","Tax L2 slides 22–23"],
      ["royaltyAlwaysDeduct","Withholding · Royalty payments are always deductible","bool",false,"Deductibility still depends on s 14(1)/s 15.","Tax L1 slides 8–10"],
      ["s10lDate","s 10L · Applies to disposals of foreign assets on or after","date",D(2024,1,1),"s 10L applies to sales or disposals on or after 1 January 2024.","Tax L4 transcript 00:02:46–00:03:13"],
      ["s10lBoth","s 10L · Taxes gains on BOTH Singapore and foreign assets","bool",false,"s 10L covers only foreign assets.","Tax L4 transcript 00:02:00–00:03:24"],
      ["s10lReceipt","s 10L · Foreign-asset gains are received in Singapore only if a s 10L(9) route (mirroring s 10(25)) applies","bool",true,"The receipt rules are the same as s 10(25).","Tax L4 transcript 00:03:24–00:04:28"],
      ["s10lNoReceipt","s 10L · Can apply even if the proceeds are not received in Singapore and no s 10L(9) route is triggered","bool",false,"Receipt in Singapore is required.","Tax L4 transcript 00:03:24–00:04:28"],
      ["s10lNexus","s 10L · IRAS guidance: a foreign entity not operating in or from Singapore is outside s 10L","bool",true,"IRAS e-Tax Guide — administrative guidance, not law.","Tax L4 transcript 00:04:28–00:05:03; CS2 00:10:39–00:10:58"],
      ["s10lIntangible","s 10L · Captures gains from intangible assets (IP) situated outside Singapore","bool",true,"IP is situated where its owner is resident; foreign-owned IP is a foreign asset (s 10L(15)).","Tax L4 transcript 00:06:43–00:07:38"],
      ["s10lSubstance","s 10L · Economic substance in Singapore is irrelevant to s 10L","bool",false,"Excluded entities with adequate economic substance in Singapore fall outside s 10L.","Tax L4 transcript 00:05:06–00:06:40"],
      ["s10lCapRev","Restructuring · Whether gains are capital or revenue is a key consideration","bool",true,"Revenue gains are taxable; capital gains are not (except s 10L).","Tax L1 slide 5; L2 slide 4"],
      ["s10lPureEquity","s 10L · A pure equity-holding entity is excluded from s 10L (on that basis alone)","open",false,"The lecture describes exclusions for incentive entities and 'excluded entities' with adequate economic substance in Singapore; being a pure equity-holding entity is not itself stated as an exclusion. The TAX-SJ25-03 key (B) treats the statement as incorrect; the statutory detail is not in the SILE materials.","Tax L4 transcript 00:05:06–00:06:40"],
      ["s10lSubstanceTiming","s 10L · An excluded entity includes one that has adequate economic substance in Singapore immediately before the sale","open",false,"The lecture refers to adequate economic substance in Singapore but not to this timing; the TAX-SJ25-03 key (B) treats the statement as incorrect. Statutory detail not in the SILE materials.","Tax L4 transcript 00:05:06–00:06:40"],
      ["s10lBuyer","s 10L · A sale to an unrelated party (or a buyer in Singapore) takes the gain outside s 10L","bool",false,"The identity or location of the buyer is irrelevant; the test is foreign asset + disposal date + receipt + no exception.","Tax L4 transcript 00:02:00–00:08:34"],
      ["s10lIPonly","s 10L · Applies only to intellectual property","bool",false,"It covers foreign assets generally, e.g. shares in a foreign subsidiary.","Tax L4 transcript 00:06:43–00:07:38"],
      ["s10lAnySource","CIT · Any gain is taxable regardless of whether it is capital or revenue and regardless of source","bool",false,"Capital gains are not taxed (except s 10L); foreign income needs receipt.","Tax L1 slides 4–7"],
      ["p2Rate","Pillar 2 · Global minimum effective tax rate (%)","num",15,"15% minimum effective tax rate.","Tax L4 transcript 00:09:08–00:09:31"],
      ["p2Rev","Pillar 2 · Scope threshold: group global revenue (€ million, 'more than')","num",750,"Groups with global revenue of more than €750 million.","Tax L4 transcript 00:09:08–00:09:31"],
      ["p2Date","Pillar 2 · Singapore applies its rules to financial years beginning on or after","date",D(2025,1,1),"Financial years beginning on or after 1 January 2025.","Tax L4 transcript 00:01:26–00:01:57"],
      ["p2IIR","Pillar 2 · Singapore implements the IIR and a domestic top-up tax (QDMTT)","bool",true,"Singapore introduces the IIR and QDMTT only.","Tax L4 transcript 00:09:48–00:10:06"],
      ["p2UTPR","Pillar 2 · Singapore implements the UTPR (from 1 January 2025)","bool",false,"Singapore does not implement the UTPR.","Tax L4 transcript 00:09:48–00:10:06"],
      ["p2Components","Pillar 2 · Pillar Two comprises IIR, QDMTT, UTPR and the subject-to-tax rule, with Singapore not adopting the UTPR","bool",true,"The lecture lists IIR, QDMTT, UTPR and the subject to tax rule; Singapore adopts IIR and QDMTT only.","Tax L4 transcript 00:09:48–00:10:06"],
      ["p2Adherence","Pillar 2 · Singapore may depart from the OECD GloBE rules according to its own economic needs","bool",false,"To work, Singapore's domestic top-up tax must be a qualified regime recognised by other countries (France example), so the GloBE rules are followed. (Inference from the lecture; TAX-D25-60 key treats the statement as incorrect.)","Tax L4 transcript 00:13:25–00:14:06"],
      ["p2All","Pillar 2 · Applies to every Singapore company regardless of size","bool",false,"Only groups over €750 million revenue.","Tax L4 transcript 00:09:08–00:09:31"],
      ["p2Replace","Pillar 2 · Replaces Singapore corporate income tax","bool",false,"A top-up to 15%, alongside the 17% CIT.","Tax L4 transcript 00:10:40–00:11:00"],
      ["p2Purpose","Pillar 2 · Seeks to ensure large MNE groups pay a minimum effective tax, reducing profit shifting","bool",true,"Global minimum effective tax for large MNE groups.","Tax L4 transcript 00:08:45–00:09:31"],
      ["p2ASEAN","Pillar 2 · Applies only where a group has subsidiaries in ASEAN","bool",false,"Applies to in-scope groups wherever they operate.","Tax L4 transcript 00:09:08–00:09:43"],
      ["manualTrue","Other · I checked this statement with another tool: it is correct","bool",true,"Checked with another tool.","—"],
      ["manualFalse","Other · I checked this statement with another tool: it is incorrect","bool",false,"Checked with another tool.","—"]
    ];
    const compBank=[
      ["penTurnover","Penalty · CCS starts its penalty calculation from the turnover in the relevant market","bool",true,"Step 1 base = seriousness % × relevant Singapore turnover in the affected market (last business year) — not assets, profit or equity.","Comp L4 slide 30"],
      ["penAssets","Penalty · CCS starts from total assets, net profit or shareholder equity","bool",false,"The base is relevant turnover.","Comp L4 slide 30"],
      ["lenFirst","Leniency · The first applicant with evidence may get up to 100% reduction (immunity)","bool",true,"First in can get 100% immunity, provided it cooperates fully.","Comp CS1 00:29:41–00:29:54, 00:33:00–00:33:24; L4 00:49:24–00:50:11"],
      ["lenLater","Leniency · A later applicant that cooperates can still get a reduction (up to 50%)","open",true,"SILE: leniency gives reduced penalties to cartel members who cooperate fully; the 'up to 50%' figure is not in the SILE notes (it comes from CCS leniency practice and is accepted by the COMP-J26-45 key).","Comp L4 00:49:24–00:50:11; slide 30 step 6"],
      ["lenOnlyFirst","Leniency · Only the first applicant can get any reduction","bool",false,"Later cooperating applicants can obtain leniency reductions (step 6).","Comp L4 slide 30; 00:49:24–00:50:11"],
      ["lenAll","Leniency · Leniency is available only if all cartel members cooperate","bool",false,"Each applicant is assessed on its own cooperation.","Comp L4 00:49:24–00:50:11"],
      ["lenNone","Leniency · A serious cartel member gets the full penalty even if it applies for leniency","bool",false,"The leniency programme exists precisely for cartels.","Comp L4 00:49:24–00:50:11"],
      ["pwProduce","Investigation · CCS can require any person to produce relevant documents/information where it has reasonable grounds to suspect a s 34/47/54 infringement","bool",true,"s 63 power; investigations start on reasonable grounds to suspect.","Comp L4 slides 24 and 26"],
      ["pwDevices","Investigation · During a raid the firm must give access to computers and mobile devices (electronic records)","bool",true,"CCS can search premises, take copies, require explanations and remove equipment for examination.","Comp L4 slide 27; 00:54:26–00:57:04"],
      ["pwConfidential","Investigation · Documents marked 'confidential' can be withheld from CCS","bool",false,"There is no 'confidential' exemption from the powers to search and take copies.","Comp L4 slide 27"],
      ["pwDelete","Investigation · Deleting relevant emails during a raid is an offence (obstruction)","open",true,"The SILE notes show deletion as misconduct and non-compliance as criminal, but do not state the specific offence; answer keys (D25-39 B, J26-41 D) treat it as an offence.","Comp L4 00:54:26–00:57:04; CS1 00:31:51–00:32:38"],
      ["pwPrivilege","Investigation · Communications with external legal counsel that are legally privileged can be withheld","open",true,"Legal privilege is statutory detail not covered in the SILE notes; the answer keys treat privileged communications as protected (D25-39 A true; J26-41 C false).","Comp L4 slides 26–27 (silent)"],
      ["pwNotice","Investigation · CCS may enter premises without a warrant ONLY after giving at least two working days' written notice","open",false,"s 64 notice has exceptions (e.g. occupier under investigation); the SILE notes name s 64 but not its sub-rules. The key (D25-47 A) treats 'only after' as incorrect.","Comp L4 slide 26"],
      ["pwElectronic","Investigation · Officers can require electronic information to be produced in a readable form that can be taken away","open",true,"Consistent with the powers to take copies of relevant documents; statutory detail not in the notes.","Comp L4 slide 27"],
      ["pwOffsite","Investigation · Officers may inspect and copy records stored off-site or on foreign servers accessible from the premises","open",true,"Not in the SILE notes; the key (J26-41 A) treats it as accurate.","Comp L4 slides 26–27"],
      ["pwSearchWarrant","Investigation · A warrant-authorised power to search persons is exercised on production of the warrant","open",true,"Search of persons on reasonable grounds is listed; the production-of-warrant detail is statutory.","Comp L4 slide 27"],
      ["rmDissolve","Remedies · CCS may require a merger to be dissolved, or assets/shares/operations disposed of","bool",true,"Directions to modify, terminate or cease, including unwinding a merger.","Comp L4 slides 16 and 28; 00:57:12–00:58:28"],
      ["rmBond","Remedies · CCS may direct a merger party to provide a performance bond, guarantee or other security","open",true,"Consistent with CCS's broad direction powers; not listed expressly in the notes.","Comp L4 slide 28"],
      ["rmCAB","Remedies · CCS may refer the matter to the Competition Appeal Board for enforcement","bool",false,"The CAB is the appeal body; CCS itself gives directions and imposes penalties.","Comp L4 slide 28; 00:58:34–00:59:21"],
      ["rmPenalty","Remedies · CCS may impose a financial penalty on a merger party if the infringement was intentional or negligent","bool",true,"Grab/Uber: intentional or negligent infringement penalised.","Comp L4 slides 18 and 29"],
      ["cmRevoke","Commitments · If a commitment on which clearance was conditional is breached, CCS can revoke its favourable decision","bool",true,"Times/PRH clearance was conditional on observing the commitments.","Comp L4 slide 21; 00:42:15–00:45:50"],
      ["cmContract","Commitments · A third party can sue for breach of contract on commitments given to CCS","bool",false,"Commitments are given to CCS, not a contract with third parties.","Comp L4 slide 21"],
      ["cmCriminal","Commitments · CCS can bring a criminal action for failure to adhere to commitments","bool",false,"Not a remedy in the materials.","Comp L4 slides 21 and 28"],
      ["pvNoDecision","Private action · A third party can sue for damages without (or before) a CCS infringement decision","bool",false,"Follow-on only: after an infringement decision and any appeals.","Comp L4 slide 28; 00:59:21–00:59:52"],
      ["mVoluntary","Merger · Notification to CCS is generally voluntary","bool",true,"Voluntary regime.","Comp L4 slides 14–16"],
      ["mSelfAssess","Merger · The parties should assess whether the merger may substantially lessen competition","bool",true,"Mandatory self-assessment; voluntary does not mean optional.","Comp L4 slides 15–16"],
      ["mNotifiedExempt","Merger · Voluntary notification makes the s 54 prohibition inapplicable","bool",false,"Notified mergers are still assessed and may need commitments.","Comp L4 00:35:24–00:36:07"],
      ["mApproval","Merger · Parties must notify and obtain CCS approval (or wait for clearance) before closing","bool",false,"No suspensory effect.","Comp L4 slide 17"],
      ["mBreachNoNotify","Merger · Not notifying is in itself a breach (automatic infringement)","bool",false,"Voluntary regime: the risk is investigation, unwinding and penalties if the merger infringes s 54, not an automatic breach.","Comp L4 slides 16–17"],
      ["mNoRisk","Merger · Not notifying carries no risk of penalties or unwinding","bool",false,"Evergreen risk of investigation, unwinding and higher penalties.","Comp L4 slide 16; 00:26:48–00:27:37"],
      ["mUnwind","Merger · CCS may investigate an unnotified completed merger and order it to be unwound","bool",true,"Evergreen risk; Grab/Uber.","Comp L4 slides 16–18; 00:26:48–00:27:37"],
      ["mOwnInitiative","Merger · CCS may investigate an unnotified merger on its own initiative if it has reasonable grounds to suspect an SLC","bool",true,"Detection and investigation on reasonable grounds; call-ins.","Comp L4 slide 24; CS2 00:05:48–00:06:42"],
      ["mOnlyRecommend","Merger · For an unnotified merger CCS can only make non-binding recommendations","bool",false,"CCS can investigate, give directions (incl. unwinding) and penalise.","Comp L4 slides 16 and 28"],
      ["mLimitation","Merger · CCS cannot review a merger after a lookback / limitation period (e.g. 6 months after closing)","bool",false,"No limitation period: CCS may look at it after 4 months or 6 years.","Comp L4 00:26:48–00:27:37; CS2 00:16:04–00:16:34"],
      ["mForeignNoJur","Merger · CCS has no jurisdiction over foreign-to-foreign mergers unless the parties are incorporated or physically present in Singapore","bool",false,"CCS acts where there is an appreciable effect in Singapore.","Comp L1 00:04:03–00:04:13"],
      ["mDefer","Merger · CCS defers to (or simply follows) decisions of the UK, EU or US authorities","bool",false,"Foreign clearances are not binding, at most persuasive; CCS makes its own assessment of effects in Singapore.","Comp CS2 00:19:39–00:20:12"],
      ["mOwnAssess","Merger · CCS conducts its own assessment of the effects in Singapore, regardless of foreign decisions","bool",true,"Own assessment; foreign decisions at most persuasive.","Comp CS2 00:19:39–00:20:12; L1 00:04:03–00:04:13"],
      ["mInterim","Merger · Before completion, CCS may impose interim measures (e.g. keep operations separate, no integration)","bool",true,"Grab/Delivery Hero interim measures directions, even before agreement.","Comp L4 slide 25; 00:50:18–00:53:59"],
      ["mWaitComplete","Merger · CCS cannot take any action until the acquisition is completed","bool",false,"CCS can act on anticipated mergers (interim measures).","Comp L4 slide 25"],
      ["mBlock50","Merger · CCS will block a merger because the combined share exceeds a % threshold (e.g. 50%)","bool",false,"Thresholds are indicative only; the test is SLC.","Comp L4 slide 5; 00:03:48–00:04:22"],
      ["scForeignPresence","Scope · The Act does not apply to a foreign entity with no physical presence in Singapore","bool",false,"Undertakings include foreign entities; the question is effect in Singapore.","Comp L1 slide 8; 00:04:03–00:04:13"],
      ["scEnforceable","Scope · An entity is an undertaking only if it enters into a legally enforceable agreement","bool",false,"An undertaking is any person or entity capable of commercial or economic activity; agreements need not be enforceable.","Comp L1 slide 8; L2 slide 7"],
      ["scIncorporated","Scope · An entity is an undertaking only if incorporated in Singapore","bool",false,"Foreign- or Singapore-owned entities are undertakings.","Comp L1 slide 8"],
      ["scGovSub","Scope · The Act can apply to a (wholly owned subsidiary of a) government body engaged in commercial or economic activity","bool",true,"Government-owned companies engaged in commercial activity are covered.","Comp L1 slide 8; 00:09:09–00:09:27"],
      ["mdFlexible","Market definition · CCS defines geographic markets flexibly; they may extend beyond Singapore depending on the facts","bool",true,"Market definition follows substitutability evidence (SSNIP), not a fixed boundary.","Comp L3 slide 7; CS2 00:32:51–00:40:19"],
      ["mdAlwaysSg","Market definition · CCS always limits the geographic market to Singapore (or always global, or only ASEAN)","bool",false,"No fixed rule; fact-specific.","Comp L3 slide 7"],
      ["dmAlone","Dominance · Dominance alone is enough to establish an infringement","bool",false,"Abuse is required; dominance is not an offence.","Comp L3 slide 6"],
      ["dmMarket","Dominance · Defining the relevant market may be important","bool",true,"Step 1 of the s 47 test.","Comp L3 slides 6–7"],
      ["dmSeparate","Dominance · Conduct needs to be assessed separately from dominance","bool",true,"Step 3 (abuse) is separate from step 2 (dominance).","Comp L3 slides 6–9"],
      ["dmInquiry","Dominance · The s 47 inquiry concerns abuse of a dominant position","bool",true,"s 47 prohibits abuse of a dominant position.","Comp L3 slide 6"],
      ["manualTrue","Other · I checked this statement with another tool: it is correct","bool",true,"Checked with another tool.","—"],
      ["manualFalse","Other · I checked this statement with another tool: it is incorrect","bool",false,"Checked with another tool.","—"]
    ];
    newTools.taxStatements=statementTool(taxation,"Tax statement checker — rates, dates, thresholds and rules",/\b(?:which of the following statements|statements? (?:is|are) (?:correct|incorrect)|choose all that apply|select all that apply)\b/i,
      "For questions that list statements (i–iv or A–D) and ask which are correct or incorrect. For each statement pick the rule it is about; if it states a rate, threshold, period or date, type the figure it uses. The tool compares every statement with the SILE rule and names the option that lists exactly the right statements.",
      taxBank,
      "Watch the absolute words — 'always', 'only', 'never', 'all', 'automatically' — and the exact figures: 9% (not 7% or 8%), 2 years voluntary GST (not 3), 14 days in Singapore / 30 days abroad for stamp duty, 10% royalties / 15% interest, s 10L from 1 Jan 2024, Pillar 2 from FYs beginning 1 Jan 2025, €750m and 15%.",
      "SILE Taxation Lectures 1–4 and Contact Sessions 1–2 (rule-by-rule references are shown next to each statement). Where the SILE materials do not settle a statement, the tool says so and shows what the official/dataset key relies on.",
      {when:"Multiple-statement tax questions: 'Which of the following statements are CORRECT/INCORRECT?', 'Choose all that apply', or single-statement A–D options about tax rules, rates, deadlines and thresholds.",
        keywords:"which of the following statements; correct; incorrect; i, ii, iii, iv; all of the statements; choose all that apply",
        inputs:{numbering:"Roman numerals if the options are combinations like 'i and iv'; letters if each option is a single statement.",st1:"Pick the rule the first statement is about (list grouped by topic: CIT, Deductions, Capital allowances, s 19B, GST, Stamp duty, Withholding, s 10L, Pillar 2).",val1:"Only for rate / threshold / period / date rules: the figure in the statement, e.g. '30 days', '3 years', '8%', '1 January 2025'.",neg1:"For yes/no rules: does the statement say the same as the rule label, or the opposite?",ask:"Does the question ask for the correct or the incorrect statements?",choices:"Paste the answer options so the tool can name the matching letter, e.g. A: i and iv; B: iii and iv; C: ii and iii; D: i, ii and iii."},
        formula:["For each statement: identify the rule it tests.","Compare the statement's figure/date/claim with the SILE rule (source shown).","Collect the correct and incorrect statements; pick the option listing exactly the set asked for."],
        interpret:"F. Answer lists the correct and incorrect statements and the option that matches. A statement marked 'cannot be settled from the SILE materials' is decided by elimination.",
        worked:{qid:"TAX-D25-53",label:"TAX-D25-53: i stamp duty 30 days if signed in Singapore; ii GST ceases automatically; iii share sale always better; iv DD commercial → incorrect i, ii, iii (D)",
          inputs:{numbering:"roman",st1:"sdDaysSG",val1:"30",neg1:"same",st2:"gstAutoCease",val2:"",neg2:"same",st3:"shareSaleBetter",val3:"",neg3:"same",st4:"ddCommercial",val4:"",neg4:"same",ask:"incorrect",choices:"A: i and iv; B: iii and iv; C: ii and iii; D: i, ii and iii"}},
        factsExample:"A question lists four statements on GST and stamp duty and asks which are incorrect.",memory:"Rule → figure → absolute words → match the option.",
        practiceQ:"A statement says voluntary GST registration lasts at least three years. Is it correct?",practiceOptions:[["No — the minimum is two years (para 8(2))","Correct (Tax L1 slide 16; TAX-SQ-05 B)."],["Yes","The slide says not less than two years."]]});
    newTools.compStatements=statementTool(competition,"Competition statement checker — enforcement, mergers, leniency and scope",/\b(?:which of the following statements|statements? (?:is|are) (?:correct|incorrect|accurate)|most accurately reflects|best reflects)\b/i,
      "For competition questions whose options are statements about CCS powers, merger control, leniency, remedies, private actions or the scope of the Act. Pick the rule each statement is about; the tool compares it with the SILE rule and identifies the correct or incorrect option.",
      compBank,
      "Absolute words decide many of these: 'only', 'cannot', 'automatically', 'will block'. Notification is voluntary but self-assessment is mandatory; no suspensory effect; no limitation period; foreign clearances are not binding; the CAB hears appeals; private actions follow a CCS decision. Several investigation-power details (privilege, notice exceptions, off-site data) are statutory detail outside the SILE notes — the tool flags them.",
      "SILE Competition Law Lectures 1–4 and Contact Sessions 1–2 (rule-by-rule references shown next to each statement).",
      {when:"Single-best-answer or multiple-statement competition questions on CCS investigation powers, leniency, remedies, commitments, private actions, merger notification and jurisdiction, scope of the Act, dominance basics.",
        keywords:"MOST ACCURATE; INCORRECT; CCS may; dawn raid; leniency; notify; unnotified merger; Competition Appeal Board; commitments; undertaking",
        inputs:{numbering:"Letters if each option A–D is a statement; roman numerals for I/II/III combinations.",st1:"Pick the rule statement 1 (option A or i) is about.",neg1:"Same or opposite of the rule label.",ask:"INCORRECT or CORRECT / MOST ACCURATE.",choices:"Roman-numeral questions: paste the options, e.g. A: I and III only; B: I and II only."},
        formula:["Identify the rule each option tests.","Compare with the SILE rule (source shown); flag statutory details outside the notes.","Answer = the only option matching what is asked; if several remain, choose the most accurate."],
        interpret:"F. Answer names the option. Rules marked 'cannot be settled' come from statutory detail outside the SILE notes — use elimination.",
        worked:{qid:"COMP-D25-44",label:"COMP-D25-44 Los Pollos / Vamonos unnotified foreign merger investigated after six months → B",
          inputs:{numbering:"letters",st1:"mLimitation",neg1:"same",st2:"mLimitation",neg2:"opposite",st3:"mDefer",neg3:"same",st4:"mForeignNoJur",neg4:"same",ask:"correct",choices:""}},
        factsExample:"Four statements about CCS's powers after an unnotified foreign-to-foreign merger.",memory:"Voluntary ≠ optional; no suspension; no limitation; own assessment; CAB = appeals.",
        practiceQ:"Can CCS investigate a completed, unnotified merger six months after closing?",practiceOptions:[["Yes — there is no limitation period","Correct (L4 00:26:48–00:27:37)."],["No — the lookback period has expired","There is no statutory lookback period."]]});

    // ---------- Competition triage: leniency order, interim measures, remedies; finals ----------
    {
      const t=newTools.compTriage, old=t.calculate;
      t.fields=t.fields.concat([
        {...yesNo("integration","Have the parties started integrating (e.g. combining contracts or teams) before completion?","unknown"),optional:true,when:v=>v.mode==="merger"&&["pre","talks"].includes(v.stage)},
        {...choice("lenOrder","Which applicant are you advising?","",[["first","The FIRST to come forward with evidence (before or after the investigation started)"],["later","A LATER applicant that also cooperates"],["none","Does not apply for leniency / denies involvement"]]),optional:true,when:v=>v.mode==="enforce"&&v.topic==="leniency"},
        {...choice("remedyCheck","What does the statement say CCS can do? (optional)","",[["directions","Direct the agreement, conduct or merger to be modified, terminated or unwound / assets disposed of"],["penalty","Impose a financial penalty (intentional or negligent infringement)"],["cab","Refer the matter to the Competition Appeal Board for enforcement"],["revoke","Revoke a clearance after breach of commitments it was conditional on"],["criminal","Bring a criminal action for breach of commitments"]]),optional:true,when:v=>v.mode==="enforce"&&v.topic==="outcome"}]);
      t.calculate=function(v){
        const rows=old.call(this,v), fin=[];
        if(v.mode==="scope"){const r=rows.find(x=>x[0]==="Result");if(r)fin.push(["Does the Act apply?",r[1],"final"]);}
        if(v.mode==="merger"){
          const m=rows[0];fin.push(["Is it a merger?",m[1],"final"]);
          if(v.control!=="none"){
            fin.push(["Notification",v.stage==="post"?"Not notifying was not itself a breach (voluntary regime, no suspensory effect), but CCS may investigate the completed merger on its own initiative at any time (no limitation period) where it has reasonable grounds to suspect an SLC, and may order it to be unwound and impose penalties if the infringement was intentional or negligent (Grab/Uber).":
              "Voluntary, but self-assess the SLC risk; no CCS approval is needed before completion.","final"]);
            if(v.integration==="yes")fin.push(["Pre-completion integration","CCS may impose interim measures directions — e.g. keep the businesses separate and stop integrating key assets — to prevent serious, irreversible harm, even before completion (Grab/Delivery Hero, L4 slide 25; transcript 00:50:18–00:53:59).","final"]);
          }
        }
        if(v.mode==="enforce"){
          fin.push([rows[0][0],rows[0][1],"final"]);
          if(v.topic==="leniency"&&v.lenOrder){
            fin.push(["This applicant",{first:"Up to 100% reduction (immunity) as the first to come forward with evidence, provided it cooperates fully (CS1 00:29:41–00:29:54, 00:33:00–00:33:24). Applied at step 6, after the cap.",
              later:"Can still obtain a leniency reduction if it cooperates fully — leniency is not only for the first applicant (L4 00:49:24–00:50:11; step 6, slide 30). The SILE notes give no percentage; the COMP-J26-45 key uses 'up to 50%' for a later applicant.",
              none:"No leniency reduction: it faces the penalty under the six steps. Leniency for others does not depend on it cooperating."}[v.lenOrder],"final"]);
          }
          if(v.topic==="outcome"&&v.remedyCheck){
            fin.push(["Is the statement right?",{directions:"Yes. CCS can direct that the agreement, conduct or merger be modified, terminated or ceased, including unwinding a merger (L4 slides 16 and 28).",penalty:"Yes, for an intentional or negligent infringement (Grab/Uber, L4 slides 18 and 29; s 69).",
              cab:"No. The Competition Appeal Board hears APPEALS from CCS decisions; CCS does not refer matters to it for enforcement (L4 slide 28).",revoke:"Yes. A clearance conditional on commitments (Times/PRH) can be revisited/revoked if they are breached (L4 slide 21; 00:42:15–00:45:50).",
              criminal:"No such remedy in the SILE materials; commitments are enforced through CCS's decision, not a criminal action (L4 slides 21 and 28)."}[v.remedyCheck],"final"]);
          }
        }
        return fin.concat(rows);
      };
      t.guide={when:"Process questions: does the Act apply (undertaking, foreign link, exclusions)? Is this a merger and must it be notified? What happens if it is not notified or the parties integrate early? Leniency order, investigation powers, CCS decisions, appeals and private actions.",
        keywords:"undertaking; statutory board; foreign; notify CCS; unnotified; completed; no limitation period; interim measures; leniency; immunity; dawn raid; Competition Appeal Board; private action; commitments",
        inputs:{mode:"Scope (does the Act apply), merger process, or enforcement.",entity:"Who is the undertaking.",territory:"Where the conduct is and whether it affects Singapore.",control:"How much of the voting rights is acquired: >50% = control; 30–50% = rebuttable presumption.",thresholds:"Use the merger share tool if the question gives shares.",stage:"Completed without notifying? Not yet completed? Only talks?",integration:"Yes if the facts say the buyer has started integrating contracts, teams or assets before completion.",topic:"Which enforcement stage the question is about.",lenOrder:"First to come forward vs later applicant.",remedyCheck:"Optional: what an option says CCS can do."},
        formula:["Scope: undertaking = any entity capable of commercial/economic activity; foreign-to-foreign caught if appreciable effect in Singapore; Schedules 3–4 exclusions (L1 slides 6–9).","Merger: >50% voting rights = control; 30–50% rebuttable presumption; full-function JV (L4 slide 6).","Regime: voluntary notification, mandatory self-assessment, no suspensory effect, evergreen risk/no limitation period (L4 slides 15–17).","Enforcement: complaints/horizon scanning/leniency → ss 63–65 → decision (directions, penalty ≤ 10% Singapore turnover × up to 3 years) → CAB → High Court/Court of Appeal (law or penalty only) → private follow-on action (L4 slides 24–28)."],
        interpret:"F. Answer states the conclusion for the route chosen. For option-by-option statements use the Competition statement checker.",
        worked:{qid:"COMP-J26-47",label:"COMP-J26-47 MedTech integrating HealthSoft before completion → interim measures (C)",inputs:{mode:"merger",control:"over50",thresholds:"met",stage:"pre",integration:"yes"}}};
    }

    // ---------- Tax: carry-forward with raw shareholdings (Tax L2 slides 6–8) ----------
    {
      const t=newTools.taxCarry, old=t.calculate;
      t.fields=t.fields.map(f=>f.name==="same"?{...f,label:"Same persons hold at least 50% on both dates? (leave blank if you enter the shareholdings below)",optional:true}:f).concat([
        {...prompt("holders1","Shareholders on comparison date 1 (name: shares or %; e.g. Parent A: 600; B: 400)",""),optional:true},
        {...prompt("holders2","Shareholders on comparison date 2 (same format)",""),optional:true}]);
      t.calculate=function(v){
        let vv=v, pre=[];
        if(!isBlank(v,"holders1")&&!isBlank(v,"holders2")){
          const a=namedFigures(v.holders1,"shareholders on date 1"), b=namedFigures(v.holders2,"shareholders on date 2");
          const ta=a.reduce((x,[,n])=>x+n,0), tb=b.reduce((x,[,n])=>x+n,0);
          const pa=Object.fromEntries(a.map(([n,x])=>[n.toLowerCase(),x/ta*100])), pb=Object.fromEntries(b.map(([n,x])=>[n.toLowerCase(),x/tb*100])), nm=Object.fromEntries(a.map(([n])=>[n.toLowerCase(),n]));
          const common=Object.keys(pa).filter(k=>k in pb).map(k=>[k,Math.min(pa[k],pb[k])]);
          const same=common.reduce((x,[,n])=>x+n,0);
          pre.push(["Shareholdings","Date 1: "+a.map(([n,x])=>n+" "+(x/ta*100).toFixed(2)+"%").join(", ")+". Date 2: "+b.map(([n,x])=>n+" "+(x/tb*100).toFixed(2)+"%").join(", ")+"."],
            ["Held by the same persons on both dates",(common.length?common.map(([k,n])=>nm[k]+" min("+pa[k].toFixed(2)+"%, "+pb[k].toFixed(2)+"%)"+(common.length>1?" = "+n.toFixed(2)+"%":"")).join(" + ")+" = ":"No shareholder appears on both dates: ")+same.toFixed(2)+"% "+(same>=50?"≥":"<")+" 50%."]);
          vv={...v,same:same>=50?"yes":"no"};
        } else if(!v.same)vv={...v,same:"unknown"};
        const rows=old.call(this,vv);
        const d1=rows[0][1].split(" (")[0], d2=rows[1][1].split(" (")[0];
        const res=rows.find(r=>r[0]==="Shareholding test");
        return [["Comparison dates",d1+" and "+d2,"final"]].concat(res&&vv.same!=="unknown"?[["Can the "+(v.attr==="loss"?"loss":"capital allowance")+" be carried forward?",res[1]+(pre[1]?" Same-shareholder holding: "+pre[1][1]:""),"final"]]:[],pre,rows,[["What this means","These are two snapshot DATES, not a period. Options that show a range ('31 December 2022 to 1 January 2025') or swap the years are wrong.","meaning"]]);
      };
      t.guide={when:"Questions on using unutilised capital allowances or losses after a change of shareholders, or on the 'relevant comparison dates' for the substantial shareholding test.",
        keywords:"unutilised capital allowances; brought forward from YA; substantial shareholding test; same business test; comparison dates; change in shareholders; waiver",
        inputs:{attr:"Capital allowances (s 23) or trade losses/donations (s 37).",arose:"CA: the YA it arose ('brought forward from YA 2023' → 2023). Loss: the year it was incurred.",use:"The YA in which it is to be used ('utilise in YA 2025' → 2025).",same:"Only if the question states the answer; otherwise enter the shareholdings.",holders1:"Shareholders and their shares or % on the first comparison date.",holders2:"Same on the second date.",waiver:"Has the Minister exempted the company?"},
        formula:["CA (s 23(4), (7)): date 1 = last day of the YA in which the CA arose (31 Dec of that YA); date 2 = first day of the YA of use (1 Jan).","Losses (s 37(12), (14)): date 1 = last day of the YEAR the loss was incurred; date 2 = first day of the YA of use.","Test: at least 50% of issued shares held by the same persons on both dates = Σ min(% on date 1, % on date 2) per shareholder ≥ 50%.","Failing: Minister's exemption (s 23(5)/s 37(16)); then the same business test applies (s 23(6)/s 37(17)). CA also need the same business test (s 23(1))."],
        interpret:"F. Answer gives the two snapshot dates and, if shareholdings are entered, whether the attribute can be carried forward.",
        worked:{qid:"TAX-D25-52",label:"TAX-D25-52: CA from YA 2023 used in YA 2025 → 31 Dec 2023 and 1 Jan 2025 (C)",inputs:{attr:"ca",arose:"2023",use:"2025",same:"",waiver:"no",holders1:"",holders2:""}}};
    }

    // ---------- Tax: YA with filing date and a second company to compare (Tax L1 slide 3) ----------
    {
      const t=newTools.taxYA, old=t.calculate;
      t.fields=t.fields.concat([{...choice("day2","Second company's year-end day (optional, to compare)","",Array.from({length:31},(_,i)=>[String(i+1),String(i+1)])),optional:true},{...choice("month2","Second company's year-end month (optional)","",[["1","January"],["2","February"],["3","March"],["4","April"],["5","May"],["6","June"],["7","July"],["8","August"],["9","September"],["10","October"],["11","November"],["12","December"]]),optional:true}]);
      t.calculate=function(v){
        const rows=old.call(this,v);const ya=Number(rows[1][1].replace(/\D/g,""));
        const out=[["Year of assessment",rows[1][1],"final"],["Basis period",rows[0][1],"final"]];
        const more=[["Filing","The return for YA "+ya+" is filed in "+ya+" (by 30 November in the lecture example: FY2023 → YA 2024 → file by 30 Nov 2024)."]];
        if(!isBlank(v,"day2")&&!isBlank(v,"month2")){const d2=whole(v,"day2"),m2=whole(v,"month2");if(m2<1||m2>12)throw new Error("Enter a valid second month.");
          const end=new Date(Date.UTC(ya-1,m2-1,d2));if(end.getUTCDate()!==d2)throw new Error("That second year-end day does not exist.");
          const st=new Date(end);st.setUTCFullYear(st.getUTCFullYear()-1);st.setUTCDate(st.getUTCDate()+1);
          const fmt=x=>x.toLocaleDateString("en-SG",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
          out.push(["Second company, same YA "+ya,"Basis period "+fmt(st)+" to "+fmt(end)+". Both companies are assessed for YA "+ya+" on the financial year ending in "+(ya-1)+", so they file for the same YA.","final"]);}
        return out.concat(rows,more,[["What this means","A non-December year end does NOT change the rule: find the year in which the financial year ENDS and add 1. The basis period is not the preceding calendar year unless the year end is 31 December.","meaning"]]);
      };
      t.guide={when:"Questions asking which YA income relates to, or the basis period for a given YA, especially with a non-December financial year end.",keywords:"Year of Assessment; YA; basis period; financial year end; FYE 30 June / 30 September; preceding year basis",
        inputs:{direction:"'Which YA?' → choose 'financial year end'. 'Which basis period for YA 2025?' → choose 'YA'.",day:"Year-end day, e.g. '30 June' → 30.",month:"Year-end month, e.g. June → 6.",year:"Year in which the financial year ends (or the YA).",day2:"Optional: another company's year-end day to compare in the same YA.",month2:"Its month."},
        formula:["YA = calendar year in which the financial year ENDS + 1 (preceding-year basis; L1 slide 3).","Basis period for YA N = the 12-month financial year ending in year N−1.","Return for YA N is filed in year N (30 Nov in the lecture example; L1 transcript 00:06:57)."],
        interpret:"F. Answer gives the YA and the basis period; compare with each option's dates.",
        worked:{qid:"TAX-D25-50",label:"TAX-D25-50 Alpha FYE 30 Sep, Beta FYE 30 Jun, YA 2025 → Alpha 1 Oct 2023–30 Sep 2024 (A)",inputs:{direction:"ya",day:"30",month:"9",year:"2025",day2:"30",month2:"6"}}};
    }

    // ---------- Tax: GST registration with year-by-year supplies ----------
    {
      const t=newTools.taxGstReg, old=t.calculate;
      t.fields=t.fields.concat([{...prompt("pastByYear","Local: taxable supplies made in Singapore by calendar year (optional; e.g. 2024: 800000; 2025: 1200000)",""),optional:true,when:v=>v.who!=="overseas"},
        {...amountField("exemptPart","Local: of the last-year figure, exempt supplies to exclude (optional)",""),optional:true,when:v=>v.who!=="overseas"}]);
      t.calculate=function(v){
        const pre=[];let vv=v;
        if(v.who!=="overseas"&&!isBlank(v,"pastByYear")){const ys=yearFigures(v.pastByYear,"taxable supplies by year");const ks=Object.keys(ys).sort();
          pre.push(["Each calendar year",ks.map(y=>y+": "+sgd(ys[y])+(ys[y]>1000000?" > S$1m → liable (retrospective)":" ≤ S$1m")).join("; ")+"."]);
          const first=ks.find(y=>ys[y]>1000000);if(first)pre.push(["First year over S$1m",first+": compulsory registration on the retrospective basis."]);
          vv={...v,past:String(Math.max(...ks.map(y=>ys[y])))};}
        if(v.who!=="overseas"&&!isBlank(v,"exemptPart")){const p=amount(vv,"past")/100,e=amount(v,"exemptPart")/100;vv={...vv,past:String(Math.max(0,p-e))};pre.push(["Exclude exempt supplies",sgd(p)+" − exempt "+sgd(e)+" = "+sgd(p-e)+" of taxable supplies (zero-rated supplies stay in)."]);}
        const rows=old.call(this,vv), r=rows.find(x=>x[0]==="Result");
        return (r?[["Must it register?",r[1],"final"]]:[]).concat(pre,rows,[["Related rules","Voluntary registration: possible, for at least 2 years unless the Comptroller allows a shorter period (para 8). Singapore has BOTH the OVR and the reverse charge regimes. On liquidation or striking off a registered company must be deregistered — it does not cease automatically (L1 slides 16–20; L3 slide 4).","meaning"]]);
      };
      t.guide={when:"Must a business register for GST? Local business (S$1m tests) or overseas vendor (OVR: S$1m global + S$100k B2C). Also deregistration on winding up.",keywords:"GST registration; taxable supplies; S$1 million; next 12 months; overseas vendor; OVR; remote services; voluntary registration",
        inputs:{who:"Local business, or overseas supplier of remote services.",past:"Local: taxable supplies made in Singapore in the last calendar year. OVR: global turnover.",next:"Local: expected taxable supplies in the next 12 months. OVR: B2C remote services to Singapore.",pastByYear:"Optional: each calendar year's supplies — the tool tests each year.",exemptPart:"Optional: exempt supplies inside the figure (they do not count).",ending:"Yes if the company is being wound up or struck off."},
        formula:["Retrospective: taxable supplies made in Singapore in a calendar year > S$1m → liable.","Prospective: expected taxable supplies in the next 12 months > S$1m → liable (First Schedule para 1(1); L1 slide 15).","OVR: global turnover > S$1m AND B2C remote services/distantly taxable goods to Singapore > S$100,000 (L1 slides 17–18).","'Exceed' means more than; zero-rated supplies count; exempt supplies do not (L1 slide 14)."],
        interpret:"F. Answer says whether registration is compulsory; the related-rules line deals with voluntary registration, reverse charge and deregistration statements.",
        worked:{qid:"TAX-J26-57",label:"TAX-J26-57 taxable supplies made in Singapore exceed S$1m in a calendar year → must register (B)",inputs:{who:"local",past:"1200000",next:"800000",ending:"no",pastByYear:"",exemptPart:""}}};
    }

    // ---------- Final-answer rows for the remaining decision tools ----------
    const promote=(id,labels,extra)=>{const t=newTools[id];if(!t)return;const calc=t.calculate;
      t.calculate=function(v){const rows=calc.call(this,v);if(rows.some(r=>r[2]==="final"))return rows;
        const fin=[];for(const l of labels){const r=rows.find(x=>l instanceof RegExp?l.test(x[0]):x[0]===l);if(r)fin.push([r[0],r[1],"final"]);}
        return fin.concat(rows,extra?extra(v,rows)||[]:[]);};};
    { // s 34: say what kind of arrangement it is, who is liable and the outcome (L2 slides 6–11; CS1 slides 4–6)
      const t=newTools.compS34, calc=t.calculate;
      t.calculate=function(v){
        const rows=calc.call(this,v), get=l=>(rows.find(x=>x[0]===l)||[])[1];
        const soft=v.type==="info"&&["historic","aggregated","public"].includes(v.infoNature)&&v.relation!=="vertical";
        const kind=v.relation==="vertical"?"Pure vertical agreement (different levels of the chain): excluded from s 34 by the vertical agreements exclusion (L2 slide 11). Resale price maintenance is looked at under s 47 only if a party is dominant (L3 slide 9).":
          v.form==="parallel"?"Parallel conduct only (similar prices or algorithms with no contact shown): not by itself a concerted practice (CS1 slide 5; [2025] SGCAB 1).":
          v.form==="single"?"One undertaking or a single economic unit (e.g. parent and wholly-owned subsidiary): no agreement between independent undertakings, so s 34 does not apply (L2 slide 6).":
          {price:"Price fixing — including surcharges and other price components and minimum resale prices agreed between competitors: hard-core, by object (L2 slide 8).",bid:"Bid rigging: hard-core, by object (L2 slide 8).",
           share:"Market or customer sharing (e.g. agreeing not to compete in each other's areas or for each other's customers): hard-core, by object (L2 slide 8).",output:"Output limitation: hard-core, by object (L2 slide 8).",
           info:soft?"Exchange of historic, aggregated or public information: generally exchangeable; it infringes only if it reduces strategic uncertainty (L2 slides 9–10).":"Disclosure or exchange of individual future prices, plans or other particularly sensitive information: reduces uncertainty — a concerted practice, by object (L2 slides 8–10; Batam ferries).",
           other:"Other arrangement: needs an effects analysis (L2 slide 8)."}[v.type]||"Identify what the arrangement does.";
        let outcome=get("Likely outcome")||"";
        if(soft&&v.neb!=="yes")outcome="Unlikely to infringe s 34 on these facts: historic, aggregated or public information that does not reduce strategic uncertainty is generally exchangeable (L2 slides 9–10). Hard-core arrangements are more likely to infringe.";
        if(v.relation==="vertical")outcome="Unlikely to infringe s 34: pure vertical agreements are excluded (L2 slide 11).";
        const fin=[["Type of arrangement",kind,"final"]];
        if(get("Coordination"))fin.push(["Coordination",get("Coordination"),"final"]);
        if(get("This undertaking's participation"))fin.push(["This undertaking's participation",get("This undertaking's participation")+(v.participation==="took"?" Not implementing the agreed prices afterwards does not end liability; only public distancing does (CS1 01:03:02–01:06:29).":""),"final"]);
        fin.push(["Likely outcome",outcome,"final"]);
        return fin.concat(rows.filter(r=>r[0]!=="Likely outcome"),[["Likely outcome (working)",get("Likely outcome")||""],["What this means","s 34 needs (1) coordination between independent undertakings, (2) no exclusion (pure vertical; NEB), (3) an object or effect of appreciably restricting competition in Singapore. Hard-core arrangements (price incl. surcharges, bids, market or customer sharing, output) are by object. Agreements made abroad are caught if they affect competition in Singapore (L1 00:04:03–00:04:13).","meaning"]]);
      };
    }
    promote("mergerTheory",["Issue to examine",/Unilateral/,/Vertical issue|^Working$/]);
    promote("marketDefinition",["SSNIP result","Loyalty facts","Geographic market"]);
    promote("taxStamp",[/Stamp duty at 0\.2%|Ordinary share duty|^Duty$/,/When payable/,"Relief"]);
    promote("taxWht",["Tax to withhold","Result","Rate"]);
    promote("tax13W",["Result","Preference shares"]);
    promote("gstNet",["GST on the sale","Net GST for the entered figures"]);
    promote("taxForeignGain",["Result","Disposal date","Received in Singapore"]);
    promote("taxDeduction",["Result"]);
    promote("taxDealRoute",["Income tax","Tax attributes","GST","Stamp duty"]);
    promote("pillar2Scope",["Scope","Singapore's rules","Who collects it"]);
    { // merger theory of harm: name the concern(s) the facts support (L4 slides 7–12)
      const t=newTools.mergerTheory, calc=t.calculate;
      t.calculate=function(v){const rows=calc.call(this,v), th=[];
        const hz=["horizontal","both"].includes(v.route), vt=["vertical","both"].includes(v.route);
        if(hz&&v.close==="yes"&&v.capacity==="no")th.push("Unilateral (non-coordinated) effects: the merger removes rivalry between close competitors and the remaining firms cannot expand enough to constrain the merged firm (L4 slides 9–11).");
        if(hz&&v.coordination==="yes")th.push("Coordinated effects: the remaining firms could coordinate more easily or more stably (L4 slide 12).");
        if(vt&&v.access==="yes")th.push("Vertical effects (foreclosure): the merged firm could restrict rivals' access to an input or route to customers it controls (L4 slides 7 and 10).");
        if(v.route==="conglomerate"&&v.portfolio==="yes")th.push("Conglomerate effects: portfolio or bundling power across related products (L4 slide 7).");
        return [["Most likely concern",th.length?th.join(" "):"No theory of harm is clearly supported yet: check closeness, rivals' capacity, coordination evidence and access to inputs.","final"]].concat(rows);};
    }
    { // market definition: state the relevant market (L3 slide 7)
      const t=newTools.marketDefinition, calc=t.calculate;
      t.calculate=function(v){const rows=calc.call(this,v);
        const prod=v.switching==="yes"?"a wider product market that includes the substitutes buyers would switch to":"a narrow product market: the focal product for the customers concerned (alternatives buyers would not switch to after a price rise are excluded)";
        const geo=v.geography==="yes"?"a wider geographic market (buyers would turn to suppliers elsewhere)":v.geography==="no"?"limited to the local area":"with the geographic scope still to be decided on the evidence";
        return [["Relevant market","Likely "+prod+", "+geo+". CCS defines markets flexibly on the evidence; it is not fixed to Singapore, ASEAN or global (L3 slide 7).","final"]].concat(rows);};
    }
    newTools.tax13W.title="Share disposal gains — section 13W safe harbour (not examined: CS1)";

    const G=(id,g)=>{if(newTools[id])newTools[id].guide=g;};
    G("compS34",{when:"Agreements or contact between competitors (or along a supply chain): price-fixing incl. surcharges, market/customer sharing, bid-rigging, output limits, information exchange, hub-and-spoke, who in a meeting is liable.",
      keywords:"agree; meeting; surcharge; respect each other's customers; exchange information; emails; did not reply; left the meeting; trade association; recommended price; resale price; subsidiary",
      inputs:{form:"Agreement (any form, even oral/abroad), contact + matching conduct, one-way disclosure, or only parallel conduct.",relation:"Competitors, pure vertical (manufacturer–retailer), diagonal, or hub-and-spoke.",type:"What the arrangement does.",infoNature:"For information exchange: future/individual, current sensitive, historic, aggregated, public.",participation:"What the firm you are advising did: took part, stayed silent / left quietly / undercut later, publicly distanced, or absent.",neb:"Only if the facts claim efficiencies outweighing harm."},
      formula:["Coordination: agreement (oral/informal enough), decision of association, or concerted practice = contact + subsequent conduct + causal link ([2025] SGCAB 1; CS1 slides 4–5).","Single economic unit (parent + wholly owned subsidiary) cannot agree with itself (L2 00:04:55).","Pure vertical agreements are excluded before any by-object analysis (L2 slide 11).","By object (presumed appreciable): price incl. components/surcharges, bid-rigging, market/customer sharing, output limitation, sensitive information (L2 slides 7–8).","Participation: attending and going along = liable; only public distancing takes a party out; one-way receipt raises a presumption (Batam ferries, L2 slide 13; CS1 01:03:02–01:11:09)."],
      interpret:"F. Answer states the likely outcome for the firm and arrangement entered. For 'which arrangement is MOST/LEAST likely to infringe' run each option (change the inputs) and compare.",
      worked:{qid:"COMP-D25-41",label:"COMP-D25-41 HeroPress emails future prices to TitanComics, no reply → TitanComics may be liable (C)",inputs:{form:"oneway",relation:"horizontal",type:"info",infoNature:"future",participation:"silent",neb:"no"}}});
    G("mergerTheory",{when:"'Which anti-competitive effect would CCS be most concerned about' in a merger: unilateral (non-coordinated), coordinated, vertical foreclosure, conglomerate.",keywords:"closest competitors; capacity; collusion; supply to downstream; payment gateway; logistics; portfolio",
      inputs:{route:"Horizontal if they compete; vertical if one supplies/gives access to the other; both if both; conglomerate if different markets.",close:"Are they each other's closest competitors?",capacity:"Can rivals expand to replace lost output?",coordination:"Evidence that coordination becomes easier?",access:"Do rivals depend on the merged firm for an input or route to customers?",portfolio:"Portfolio buying?"},
      formula:["Unilateral effects: close rivals merge and remaining firms cannot expand → merged firm can raise price/cut output alone (L4 slide 11).","Coordinated effects: concentration, homogeneous products, entry barriers, stable demand make coordination easier (L4 slide 12).","Vertical foreclosure: ability + incentive + effect of restricting rivals' access (L4 slide 7).","Conglomerate: portfolio effects across related markets (L4 slide 7)."],
      interpret:"F. Answer names the strongest theory of harm on the facts.",worked:{qid:"COMP-D25-37",label:"COMP-D25-37 closest rivals, rivals cannot scale → unilateral effects (B)",inputs:{route:"horizontal",close:"yes",capacity:"no",coordination:"no"}}});
    G("marketDefinition",{when:"Defining the relevant product/geographic market, or picking which fact is relevant or irrelevant to market definition.",keywords:"relevant market; substitute; switch; SSNIP; overseas; geographic; brand loyalty; least likely to consider",
      inputs:{switching:"Would buyers switch to other products on a 5–10% price rise?",supplyGap:"Do rival suppliers lack something buyers need?",selfSupply:"Could customers supply themselves?",geography:"Would buyers turn to suppliers elsewhere?",argument:"Pick 'loyalty' to test a fact that says nothing about reactions to price."},
      formula:["Focal product → demand-side substitutes → suppliers → SSNIP → geographic market (L3 slide 7; CCS Guidelines para 2.7).","SSNIP: would a small but significant non-transitory price increase be unprofitable because buyers switch? If yes, widen the market.","Facts about loyalty that say nothing about switching in response to price do not define the market."],
      interpret:"F. Answer gives the SSNIP result and, for 'least relevant factor' questions, flags facts that do not bear on substitutability.",worked:{qid:"COMP-SQ-09",label:"COMP-SQ-09 Paradise Coast luxury resorts for corporate customers → narrow product + local geography (A)",inputs:{switching:"no",supplyGap:"yes",selfSupply:"no",geography:"no",argument:"wide"}}});
    G("taxStamp",{when:"Is stamp duty payable on a share transfer, share issue, liquidation distribution or asset sale; how much; by when; is relief available.",keywords:"stamp duty; transfer of shares; new shares issued; allot; executed in Singapore; 14 days; 30 days; relief; restructuring; Hong Kong company; register",
      inputs:{kind:"Transfer of existing shares, new issue, liquidation in specie, or asset sale.",target:"Whose shares: Singapore company / foreign company with a Singapore register / foreign company without one.",price:"Consideration paid.",value:"Market value (or NAV) of the shares transferred, e.g. 25% × NAV S$25m = S$6.25m.",residential:"Does the company hold Singapore residential property (ACD)?",executed:"Where the transfer instrument was signed.",signed:"Date signed.",received:"Date first received in Singapore if signed abroad.",relief:"Is restructuring relief being considered?"},
      formula:["Jurisdiction first: duty only on shares in a Singapore company or a foreign company with a Singapore share/branch register (L2 slide 9).","Issue of new shares ≠ transfer → no share-transfer duty.","Duty = 0.2% × higher of consideration and market value (NAV proxy) (L2 slides 9–10).","Pay within 14 days of signing in Singapore, or 30 days after receipt in Singapore if signed abroad (s 46 SDA).","Relief (s 15 SDA) if prescriptive conditions met; not for a liquidation in specie (no consideration) (L3 slides 10–13; CS2 00:09:28–00:10:18)."],
      interpret:"F. Answer gives the duty (or none), the deadline and the relief position.",worked:{qid:"TAX-D25-57",label:"TAX-D25-57 HKCo transfers SGCo2 shares to Priority, signed in Singapore → duty within 14 days; relief may be available (B)",inputs:{kind:"transfer",target:"sg",price:"1000000",value:"1000000",residential:"no",executed:"sg",signed:"",received:"",relief:"yes"}}});
    G("taxWht",{when:"Withholding tax on royalties or interest paid to a non-resident.",keywords:"royalty; non-resident; withhold; 10%; interest; 15%; treaty",
      inputs:{payment:"Royalty or interest.",gross:"Gross amount paid.",deemed:"Royalty: borne by a Singapore resident/PE or deductible against Singapore income.",resident:"Is the recipient a Singapore tax resident?",treaty:"Treaty rate only if the question gives one."},
      formula:["Royalty deemed Singapore-sourced (s 12(7)) paid to a non-resident → 10% × gross (s 43(3A); L2 slides 22–23).","Interest within s 12(6) → 15% × gross (L3 slide 17).","Treaty may reduce (e.g. Germany 8% royalties)."],interpret:"F. Answer gives the rate and the tax to withhold.",worked:{qid:"TAX-J26-56",label:"TAX-J26-56 royalty to non-resident → 10% (B)",inputs:{payment:"royalty",gross:"100000",deemed:"yes",resident:"no",treaty:""}}});
    G("taxForeignGain",{when:"Is income or a gain taxable in Singapore: Singapore vs foreign source, receipt under s 10(25), capital vs revenue, s 10L on foreign-asset gains.",keywords:"foreign-sourced; received in Singapore; remitted; bank account; s 10(25); s 10L; foreign subsidiary shares; capital gain; economic substance; nexus",
      inputs:{kind:"Income or a gain on disposal.",source:"Singapore- or foreign-sourced.",nature:"Capital or revenue gain.",asset:"What was sold.",disposal:"Disposal date (s 10L from 1 Jan 2024).",receipt:"What happened to the money.",nexus:"Is the seller in/operating from Singapore?",exception:"Incentive or excluded entity with substance."},
      formula:["Singapore-sourced income: taxed regardless of receipt (s 10(1)).","Foreign-sourced income: taxed only if received under s 10(25): (a) remitted/brought in, (b) applied to a Singapore trade debt, (c) used to buy movable property brought in (L1 slide 7).","Capital gains: not taxed, except s 10L: foreign asset + disposal on/after 1 Jan 2024 + received in Singapore (s 10L(9) = s 10(25)) + no exception (L4 00:02:00–00:08:34)."],
      interpret:"F. Answer says whether it is taxable and why.",worked:{qid:"TAX-SQ-06",label:"TAX-SQ-06 HoldCo sells foreign subsidiary shares, gain received in Singapore → s 10L may tax it (B)",inputs:{kind:"gain",nature:"capital",asset:"foreignShares",disposal:"2026-03-01",receipt:"remit",nexus:"sg",exception:"none"}}});
    G("taxDeduction",{when:"Is a cost deductible or relieved: revenue vs capital, s 14(1) and s 15, interest direct link, other borrowing costs, capital allowances on plant (not buildings), s 19B on IP (not goodwill/customer lists), balancing charges.",keywords:"deductible; wholly and exclusively; capital expenditure; interest; on-lent; borrowing costs; machinery; building; IP; goodwill; balancing charge; renewal",
      inputs:{item:"What the cost is.",wholly:"Wholly and exclusively for producing the income?",capital:"Capital (enduring asset)?",loanUse:"What the borrowed money was used for.",prescribed:"Is the borrowing cost prescribed by regulations?",trade:"Is a trade carried on?",cost:"Original cost.",claimed:"Allowances claimed.",proceeds:"Disposal value."},
      formula:["s 14(1): wholly and exclusively incurred in producing the income; subject to s 15(1) (capital barred) (L1 slides 8–10).","Interest s 14(1)(a): direct link to the income (Andermatt; JD Ltd); s 15(1)(c) not applicable (L3 slides 14–16).","Plant/machinery: capital allowances s 19 or s 19A (3 years); not buildings (ZF) (L1 slide 11).","s 19B: IP rights over 5/10/15 years; not goodwill, customer lists, work-process info (L2 slide 20).","Balancing charge = disposal value − TWDV (L2 slide 18)."],
      interpret:"F. Answer states deductible / not deductible / allowance available.",worked:{qid:"TAX-J26-52",label:"TAX-J26-52 interest on a loan on-lent interest-free → not deductible",inputs:{item:"interest",loanUse:"onlent"}}});
    G("taxDealRoute",{when:"Tax consequences of a share sale, asset/business sale, liquidation or amalgamation: income tax, attributes, GST (TOGC), stamp duty, deal protection.",keywords:"share sale; asset sale; acquire business; going concern; TOGC; liquidation; struck off; amalgamation; s 34C; restructuring; due diligence; indemnity",
      inputs:{route:"Deal route.",targetCo:"Whose shares.",revenueAccount:"Seller trades in shares?",chargeable:"Do Singapore shares/immovable property pass?",gstRegistered:"Seller GST-registered?",togc:"All TOGC conditions met?",related:"Related-party sale with s 24 election?",s34c:"Valid s 34C election?",bothGst:"Both GST-registered?",foreignAssets:"Foreign assets with proceeds received in Singapore?"},
      formula:["Share sale: capital → not taxed; attributes kept subject to ss 23/37; GST exempt; stamp duty 0.2% (L2 slides 4–10).","Asset sale: no exit tax; s 32 trading stock; balancing charge (s 24 for related parties); no attributes carried; GST unless TOGC (L2 slides 16–19).","Liquidation: capital distribution; attributes lost; GST deregistration; in-specie duty with no relief (L3 slide 4; CS2).","s 34C amalgamation: tax-neutral, attributes transfer subject to tests; TOGC concession; s 32C SDA (L3 slides 6–9)."],
      interpret:"F. Answer lists income tax, attributes, GST and stamp duty for the route.",worked:{qid:"TAX-SQ-09",label:"TAX-SQ-09 buying an entire operating business from a GST-registered seller → TOGC may apply (B)",inputs:{route:"asset",chargeable:"no",gstRegistered:"yes",togc:"yes",related:"no",foreignAssets:"no"}}});
    G("pillar2Scope",{when:"Pillar 2 scope, rate, Singapore start date and which rules Singapore applies; who collects top-up tax.",keywords:"Pillar 2; global minimum tax; 15%; €750 million; IIR; QDMTT; UTPR; top-up tax",
      inputs:{revenue:"Group global revenue in € million.",fyStart:"Start date of the financial year.",etr:"Effective tax rate of the Singapore entities.",parent:"Where the ultimate parent is."},
      formula:["In scope if global revenue > €750m.","Minimum effective rate 15%; top-up = 15% − ETR.","Singapore: IIR and domestic top-up tax (QDMTT), not UTPR; FYs beginning on/after 1 Jan 2025 (L4 00:01:26–00:10:06)."],interpret:"F. Answer: scope, Singapore rules and who collects any top-up.",
      worked:{qid:"TAX-SQ-07",label:"TAX-SQ-07 Pillar 2 purpose: minimum effective tax for large MNE groups (C)",inputs:{revenue:"900",fyStart:"2025-01-01",etr:"5",parent:"foreign"}}});
    G("gstNet",{when:"Add or extract GST at 9% from a price; net GST.",keywords:"GST inclusive; 9/109; output tax; input tax; GST rate",inputs:{price:"Price.",basis:"Is the price before or after GST?",input:"Claimable input GST."},formula:["GST-exclusive: GST = price × 9%.","GST-inclusive: GST = price × 9/109.","Net GST = output − claimable input (L1 slide 12)."],interpret:"F. Answer gives the GST.",worked:{qid:"TAX-D25-55",label:"TAX-D25-55 GST rate in force = 9% (C)",inputs:{price:"1000",basis:"net",input:"0"}}});
    G("tax13W",{when:"Not examined (Contact Session 1). Only for background on share-disposal gains.",keywords:"13W; safe harbour; 20%; 24 months",inputs:{holding:"% held.",months:"Continuous months held.",disposal:"Disposal date.",shareType:"Ordinary or preference."},formula:["Exempt if ≥ 20% held for ≥ 24 months before disposal (L2 slide 5) — not examined."],interpret:"Background only.",worked:null});
    function upgrade(topics) {
      // The takeover timetable (TO slide 31) has ONE implementation: the M&A usability layer in simulation-tools.js,
      // applied after this upgrade. Only the tutor below is added here.
      for (const [id, lesson] of Object.entries({
        price:{
          facts:"The provisional price paid was S$4.5m. Enterprise value is S$5m, actual cash S$200,000 and debt S$800,000. Actual working capital is S$400,000 against a S$500,000 target.",
          method:["Follow the price formula supplied in the agreement.","Work out actual working capital minus target before computing the final price.","Compare the final price with what was already paid to decide who pays whom."],
          memory:"Final below paid means money back to the buyer.",
          question:"What happens after the S$4.5m provisional payment on the facts shown?",
          options:[["The buyer pays another S$200,000.","The final S$4.3m is below the amount the buyer paid."],
                   ["The seller refunds S$200,000.","Correct. S$5m + S$0.2m − S$0.8m − S$0.1m = S$4.3m."],
                   ["The seller refunds S$100,000.","That isolates working capital and misses the comparison with the provisional price."]],key:1
        },
        takeover:{
          facts:"The firm offer was announced on 1 December 2026. The offer document was first posted on 18 December 2026.",
          method:["Start the D+14 to D+21 posting window from announcement (D).","Count the offeree circular (T+14) and the earliest closing date (T+28) from the actual posting date (T).","Count T+60, the latest date to become or be declared unconditional as to acceptances, separately from the actual closing date."],
          memory:"Announcement starts the sending window. Posting starts the later clocks.",
          question:"When is the earliest initial close in the ordinary timetable in this example?",
          options:[["29 December 2026","That counts 28 days from announcement. Use actual posting instead."],
                   ["1 January 2027","That is 14 days from posting, the ordinary target board circular milestone."],
                   ["15 January 2027","Correct. That is 28 days from first posting on 18 December."]],key:2
        }
      })) {
        if (topics[id]) topics[id] = withTutor(topics[id], lesson);
      }
    }
    /* ===== ChatGPT practice integration (10 Dec 2026): extensions needed by the CCP Paper 2 Prompt practice questions.
       Each extension is optional and leaves existing prefills unchanged. Sources are cited in the rows. ===== */
    { // GST registration: break the supplies down by type (L1 slides 14–15; L1 transcript 00:18:41–00:20:20; CS2 00:02:51–00:04:30)
      const t=newTools.taxGstReg, calc=t.calculate, local=v=>v.who!=="overseas";
      const sec="Optional — list the supplies by type (the tool adds up the taxable ones)";
      t.fields=t.fields.map(f=>f.name==="past"||f.name==="next"?{...f,optional:true}:f).concat([
        {...amountField("standardSup","Standard-rated supplies made in Singapore (S$) — e.g. local sales, commercial rent",""),optional:true,when:local,section:sec},
        {...amountField("zeroSup","Zero-rated supplies (S$) — e.g. qualifying exports",""),optional:true,when:local,section:sec},
        {...amountField("exemptSup","Exempt supplies (S$) — e.g. financial services, share transfers, residential rent",""),optional:true,when:local,section:sec},
        {...amountField("outSup","Out-of-scope amounts (S$) — not supplies made in Singapore",""),optional:true,when:local,section:sec}]);
      t.calculate=function(v){
        const pre=[];let vv={...v};
        const parts=["standardSup","zeroSup","exemptSup","outSup"].map(k=>optAmt(v,k));
        if(local(v)&&parts.some(x=>x!==null)){
          const [s,z,e,o]=parts.map(x=>x||0);
          pre.push(["Supplies as classified","Standard-rated "+sgd(s)+" (charged at 9%); zero-rated "+sgd(z)+" (charged at 0%); exempt "+sgd(e)+" (no GST); out-of-scope "+sgd(o)+" (outside GST). Blank boxes are treated as nil because the question does not list that type."]);
          pre.push(["Taxable supplies for the S$1m test","Standard-rated + zero-rated = "+sgd(s)+" + "+sgd(z)+" = "+sgd(s+z)+". Zero-rated supplies are taxable supplies at 0% and count (L1 transcript 00:19:55–00:20:20; CS2 00:04:14–00:04:23).","final"]);
          pre.push(["Left out","Exempt "+sgd(e)+" — an exempt supply is not a taxable supply (s 8(2A) GSTA; L1 slide 14). Out-of-scope "+sgd(o)+" — not caught by GST (L1 transcript 00:18:41–00:18:58). Total of everything listed: "+sgd(s+z+e+o)+"; it is not the registration figure."]);
          pre.push(["Output GST is a different number","If the business were registered and the figures exclude GST: output GST = standard-rated "+sgd(s)+" × 9% = "+sgd(s*0.09)+" (zero-rated × 0% = S$0). The S$1m test uses the value of taxable supplies, not the GST charged (rate: L1 slide 12)."]);
          if(isBlank(v,"past"))vv.past=String(s+z);
        }
        if(local(v)&&isBlank(vv,"past")&&isBlank(vv,"pastByYear")&&isBlank(vv,"next"))throw new Error("Enter last year's taxable supplies, the expected supplies for the next 12 months, or the supplies by type.");
        let rows;
        if(local(v)&&isBlank(vv,"next")){
          const p=isBlank(vv,"past")?0:amount(vv,"past")/100;
          rows=isBlank(vv,"pastByYear")?[["Retrospective basis",p>1000000?"Taxable supplies "+sgd(p)+" exceeded S$1m in the calendar year: liable.":"Taxable supplies "+sgd(p)+" did not exceed S$1m in the calendar year (exactly S$1m does not exceed it)."],
            ["Prospective basis","Not stated in the question, so not tested. A business is also liable if taxable supplies are reasonably expected to exceed S$1m in the next 12 months (First Schedule para 1(1)(b); L1 slide 15)."],
            ["Result",p>1000000?"Compulsory registration on the retrospective basis (First Schedule para 1(1)(a) GSTA; L1 slide 15).":"Not liable on the retrospective basis. Voluntary registration is possible (para 8), for at least 2 years.",p>1000000?"check":"pass"]]:calc.call(this,{...vv,next:"0"});
          if(!isBlank(vv,"pastByYear"))rows=rows.map(r=>r[0]==="Prospective basis"?["Prospective basis","Not stated in the question, so not tested."]:r);
          const r=rows.find(x=>x[0]==="Result");
          rows=(r?[["Must it register?",r[1],"final"]]:[]).concat(rows);
        } else rows=calc.call(this,vv);
        const i=rows.findIndex(x=>x[2]==="final");
        return rows.slice(0,i+1).concat(pre,rows.slice(i+1));
      };
      Object.assign(t.guide.inputs,{standardSup:"Local sales of goods and services, commercial rent and other supplies charged at 9%.",zeroSup:"Qualifying exports and other supplies charged at 0%. They still count towards S$1m.",exemptSup:"Supplies the law exempts (e.g. financial services, transfers of shares, residential rent). They do not count.",outSup:"Amounts outside GST altogether (e.g. goods bought and sold overseas). They do not count."});
      t.guide.formula=t.guide.formula.concat(["Taxable supplies = standard-rated + zero-rated; exempt and out-of-scope amounts are left out (s 8(2A); L1 slide 14; L1 transcript 00:18:41–00:20:20).","Output GST (if registered) = standard-rated supplies × 9%; it is not the registration figure."]);
    }
    { // GST on several supplies and purchases: output tax, input tax, net GST (rate: L1 slide 12)
      const t=newTools.gstNet, calc=t.calculate, many=v=>v.mode==="many";
      t.fields=[{...choice("mode","What does the question give?","",[["one","One sale price (add or take out GST)"],["many","Several sales and purchases (output tax, input tax and net GST)"]]),optional:true}]
        .concat(t.fields.map(f=>({...f,when:v=>!many(v)})),[
        {...amountField("srSales","Standard-rated sales before GST (S$)",""),optional:true,when:many},
        {...amountField("zrSales","Zero-rated sales (S$)",""),optional:true,when:many},
        {...amountField("exSales","Exempt sales (S$)",""),optional:true,when:many},
        {...amountField("purchases","Purchases before GST on which the GST can be claimed (S$)",""),optional:true,when:many},
        {...amountField("inputGiven","OR claimable input GST stated as an amount (S$)",""),optional:true,when:many}]);
      t.calculate=function(v){
        if(!many(v))return calc.call(this,v);
        const sr=optAmt(v,"srSales"),zr=optAmt(v,"zrSales")||0,ex=optAmt(v,"exSales")||0,pu=optAmt(v,"purchases"),ig=optAmt(v,"inputGiven");
        if(sr===null)throw new Error("Enter the standard-rated sales (GST-exclusive).");
        const out=sr*0.09,inp=ig!==null?ig:pu!==null?pu*0.09:null;
        const net=inp===null?null:out-inp;
        const rows=[];
        rows.push(["Net GST",inp===null?"Output GST "+sgd(out)+"; input GST not stated, so net GST cannot be worked out.":net>=0?sgd(net)+" payable to IRAS":sgd(-net)+" refundable (input GST is more than output GST)","final"]);
        rows.push(["Output GST","Standard-rated sales "+sgd(sr)+" × 9% = "+sgd(out)+". Zero-rated sales "+sgd(zr)+" × 0% = S$0. Exempt sales "+sgd(ex)+": no GST."]);
        rows.push(["Input GST",ig!==null?"Stated in the question: "+sgd(ig)+".":pu!==null?"Purchases "+sgd(pu)+" × 9% = "+sgd(pu*0.09)+".":"Not stated."]);
        if(net!==null)rows.push(["Net GST working",sgd(out)+" − "+sgd(inp)+" = "+(net>=0?sgd(net):"−"+sgd(-net))+"."]);
        rows.push(["Taxable supplies (a different number)","For the S$1m registration test: standard-rated + zero-rated = "+sgd(sr+zr)+". Exempt sales are left out."]);
        rows.push(["Check before relying on it","The SILE slides give the 9% rate (L1 slide 12) and when GST is charged (slides 13–14) but do not set out the input tax rules. The tool assumes the figures exclude GST and that the purchase GST is claimable. GST on purchases used for exempt supplies is generally not claimable — that point is not in the SILE materials."]);
        return rows;
      };
      Object.assign(t.guide.inputs||(t.guide.inputs={}),{mode:"Choose 'Several sales and purchases' when the question lists sales and purchases and asks for net GST.",srSales:"Sales charged at 9%, before GST.",zrSales:"Exports and other 0% sales.",exSales:"Exempt sales (no GST).",purchases:"Purchases before GST whose GST can be claimed.",inputGiven:"Use if the question gives the input GST itself."});
      t.guide.formula=(t.guide.formula||[]).concat(["Output GST = standard-rated sales × 9%; zero-rated × 0%; exempt: none.","Input GST = claimable purchases × 9%.","Net GST = output GST − input GST (negative = refund)."]);
    }
    { // s 47: dominance stated in words, and price level described without figures (L3 slides 6 and 9)
      const t=newTools.compS47, calc=t.calculate;
      t.fields=t.fields.concat([
        {...choice("domStated","Does the question SAY the firm is dominant?","",[["yes","Yes — the question says it has a dominant position"],["no","No — work it out from the share"]]),optional:true},
        {...choice("priceBand","Predation: how does the question describe the price (if no figures)?","",[["belowAVC","Below average variable cost (AVC)"],["band","Above AVC but below average total cost (ATC)"],["above","Not below cost"]]),optional:true,when:v=>v.conduct==="predation"}]);
      t.calculate=function(v){
        let vv={...v};
        if(v.domStated==="yes")vv.barriers="yes";
        const rows=calc.call(this,vv);
        const add=[];
        if(v.domStated==="yes")add.push(["Dominance","Stated in the question, so accept it. Dominance is not an offence in itself (L3 slide 6); s 47 needs abuse as well.","final"]);
        if(v.conduct==="predation"&&isBlank(v,"price")&&v.priceBand){
          const txt={belowAVC:"Pricing below AVC: the first CCS cost benchmark for predation (L3 slide 9; transcript 00:09:35–00:09:57).",band:"Pricing above AVC but below ATC: predatory only as part of a strategy to eliminate a competitor (L3 slide 9).",above:"Not below cost: neither CCS benchmark for predation is met."}[v.priceBand];
          add.push(["Predation cost test",txt,"final"]);
          if(v.priceBand==="belowAVC"&&(v.domStated==="yes"||v.barriers==="yes")&&v.justify!=="yes")
            for(const r of rows)if(r[0]==="Likely outcome")r[1]="Likely abuse of dominance (s 47): a dominant firm pricing below AVC to drive out a rival is predatory pricing (L3 slide 9).";
        }
        add.push(["Statements to test","Being dominant is not unlawful by itself (L3 slide 6). s 47 covers conduct of ONE or more undertakings, so no agreement is needed (s 47(1); L3 slide 5). Prices and costs (AVC, ATC) are the evidence used to test predation (L3 slide 9).","final"]);
        const i=rows.findIndex(x=>x[2]==="final");
        return rows.slice(0,i+1).concat(add,rows.slice(i+1));
      };
      Object.assign(t.guide.inputs,{domStated:"Yes if the stem itself says the firm 'has a dominant position'. You then do not need a share.",priceBand:"Use when the question describes the price in words, e.g. 'below its average variable cost' → Below AVC."});
    }
    { // Statutory maximum only (s 69(4); CS2 slides 7–12 and 00:24:27–00:28:40)
      const t=newTools.compPenalty, calc=t.calculate, full=v=>v.ask!=="max";
      const keep=new Set(["capBase","sgByYear","years","months","decision","globalByYear","options"]);
      t.fields=[{...choice("ask","What does the question ask for?","",[["full","The penalty itself (six steps)"],["max","Only the statutory maximum (the cap)"]]),optional:true}]
        .concat(t.fields.map(f=>keep.has(f.name)?(f.name==="decision"?{...f,optional:true}:f):{...f,when:v=>full(v)&&(!f.when||f.when(v))}),[
        {...amountField("annualSg","Cap only: Singapore turnover for each year, if the question gives one constant annual figure (S$)",""),optional:true,when:v=>!full(v)}]);
      t.calculate=function(v){
        if(full(v))return calc.call(this,v);
        let base=optAmt(v,"annualSg");const pre=[];
        if(base===null)base=optAmt(v,"capBase");
        if(base===null&&!isBlank(v,"sgByYear")){const ys=yearFigures(v.sgByYear,"Singapore turnover by year");const ks=Object.keys(ys).sort();
          let pick=ks[ks.length-1];
          if(!isBlank(v,"decision")){const y=new Date(date(v.decision,"decision date")).getUTCFullYear()-1;if(ys[y]!==undefined)pick=String(y);}
          base=ys[pick];pre.push(["Turnover year used",pick+": "+sgd(base)+" — the business year before the CCS decision (Financial Penalties Order 3(1); CS2 00:27:09–00:27:50)."]);}
        if(base===null)throw new Error("Enter the Singapore turnover used for the cap.");
        const yrs=isBlank(v,"years")?null:amount(v,"years")/100+(isBlank(v,"months")?0:amount(v,"months")/100/12);
        if(yrs===null)throw new Error("Enter how many years the infringement lasted.");
        const used=Math.min(yrs,3),cap=base*0.10*used;
        const rows=[["Statutory maximum",sgd(cap),"final"],
          ["Working","10% × "+sgd(base)+" × "+yearsText(used)+" year(s) = "+sgd(cap)+"."],
          ["Years counted",yearsText(yrs)+" year(s) of infringement; the cap counts at most 3 (s 69(4); CS2 slide 8)."+(yrs>3?" The extra years do not raise the maximum.":"")],
          ["Turnover used","Turnover of the business in SINGAPORE (s 69(4)). Worldwide turnover and the relevant-market turnover used for the step-1 starting point are not the cap figure."]];
        if(!isBlank(v,"globalByYear"))rows.push(["Ignored figures","Worldwide or other figures entered ("+v.globalByYear+") are distractors for the cap."]);
        if(!isBlank(v,"options"))rows.push(["Options",String(v.options)]);
        rows.push(["What this means","This is the ceiling, not the penalty CCCS will actually impose. The actual penalty follows the six steps and is then cut down to this ceiling if it is higher."]);
        return rows.concat(pre);
      };
      Object.assign(t.guide.inputs,{ask:"Choose 'Only the statutory maximum' when the question asks for the MAXIMUM penalty that may be imposed.",annualSg:"If the question says e.g. 'annual turnover in Singapore was S$20 million in each of those years' → 20000000."});
    }
    newTools.taxChargeable=withTutor(spec(taxation,"Chargeable income from accounting profit",/\b(?:accounting profit|profit before tax|chargeable income|add(?:ed)? back|depreciation|capital allowances?|tax computation|adjusted (?:trade )?profit)\b/i,
      "Accounting profit is worked out under accounting rules. To get chargeable income, reverse (add back) the deductions tax law does not allow — such as accounting depreciation — and then deduct the capital allowances tax law does allow.",
      [{...amountField("profit","Accounting profit before tax (S$)",""),optional:true,section:"What the accounts show"},
       {...amountField("revenue","OR revenue (S$) — if the question gives revenue and expenses instead of profit",""),optional:true,section:"What the accounts show"},
       {...amountField("expenses","…allowable running expenses already in the accounts, e.g. salaries, rent (S$)",""),optional:true,section:"What the accounts show"},
       {...amountField("depreciation","Accounting depreciation already deducted (S$)",""),optional:true,section:"Add back — deductions tax does not allow"},
       {...amountField("disallowed","Other expenses already deducted that tax does not allow (S$; e.g. capital items, private expenses)",""),optional:true,section:"Add back — deductions tax does not allow"},
       {...prompt("disallowedWhat","…what they are (optional, e.g. statutory fines)",""),optional:true,section:"Add back — deductions tax does not allow"},
       {...amountField("ca","Capital allowances for the year of assessment (S$)",""),optional:true,section:"Deduct — what tax allows instead"},
       {...amountField("otherDeduct","Other deductions tax allows that are not in the accounts (S$)",""),optional:true,section:"Deduct — what tax allows instead"},
       {...prompt("options","Answer options (optional), e.g. A: 300,000; B: 380,000",""),optional:true,section:"Check the answer"}],
      v=>{
        const P=optAmt(v,"profit"),R=optAmt(v,"revenue"),E=optAmt(v,"expenses")||0,D=optAmt(v,"depreciation"),X=optAmt(v,"disallowed"),C=optAmt(v,"ca"),O=optAmt(v,"otherDeduct");
        if(P===null&&R===null)throw new Error("Enter the accounting profit, or the revenue and expenses.");
        const d=D||0,x=X||0,c=C||0,o=O||0,rows=[];
        let profit=P;
        if(profit===null){profit=R-E-d-x;rows.push(["Accounting profit","Revenue "+sgd(R)+" − expenses "+sgd(E)+(d?" − depreciation "+sgd(d):"")+(x?" − other "+sgd(x):"")+" = "+sgd(profit)+"."]);}
        const adj=profit+d+x, raw=adj-c-o, ci=Math.max(0,raw);
        const fin=[["Chargeable income (before any exemption)",sgd(ci),"final"],
          ["Working",sgd(profit)+(d?" + depreciation "+sgd(d):"")+(x?" + disallowed "+sgd(x):"")+" = adjusted profit "+sgd(adj)+(c?"; − capital allowances "+sgd(c):"")+(o?"; − other deductions "+sgd(o):"")+" = "+sgd(raw)+".","final"]];
        if(!isBlank(v,"options")){const m=String(v.options).split(/[;\n]+/).map(s=>s.match(/^\s*([A-H])\s*[:.)]\s*(?:S\$|\$)?\s*([\d,]+(?:\.\d+)?)/)).filter(Boolean).find(m=>Math.abs(Number(m[2].replace(/,/g,""))-ci)<0.5);
          fin.push(["Matching option",m?"Option "+m[1]+".":"No option matches "+sgd(ci)+" — check what was already deducted in the accounts.","final"]);}
        rows.push(["Step 1 — start with accounting profit",sgd(profit)+". This is the accountant's figure; IRAS taxes chargeable income, not accounting profit (L1 slide 3: 17% of chargeable income)."]);
        rows.push(["Step 2 — add back depreciation",D===null?"Not stated in the question, so nothing is added back.":"+ "+sgd(d)+". Accounting depreciation is not a tax deduction: buying a lasting asset is capital (s 15(1)(c) ITA; L1 slide 10). Tax relief comes through capital allowances instead (L1 slide 11; CS1 00:08:30–00:09:30). Adding back reverses the accountant's deduction; it is not extra income."]);
        rows.push(["Step 3 — add back other disallowed expenses",X===null?"None stated.":"+ "+sgd(x)+(isBlank(v,"disallowedWhat")?"":" ("+v.disallowedWhat+")")+". Expenses not wholly and exclusively incurred in producing the income, and capital sums, are not deductible (s 15(1)(b)–(c); L1 slide 10)."+(/fine|penalt/i.test(v.disallowedWhat||"")?" Note: the SILE slides do not deal with fines specifically; the question's own assumption decides it.":"")]);
        rows.push(["Leave unchanged","Allowable running costs already deducted in the accounts (salaries, rent for business premises — s 14(1)(b); L1 slides 8–9) stay as they are. Do not deduct them a second time."]);
        rows.push(["Step 4 — deduct capital allowances",C===null?"Not stated.":"− "+sgd(c)+". Capital allowances on plant or machinery under s 19 (working life in the Sixth Schedule) or s 19A (accelerated, over three years), in place of depreciation (L1 slide 11; L1 transcript 00:16:53–00:17:33). Use the figure the question gives; the SILE materials do not give a computation method."]);
        if(O!==null)rows.push(["Other deductions","− "+sgd(o)+"."]);
        if(raw<0)rows.push(["Below zero","The computation gives "+sgd(raw)+". Chargeable income is nil; unused allowances or losses may be carried forward subject to the shareholding and same business tests (use the carry-forward tool)."]);
        rows.push(["Illustrative tax at 17%",sgd(ci*0.17)+" — 17% × "+sgd(ci)+" (L1 slide 3), before any exemption, rebate or credit."]);
        rows.push(["What this means","Depreciation changes accounting profit but not chargeable income: it is added back. Capital allowances change chargeable income: they are deducted."]);
        return fin.concat(rows);
      },
      "Do not deduct depreciation and capital allowances both; add back the depreciation, then deduct the allowances. Do not deduct allowable expenses (salaries, rent) again. 'Chargeable income' is before the tax rate; the 17% tax is a separate step.",
      "SILE Taxation Lecture 1 slides 3 (17% of chargeable income), 8–10 (ss 14, 15 ITA) and 11 (capital allowances ss 19, 19A in place of depreciation); L1 transcript 00:16:11–00:17:33; Contact Session 1 transcript 00:08:30–00:09:30 (tax depreciation versus accounting depreciation)."),{
      facts:"Accounting profit S$500,000 after depreciation of S$80,000; capital allowances S$120,000.",method:["Add back depreciation: 500,000 + 80,000 = 580,000.","Deduct capital allowances: 580,000 − 120,000 = 460,000."],memory:"Add back depreciation; deduct capital allowances.",
      question:"Chargeable income?",options:[["S$460,000","Correct."],["S$300,000","That deducts depreciation a second time."]],key:0});
    newTools.taxChargeable.guide={when:"The question gives accounting profit (or revenue and expenses), accounting depreciation or other items already deducted, and capital allowances, and asks for chargeable income or what to do with depreciation.",
      keywords:"accounting profit; profit before tax; depreciation; add back; capital allowances; chargeable income; adjusted profit; fines; salaries; rent",
      inputs:{profit:"'accounting profit before tax of S$500,000' → 500000.",revenue:"Only if the question gives revenue rather than profit.",expenses:"Allowable running costs in the accounts (salaries, rent, utilities).",depreciation:"'after deducting accounting depreciation of S$80,000' → 80000.",disallowed:"Other items already deducted that the question says are not deductible (e.g. fines).",disallowedWhat:"A short description, shown in the working.",ca:"'entitled to capital allowances of S$120,000' → 120000.",otherDeduct:"Rarely needed: a tax deduction not in the accounts.",options:"Optional: paste the options to see which one matches."},
      formula:["Adjusted profit = accounting profit + depreciation + other disallowed expenses already deducted.","Chargeable income = adjusted profit − capital allowances − other allowable deductions not in the accounts (not below nil).","Illustrative tax = chargeable income × 17% (before exemptions, rebates and credits)."],
      interpret:"F. Answer gives chargeable income and the full working. Compare with the options: a figure that deducts depreciation again, or forgets to add it back, is a distractor.",
      worked:{qid:"P2-TAX-224",label:"P2-TAX-224 profit S$500,000 after depreciation S$80,000; capital allowances S$120,000 → S$460,000 (C)",inputs:{profit:"500000",revenue:"",expenses:"",depreciation:"80000",disallowed:"",disallowedWhat:"",ca:"120000",otherDeduct:"",options:"A: 300000; B: 380000; C: 460000; D: 540000"}}};
    return { newTools, upgrade };
  }

  window.SILEPAPER2 = { build };
})();
