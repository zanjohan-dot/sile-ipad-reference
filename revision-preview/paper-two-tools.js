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
      ...tool, paperTwo: true, tutor: { facts, method, memory, question, options, key }, links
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
      const combined = a+b, before = all.reduce((sum,n)=>sum+n*n,0)/10000, increase = 2*a*b/10000;
      const after=[combined,...other].sort((x,y)=>y-x);
      const topThree=after.slice(0,3).reduce((sum,n)=>sum+n,0);
      return [["Combined market share",percent(combined)],
        ["Top three after the merger",percent(topThree)],
        ["HHI before / after",before.toFixed(2)+" → "+(before+increase).toFixed(2)],
        ["Change in HHI",increase.toFixed(2)+" points. Working: 2 × "+(a/100).toFixed(2)+" × "+(b/100).toFixed(2)+"."],
        ["CCCS indicative market-share screen",combined>=4000?"Indicator met: combined share is 40% or more. CCCS is more likely to examine the merger closely.":
          combined>=2000?(topThree>=7000?"Indicator met: combined share is 20% to under 40% and the three largest firms after the merger hold 70% or more (CR3).":
          "Indicator not met: combined share is 20% to under 40%, but CR3 after the merger is below 70%."):
          "Indicator not met: combined share is below 20%.",combined>=4000||(combined>=2000&&topThree>=7000)?"check":"pass"],
        ["Limits of the screen","The thresholds are indicative only. Meeting one does not prove a substantial lessening of competition under s 54, and falling below one is not a safe harbour. Notification in Singapore is voluntary."],
        ["What the numbers tell you","They describe concentration in the market you entered. Check market definition, closest alternatives, entry, expansion and buyer power before reaching a legal conclusion."]];
    }

    function mergerEffects(v) {
      if (v.route==="horizontal") {
        const independent = v.close==="yes" && v.capacity==="no";
        return [["Issue to examine",independent?"Horizontal unilateral effects are a strong starting point.":"Check each horizontal theory against the facts."],
          ["Unilateral effects",v.close==="unknown"||v.capacity==="unknown"?"Find out where customers switch and whether rivals could expand.":independent?
            "The merger removes close rivalry and remaining suppliers cannot readily replace the lost constraint.":"The stated facts do not by themselves establish that the merged firm could worsen its offer."],
          ["Coordinated effects",v.coordination==="yes"?"Also examine whether the merger makes coordination easier or more stable.":"Look for a separate factual basis for easier or more stable coordination."],
          ["Next check","Consider entry, buyer power and any properly supported countervailing factors."]];
      }
      if (v.route==="vertical") {
        return [["Issue to examine","Foreclosure is a starting question in this illustration."],
          ["Working","Identify the upstream input or customer access at risk. Ask whether the merged firm can restrict access, has the incentive to do so, and what effect would follow."],
          ["Next check","Check market power, alternative suppliers or customers, and whether the effect could substantially lessen competition."]];
      }
      return [["Issue to examine","More facts are needed."],["Working","Find the firms’ activities and where they compete or supply one another."],
        ["Next check","Choose the theory once you can explain the relationship."]];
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
         {...prompt("others","Remaining firms’ market shares (%, separate with semicolons)","25; 15; 10"), optional:true}],concentration,
        "Singapore’s regime is voluntary, but self-assessment is mandatory and voluntary does not mean optional: an anticompetitive merger can still be investigated and unwound (Lecture 4 slides 15–16). This is a concentration worksheet. Singapore uses the CCCS market-share indicators (40%, or 20%–40% with CR3 of 70%), not an HHI cutoff, and neither clears nor condemns a transaction. Check the relevant product and geographic market before using the shares.",
        "CCCS Guidelines on the Substantive Assessment of Mergers: indicative thresholds of 40% combined share, or 20%–40% with post-merger CR3 of 70% or more (SILE Competition Law Lecture 4 slide 5 and transcript 00:03:24–00:03:49, 00:10:58–00:11:15: indicative only). HHI is the sum of squared percentage shares."),{
          facts:"Two suppliers with 28% and 22% merge. The other suppliers have 25%, 15% and 10%.",
          method:["Check that all entered shares add up to 100%.","Add the two merging shares and rank the remaining suppliers.","Square and sum shares before and after. Then ask what real constraints remain."],
          memory:"The increase in HHI is twice the product of the two merging firms’ percentage shares.",
          question:"What is the combined share and the increase in HHI?",
          options:[["A 50% share and 1,232 HHI points","Correct. 28 + 22 = 50 and 2 × 28 × 22 = 1,232."],
                   ["A 50% share and 616 HHI points","616 is the product alone. The increase is twice that."],
                   ["A 28% share and 1,232 HHI points","Add both firms’ shares to get the combined share."]],key:0,
          links:[["CCCS merger assessment process",cccs]]
        }),
      mergerTheory:withTutor(spec(competition,"Merger effects: unilateral, coordinated or foreclosure",/\b(?:merger effects|unilateral effects|coordinated effects|foreclosure|horizontal merger|vertical merger|closest rivals|theor(?:y|ies) of harm)\b/i,
        "Imagine what could change after the merger. Could the combined business worsen its offer on its own? Could the remaining firms coordinate more easily? Could a vertical merger make access to something rivals need harder?",
        [choice("route","Relationship between the firms","horizontal",[["horizontal","They compete with each other"],["vertical","One supplies an input or route to market for the other"],["unknown","Relationship unclear"]]),
         yesNo("close","If horizontal, are they close alternatives for customers?"),
         yesNo("capacity","If horizontal, can remaining firms readily expand?","no"),
         yesNo("coordination","Is there evidence that coordination could become easier or more stable?","unknown")],mergerEffects,
        "Several theories can be relevant. This tool helps identify questions to investigate. It does not conclude that competition is substantially lessened.",
        "Competition Act 2004, section 54 and CCCS substantive merger assessment guidance."),{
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
        "Section 34 catches agreements, decisions of associations of undertakings and concerted practices that have the object or effect of preventing, restricting or distorting competition in Singapore. Price-fixing, bid-rigging, market-sharing and output limitation are 'by object' and presumed to have an appreciable adverse effect. Everything else needs an effects analysis. Then check the exclusions.",
        [choice("form","Is there an agreement, decision of an association or concerted practice between undertakings?","yes",[["yes","Yes — written, oral, formal or informal"],["single","No — one undertaking or a single economic unit"],["unknown","Unclear"]]),
         choice("type","What does the arrangement do?","price",[["price","Fixes prices"],["bid","Rigs bids"],["share","Shares markets or customers"],["output","Limits output"],["info","Exchanges future prices or output information"],["other","Something else (needs effects analysis)"]]),
         choice("relation","Relationship of the parties","horizontal",[["horizontal","Competitors"],["vertical","Different levels of the supply chain"],["hub","Vertical links used to coordinate competitors (hub and spoke)"]]),
         yesNo("neb","Is there evidence of a net economic benefit (Third Schedule para 9)?","no")],
        v=>{if(v.form==="single")return [["Result","Section 34 needs two or more independent undertakings. A single economic unit cannot agree with itself.","pass"]];
          const object=["price","bid","share","output"].includes(v.type);
          const rows=[["Coordination",v.form==="yes"?"Present.":"Establish the agreement or concerted practice first."],
            ["Object or effect",object?"By object: presumed to always have an appreciable adverse effect on competition, regardless of the parties’ intent (slide 8).":v.type==="info"?"Sharing sensitive information (price, cost, capacity, commercial plans) is listed with the presumed-appreciable categories (slide 8). Publicly available, non-strategic, historic or aggregated information is generally exchangeable (slide 9).":"Needs an assessment of effects: is there an appreciable adverse effect on competition?"],
            ["Vertical agreements exclusion",v.relation==="vertical"?"Consider the vertical agreements exclusion. The nature of the agreement, not the relationship, decides it.":v.relation==="hub"?"Hub and spoke: vertical links do not prevent a finding of a horizontal agreement. A non-horizontal agreement is not automatically an excluded vertical agreement (slide 11).":"Not available between competitors."],
            ["Net economic benefit",v.neb==="yes"?"Check the net economic benefit exclusion (Third Schedule para 9; SIA/ANA case).":"No exclusion identified on these facts."]];
          const likely=v.form==="yes"&&object&&v.relation!=="vertical"&&v.neb!=="yes";
          rows.push(["Likely outcome",v.form!=="yes"?"Not established yet. Parallel conduct alone is not enough: a concerted practice needs (1) direct or indirect contact reducing uncertainty, (2) subsequent market conduct, and (3) a causal link between them ([2025] SGCAB 1, Contact Session 1 slide 5).":likely?"Likely infringement of s 34.":"Infringement depends on the effects and exclusion analysis.",likely?"check":"pass"]);return rows;},
        "Hardcore restrictions do not need proof of market effects. Vertical relationships do not automatically exclude an agreement.",
        "SILE Competition Law Lecture 2 slides 6–11 and 15 (s 34, by object/by effect, information exchange, vertical agreements exclusion, NEB exclusion); Contact Session 1 slides 4–5 (concerted practices, [2025] SGCAB 1)."),{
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
      taxYA:withTutor(spec(taxation,"Year of assessment and basis period",/\b(?:year of assessment|\bya ?20\d\d|\bya\b|basis period|preceding year basis|financial year end|fye|chargeable income|corporate (?:income )?tax|\bcit\b)\b/i,
        "Singapore taxes a company on a preceding-year basis. Income of the financial year that ENDS in one calendar year is assessed in the following year, which is the Year of Assessment (YA).",
        [choice("direction","What do you know?","fy",[["fy","The financial year end; find the YA"],["ya","The YA and the year-end date; find the basis period"]]),
         amountField("day","Financial year-end day","30"),amountField("month","Financial year-end month (1–12)","6"),amountField("year","Calendar year of that year end, or the YA","2024")],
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
         yesNo("waiver","If not, has the Minister granted an exemption (no tax-benefit purpose)?","no")],
        v=>{const a=whole(v,"arose"),u=whole(v,"use");if(u<=a)throw new Error("The YA of use must be later.");
          const rows=[["Comparison date 1","31 December "+a+(v.attr==="ca"?" (last day of the YA in which the capital allowance arose)":" (last day of the year in which the loss was incurred)")],
            ["Comparison date 2","1 January "+u+" (first day of the YA in which it is to be deducted)"]];
          if(v.same==="yes")rows.push(["Shareholding test","Satisfied."+(v.attr==="ca"?" The same business test (s 23(1)) must also be met.":""),"pass"]);
          else if(v.same==="no")rows.push(["Shareholding test",v.waiver==="yes"?"Failed, but an exemption was granted (s 23(5) / s 37(16)). The same business test then applies (s 23(6) / s 37(17)).":"Failed, so the attribute cannot be carried forward unless an exemption is granted.","check"]);
          else rows.push(["Shareholding test","Check shareholdings on both dates."]);
          return rows;},
        "For capital allowances both dates refer to the YA in which the allowance arose; for losses the first date is the year the loss was incurred, not the YA (slide 7). Give two snapshot dates, not a period.",
        "SILE Taxation Lecture 2 slides 5–7 (ss 23(1), (4)–(7), 37(12), (14), (16)–(17) ITA)."),{
          facts:"Unutilised capital allowances from YA 2023 are to be used in YA 2025.",method:["CA: last day of YA 2023 = 31 Dec 2023.","First day of YA 2025 = 1 Jan 2025."],memory:"Last day of the year it arose → first day of the YA of use.",
          question:"Comparison dates?",options:[["31 Dec 2023 and 1 Jan 2025","Correct (TAX-D25-52 C)."],["31 Dec 2022 and 1 Jan 2025","That uses the year before the YA, which is the losses approach."]],key:0}),
      taxGstReg:withTutor(spec(taxation,"GST registration — compulsory, voluntary and OVR",/\b(?:gst registration|register for gst|registered for gst|compulsory registration|voluntary registration|retrospective basis|prospective basis|overseas vendor|\bovr\b|remote services|taxable supplies)\b/i,
        "A business must register for GST if its taxable supplies made in Singapore exceeded S$1m in a calendar year (retrospective basis) or are reasonably expected to exceed S$1m in the next 12 months (prospective basis). An overseas vendor must register under OVR if its global turnover exceeds S$1m AND its B2C remote services to Singapore exceed S$100,000. Voluntary registration lasts at least 2 years.",
        [choice("who","Who is supplying?","local",[["local","A business making supplies in Singapore"],["overseas","An overseas vendor of remote services"]]),
         amountField("past","Local: taxable supplies in the last calendar year (S$). OVR: global turnover (S$)","1200000"),
         amountField("next","Local: expected taxable supplies in the next 12 months (S$). OVR: B2C remote services to Singapore (S$)","800000")],
        v=>{const p=amount(v,"past")/100,n=amount(v,"next")/100;
          if(v.who==="overseas"){const req=p>1000000&&n>100000;return [["OVR test","Global turnover "+(p>1000000?"exceeds":"does not exceed")+" S$1m; B2C remote services "+(n>100000?"exceed":"do not exceed")+" S$100,000."],["Result",req?"Must register under OVR. Both limbs are exceeded; register within 30 days.":"OVR registration is not required (both limbs must be exceeded).",req?"check":"pass"]];}
          const r=p>1000000,q=n>1000000;
          return [["Retrospective basis",r?"Exceeded S$1m in the calendar year: liable.":"Not exceeded."],["Prospective basis",q?"Expected to exceed S$1m in the next 12 months: liable.":"Not expected to exceed."],["Result",r||q?"Compulsory registration (First Schedule para 1(1) GSTA).":"Not liable. Voluntary registration is possible (para 8), for at least 2 years.",r||q?"check":"pass"]];},
        "'Exceeded' means more than S$1m; exactly S$1m does not trigger registration. OVR needs BOTH limbs.",
        "SILE Taxation Lecture 1 (CIT and GST) slides 14–19 (s 8 GSTA, First Schedule paras 1(1) and 8, OVR thresholds); GST rate 9% from 1 Jan 2024 (slide 12)."),{
          facts:"An overseas streaming service has S$5m global turnover and S$80,000 of B2C sales to Singapore.",method:["Global > S$1m: yes.","Remote services > S$100,000: no.","Both limbs are needed."],memory:"OVR: S$1m global AND S$100k Singapore B2C.",
          question:"Must it register under OVR?",options:[["No","Correct. The S$100,000 limb is not met."],["Yes","Both limbs must be exceeded."]],key:0}),
      taxStamp:withTutor(spec(taxation,"Stamp duty on shares — transfer or new issue",/\b(?:stamp duty|stamp duties|additional conveyance duty|\bacd\b|new shares|allot(?:ment|ted)|issue of shares|share issuance|0\.2%)\b/i,
        "Stamp duty is a tax on instruments. A transfer of existing shares in a Singapore company is stamped at 0.2% of the higher of the consideration and the market value. An issue (allotment) of new shares is not a transfer, so ordinary share-transfer duty does not arise. Additional conveyance duty (ACD) can apply on top where the company holds Singapore residential property.",
        [choice("kind","What happens to the shares?","transfer",[["transfer","Existing shares are transferred"],["issue","New shares are issued (allotted)"],["assets","Business assets are sold"]]),
         amountField("price","Consideration (S$)","5000000"),amountField("value","Market value of the shares (S$)","6250000"),
         yesNo("residential","Does the company (directly or through >50% subsidiaries) hold Singapore residential property?","no")],
        v=>{const p=amount(v,"price"),m=amount(v,"value");
          if(v.kind==="issue")return [["Ordinary share duty","None. An allotment of new shares is not a transfer of shares.","pass"],["Reminder","Compare a transfer: 0.2% × the higher of consideration and market value."]];
          if(v.kind==="assets")return [["Duty","Depends on whether chargeable property (e.g. immovable property or shares) is transferred in the asset sale."]];
          const base=Math.max(p,m);
          return [["Dutiable value","Higher of "+money(p)+" and "+money(m)+" = "+money(base)],["Stamp duty at 0.2%",money(Math.round(base*0.002)),"check"],["ACD",v.residential==="yes"?"Additional conveyance duty may also apply (in addition to stamp duty).":"Not indicated."]];},
        "Watch for a new issue disguised as a 'transfer' question. 'Higher of' means you never stamp on a lower price.",
        "SILE Taxation Lecture 2 slides 9–10 (First Schedule SDA; 0.2% of the higher of consideration or market value; ACD); SILE M&A Lecture 1 transcript 00:13:54."),{
          facts:"Ultimate Pte Ltd issues 10,000 new shares to Mighty Pte Ltd for S$5m.",method:["Is this a transfer of existing shares? No, it is a new issue.","No ordinary share-transfer duty."],memory:"Issue ≠ transfer.",
          question:"Stamp duty?",options:[["None","Correct (TAX-D25-56 D)."],["S$10,000","That treats the issue as a transfer at S$5m."],["S$12,500","That uses a 25% × NAV transfer value."]],key:0}),
      taxWht:withTutor(spec(taxation,"Withholding tax on royalties paid to non-residents",/\b(?:withholding tax|withhold|royalt(?:y|ies)|section 12\(7\)|section 43\(3a\)|non.resident)\b/i,
        "A royalty for the use of movable property is deemed Singapore-sourced if it is borne by a Singapore resident or permanent establishment, or is deductible against Singapore income. Paying it to a non-resident attracts withholding tax at 10% of the gross amount. The payer must withhold it, and a tax treaty may reduce the rate.",
        [amountField("gross","Gross royalty (S$)","100000"),yesNo("deemed","Borne by a Singapore resident/PE or deductible against Singapore income?","yes"),yesNo("resident","Is the recipient a Singapore tax resident?","no"),amountField("treaty","Treaty rate if conditions are met (%, blank or 10 if none)","10")],
        v=>{const g=amount(v,"gross");if(v.resident==="yes")return [["Result","No withholding: the recipient is resident.","pass"]];
          if(v.deemed!=="yes")return [["Result","Not deemed Singapore-sourced under s 12(7) on these facts, so check the source rules.","pass"]];
          const r=Math.min(pct(v,"treaty")||1000,1000);return [["Rate",(r/100)+"% of the gross payment (s 43(3A); treaty may reduce)"],["Tax to withhold",money(Math.round(g*r/10000)),"check"],["Who pays","The payer withholds and pays IRAS; the economic burden can be shifted by contract."]];},
        "The rate applies to the GROSS payment. 17% is the corporate rate, not the withholding rate.",
        "SILE Taxation Lecture 2 slides 21–22 (ss 12(7), 43(3A) ITA)."),{
          facts:"A Singapore company pays a S$100,000 royalty to a non-resident licensor.",method:["Deemed Singapore-sourced (borne by a resident).","10% of the gross amount."],memory:"Royalty WHT = 10% gross.",
          question:"Withholding?",options:[["S$10,000","Correct."],["S$17,000","17% is the corporate tax rate."]],key:0}),
      tax13W:withTutor(spec(taxation,"Share disposal gains — section 13W safe harbour",/\b(?:13w|safe harbour|disposal of (?:ordinary )?shares|gain on (?:the )?(?:sale|disposal) of shares|capital gains?|badges of trade)\b/i,
        "Singapore does not tax capital gains, but deciding whether a gain is capital or income is fact-sensitive (badges of trade). Section 13W gives certainty: a company's gain on disposing of ordinary shares is exempt if, for a continuous period of at least 24 months before the disposal, it legally and beneficially owned at least 20% of the ordinary shares (disposals from 1 June 2012 to 31 December 2027, among other conditions).",
        [amountField("holding","Shareholding legally and beneficially owned (%)","25"),amountField("months","Continuous months held immediately before disposal","30"),dateField("disposal","Disposal date","2026-03-01")],
        v=>{const h=pct(v,"holding"),m=whole(v,"months"),dd=date(v.disposal,"disposal date");const inWindow=dd>=Date.UTC(2012,5,1)&&dd<=Date.UTC(2027,11,31);const ok=h>=2000&&m>=24&&inWindow;
          return [["20% test",h>=2000?"Met.":"Not met (below 20%)."],["24-month test",m>=24?"Met.":"Not met."],["Disposal window",inWindow?"Within 1 Jun 2012 – 31 Dec 2027.":"Outside the window."],["Result",ok?"The safe harbour may apply (subject to the other statutory conditions).":"The safe harbour does not apply, so a badges-of-trade analysis is needed. For foreign assets, also check s 10L.",ok?"pass":"check"]];},
        "s 13W is a safe harbour, not the only way a gain can be capital. Foreign-situs share gains received in Singapore may fall under s 10L.",
        "SILE Taxation Lecture 2 slide 4 (s 13W) and Lecture 1 slide 4 (income vs capital, badges of trade)."),{
          facts:"A company sells a 25% stake held for 30 months, disposing on 1 March 2026.",method:["At least 20%: yes.","At least 24 months: yes.","Within the window: yes."],memory:"20% for 24 months.",
          question:"Safe harbour?",options:[["Yes, subject to other conditions","Correct."],["No, capital gains are taxed","Singapore has no capital gains tax."]],key:0}),
      gstNet:withTutor(spec(taxation,"GST inclusive price, output tax and net GST",/\b(?:gst inclusive|gst exclusive|gst fraction|gst calculation|\bgst\b|output tax|input tax|9\/109)\b/i,
        "For a standard-rated sale, add GST to a price stated before tax. If the price already contains GST, extract the tax part. Subtract only input tax you have already checked is claimable.",
        [amountField("price","Supply price","10900"),choice("basis","Is that price before or after GST?","gross",[["gross","GST-inclusive"],["net","GST-exclusive"]]),
         amountField("input","Claimable input GST for this illustration","540")],gstPrice,
        "This tool assumes the current 9% standard rate for the stated supply. Establish the correct rate, registration and claimability before using the numbers. Zero-rated, exempt and special cases are separate.",
        "IRAS current GST rates and standard-rated supply treatment."),{
          facts:"A standard-rated price of S$10,900 already includes GST. Assume S$540 of input tax can be claimed.",
          method:["Determine whether the price includes tax.","Use 9/109 to extract GST or 9% to add it.","Subtract claimable input GST from output GST."],
          memory:"Already inside the price: 9/109. Going on top: 9%.",
          question:"How much output GST is inside S$10,900?",
          options:[["S$981","That multiplies an already tax-inclusive figure by 9%."],
                   ["S$900","Correct. S$10,900 × 9/109 = S$900."],
                   ["S$360","That is net GST after deducting the given claimable input tax."]],key:1,
          links:[["IRAS current GST rates",irasGST]]
        })
    };

    function upgrade(topics) {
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
          method:["Start the usual 14–21 day posting window from announcement.","Count the target board circular and earliest initial close from the actual posting date.","Count the Rule 22.9 acceptance-condition cutoff separately from the actual closing date."],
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
    return { newTools, upgrade };
  }

  window.SILEPAPER2 = { build };
})();
