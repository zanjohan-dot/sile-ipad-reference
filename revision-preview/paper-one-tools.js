/* Paper 1 study tools. Public rules and original examples, evaluated locally. */
(() => {
  "use strict";

  function build(api) {
    const { amountField, dateField, choice, yesNo, amount, whole, pct, percent, money, date, plusDays, day, spec } = api;
    const banking = "Banking & Fundraising";
    const governance = "Corporate Governance";
    const insolvency = "Schemes and insolvency";
    const admiralty = "Admiralty";
    const ca = "https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr210-";
    const irda = "https://sso.agc.gov.sg/Act/IRDA2018?ProvIds=pr125-";
    const hcaja = "https://sso.agc.gov.sg/Act/HCAJA1961?ProvIds=pr4-";
    const sgx = "https://rulebook.sgx.com/rulebook/part-iii-general-requirements";
    const cg = "https://www.mas.gov.sg/regulation/codes/code-of-corporate-governance";
    const withTutor = (tool, { facts, method, memory, question, options, key, links = [] }) => ({
      ...tool, paperOne: true, tutor: { facts, method, memory, question, options, key }, links
    });
    const moneyProduct = (a, b) => {
      if (!Number.isSafeInteger(a * b)) throw new Error("Enter smaller share counts or amounts.");
      return a * b;
    };
    const atLeast = (part, wholeValue, percentBasisPoints) =>
      BigInt(part) * 10_000n >= BigInt(wholeValue) * BigInt(percentBasisPoints);

    return {
      loanCost: withTutor(spec(banking, "Loan interest and cash paid", /\b(?:loan interest|interest calculation|interest cost|borrower pays|loan fee|facility interest|drawdown interest|day count)\b/i,
        "Start with what the borrower actually draws. The annual rate tells you the cost of a full year. Adjust it for the fraction of the year in the question, then add any separate fee.",
        [amountField("principal","Amount drawn","1000000"), amountField("rate","Annual interest rate (%)","6"),
         amountField("days","Interest days stated in the question","90"),
         choice("basis","Day-count denominator","365",[["365","365 days"],["360","360 days"]]),
         amountField("fee","Separate fee paid","5000")],
        v => {
          const principal=amount(v,"principal"), rate=pct(v,"rate"), days=whole(v,"days"), basis=Number(v.basis), fee=amount(v,"fee");
          if(![360,365].includes(basis)||days>36500)throw new Error("Check the day count and denominator.");
          const interest=Math.round(principal*(rate/10000)*(days/basis));
          if(!Number.isSafeInteger(principal+interest+fee))throw new Error("Enter smaller amounts or a shorter period.");
          return [["Interest only",money(interest)],["Working",money(principal)+" × "+percent(rate)+" × "+days+" / "+basis],
            ["Interest plus fee",money(interest+fee)],["Cash including repayment of principal",money(principal+interest+fee)]];
        },
        "Use the drawn amount and the stated day-count method. Interest and principal repayment are separate cash flows. This illustration uses simple interest without rate changes or repayments during the period.",
        "Banking & Fundraising, Facility mechanics. The loan agreement or the question supplies the rate, day-count convention and fees."),{
          facts:"A company draws S$1 million at 6% for 90 days on a 365-day basis, with a S$5,000 fee.",
          method:["Identify the drawn principal.","Multiply by annual rate and the stated fraction of a year.","Add the fee only if asked for total financing cost."],
          memory:"Drawn amount × annual rate × time.",
          question:"In the example, what is the financing cost before repayment of principal?",
          options:[["S$14,794.52","That is interest only. The question also includes the separate fee."],
                   ["S$19,794.52","Interest of S$14,794.52 plus the S$5,000 fee."],
                   ["S$65,000","This treats a 90-day loan as a full year."]],key:1
        }),

      rightsPrice: withTutor(spec(banking, "Rights issue dilution and theoretical price", /\b(?:rights[ -]issue|rights ratio|ex[ -]rights|terp|subscription entitlement)\b/i,
        "A rights issue gives existing holders a chance to buy new shares. If an investor buys none and all the new shares are issued, the investor’s share of the company falls. The theoretical price averages the old share value and new subscription cash.",
        [amountField("before","Existing shares in the company","1000000"), amountField("issue","New shares actually issued","250000"),
         amountField("held","Your shares before the issue","100000"),amountField("taken","New shares you buy","0"),
         amountField("market","Market price per share before rights trade separately","2"),
         amountField("offer","Subscription price per new share","1.50")],
        v=>{
          const before=whole(v,"before"),issue=whole(v,"issue"),held=whole(v,"held"),taken=whole(v,"taken"),after=before+issue;
          const market=amount(v,"market"),offer=amount(v,"offer");
          if(!before||!issue||held>before||taken>issue)throw new Error("Check the existing shares, issue size, holding and subscription.");
          const oldValue=moneyProduct(before,market),raised=moneyProduct(issue,offer);
          if(!Number.isSafeInteger(oldValue+raised))throw new Error("Enter smaller figures.");
          const price=(oldValue+raised)/after/100;
          return [["Ownership before and after",percent(10000*held/before)+" → "+percent(10000*(held+taken)/after)],
            ["Your share count after issue",(held+taken).toLocaleString("en-SG")+" of "+after.toLocaleString("en-SG")+" shares"],
            ["Theoretical ex-rights price","SGD "+price.toFixed(4)+" per share"],
            ["Working","("+money(oldValue)+" old equity value + "+money(raised)+" cash raised) ÷ "+after.toLocaleString("en-SG")]];
        },
        "The theoretical price assumes completion at the inputs you supplied. Market prices can differ. Rights can have value even if you do not subscribe. Check eligibility, rounding and any allotment terms separately.",
        "Banking & Fundraising, Equity financing. The theoretical ex-rights price uses existing share value and gross subscription proceeds, as illustrated in issuer circulars."),{
          facts:"A company with 1,000,000 shares at S$2 issues 250,000 at S$1.50. You own 100,000 and subscribe for none.",
          method:["Add issued shares to the denominator.","Add your subscriptions to your holding, if any.","Add subscription cash to the old share value before dividing by total shares."],
          memory:"Your percentage has its own numerator. The theoretical price uses the whole company.",
          question:"What happens to your ownership percentage if you buy none of the new shares?",
          options:[["It stays at 10%.","Your share count stays the same, but the company issues more shares."],
                   ["It falls to 8%.","100,000 ÷ 1,250,000 = 8%."],
                   ["It rises to 12.5%.","More shares are issued, so the denominator increases."]],key:1,
          links:[["SGX issuer circular with a TERP worked formula","https://links.sgx.com/FileOpen/Trendlines%20-%20Circular%20dated%2027%20March%202024.ashx?App=Announcement&FileID=793441#page=11"]]
        }),

      iptThresholds: withTutor(spec(governance, "Interested person transaction thresholds",/\b(?:ipt|interested person|rule 905|rule 906|net tangible assets)\b/i,
        "Compare the relevant transaction value against the group’s latest audited net tangible assets. Check announcement and shareholder approval separately, because the amounts counted can differ.",
        [amountField("nta","Latest audited group NTA","10000000"),amountField("deal","Value of current deal","250000"),
         amountField("announcePrior","Earlier qualifying same-year value for announcement","100000"),
         amountField("approvePrior","Earlier qualifying value counted for approval","0"),
         choice("small","Does the ordinary below-SGD-100,000 treatment apply?","yes",[["yes","Yes, ordinary treatment"],["no","No, include current deal as directed"],["unknown","Unclear"]])],
        v=>{
          const nta=amount(v,"nta"),deal=amount(v,"deal"),pa=amount(v,"announcePrior"),pv=amount(v,"approvePrior");
          if(!nta||!deal||pv>pa)throw new Error("Enter positive NTA and transaction value. Check the two earlier totals.");
          if(deal<10000000&&v.small==="unknown")return [["Result","Cannot settle the small-deal treatment."],["Next check","Check SGX aggregation and any direction before counting the current deal."]];
          if(deal<10000000&&v.small==="yes")return [["Result","The current deal is below SGD 100,000 and is ordinarily outside these tests."],["Next check","SGX can direct aggregation. Recheck if an exception applies."]];
          const a=deal+pa,b=deal+pv;
          return [["Announcement screen",atLeast(a,nta,300)?"3% reached — check immediate announcement.":"Below 3% on these inputs."],
            ["Approval screen",atLeast(b,nta,500)?"5% reached — check shareholder approval.":"Below 5% on these inputs."],
            ["Announcement working",money(a)+" ÷ "+money(nta)+" = "+percent(a/nta*10000)],
            ["Approval working",money(b)+" ÷ "+money(nta)+" = "+percent(b/nta*10000)]];
        },
        "This is a threshold screen for a qualifying transaction. Confirm who the interested person is, same-person and financial-year aggregation, prior approvals, mandates and exceptions. Zero or negative NTA requires a separate check.",
        "SGX Mainboard Rules 905, 906 and 908. Corporate Governance, interested person transactions."),{
          facts:"Group NTA is S$10 million. The current deal is S$250,000. A qualifying S$100,000 also counts for announcement, but no prior amount counts for the approval test in this example.",
          method:["Identify the latest audited group NTA.","Add only the amounts that count for each separate test.","Compare to the inclusive 3% and 5% thresholds."],
          memory:"Different totals can apply. 3% announcement, 5% approval, subject to the rule and exceptions.",
          question:"If a qualifying transaction is exactly 3% of NTA and no exemption applies, which threshold has been reached?",
          options:[["Announcement","Exactly 3% meets the announcement test."],["Shareholder approval","The ordinary approval threshold is 5%."],
                   ["Neither","The 3% threshold includes equality."]],key:0,links:[["SGX Mainboard Rules 905–908",sgx]]
        }),

      boardCount: withTutor(spec(governance, "Board composition and independence",/\b(?:board composition|independent director count|non[ -]executive directors|independent chair|rule 210|board independence)\b/i,
        "Count independent directors and non-executive directors separately. Half the board is not a majority. A chair who is not independent changes the independence step.",
        [amountField("total","Total board seats","8"),amountField("independent","Independent directors","4"),
         amountField("nonExecutive","Non-executive directors","6"),yesNo("chair","Is the chair independent?","no")],
        v=>{
          const n=whole(v,"total"),i=whole(v,"independent"),ne=whole(v,"nonExecutive");
          if(!n||i>ne||ne>n||v.chair==="yes"&&!i)throw new Error("Check the director counts and the chair’s classification.");
          return [["Listing Rule one-third minimum",i*3>=n?"Met.":"Below one-third."],
            ["Code independence provision where chair is not independent",v.chair==="yes"?"This majority provision is not triggered by the chair in this example.":v.chair==="unknown"?"Chair status missing.":i*2>n?"Majority met.":"Majority not met."],
            ["Code non-executive majority",ne*2>n?"Met.":"Not met."],
            ["Working",i+" independent and "+ne+" non-executive out of "+n+". Strict majority requires "+(Math.floor(n/2)+1)+"."]];
        },
        "This tool assumes director classifications have already been established. Listing requirements and Code provisions have different compliance treatment. Committee composition is a separate check.",
        "SGX Mainboard Rule 210(5)(c). Code of Corporate Governance 2018, Provisions 2.2 and 2.3."),{
          facts:"The board has eight directors, four independent and six non-executive. The chair is not independent.",
          method:["Count each category.","Check the one-third requirement.","Check the applicable majority provisions separately."],
          memory:"One-third and majority are different tests. Majority means more than half.",
          question:"With eight seats and a non-independent chair, are four independent directors a majority?",
          options:[["Yes, because four equals half.","A majority requires strictly more than half."],
                   ["No, five are needed for a majority.","Correct. Five is the smallest whole number greater than four."],
                   ["No, all eight must be independent.","The relevant Code provision calls for a majority."]],key:1,links:[["MAS Code of Corporate Governance",cg]]
        }),

      schemeTutor: withTutor(spec(insolvency, "Scheme voting by headcount and value",/\b(?:scheme voting|scheme vote|headcount and value|three[ -]quarters in value|scheme class vote|scheme abstention)\b/i,
        "Count the people who voted yes and the value of their claims. One test is about people, the other is about money. Run them independently for the class.",
        [amountField("yes","Creditors voting yes","7"),amountField("no","Creditors voting no","3"),
         amountField("yesValue","Allowed claim value voting yes","750000"),amountField("noValue","Allowed claim value voting no","250000"),
         amountField("abstain","Abstaining creditors, excluded from these totals","2")],
        v=>{
          const y=whole(v,"yes"),n=whole(v,"no"),a=amount(v,"yesValue"),b=amount(v,"noValue"),ab=whole(v,"abstain");
          if(!(y+n)||!(a+b)||Boolean(y)!==Boolean(a)||Boolean(n)!==Boolean(b))throw new Error("Match the creditor counts with the values cast. At least one creditor must vote.");
          const head=y>n,value=atLeast(a,a+b,7500);
          return [["Ordinary class voting screen",head&&value?"Both voting tests met.":"One or both tests missed."],
            ["Headcount",y+" ÷ "+(y+n)+" = "+percent(10000*y/(y+n))+". Must be more than half under the ordinary headcount test."],
            ["Value",money(a)+" ÷ "+money(a+b)+" = "+percent(10000*a/(a+b))+". Must be at least 75%."],
            ["Abstentions","Excluded "+ab+" from the vote denominators in this illustration."]];
        },
        "Test each class. This calculator uses the ordinary headcount rule on claims already admitted and votes already determined. A court order can affect headcount. Voting does not dispense with any sanction or other steps.",
        "Companies Act 1967, section 210. Check the relevant route and any court directions separately."),{
          facts:"Seven vote yes and three vote no. Yes value is S$750,000 and no value S$250,000. Two creditors abstain.",
          method:["Check the class and who cast valid votes.","Compare headcount to more than 50%.","Compare claim value to at least 75%."],
          memory:"Two fractions, two boundaries. Headcount > half. Value ≥ three quarters.",
          question:"If the headcount passes and the qualifying value is exactly 75%, does the ordinary value test pass?",
          options:[["Yes.","The threshold includes 75%."],["No, it must exceed 75%.","That would wrongly make the threshold strict."],
                   ["Only if abstentions are counted as no.","The illustration uses claims present and voting."]],key:0,links:[["Companies Act, section 210",ca]]
        }),

      demandTutor: withTutor(spec(insolvency, "Company statutory demand: sum and three-week period",
        /\b(?:statutory demand|corporate demand|21 days|three weeks|15000|15,000)\b/i,
        "Check the sum due, valid service at the registered office and what happened during the three weeks after service.",
        [amountField("debt","Amount due from the company","16000"),dateField("served","Valid service date at registered office","2026-12-01"),
         dateField("asOf","Date to check","2026-12-22"),yesNo("servedValid","Was service valid under the statutory route?"),
         yesNo("resolved","Was the debt paid, secured or compounded to the reasonable satisfaction of the creditor?","no"),
         yesNo("dispute","Is there a genuine substantial dispute or cross-claim?","no")],
        v=>{
          const owed=amount(v,"debt"),served=date(v.served,"service"),asOf=date(v.asOf,"date to check");
          if(asOf<served)throw new Error("The date to check cannot be before service.");
          const days=(asOf-served)/day, threshold=owed>1500000;
          let outcome="Basic facts point to the statutory-demand presumption, subject to exact timing and legal checks.";
          if(!threshold||days<21||v.servedValid==="no"||v.resolved==="yes") outcome="One or more ordinary statutory-demand conditions are unmet.";
          else if(v.dispute!=="no"||v.servedValid==="unknown"||v.resolved==="unknown") outcome="More facts or legal review needed. A dispute or cross-claim can affect the petition.";
          return [["Company demand screen",outcome],["Debt must exceed SGD 15,000",threshold?"Met":"Not met"],
            ["Calendar calculation",days+" day(s) from service. Three-week point: "+plusDays(served,21)+"."]];
        },
        "This is the corporate presumption route only. It assumes the stated date is the service date and illustrates calendar days. Check exact service and filing timing, and any substantial dispute or cross-claim. Other ways of proving inability to pay are separate.",
        "Insolvency, Restructuring and Dissolution Act 2018, section 125(2)(a)."),{
          facts:"S$16,000 is due, a valid demand was served on 1 December, and the company has done nothing by the three-week point.",
          method:["Check whether the due sum exceeds S$15,000.","Count three weeks from valid service.","Check what the company did and whether the debt is genuinely disputed."],
          memory:"Company demand: exceed first, then count three weeks.",
          question:"Does a debt of exactly S$15,000 satisfy this company statutory-demand sum test?",
          options:[["Yes, because exactly the threshold is enough.","The statutory wording requires a sum exceeding S$15,000."],
                   ["No, the sum must exceed S$15,000.","Correct for the company presumption under this provision."],
                   ["It depends only on how long the debt has been outstanding.","Timing and the sum are separate conditions."]],key:1,links:[["IRDA, section 125",irda]]
        }),

      arrestTutor: withTutor(spec(admiralty,"Ship arrest: offending and sister ship",/\b(?:ship arrest|sister ship|offending ship|bunga melati|admiralty gateway|demise charter|action in rem)\b/i,
        "Start with the defendant who could be liable personally. Check their connection with the original ship when the claim arose, then their connection with the ship you want to proceed against when the action is brought.",
        [yesNo("claim","Does the claim fall within HCAJA s 3(1)(d)–(q)?"),
         yesNo("liable","Is the identified person liable in personam on the assumed facts?"),
         yesNo("atCause","At the cause date, was that person owner, charterer, in possession or in control of the original ship?"),
         choice("ship","Ship you seek to proceed against","sister",[["offending","Ship connected to the claim"],["sister","Another ship (sister ship route)"]]),
         choice("atAction","Relevant person’s position on that ship when the action is brought","demise",[["owner","Beneficial owner of all shares"],["demise","Demise charterer"],["other","Neither"],["unknown","Unclear"]])],
        v=>{
          const position=v.atAction==="owner"||v.ship==="offending"&&v.atAction==="demise";
          const facts=[v.claim,v.liable,v.atCause];
          const result=facts.includes("no")||v.atAction!=="unknown"&&!position?"Section 4(4) route not shown on these facts.":
            facts.includes("unknown")||v.atAction==="unknown"?"More facts needed. Do not infer eligibility.":"Basic section 4(4) gateway shown on the assumed facts.";
          return [["Section 4(4) screen",result],["First date","Check the relevant person’s connection with the original ship when the cause of action arose."],
            ["Second date",v.ship==="sister"?"For another ship, beneficial ownership of all shares is required.":"For the original ship, all-shares beneficial ownership or a demise charter can qualify."],
            ["Scope","Other gateways and procedural requirements need separate checks."]];
        },
        "Being the demise charterer of a sister ship does not meet the ownership test for that ship. Do not use this tool as a separate maritime-lien gateway or as proof that arrest is procedurally available.",
        "High Court (Admiralty Jurisdiction) Act 1961, sections 3 and 4(4)."),{
          facts:"The claim and relevant-person tests are assumed satisfied. The relevant person only demise-charters the proposed sister ship.",
          method:["Classify the claim and identify the person liable.","Check that person’s connection at the cause date.","Check the correct ownership or demise test at the action date."],
          memory:"Two dates and two ships. Sister ship requires all-shares beneficial ownership.",
          question:"Is a demise charter over the sister ship enough for section 4(4)(d)?",
          options:[["Yes, demise charter works for either ship.","The sister-ship limb requires all-shares beneficial ownership."],
                   ["No. Check whether the person beneficially owns all its shares.","Correct. The demise alternative applies to the offending-ship limb."],
                   ["Yes, if the claimant has an unpaid cargo bill.","The type of bill cannot replace the sister-ship ownership requirement."]],key:1,links:[["Admiralty Act, section 4",hcaja]]
        }),

      priorityTutor: withTutor(spec(admiralty,"Ship sale proceeds and priority shortfall",/\b(?:ship sale|ship proceeds|maritime priorit|admiralty priorit|mortgage and wages|priority waterfall)\b/i,
        "Start with the sale money. Work down the stated order of claims. If the fund runs out, ranking first in a later category does not create money.",
        [amountField("gross","Sale proceeds","650000"),amountField("costs","Qualifying sale and court costs","50000"),
         amountField("wages","Qualifying crew wage liens","100000"),amountField("mortgage","Mortgage claim","600000"),
         amountField("ordinary","Ordinary statutory claim","80000")],
        v=>{
          let remaining=amount(v,"gross");
          const rows=[["Costs","costs"],["Qualifying wages","wages"],["Mortgage","mortgage"],["Ordinary claim","ordinary"]].map(([label,id])=>{
            const claim=amount(v,id), paid=Math.min(claim,remaining);
            remaining-=paid;
            return [label,money(paid)+" paid · "+money(claim-paid)+" unpaid · "+money(remaining)+" remaining"];
          });
          return [["Remaining after all claims",money(remaining)],...rows];
        },
        "The illustration assumes the listed order and only these claims. Competing lien types, multiple claims at the same rank and exceptions require a separate priority analysis.",
        "Admiralty Contact Session 1, claim priorities. This illustration uses the specified order: qualifying costs, crew wage lien, mortgage, ordinary statutory claim."),{
          facts:"The ship sells for S$650,000. Costs are S$50,000, crew liens S$100,000 and the mortgage S$600,000. An ordinary claim is S$80,000.",
          method:["Deduct costs.","Pay the qualifying wage claim as assumed in the example.","Apply the remainder to the mortgage, then any leftover to the ordinary claim."],
          memory:"Rank first, then check the fund at that rank.",
          question:"How much of the mortgage gets paid in this example?",
          options:[["S$600,000","The fund after costs and wages is only S$500,000."],
                   ["S$500,000","S$650,000 − S$50,000 − S$100,000 leaves S$500,000 for the mortgage."],
                   ["S$420,000","This incorrectly pays the lower-ranked ordinary claim before the mortgage."]],key:1
        })
    };
  }

  window.SILEPAPER1 = { build };
})();
