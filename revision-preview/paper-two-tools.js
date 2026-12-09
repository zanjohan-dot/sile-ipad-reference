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
        ["Limits of the screen","The thresholds are indicative only. Meeting one does not prove a substantial lessening of competition under s 54, and falling below one is not a safe harbour. Notification in Singapore is voluntary. Separately check the small-merger indicator: each party's Singapore turnover below S$5m and combined worldwide turnover below S$50m."],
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
        "This is a concentration worksheet. Singapore uses the CCCS market-share indicators (40%, or 20%–40% with CR3 of 70%), not an HHI cutoff, and neither clears nor condemns a transaction. Check the relevant product and geographic market before using the shares.",
        "CCCS Guidelines on the Substantive Assessment of Mergers: indicative thresholds of 40% combined share, or 20%–40% with post-merger CR3 of 70% or more; small-merger indicator of S$5m Singapore turnover each and S$50m combined worldwide turnover. Confirm against your SILE Competition Law slides. HHI is the sum of squared percentage shares."),{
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
        }),
      corporatePte:withTutor(spec(taxation,"Corporate tax and partial tax exemption",/\b(?:corporate tax|corporate income tax|partial tax exemption|partial exemption|chargeable income|tax exemption scheme|pte tax|p t e|\bcit\b)\b/i,
        "Start with normal chargeable income after working out allowable deductions and other tax adjustments. The partial exemption reduces the slice of income taxed. Apply the 17% rate to what remains.",
        [amountField("income","Normal chargeable income before this partial exemption","200000")],corporateTax,
        "This illustrates regular partial tax exemption from YA 2020 and the 17% corporate rate. It stops before rebates and credits and does not calculate the separate start-up exemption.",
        "IRAS Corporate Income Tax Rate, Rebates & Tax Exemption Schemes, partial exemption from YA 2020."),{
          facts:"A company has S$200,000 of normal chargeable income. Apply regular partial exemption and calculate corporate tax before rebates or credits.",
          method:["Apply 75% exemption to up to the first S$10,000.","Apply 50% exemption to up to the next S$190,000.","Subtract the total exemption, then apply the 17% tax rate."],
          memory:"Exempt part of income first. Tax the balance.",
          question:"What is the tax before rebates or credits in the example?",
          options:[["S$34,000","That applies 17% before any partial exemption."],
                   ["S$16,575","Correct. Income remaining is S$97,500 and 17% gives S$16,575."],
                   ["S$17,425","That applies 17% to the exempt S$102,500."]],key:1,
          links:[["IRAS corporate tax and exemption schemes",irasCIT]]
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
