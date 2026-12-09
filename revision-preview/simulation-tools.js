/* Original worked examples and public references. All calculations run on the device. */
(() => {
  "use strict";

  const day = 86_400_000;
  const dollars = new Intl.NumberFormat("en-SG", {
    style: "currency", currency: "SGD", currencyDisplay: "code"
  });
  const readableDate = new Intl.DateTimeFormat("en-SG", {
    dateStyle: "medium", timeZone: "UTC"
  });
  const amountField = (name, label, example) => ({ name, label, example, type: "amount" });
  const dateField = (name, label, example, optional = false) => ({ name, label, example, type: "date", optional });
  const money = cents => dollars.format(cents / 100);

  function cents(value, label) {
    const raw = String(value ?? "").trim();
    if (!/^-?(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2})?$/.test(raw)) {
      throw new Error("Enter " + label.toLowerCase() + " as an amount with up to two decimal places.");
    }
    return Math.round(Number(raw.replaceAll(",", "")) * 100);
  }

  function date(value, label) {
    const raw = String(value ?? "");
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? Date.parse(raw + "T00:00:00Z") : NaN;
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== raw) {
      throw new Error("Enter a valid date for " + label.toLowerCase() + ".");
    }
    return parsed;
  }

  const plusDays = (start, days) => readableDate.format(start + days * day);

  const topics = {
    price: {
      title: "Post-completion price adjustment",
      match: /\b(?:pca|completion accounts|working capital|enterprise value|price adjustment|final consideration)\b/i,
      plain: "The parties may pay an estimated price at completion. They later use the actual balances at completion to work out the final price. The difference tells them who must pay whom.",
      fields: [
        amountField("enterprise", "Enterprise value", "5000000"),
        amountField("cash", "Actual cash at completion", "200000"),
        amountField("debt", "Actual debt at completion", "800000"),
        amountField("actual", "Actual working capital", "400000"),
        amountField("target", "Target working capital", "500000"),
        amountField("provisional", "Provisional amount already paid", "4500000")
      ],
      calculate(v) {
        const a = Object.fromEntries(this.fields.map(f => [f.name, cents(v[f.name], f.label)]));
        if (["enterprise", "cash", "debt", "provisional"].some(k => a[k] < 0)) {
          throw new Error("Enter enterprise value, cash, debt and the amount paid as non-negative values.");
        }
        const wc = a.actual - a.target;
        const final = a.enterprise + a.cash - a.debt + wc;
        const difference = final - a.provisional;
        return [
          ["Working capital adjustment", money(a.actual) + " − " + money(a.target) + " = " + money(wc)],
          ["Final price", money(a.enterprise) + " + " + money(a.cash) + " − " + money(a.debt) + " + (" + money(wc) + ") = " + money(final)],
          ["Who pays whom?", difference > 0 ? "Buyer pays seller " + money(difference) : difference < 0 ? "Seller refunds buyer " + money(-difference) : "No additional payment."]
        ];
      },
      trap: "Use actual working capital minus the target. A shortfall reduces the price under this formula. For a different agreement, check how it defines cash, debt and working capital, including any overlap.",
      source: "Illustration assumes the stated completion-accounts formula. In a transaction, the signed purchase agreement and its pricing schedule control."
    },
    shares: {
      title: "Share transfer and stamp duty",
      match: /\b(?:share duty|stamp duty|erom|share transfers?|electronic register of members)\b/i,
      plain: "There are two separate steps. Stamping deals with tax on the document. For a Singapore private company, the share transfer takes effect when the Registrar updates the electronic register of members.",
      fields: [
        amountField("price", "Purchase price", "150000"),
        amountField("value", "Value of shares transferred", "200500"),
        { name: "place", label: "Where the document was signed", example: "sg", type: "select",
          options: [["sg", "Singapore"], ["overseas", "Overseas"]] },
        dateField("event", "Signing date in Singapore, or receipt date in Singapore if signed overseas", "2026-12-01", true)
      ],
      calculate(v) {
        const price = cents(v.price, "purchase price");
        const value = cents(v.value, "value of shares transferred");
        const base = Math.max(price, value);
        if (price < 0 || value < 0) {
          throw new Error("Enter both amounts as zero or more.");
        }
        const result = [
          ["Dutiable amount", money(base) + " (the higher amount)"],
          ["Ordinary share duty", money(Math.max(1, Math.floor(base / 50_000)) * 100) + " at 0.2%, rounded down to whole dollars with a SGD 1 minimum."]
        ];
        if (v.event) {
          const days = v.place === "overseas" ? 30 : 14;
          result.push(["Ordinary stamping deadline", plusDays(date(v.event, "the relevant signing or receipt date"), days) + " (" + days + " days after the date entered)."]);
        }
        return result;
      },
      steps: ["Deliver the proper instrument of transfer to the company.", "Check stamping and any applicable approvals or transfer restrictions.", "The company lodges the transfer notice. Check when the Registrar actually updates the electronic register."],
      trap: "Signing, stamping, lodging and updating the register can occur on different dates. This tool covers ordinary share duty. Relief, exemptions and additional conveyance duty require separate checks.",
      source: "Companies Act 1967, s 126(1)–(3). IRAS, Stamp Duty Rates and Stamp Duty Basics for Shares.",
      links: [
        ["Companies Act, section 126", "https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr126-"],
        ["IRAS rates and rounding", "https://www.iras.gov.sg/quick-links/tax-rates/stamp-duty"],
        ["IRAS stamping deadlines", "https://www.iras.gov.sg/taxes/stamp-duty/for-shares/basics-of-stamp-duty-for-shares/learning-the-basics-for-shares"]
      ]
    },
    takeover: {
      title: "Public takeover offer timetable",
      match: /\b(?:take[ -]?overs?|rule\s*22|despatch|dispatch|offeree circular|offer timetable|offer closing|day 60|final acceptance deadline)\b/i,
      plain: "Use two dates. The announcement starts the window for sending the offer document. The date the offer document is first sent starts the clock for the target board’s circular, earliest closing and the Day 60 rule.",
      fields: [
        dateField("announcement", "Firm offer announcement date", "2026-12-01"),
        dateField("posting", "Date offer document first posted", "2026-12-18", true)
      ],
      calculate(v) {
        const announcement = date(v.announcement, "firm offer announcement");
        const result = [["Normal posting window (Rule 22.1)", plusDays(announcement, 14) + " to " + plusDays(announcement, 21)]];
        if (!v.posting) return result.concat([["Next step", "Enter the actual first posting date to calculate the remaining dates."]]);
        const posted = date(v.posting, "first posting");
        if (posted < announcement) throw new Error("The first posting date must be on or after the announcement.");
        const gap = (posted - announcement) / day;
        if (gap < 14 || gap > 21) result.push(["Check the posting date", "The date is outside the normal window. Check whether a variation applies."]);
        return result.concat([
          ["Target board circular by (Rule 22.2)", plusDays(posted, 14)],
          ["Earliest initial close (Rule 22.3)", plusDays(posted, 28)],
          ["Day 60 acceptance-condition cutoff (Rule 22.9)", plusDays(posted, 60) + ", 5:30 pm Singapore time"]
        ]);
      },
      trap: "Day 60 is the usual cutoff for becoming unconditional as to acceptances. The actual last day to accept depends on the published closing date, whether the offer became unconditional as to acceptances and any permitted extension. Scheme timetables are separate.",
      source: "Singapore Code on Take-overs and Mergers, rules 22.1–22.3, 22.6 and 22.9. MAS June 2026 amended Code, printed pp. 139–142.",
      links: [["MAS amended Code, Rule 22", "https://www.mas.gov.sg/-/media/mas-media-library/securities-industry-council/2025-code-consultation/code-response-2026/annex-2--marked-up-text-of-amended-code-june-2026.pdf#page=142"]]
    },
    claims: {
      title: "Warranties, indemnities and disclosure",
      match: /\b(?:warrant(?:y|ies)|indemn(?:ity|ities)|disclosure letter|data room|seller liability)\b/i,
      plain: "A warranty is a promise that a fact is true. An indemnity allocates a specified loss if the agreed trigger occurs. Start with the words of the signed agreement and its disclosure provisions.",
      fields: [
        { name: "route", label: "What does the buyer rely on?", type: "select", example: "warranty",
          options: [["warranty", "Warranty about a fact"], ["indemnity", "Specific indemnity"], ["unknown", "The agreement is unclear or unavailable"]] },
        { name: "disclosure", label: "Does the agreement treat the matter as effectively disclosed?", type: "select", example: "unknown",
          options: [["unknown", "Unclear or not stated"], ["yes", "Yes"], ["no", "No"]] }
      ],
      calculate(v) {
        if (v.route === "unknown") return [["First check", "Find the actual clause, the facts that trigger it and any conditions on making a claim."]];
        if (v.route === "indemnity") return [
          ["First check", "Does the event and loss fall within the trigger and wording of the specific indemnity?"],
          ["Next check", "Read its exclusions, notice requirements and limits. See whether the agreement applies disclosure or warranty limits to this indemnity."]
        ];
        const disclosure = {
          yes: "Work out how far the disclosure qualifies this particular warranty.",
          no: "Check whether the promised fact was false at the relevant time, then check loss and the claim conditions.",
          unknown: "Read the disclosure clause and letter. Check whether general data-room disclosure was agreed and what standard the disclosure must meet."
        };
        return [["Warranty route", disclosure[v.disclosure]], ["Limits", "Check the time bar, notice, cap, basket and any exceptions that apply to this claim."]];
      },
      trap: "The fact that a file was in the data room does not by itself tell you what the contract treats as disclosed.",
      source: "Original revision checklist. Apply the actual agreement, disclosure letter and incorporated material. External reading: Practical Law, Warranties and Indemnities: Acquisitions (Singapore).",
      links: [["Practical Law overview", "https://ca.practicallaw.thomsonreuters.com/w-050-0120"]]
    }
  };

  const choice = (name,label,example,options) => ({name,label,example,options,type:"select"});
  const prompt = (name,label,example) => ({name,label,example,type:"text"});
  const yesNo = (name,label,example="yes") => choice(name,label,example,[["yes","Yes"],["no","No"],["unknown","Unclear"]]);
  const amount = (v,k) => {
    const result = cents(v[k], k.replace(/([A-Z])/g," $1"));
    if (result < 0) throw new Error("Enter zero or a positive number.");
    return result;
  };
  const sharePrice = value => {
    const raw=String(value).trim();
    if(!/^\d{1,8}(?:\.\d{1,4})?$/.test(raw))throw new Error("Enter positive or zero prices with up to four decimal places.");
    return Math.round(Number(raw)*10000);
  };
  const priceText = value => (value/10000).toLocaleString("en-SG",{style:"currency",currency:"SGD",currencyDisplay:"code",maximumFractionDigits:4});
  const whole = (v,k) => {
    const result=amount(v,k);
    if(result%100)throw new Error("Enter a whole number for share or vote counts.");
    return result/100;
  };
  const pct = (v,k) => {
    const result=amount(v,k);
    if(result>10000)throw new Error("Enter percentages from 0 to 100.");
    return result;
  };
  const percent = n => (n/100).toFixed(2)+"%";
  const list = (raw, label) => {
    const values=String(raw??"").trim().split(/[;\n]+/).filter(value=>value.trim());
    if(!values.length||values.length>60)throw new Error("Enter 1 to 60 "+label+" separated by semicolons.");
    return values;
  };
  const contract="Original study illustration. Check the actual agreement, definitions, exceptions and procedure.";
  const mas="Singapore Code on Take-overs and Mergers, June 2026 amended text";
  const companies="Companies Act 1967, sections 26, 26A, 39 and 184.";
  const spec=(group,title,match,plain,fields,calculate,trap,source=contract)=>({group,title,match,plain,fields,calculate,trap,source});
  const deal="Buying a business", equity="Shareholder rights", exit="Deadlock and exit", offer="Public takeovers";
  const threshold=(before,after,acquired)=>before<3000&&after>=3000?"30% crossing indicated":before>=3000&&before<=5000&&acquired>100?"Six-month acquisition trigger indicated":"Neither basic trigger is shown";
  Object.assign(topics,{
    structure:spec(deal,"Share purchase or asset purchase",/\b(?:share versus asset|asset purchase|asset acquisition|share purchase|share acquisition)\b/i,
      "Buy shares and you buy the company that owns the business. Buy assets and you choose the assets and agreed liabilities that move across.",
      [choice("route","What are you buying?","assets",[["shares","Shares in the company"],["assets","Selected business assets"]])],
      v=>v.route==="shares"?[["What changes","Ownership of the company changes."],["What to check","Existing liabilities stay with the company. Review change-of-control provisions and approvals."]]:[["What changes","Identify which assets and assumed liabilities transfer."],["What to check","Check assignments, consents and any liabilities imposed by law."]],
      "Check the transfer mechanism for each asset. A commercial deal can still need separate legal steps."),
    locked:spec(deal,"Locked box and leakage",/\b(?:locked[ -]box|leakage)\b/i,
      "The price is anchored to an earlier balance sheet. A leakage clause deals with value taken out of the target for the seller’s benefit after that date.",
      [amountField("payment","Payment to seller group","120000"),amountField("permitted","Agreed permitted leakage","20000")],
      v=>{const a=amount(v,"payment"),b=amount(v,"permitted");if(b>a)throw new Error("Permitted leakage cannot exceed this payment.");return [["Potential non-permitted leakage",money(a-b)],["Working",money(a)+" − "+money(b)+". Check that the payment falls within the definition."]];},
      "A payment listed as permitted leakage can be allowed. Check the contract before treating the difference as recoverable."),
    basket:spec(deal,"Warranty claims: de minimis, basket and cap",/\b(?:de minimis|basket|warranty claims?|liability cap)\b/i,
      "Deal with small claims first. Add the qualifying claims, apply the basket, then check how much is left under the total liability cap.",
      [prompt("claims","Claim amounts (SGD, separate with semicolons)","75000; 50000; 5000"),amountField("minimum","Minimum per claim","10000"),
       amountField("basket","Aggregate basket","100000"),choice("type","Basket type","tipping",[["tipping","Tipping: recover the whole qualifying total"],["deductible","Deductible: recover only the excess"]]),
       amountField("cap","Overall cap","120000"),amountField("paid","Payments already counted against cap","0")],
      v=>{const minimum=amount(v,"minimum"),basket=amount(v,"basket"),cap=amount(v,"cap"),paid=amount(v,"paid");
        const qualifying=list(v.claims,"claims").map(value=>amount({value},"value")).filter(value=>value>=minimum);
        const total=qualifying.reduce((a,b)=>a+b,0), after=total>basket?(v.type==="tipping"?total:total-basket):0;
        return [["Qualifying claims",qualifying.length+" totalling "+money(total)],["After basket",money(after)],["Remaining cap",money(Math.max(0,cap-paid))],["Illustrated recoverable amount",money(Math.min(after,Math.max(0,cap-paid)))]];},
      "This example uses at least the per-claim minimum and strictly more than the aggregate basket. Read equality wording and exclusions in the actual clause."),
    preemption:spec(equity,"ROFO and ROFR",/\b(?:rofo|rofr|right of first offer|right of first refusal|pre[ -]?emption)\b/i,
      "A right of first offer gives the holder the first opportunity. A right of first refusal normally allows the holder to match a third-party offer.",
      [choice("kind","Right in the agreement","rofr",[["rofo","Right of first offer"],["rofr","Right of first refusal"]]),yesNo("third","Is there a qualifying third-party offer?","no")],
      v=>v.kind==="rofo"?[["Start here","Offer to the protected holder first, following the contract."],["Then","If the sale proceeds outside that process, check permitted terms, timing and any obligation to reoffer."]]:
      [["Start here",v.third==="yes"?"Notify the protected holder and check the matching procedure.":"Check whether the trigger has occurred before beginning the matching process."],["Then","Check the matching deadline and which terms must match."]],
      "Test the sequence and exact trigger before assuming a sale is permitted."),
    tag:spec(equity,"Tag-along and drag-along",/\b(?:tag[ -]?along|drag[ -]?along|tag rights|drag rights)\b/i,
      "Tag lets a protected holder join a sale. Drag can require other holders to sell if the clause’s conditions are met.",
      [choice("right","Right to apply","tag",[["tag","Tag-along"],["drag","Drag-along"]]),yesNo("trigger","Are the contract’s trigger and notice requirements met?"),
       amountField("shares","Shares covered by this right","1200"),amountField("price","Price per share","4")],
      v=>{const n=whole(v,"shares"),p=amount(v,"price");if(!Number.isSafeInteger(n*p))throw new Error("Enter smaller amounts.");
        return [["Effect",v.trigger!=="yes"?"Application remains unconfirmed.":v.right==="tag"?"The holder may exercise the right to join.":"The qualifying seller may require the other holder to sell under the clause."],["Gross proceeds if all covered shares sell",money(n*p)]];},
      "Some clauses are proportional. Enter only the shares covered and check whether the consideration and terms must match."),
    shareholderVote:spec(equity,"Shareholder voting and reserved matters",/\b(?:shareholder vot|reserved matter|investor consent)/i,
      "A decision can need both enough shareholder votes and a particular investor’s separate consent.",
      [amountField("forVotes","Votes for","70"),amountField("against","Votes against","30"),amountField("target","Required percentage of votes cast (at least)","65"),
       choice("consent","Separate consent","missing",[["none","None required"],["given","Required and given"],["missing","Required and missing or unclear"]])],
      v=>{const a=whole(v,"forVotes"),b=whole(v,"against"),target=pct(v,"target");if(!a&&!b)throw new Error("Enter at least one vote cast.");
        return [["Votes in favour",percent(10000*a/(a+b))],["Illustrated result",BigInt(a)*10000n<BigInt(a+b)*BigInt(target)?"Voting threshold missed.":v.consent==="missing"?"Voting threshold met. Separate consent still needed.":"Voting and selected consent requirements met."]];},
      "Check the denominator, quorum, abstentions and any class or investor veto. Use this only for a clause measured as at least a percentage of votes cast."),
    board:spec(equity,"Board voting and veto",/\b(?:board vot|board veto|board representation|director votes)/i,
      "A board seat gives a director a vote. A separate veto or required affirmative vote can affect the outcome even if most directors support it.",
      [amountField("forVotes","Directors voting for","3"),amountField("against","Directors voting against","2"),
       choice("veto","Required affirmative vote","missing",[["none","None required"],["given","Given"],["missing","Missing or unclear"]]),yesNo("quorum","Was quorum met?")],
      v=>{const a=whole(v,"forVotes"),b=whole(v,"against");
        return [["Ordinary majority of votes cast",a>b?"Met":"Not met"],["After separate checks",v.quorum!=="yes"?"Quorum is not established.":a<=b?"The ordinary majority is not met.":v.veto==="missing"?"Required affirmative vote remains outstanding.":"Illustrated voting requirements met."]];},
      "Check the actual quorum, conflicts, any casting vote and the wording of the veto."),
    dilution:spec(equity,"Shareholding dilution",/\b(?:dilution|dilut(?:e|ed)|new shares|pro rata subscription)\b/i,
      "If the company issues more shares and you buy none, your share count stays the same while the total grows. Your percentage falls.",
      [amountField("held","Shares you own before issue","200"),amountField("total","Total shares before issue","1000"),amountField("issued","Total new shares","500"),amountField("take","New shares you subscribe for","0")],
      v=>{const held=whole(v,"held"),total=whole(v,"total"),issued=whole(v,"issued"),take=whole(v,"take");
        if(!total||held>total||take>issued)throw new Error("Check the total and the shares held or subscribed.");
        return [["Before issue",percent(10000*held/total)],["After issue",percent(10000*(held+take)/(total+issued))],["Working",(held+take)+" held ÷ "+(total+issued)+" issued shares"]];},
      "Economic ownership and voting power may differ if the shares have different voting rights."),
    amendment:spec(equity,"Constitution versus shareholders’ agreement amendment",/\b(?:constitution amendment|amend(?:ing)? the constitution|special resolution|sha amendment|amend(?:ing)? the sha|constitution versus)\b/i,
      "The constitution is changed under company law. The shareholders’ agreement changes under its own contract terms.",
      [choice("document","Which document?","constitution",[["constitution","Company constitution"],["sha","Shareholders’ agreement"]]),
       amountField("forVotes","Eligible votes cast for","75"),amountField("against","Eligible votes cast against","25"),yesNo("consent","Is any separate or higher approval satisfied?","unknown")],
      v=>{if(v.document==="sha")return [["Start with the clause","Check the shareholders’ agreement’s amendment terms and required signatories."],["Effect","A company special resolution alone does not vary the agreement."]];
        const a=whole(v,"forVotes"),b=whole(v,"against");if(!a&&!b)throw new Error("Enter at least one vote cast.");
        return [["Votes in favour",percent(10000*a/(a+b))+" (usual threshold is at least 75% of eligible votes cast)."],["What next",4*a<3*(a+b)?"The usual threshold is missed.":v.consent==="yes"?"Arithmetic threshold met. Check notice and procedure.":"Arithmetic threshold met. Check notice, entrenchment or separate approvals."]];},
      "Special resolution procedure, class rights and entrenched provisions can matter. A shareholders’ agreement is a separate contract.",companies),
    accession:spec(equity,"Shareholders’ agreement accession",/\b(?:sha accession|shareholders.? agreement accession|deed of accession|binding effect|future members)\b/i,
      "A new member is bound by the registered constitution as a member. The shareholders’ agreement binds the people and entities that have joined it on its terms.",
      [yesNo("signed","Has the incoming holder executed an effective accession?","no"),yesNo("company","Is the company itself a party to the agreement?","no")],
      v=>[["Incoming holder",v.signed==="yes"?"Accession may bind the holder on its terms.":"Contractual accession is not established."],["Company",v.company==="yes"?"The company has contractual obligations to the extent agreed.":"Company participation in the contract is not established."]],
      "Look at the parties, the transfer restrictions, and the exact accession or joinder requirements.",companies+" For contractual accession, check the signed agreement."),
    deadlock:spec(exit,"Deadlock resolution",/\b(?:deadlock|board impasse|shareholder impasse)\b/i,
      "A disagreement becomes a contractual deadlock only if it meets the agreed trigger. The clause usually tells you who must try to resolve it and what happens if they cannot.",
      [yesNo("trigger","Has the contractual deadlock trigger been met?"),yesNo("escalated","Have the required escalation and waiting steps been completed?","no")],
      v=>[["Where you are",v.trigger!=="yes"?"First identify the trigger and check the meeting or voting history.":v.escalated!=="yes"?"Follow the prescribed escalation and waiting steps first.":"Check which final mechanism the contract allows."],["What to read","Notice, timing, who may initiate, pricing and what happens if no party responds."]],
      "A deadlock does not automatically create a buyout right."),
    roulette:spec(exit,"Russian roulette buy-sell",/\b(?:russian roulette|shotgun clause)\b/i,
      "One party names a price per share. The recipient can typically choose to buy the sender’s shares or sell its own at that price.",
      [choice("action","Recipient’s choice","buy",[["buy","Buy sender’s stake"],["sell","Sell recipient’s stake"]]),amountField("sender","Sender’s shares","1000"),amountField("recipient","Recipient’s shares","600"),amountField("price","Price per share","12")],
      v=>{const n=whole(v,v.action==="buy"?"sender":"recipient"),p=amount(v,"price");if(!Number.isSafeInteger(n*p))throw new Error("Enter smaller amounts.");return [["Buyer",v.action==="buy"?"Recipient":"Sender"],["Gross price",money(n*p)+" for "+n+" shares"]];},
      "Check the response deadline, deemed election and funding. The person setting the price may end up on either side."),
    shootout:spec(exit,"Texas shoot-out",/\b(?:texas shoot[ -]?out|sealed bids)\b/i,
      "Each party submits a sealed bid. In the version illustrated here, the higher bidder buys the other party’s shares at the winning per-share bid.",
      [amountField("a","First party’s bid per share","11"),amountField("b","Second party’s bid per share","13"),
       amountField("heldA","First party’s shares","1200"),amountField("heldB","Second party’s shares","800")],
      v=>{const a=amount(v,"a"),b=amount(v,"b"),n=whole(v,a>b?"heldB":"heldA");if(a===b)return [["Outcome","Tie. Follow the agreed tie-breaker."],["Working","Both bids are "+money(a)+" per share."]];
        if(!Number.isSafeInteger(n*Math.max(a,b)))throw new Error("Enter smaller amounts.");return [["Buyer",a>b?"First party":"Second party"],["Gross price",money(n*Math.max(a,b))+" for "+n+" shares"]];},
      "Some agreements have a different bidding process, price rule or tie-breaker."),
    option:spec(exit,"Put and call options",/\b(?:put and call|put option|call option|exercise an option)\b/i,
      "A put lets the option holder require someone to buy. A call lets the holder require someone to sell.",
      [choice("kind","Option held","put",[["put","Put"],["call","Call"]]),yesNo("trigger","Have the trigger and exercise requirements been met?"),amountField("shares","Shares covered","500"),amountField("price","Agreed exercise price per share","14")],
      v=>{const n=whole(v,"shares"),p=amount(v,"price");if(!Number.isSafeInteger(n*p))throw new Error("Enter smaller amounts.");return [["Who buys if validly exercised?",v.kind==="put"?"The counterparty.":"The holder."],["Illustrated exercise price",v.trigger==="yes"?money(n*p):"Exercise is unconfirmed. Gross price if valid: "+money(n*p)]];},
      "A trigger and valid exercise are separate. Check price adjustments, notice and timing."),
    mgo:spec(offer,"Mandatory general offer threshold",/\b(?:mgo|mandatory general offer|30% crossing)\b/i,
      "Check whether the acquisition takes the buyer and its concert parties to at least 30%. If they already hold 30% to 50%, check acquisitions across six months.",
      [amountField("before","Combined voting rights before acquisition (%)","29.50"),amountField("after","Combined voting rights after acquisition (%)","30.00"),amountField("acquired","Voting rights acquired in relevant six months (%)","0.50")],
      v=>{const before=pct(v,"before"),after=pct(v,"after"),acquired=pct(v,"acquired");return [["Basic threshold screen",threshold(before,after,acquired)],["Working",percent(before)+" before → "+percent(after)+" after. Relevant acquisitions: "+percent(acquired)+"."]];},
      "This screens basic acquisition triggers only. Check Code scope, concert group changes, individual and subgroup triggers, and any waiver or exception.",mas+", Rule 14.1."),
    creep:spec(offer,"Six-month cumulative acquisitions",/\b(?:six[ -]month cumulative|six[ -]month acquisitions|creeping|creep limit|cumulative acquisition)\b/i,
      "In the 30%–50% band, add the qualifying acquisitions in the relevant six-month window. The threshold is more than one percentage point.",
      [amountField("before","Combined holding immediately before latest acquisition (%)","43"),
       prompt("purchases","Qualifying acquisitions in that window (%, separated by semicolons)","0.40; 0.35; 0.30")],
      v=>{const b=pct(v,"before"),a=list(v.purchases,"acquisitions").map(x=>pct({value:x},"value")).reduce((sum,x)=>sum+x,0);
        if(a>10000)throw new Error("The acquisition percentages exceed 100%.");return [["Combined acquisitions",percent(a)],["Creeping screen",b>=3000&&b<=5000?(a>100?"More than 1%: basic trigger indicated.":"1% or less: basic creeping trigger not shown."):"Outside the illustrated 30% to 50% band. Check the separate 30% test."]];},
      "Enter acquisitions within the applicable window. Do not assume sales cancel acquisitions or that every transaction uses the same denominator.",mas+", Rule 14.1."),
    concert:spec(offer,"Concert-party voting rights",/\b(?:concert[ -]part(?:y|ies)|concert[ -]party aggregation|acting in concert)\b/i,
      "People treated as acting in concert can have their voting rights counted together. First decide who belongs in the group, then add up their separate holdings.",
      [prompt("holdings","Separate group holdings (%, separated by semicolons)","19; 8; 4")],
      v=>{const parts=list(v.holdings,"holdings").map(x=>pct({value:x},"value")),sum=parts.reduce((a,b)=>a+b,0);
        if(sum>10000)throw new Error("The holdings exceed 100% of voting rights. Check overlap and denominators.");return [["Combined holding",percent(sum)],["Working",parts.map(percent).join(" + ")+". Check what acquisition, if any, changed the holding."]];},
      "Do not double-count the same voting rights. A combined percentage alone cannot establish that parties are in concert or that an offer is triggered.",mas+", Definitions and Rule 14.1."),
    offerPrice:spec(offer,"MGO and VGO minimum offer price",/\b(?:offer price|minimum consideration|minimum offer|vgo price|mgo price)\b/i,
      "Look for the highest qualifying price paid by the offeror or its concert parties. The basic look-back differs between mandatory and voluntary offers.",
      [choice("kind","Offer type","mandatory",[["mandatory","Mandatory general offer"],["voluntary","Voluntary general offer"]]),
       prompt("prices","Qualifying prices per share in the applicable window (separate with semicolons)","1.12; 1.25; 1.20")],
      v=>{const p=list(v.prices,"prices").map(sharePrice);return [["Illustrated price floor",priceText(Math.max(...p))+" per share"],["Which prices belong?",v.kind==="mandatory"?"Use qualifying purchases during the offer period and the six months before the start of that period.":"Use qualifying purchases during the offer period and the three months before the start of that period for the basic voluntary price rule."]];},
      "Select the correct period and check consideration form, later purchases, special deals and any Council directions separately.",mas+", Rules 14.3, 15.2, 17, 20 and 21."),
    acceptance:spec(offer,"General offer acceptance threshold",/\b(?:acceptance threshold|acceptance calculator|more than 50%|offer acceptances)\b/i,
      "Count voting rights already held or acquired by the offeror and its concert parties, then add valid acceptances without double-counting.",
      [amountField("total","Total voting shares in denominator","10000"),amountField("held","Voting shares already held or acquired","3500"),
       amountField("accepted","Additional valid acceptances","1500"),choice("kind","Offer condition to test","basic",[["basic","Basic more-than-50% condition"],["higher","Voluntary offer with a higher, stated threshold"]]),
       amountField("target","Higher threshold (%) if selected","75")],
      v=>{const n=whole(v,"total"),h=whole(v,"held")+whole(v,"accepted"),higher=v.kind==="higher",p=higher?pct(v,"target"):5000;
        if(!n||h>n||higher&&p<=5000)throw new Error("Check total votes, valid acceptances and the selected threshold.");
        const pass=higher?BigInt(h)*10000n>=BigInt(n)*BigInt(p):h*2>n;
        return [["Combined voting rights",percent(10000*h/n)],["Illustrated threshold",pass?"Met.":"Not met."],["Working",h+" voting shares out of "+n+(higher?", tested at or above "+percent(p)+".":", tested strictly above 50%.")]];},
      "Exactly 50% is short of more than 50%. Apply the voluntary offer’s actual wording and any separate conditions.",mas+", Rules 14.2 and 15.1."),
    conditions:spec(offer,"MGO versus VGO offer conditions",/\b(?:offer conditions|mgo versus vgo|mgo vs vgo|mandatory versus voluntary|voluntary general offer)\b/i,
      "A mandatory offer comes from a Code trigger. The Code restricts the conditions an offeror can attach. A voluntary offer has greater scope to set permitted conditions.",
      [choice("kind","Offer type","mgo",[["mgo","Mandatory"],["vgo","Voluntary"]]),choice("condition","Condition to check","extra",[["accept","Acceptance condition"],["extra","Additional condition"]])],
      v=>v.kind==="mgo"?[["Basic position",v.condition==="accept"?"Test whether the combined voting rights exceed 50%.":"Check Rule 14.2 and any required Council consent before adding a condition."],["Next check","Confirm the trigger, terms and any exception."]]:
      [["Basic position",v.condition==="accept"?"Start with Rule 15.1 and the actual acceptance threshold in the offer.":"Check whether the additional condition is permissible and objectively framed."],["Next check","Confirm any Council consent and the actual offer terms."]],
      "The label mandatory or voluntary changes which conditions to check, even if the same transaction numbers appear.",mas+", Rules 14.2 and 15.1."),
    extension:spec(offer,"Offer closing extension",/\b(?:offer closing extension|offer extension|day 60 extension|rule 22\.6|no extension)\b/i,
      "An acceptance condition, a scheduled closing date and the actual last day for acceptance are separate. Under the ordinary Rule 22.6 route, start with the date the offer would otherwise have closed.",
      [dateField("close","Date offer would otherwise have closed","2026-11-17"),
       choice("facts","Acceptance and notice facts","ordinary",[["ordinary","Unconditional as to acceptances; ordinary Rule 22.6 applies"],["notice","A qualifying prior no-extension notice may apply"],["unknown","Still conditional or facts unclear"]])],
      v=>{const close=date(v.close,"scheduled closing");return [["Illustrated earliest date under Rule 22.6",v.facts==="ordinary"?plusDays(close,14):"A 14-day extension is not established by these facts."],["What to verify","Read the actual closing announcement and any prior notice, restrictions or permission from the Council."]];},
      "Count from the date the offer would otherwise have closed under the ordinary rule. Day 60 answers a different question.",mas+", Rules 22.4–22.7 and 22.9.")
  });

  Object.assign(topics.price,{group:deal});
  Object.assign(topics.shares,{group:deal});
  Object.assign(topics.claims,{group:deal});
  Object.assign(topics.takeover,{group:offer});

  const insolvency = "Schemes and insolvency", admiralty = "Admiralty";
  const detailedClaims=window.SILELAWS?.claims||[];
  const basicClaims=[
    ["ownership","a","Possession or ownership"],["mortgage","c","Ship mortgage or charge"],
    ["collision","d","Damage done by a ship"],["cargo","g","Lost or damaged cargo"],
    ["hire","h","Carriage or ship hire agreement"],["supplies","l","Supplies for operation or maintenance"],
    ["repairs","m","Construction, repairs, equipment or dock charges"],["wages","n","Master and crew wages"]
  ].map(([id,letter,label])=>({id,label,title:"HCAJA s 3(1)("+letter+") · "+label}));
  const claimChoices=detailedClaims.length?detailedClaims:basicClaims;
  topics.claimCategory=spec(admiralty,"Admiralty claim identification",/admiralty claim|hcaja|claim category|s 3\(1\)|bunker supplies|crew wages/i,
    "Identify what the claimant is actually claiming. A claim about cargo damage uses a different statutory category from an unpaid supply or repair bill.",
    [choice("claim","Which describes the claim?","supplies",
      [...claimChoices.map(limb=>[limb.id,limb.title]),["other","Different claim or unclear facts"]])],
    v=>{
      const limb=claimChoices.find(entry=>entry.id===v.claim);
      const result=[["Starting category",limb?.title||"Check the full section 3(1) list and the pleaded facts."]];
      if(limb?.legal)result.push(["Legal meaning",limb.legal],["In plain English",limb.plain]);
      return result.concat([["Next question","Check the applicable section 4 route before concluding whether an action in rem is available."]]);
    },
    "A matching section 3 category does not itself establish a right to arrest a ship. More than one category may be relevant.",
    "High Court (Admiralty Jurisdiction) Act 1961, sections 3 and 4.");
  topics.claimCategory.links=[["High Court (Admiralty Jurisdiction) Act, section 3","https://sso.agc.gov.sg/Act/HCAJA1961?ProvIds=pr3-"]];
  const masRef="https://www.mas.gov.sg/-/media/mas-media-library/securities-industry-council/2025-code-consultation/code-response-2026/annex-2--marked-up-text-of-amended-code-june-2026.pdf";
  for(const id of ["mgo","creep","concert","offerPrice","acceptance","conditions","extension"]){
    topics[id].links=[["MAS Take-over Code",masRef]];
  }
  for(const id of ["amendment","accession"]){
    topics[id].links=[["Companies Act", "https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr26-%2Cpr26A-%2Cpr39-%2Cpr184-"]];
  }
  const existing = {
    schemeVote:[insolvency,"Scheme voting thresholds",/scheme vot|number and value|headcount/i,"Count the people and the value separately. A majority by headcount does not necessarily carry three-quarters of the value.",()=>schemeVotingHTML()],
    schemeAbstain:[insolvency,"Scheme vote and abstentions",/scheme.*abstain|abstention/i,"Check which claims count as votes cast before choosing your denominator.",()=>schemeClassHTML("abstention19")],
    schemeClasses:[insolvency,"Scheme voting by class",/scheme.*class|class vot/i,"Assess each class on its own before asking whether the court can bind a dissenting class.",()=>schemeClassHTML("multi21")+schemeClassHTML("multi22")],
    cram:[insolvency,"Cross-class cram-down",/cram[ -]?down|dissenting class/i,"A class can reject the scheme even when the overall vote looks strong. Use the separate court route and its conditions.",()=>schemeClassHTML("cram")],
    schemeStages:[insolvency,"Scheme voting, sanction and lodgment",/court sanction|scheme stages|vote court lodge/i,"The creditors’ vote, the court’s sanction and lodgment answer different questions. Work through them in order.",()=>schemeStagesHTML()],
    lodgment:[insolvency,"Scheme effective date",/scheme effective|scheme lodg/i,"Ask when the court order was lodged and whether it specifies an earlier effective date."],
    moratorium:[insolvency,"Automatic scheme moratorium",/moratorium|automatic stay/i,"A moratorium pauses certain steps. Check the filing date, qualification requirements and whether there was earlier protection."],
    demand:[insolvency,"Statutory demand threshold and period",/statutory demand|21 days/i,"Check whose debt it is, how much is due and how long has passed since service."],
    crossclaim:[insolvency,"Genuine substantial cross-claim",/cross[ -]?claim/i,"Compare the amount of the genuine cross-claim with the petition debt."],
    cashflow:[insolvency,"Cash-flow insolvency",/cash[ -]?flow insolvency|ability to pay/i,"Compare what can realistically be collected with what comes due, and check the timing."],
    windingStages:[insolvency,"Winding-up stages and permission",/winding[ -]?up stage|court permission/i,"Check whether there is only an application, a restraint, an appointment or an order."],
    lookback:[insolvency,"Antecedent transaction timing",/antecedent|look[ -]?back|connected preference|undervalue/i,"Identify the type of transaction and the statutory reference date first. Then work back for the relevant period."],
    bankruptcyJurisdiction:[insolvency,"Individual bankruptcy jurisdiction",/bankruptcy jurisdiction|domicile.*bankrupt/i,"Look for a qualifying connection with Singapore before moving to the other bankruptcy conditions."],
    bankruptRestrictions:[insolvency,"Undischarged bankrupt restrictions",/undischarged|bankruptcy restrictions/i,"Start with the activity. Credit, travel and legal proceedings can have different requirements."],
    drs:[insolvency,"Debt Repayment Scheme screening",/\bdrs\b|debt repayment scheme/i,"Add the qualifying debts and use the other conditions to screen. Approval and suitability are further steps."],
    recognition:[insolvency,"Cross-border recognition and relief",/cross[ -]?border insolvency|foreign proceeding|\bcomi\b|recognition and relief/i,"Identify the foreign proceeding and distinguish the debtor’s main centre of interests from a local establishment."],
    connection:[insolvency,"Foreign company substantial connection",/substantial connection|foreign company/i,"Use the facts to identify links to Singapore. The number of links does not decide the legal question."],
    waterfall:[insolvency,"Liquidation distribution waterfall",/liquidation distribution|liquidation waterfall|pari passu|ordinary creditor/i,"Pay claims in the order assumed by the illustration. Share what remains proportionately within the same rank."],
    setoff:[insolvency,"Insolvency set-off",/set[ -]?off/i,"Net qualifying debts between the same parties in the same capacity. Transactions involving other people stay separate."],
    admiralty:[admiralty,"Action in rem gateway checker",/action in rem|ship arrest|sister ship|bunga melati|s 4\(4\)/i,"First identify the claim and the person liable. Then check their connection to the ship at the dates that matter."],
    admiraltyPriority:[admiralty,"Admiralty distribution priorities",/admiralty priorit|maritime priorit|ship sale proceeds/i,"Start with sale proceeds and follow the order of claims in the illustration. A higher rank does not guarantee full payment."]
  };

  const paperOneTools=window.SILEPAPER1?.build({
    amountField,dateField,choice,yesNo,amount,whole,pct,percent,money,date,plusDays,day,spec
  })||{};

  const paperTwo=window.SILEPAPER2?.build({
    amountField,dateField,choice,prompt,yesNo,amount,whole,pct,percent,money,date,plusDays,list,spec
  });
  paperTwo?.upgrade(topics);
  const paperTwoTools=paperTwo?.newTools||{};

  const examTools=window.SILEEXAM?.tools||{};
  const consolidated=new Set(["schemeVote","schemeAbstain","schemeTutor","schemeClasses","demandTutor","admiralty"]);
  function entriesAll() {
    const builtIn=Object.entries({...paperOneTools,...paperTwoTools,...topics,...examTools}).filter(([id])=>!consolidated.has(id)||Object.hasOwn(examTools,id));
    if(typeof extraTutorHTML!=="function")return builtIn;
    return builtIn.concat(Object.entries(existing).filter(([id])=>!consolidated.has(id)&&!Object.hasOwn(examTools,id))
      .map(([id,[group,title,match,plain,render]])=>["existing-"+id,{group,title,match,plain,render:render||(()=>extraTutorHTML(id))}]));
  }

  function entries(){const allowed=new Set(['IP','MA','COMP','TAX'].map(k=>catalogGroups[k][0]));return entriesAll().filter(([,t])=>allowed.has(t.group));}
  function keysFor(query) {
    const phrase=String(query||"").trim().toLowerCase();
    if(!phrase)return [];
    const reference=phrase.match(/^q(?:uestion\s+)?(\d+)$/);
    return entries().filter(([,topic])=>topic.match.test(query)||topic.title.toLowerCase().includes(phrase)||
      (reference&&topic.questions?.includes(Number(reference[1])))).map(([id])=>id);
  }

  const recentKey="sile_preview_recent_tools_v1";
  function recentIds(){
    try{
      const ids=JSON.parse(localStorage.getItem(recentKey)||"[]");
      return Array.isArray(ids)?ids.filter(id=>typeof id==="string").slice(0,5):[];
    }catch(_){return [];}
  }
  function remember(id){
    try{localStorage.setItem(recentKey,JSON.stringify([id,...recentIds().filter(key=>key!==id)].slice(0,5)));}catch(_){}
  }
  function recent(code){
    const group=catalogGroups[code]?.[0];
    const available=new Map(entries());
    const ids=recentIds().filter(id=>available.has(id)&&(!group||available.get(id).group===group||
      code==="ICR"&&available.get(id).group===insolvency));
    return ids.length?'<section class="readSection"><h2>Recently used tools</h2><div class="toolLaunchGrid">'+buttons(ids)+'</div></section>':"";
  }

  const ipChecklist=(title,match,plain,fields,calculate,source)=>({group:"Intellectual Property",title,match,plain,fields,calculate,source,trap:"Check missing facts, exceptions and statutory defences before reaching a conclusion."});
  const ipChoice=(name,label,options)=>({name,label,type:"select",options,example:options[0][0]});
  const ipYN=(name,label)=>ipChoice(name,label,[["unknown","Not established"],["yes","Yes"],["no","No"]]);
  Object.assign(topics,{
    ipMarkRoute:ipChecklist("Trade mark infringement — section 27",/trade.?mark|likelihood of confusion|similar sign|registered mark/i,"Distinguish double identity from similarity and confusion.",[ipChoice("sign","Signs",[["same","Identical"],["similar","Similar"],["different","Different"]]),ipChoice("goods","Goods or services",[["same","Identical"],["similar","Similar"],["different","Dissimilar"]]),ipYN("confusion","Likelihood of public confusion")],v=>[["Ordinary route",v.sign==="same"&&v.goods==="same"?"Section 27(1): confusion not a separate requirement.":v.sign!=="different"&&v.goods!=="different"?"Section 27(2): "+(v.confusion==="yes"?"confusion indicated":v.confusion==="no"?"confusion requirement not shown":"assess confusion"):"Ordinary sections 27(1)–(2) not shown; check well-known mark protection and other causes of action."],["Conditions","Assumes registered mark, use in course of trade without consent. Check s 28 exceptions and s 29 exhaustion: authorised first placement on the market in Singapore or overseas may defeat infringement, subject to statutory exceptions."]],"Trade Marks Act 1998, s 27."),
    ipPatentability:ipChecklist("Patentability — novelty, inventive step, application",/novelty|inventive step|patentab|prior art|mosaick|public disclosure|e-waste|dessert recipe|mere discovery/i,
      "Identify what the claim covers before checking novelty, inventive step and industrial application.",[
      {...ipChoice("subject","What does the claim describe?",[["process","A concrete product or process"],["discovery","A finding about something already in nature"],["recipe","Ordinary recipe, with no technical features stated"],["medical","Treatment or diagnosis practised on a human or animal"],["unknown","Other or unclear"]]),optional:true},
      {...ipYN("novel","Novel over prior art?"),when:v=>!["discovery","recipe","medical"].includes(v.subject)},
      {...ipYN("inventive","Non-obvious to skilled person?"),when:v=>!["discovery","recipe","medical"].includes(v.subject)},
      {...ipYN("industrial","Capable of industrial application?"),when:v=>!["discovery","recipe","medical"].includes(v.subject)}
    ],v=>{
      const routes={
        discovery:"A bare discovery is not an invention. A concrete process applying the discovery would require its own assessment.",
        recipe:"A recipe label alone gives insufficient facts. Assess any specific food composition or process under the usual criteria; there is no blanket recipe exclusion.",
        medical:"Section 16(2) excludes surgery, therapy and diagnosis practised on the human or animal body. Check the nature of the actual claim and the separate product carve-out."
      };
      const checks=[v.novel,v.inventive,v.industrial];
      const eligibility=checks.includes("no")?"A required condition is not met on the facts entered.":checks.every(x=>x==="yes")?"Three basic requirements indicated; check exclusions and other requirements.":"More facts needed to establish novelty, inventive step and industrial application.";
      return [["Screen",routes[v.subject]||eligibility],["Prior art","Assess novelty against an individual disclosure; inventive step may involve combining references where justified. Check statutory disclosure exceptions."]];
    },"Patents Act 1994 ss 13–16; SILE Patents Part 2 slides 2–5."),
    ipPatentClaim:ipChecklist("Patent infringement — claim elements",/patent infringement|claim elements|integers|claim construction|purposive|oblique|perpendicular|equivalents/i,
      "Read the claim as a skilled person would, using the description and drawings, then compare each essential element with the competing product.",[
      {...ipChoice("variant","What do the claim and specification show about the difference?",[["unknown","The effect of the difference is unclear"],["strict","They support a strict requirement for the disputed feature"],["within","They support including the variant within the wording as understood by a skilled reader"],["function","Only the same function or result is shown"],["none","No disputed variant"]]),optional:true},
      ipYN("all","Apart from the disputed feature, are all relevant claim elements present?"),
      ipYN("act","Relevant act in Singapore without consent while patent in force?")
    ],v=>{
      const meaning={
        strict:"If a skilled reader would understand the claim as requiring the exact feature, the essential element is missing.",
        within:"The disputed feature may be satisfied if a skilled reader would understand the claim to include this variant.",
        function:"Substantially similar function or result alone cannot extend the claim. Singapore does not apply a separate doctrine of equivalents.",
        unknown:"Use the wording, description and drawings to establish what the skilled reader would understand."
      };
      const screen=v.all==="no"||v.act==="no"||v.variant==="strict"?"Infringement not established on entered facts.":v.variant==="function"||v.variant==="unknown"?"Claim scope is not yet established.":v.all==="yes"&&v.act==="yes"?"Potential infringement; check all essential elements and exceptions.":"More facts required.";
      return [["Screen",screen],["Purposive construction",meaning[v.variant]||"Check all claim elements as interpreted by the skilled reader."],["Validity","A single feature in the state of the art does not by itself decide infringement or invalidate the claim as a whole."]];
    },"Patents Act 1994 ss 66 and 113(1); SILE Patents Part 2 slides 27–33; Lee Tat Cheng v Maka GPS Technologies at [41].")
  });
  Object.assign(topics,{
    ipCopyrightOwner:ipChecklist("Copyright — author and first owner",/copyright ownership|first owner|employee|contract of service|commissioned work|future copyright/i,
      "Identify who created the work, whether it was part of the job, and what the signed terms cover.",[
      ipYN("employment","Did the employee create the work as part of their employment duties?"),
      {...ipYN("periodical","Did the employee make the work for publication by their periodical employer?"),when:v=>v.employment==="yes"},
      ipYN("agreement","Is there an ownership clause covering this work?"),
      {...ipYN("signed","For an assignment, is the agreement written and signed by or for the assignor?"),when:v=>v.agreement==="yes"},
      {...ipYN("commission","Was the work commissioned (current Act)?"),when:v=>v.employment==="no"&&v.agreement!=="yes"}
    ],v=>{
      let route="More employment facts needed.";
      if(v.employment==="yes"&&v.periodical==="yes")route="For qualifying literary, dramatic or artistic works made on or after 10 April 1987 for publication in a periodical by an employee of its proprietor: employer owns periodical publication and copying for that purpose; employee owns remaining copyright (s 134(4)(d)). Earlier works have a separate rule under s 134(4)(e).";
      else if(v.employment==="yes"&&v.periodical==="no")route="General employment default: employer first owner under s 134(3), subject to an applicable agreement.";
      else if(v.employment==="no")route=v.commission==="yes"?"Commissioned author or maker generally first owner under current Act, subject to agreement and transitional rules.":"Start with creator ownership for authorial works; check special and transitional rules.";
      let contract="Check for an agreement before applying the ownership default.";
      if(v.agreement==="yes"){
        contract=v.employment==="yes"?"A contrary written employment agreement made on or after 21 November 2021 can vary the s 134 default. Earlier agreements have a separate rule. ":"Check whether the clause operates as a present assignment of future copyright. ";
        contract+=v.signed==="yes"?"If applicable, a written assignment signed by or on behalf of the assignor can vest future copyright in the assignee when it arises under s 140. Check the clause’s wording and the assignor’s entitlement.":"For any assignment, check compliance with the separate writing and signature requirements of s 138. A promise to assign later does not itself establish vesting on creation.";
      }
      return [["Ownership route",route],["Contract",contract],["Authorship","First ownership does not itself make the employer the author."],["Scope","Check creation date, type of work and transitional rules, particularly older commissioned works."]];
    },"SILE Copyright Part 1 slides 19–21; Copyright Act 2021 ss 133–134, 138 and 140."),
    ipCopyrightActs:ipChecklist("Copyright — identify the exclusive right",/adaptation|reproduction|translation|musical arrangement|public performance|copyright infringement/i,"Classify the act before checking permission or exceptions.",[ipChoice("act","Act described",[["copy","Copying or 2D to 3D artistic reproduction"],["adapt","Translation, novel to screenplay, or musical arrangement"],["publish","Publication"],["communicate","Communication to public"],["perform","Public performance"],["import","Commercial importation of infringing copies"],["other","Other or uncertain"]])],v=>[["Likely route",({copy:"Reproduction; check substantial part and protected expression.",adapt:"Potential adaptation of an eligible literary, dramatic or musical work.",publish:"Check publication right for applicable work category.",communicate:"Check communication to the public right for applicable work category.",perform:"Check the applicable public performance right.",import:"Check secondary infringement, including knowledge requirements.",other:"Identify work category and precise act first."})[v.act]],["Further checks","Subsistence, ownership, permission and permitted uses remain separate questions."]],"Copyright Act 2021, ss 17–19, 147–148; applicable exclusive rights."),
    ipFairUse:ipChecklist("Copyright — fair-use factors",/fair use|commercial use|educational purposes|criticism|review/i,"Commercial use is not automatically excluded. Evaluate the statutory factors together.",[ipChoice("purpose","Purpose and character",[["commercial","Commercial"],["education","Educational or non-profit"],["other","Other"]]),ipChoice("amount","Amount and substantiality",[["small","Limited portion"],["large","Substantial portion or whole"],["unknown","Uncertain"]]),ipYN("market","Potential harm to market or value?"),ipChoice("nature","Nature of the work",[["creative","Creative or expressive"],["factual","Factual or informational"],["unknown","Uncertain"]])],v=>[["Assessment","No automatic result. Weigh all four non-exhaustive factors together under s 191."],["1. Purpose and character",v.purpose==="commercial"?"Commercial character may weigh against fairness, but is not decisive.":v.purpose==="education"?"Non-profit educational purpose may favour fairness, but is not automatic permission.":"Examine the actual purpose and character."],["2. Nature of work",v.nature==="creative"?"Consider the creative nature of the work in the overall assessment.":v.nature==="factual"?"Consider the factual nature; not automatically fair.":"Establish nature of work."],["3. Amount and substantiality",v.amount==="large"?"Substantial copying requires justification, considering both quantity and qualitative importance.":v.amount==="small"?"A limited portion may favour fairness, but check whether it is the heart of the work.":"Establish amount and qualitative significance."],["4. Market effect",v.market==="yes"?"Potential harm to the market or value may weigh against fairness.":v.market==="no"?"No identified market harm may favour fairness; consider the potential market as well.":"Establish actual and potential market effect."],["Separate rules","Check deemed fair uses and sufficient acknowledgement where applicable."]],"Copyright Act 2021, ss 190–192."),
    ipConfidence:ipChecklist("Breach of confidence — wrongful gain or loss",/breach of confidence|confidential information|wrongful gain|wrongful loss|copied emails|secret recipe|i.admin/i,"Identify protected interest, confidentiality and obligation before choosing the legal test.",[ipChoice("interest","Interest affected",[["loss","Loss of confidentiality"],["gain","Wrongful gain through misuse"],["unknown","Uncertain"]]),ipYN("quality","Information has necessary quality of confidence?"),ipYN("duty","Obligation of confidence established?"),{...ipYN("taken","Copied or acquired without authority or consent?"),when:v=>v.interest==="loss"},{...ipYN("awareness","Did the recipient know the confidential material was included?"),when:v=>v.interest==="loss"},{...ipYN("use","Was there unauthorised use or disclosure?"),when:v=>v.interest==="gain"}],v=>[["Initial requirements",v.quality==="no"||v.duty==="no"?"Initial requirements not established.":v.quality==="yes"&&v.duty==="yes"?"Initial requirements indicated.":"More facts required."],["Applicable test",v.interest==="gain"?(v.quality==="no"||v.duty==="no"?"Coco v Clark: initial requirements not established.":v.quality!=="yes"||v.duty!=="yes"?"Coco v Clark: establish quality and obligation of confidence first.":v.use==="no"?"Wrongful gain not established on entered facts: unauthorised use or disclosure is required.":v.use==="yes"?"Unauthorised use or disclosure indicated; apply the remaining Coco v Clark requirements, including any applicable detriment requirement.":"Coco v Clark: establish unauthorised use or disclosure and any applicable detriment requirement."):v.interest==="loss"&&v.quality==="yes"&&v.duty==="yes"?(v.taken==="yes"?"I-Admin: defendant must rebut the presumption of affected conscience; actual unauthorised use or disclosure need not be proved.":v.taken==="no"?"The stated facts do not establish an unauthorised taking. Examine what was taken and any later treatment of the confidential material.":"Check whether confidential material was taken without authority before relying on the wrongful-loss presumption."):v.interest==="loss"?"Establish quality and obligation of confidence before applying I-Admin.":"Identify the interest first."],["Acquisition",v.interest==="loss"?(v.taken==="yes"?"Unauthorised acquisition indicated; assess the circumstances and rebuttal of affected conscience.":v.taken==="no"?"Authorised acquisition alone does not establish misuse or wrongful loss; examine subsequent conduct and the obligation of confidence.":"Establish how the information was acquired and handled."):"For wrongful gain, distinguish acquisition from unauthorised use or disclosure."],["Rebuttal",v.interest!=="loss"||v.quality!=="yes"||v.duty!=="yes"||v.taken!=="yes"?"First establish the applicable claim and threshold facts.":v.awareness==="no"?"Inadvertent copying may support rebuttal of affected conscience. It does not determine the outcome; consider what the recipient did once aware.":"Consider what the recipient knew and how they handled the material; the recipient bears the rebuttal burden."]],"Lim Oon Kuin v Rajah & Tann [2022] SGCA 29 at [36]–[42]; I-Admin; Coco v Clark.")
  });
  Object.assign(topics,{
    ipMarkProceeding:ipChecklist("Trade mark — choose the proceeding",/opposition|invalidation|invalidity|revocation|absolute grounds|relative grounds|distinctive character|partial revocation|published application/i,"Identify the stage, complaint and whether court proceedings are pending.",[ipChoice("stage","Stage of the mark",[["app","Application under examination"],["pub","Accepted and published, not registered"],["reg","Registered"],["unknown","Uncertain"]]),ipChoice("ground","Reason for challenge",[["abs","Absolute ground — s 7"],["rel","Relative ground — s 8"],["fraud","Fraud or misrepresentation"],["nonuse","Non-use"],["generic","Became generic or misleading"],["renew","Renewal only"],["unknown","Uncertain"]]),{...ipChoice("court","Court proceedings concerning this mark pending?",[["yes","Yes"],["no","No"],["unknown","Not stated"]]),when:v=>v.stage==="reg"&&!["renew","unknown"].includes(v.ground)},{...ipChoice("used","Genuine use for registered goods or services?",[["none","None"],["some","Some only"],["all","All"],["unknown","Not stated"]]),when:v=>v.stage==="reg"&&v.ground==="nonuse"},{...ipChoice("resume","Use resumed after qualifying non-use period?",[["unknown","Not stated"],["none","No resumption"],["early","More than 3 months before revocation application"],["late","Within 3 months before revocation application"]]),when:v=>v.stage==="reg"&&v.ground==="nonuse"},{...ipYN("prepared","Preparations began before awareness of possible revocation application?"),when:v=>v.stage==="reg"&&v.ground==="nonuse"&&v.resume==="late"}],v=>{
      const reg=v.stage==="reg", invalid=["abs","rel","fraud"].includes(v.ground), revoke=["nonuse","generic"].includes(v.ground);
      let route="Establish the stage and ground first.";
      if(v.stage!=="unknown"&&v.ground!=="unknown"){
        if(v.ground==="renew")route=reg?"Renewal — administrative; use trade mark expiry calculator.":"Nothing to renew before registration.";
        else if(reg)route=invalid?"Declaration of invalidity — s 23.":revoke?"Revocation — s 22.":"Check facts.";
        else if(revoke)route="Revocation concerns registered marks, not pending applications.";
        else if(v.ground==="fraud")route="Check specific facts and applicable statutory grounds; s 23(4) concerns registered marks.";
        else route=v.stage==="app"?"Substantive examination by Registrar. After acceptance and publication, opposition may be available.":"Opposition before Registrar — ordinarily within two months of publication, subject to procedural rules.";
      }
      return [["Applicable route",route],["Forum",reg&&(invalid||revoke)?(v.court==="yes"?"Apply to the Court under "+(invalid?"s 23(5)":"s 22(5)")+".":v.court==="unknown"?"Registrar or Court ordinarily; verify whether relevant Court proceedings are pending.":"Registrar or Court."):"Check the applicable procedural stage."],["Scope",reg&&v.ground==="nonuse"?(v.used==="some"?"Possible partial revocation under s 22(6), limited to goods/services for which grounds exist.":v.used==="all"?"Non-use not established on entered facts; check periods and evidence.":"Assess genuine use, proper reasons and resumption; use the separate non-use date calculator."):"This tool identifies the route, not whether the substantive ground succeeds."],["Resumption",reg&&v.ground==="nonuse"?(v.resume==="early"?"Genuine resumption more than 3 months before application may prevent revocation.":v.resume==="late"?(v.prepared==="yes"?"Resumption may count if preparations began before awareness of possible application.":v.prepared==="no"?"Disregard late resumption where preparations began only after awareness.":"Check timing of preparations and awareness before deciding."):"Check qualifying five-year period, genuine use and proper reasons."):"Not applicable."],["Effect",reg&&invalid?"Invalidity generally treats registration as never made, preserving transactions past and closed (s 23(10)).":reg&&revoke?"Revocation takes effect from the application date or an earlier date when grounds existed, as determined under s 22(7).":"Check relevant procedure and deadline."]];
    },"Trade Marks Act ss 7, 8, 13, 22, 23; private IP-TMROUTE; course TM Infopack pp 17–18.")
  });
  Object.assign(topics,{
    ipStaywell:ipChecklist("Staywell — sequential similarity test",/staywell|relative grounds|nice class|goods similarity|earlier mark/i,"Do not balance away a failed threshold. Same or different Nice classes do not create a presumption of similarity.",[ipYN("marks","Marks similar overall?"),ipYN("goods","Goods or services similar on actual specification?"),ipYN("confusion","Likelihood of confusion arising from similarities?")],v=>[["Result",v.marks==="no"?"Fails marks threshold.":v.marks!=="yes"?"Assess visual, aural and conceptual similarity first.":v.goods==="no"?"Fails goods/services threshold.":v.goods!=="yes"?"Assess actual nature, purpose, users and trade channels.":v.confusion==="yes"?"All three elements indicated.":v.confusion==="no"?"Confusion not established.":"Assess likelihood of confusion separately."],["Trap","Pricing, packaging and superficial marketing choices cannot cure a failed threshold."]],"Trade Marks Act s 8(2)(b); Staywell [2014] 1 SLR 911."),
    ipSWOT:ipChecklist("IP portfolio — SWOT classifier",/swot|strength|weakness|opportunity|threat|portfolio/i,"Classify the stated factor, not the consequences alone.",[ipChoice("origin","Where does the factor arise?",[["internal","Within the company"],["external","External environment"]]),ipChoice("effect","Effect",[["positive","Favourable"],["negative","Unfavourable"]])],v=>[["Classification",v.origin==="internal"?(v.effect==="positive"?"Strength":"Weakness"):(v.effect==="positive"?"Opportunity":"Threat")],["Examples","Strong patent portfolio = strength; missing protection = weakness; new grant scheme = opportunity; competitor challenge = threat."]],"IP in Business course SWOT framework."),
    ipCommercial:ipChecklist("IP commercialisation — rights and routes",/assignment|licen[cs]|franchis|foreground|background ip|collateral/i,"Separate ownership transfer, permission, funding and collaboration.",[ipChoice("route","Arrangement",[["sale","Assignment / sale"],["license","Non-exclusive licence"],["exclusive","Exclusive licence"],["franchise","Franchise"],["security","Collateral for loan"],["background","Pre-existing IP brought to project"],["foreground","IP produced under the collaboration during the project"],["sideground","Related IP produced during the project, outside the collaboration"],["postground","Related IP produced by a partner after the project ended"],["thirdparty","Third-party IP used in the project"]])],v=>[["Classification",({sale:"Ownership passes under assignment; check formalities.",license:"Permission to use; ownership retained.",exclusive:"Ownership retained but grant may restrict owner and others within scope.",franchise:"Licensing package including brand and know-how.",security:"IP used as security; check terms and enforcement.",background:"Background IP.",foreground:"Foreground IP; ownership depends on agreement.",sideground:"Sideground IP under the course framework.",postground:"Postground IP under the course framework.",thirdparty:"Third-party use alone does not establish background or foreground IP. Check who brings the rights and how the agreement defines them."})[v.route]],["Control of the IP",({sale:"The transferor gives up title to the rights assigned.",license:"The owner retains title and can normally still use the IP and license others, subject to contract.",exclusive:"The owner retains title but its own use and ability to license others may be restricted within the defined scope.",franchise:"The franchisor retains ownership of IP it licenses and can set contractual conditions for its use."})[v.route]||"Check ownership, security and contractual rights for the selected arrangement."]],"SILE IP in Business slides 17–18, 25–26; collaboration transcript 23:45–26:34."),
    ipCopyrightSubject:ipChecklist("Copyright — protected subject matter",/copyright subject matter|subsistence|source code|sculpture|compilation|mime|fixation|copyright notice|berne|human author|permitted uses.*contract/i,
      "Check the type of work and its requirements, or use the course reference for notices, foreign publication and permitted uses.",[
      ipChoice("work","What did the question give you?",[["literary","Text or computer code"],["compilation","Directory, database or other compilation"],["art","Original artistic work / sculpture"],["dramatic","Mime, play or script"],["music","Musical composition"],["idea","Bare idea, fact, formula or method"],["secret","Confidential information itself"],["recording","Film or sound recording"],["rules","Notice, foreign publication or a contract clause"]]),
      {...ipYN("form","Is the work recorded in material form where required?"),when:v=>!!v.work&&!["idea","secret","recording","rules"].includes(v.work)},
      {...ipYN("human","Is a human creator identifiable from the facts?"),when:v=>!!v.work&&!["idea","secret","recording","rules"].includes(v.work)},
      {...ipYN("original","Evidence of original intellectual effort in creating the work or choosing or arranging the entries?"),when:v=>!!v.work&&!["idea","secret","recording","rules"].includes(v.work)}
    ],v=>{
      if(v.work==="rules")return [
        ["Copyright notice","Copyright arises automatically if the statutory requirements are met. A copyright notice or identification of the author in it is not a condition for protection. Separate attribution rights may apply."],
        ["First publication overseas","For published authorial works, first publication in a reciprocating country to which the Act extends (including qualifying Berne or WTO countries) can supply the connecting factor. Other subsistence requirements still apply."],
        ["Contractual restrictions","Section 186 allows contractual exclusion or restriction subject to its conditions. Section 187 lists permitted uses a contract cannot exclude or restrict."],
        ["Authorship","The human author analysis applies to original authorial works. Films and sound recordings are non-authorial categories and have separate requirements for protection."]
      ];
      const authorial=!["idea","secret","recording"].includes(v.work);
      const routes={
        idea:"Bare idea, fact, formula or method is not protected as such.",
        secret:"Confidentiality alone does not confer copyright. Check separately for copyright in original expression or a claim in confidence.",
        compilation:"Copyright may protect original selection or arrangement. It does not protect the underlying facts; routine collection or alphabetical sorting alone does not establish originality.",
        literary:"Potential authorial work. Original dialogue and computer code can qualify as literary works. Check any third-party code licence separately.",
        recording:"Check separate film or recording category and requirements. Do not apply the authorial originality test to the recording itself."
      };
      return [
        ["Route",routes[v.work]||"Potential authorial work; check originality, qualification and applicable material-form requirements."],
        ["Authorship and originality",!authorial?"Apply the appropriate category-specific rules.":v.human==="no"||v.original==="no"?"Authorial work requirements not established.":v.human==="yes"&&v.original==="yes"?"Human authorship and originality indicated; check other requirements.":"Verify human authorship and original intellectual effort."],
        ["Caution",authorial&&v.form==="no"?"Material form not established where required.":"Confidential information may separately be protected in confidence; copyright protects qualifying expression."]
      ];
    },"SILE Copyright Part 1 slides 3–13 and Part 2 slide 22; Copyright Act ss 13, 186–187."),
    ipAbsolute:ipChecklist("Trade mark — absolute grounds",/absolute grounds|descriptive|distinctive character|acquired distinctiveness|capable of distinguishing|customary|excluded shape/i,
      "Consider what the whole sign tells customers about these goods or services. Test any distinctiveness acquired by the application date.",[
      ipChoice("ground","What do the facts suggest about the sign?",[["definition","The sign fails the basic statutory definition, e.g. incapable of distinguishing at all"],["distinctive","Customers see no indication of a particular trader"],["descriptive","The sign consists exclusively of words or indications describing a characteristic"],["customary","The sign consists exclusively of words or indications customary in the trade"],["shape","The sign consists exclusively of an excluded shape"],["other","Other absolute ground or unclear"]]),
      {...ipChoice("acquired","What does the evidence of use before application show?",[["unknown","Not stated or still unclear"],["yes","Consumers recognise the sign itself as identifying one trader"],["sales","Sales and advertising are shown, but consumer recognition is unclear"],["no","No acquired distinctiveness shown"]]),when:v=>["distinctive","descriptive","customary"].includes(v.ground)}
    ],v=>{
      const grounds={
        distinctive:"Section 7(1)(b): potential refusal if the whole sign is devoid of distinctive character for the goods or services.",
        descriptive:"Section 7(1)(c): potential refusal if the whole sign consists exclusively of indications that may describe a characteristic. The same facts can also support s 7(1)(b).",
        customary:"Section 7(1)(d): potential refusal where the sign consists exclusively of customary signs or indications.",
        definition:"Section 7(1)(a): refusal if the sign fails the trade mark definition; s 7(2) does not cure this ground.",
        shape:"Section 7(3): excluded shapes cannot be saved by s 7(2)."
      };
      const eligible=["distinctive","descriptive","customary"].includes(v.ground);
      const evidence={
        yes:"Section 7(2): if acquired distinctive character before application is established, this ground cannot justify refusal. Check other grounds.",
        sales:"Sales and advertising may help, but do not alone establish that consumers recognised the sign as identifying the trader before application.",
        no:"Acquired distinctiveness exception not established.",
      };
      const screen = grounds[v.ground] || "Identify the precise ground and applicable rule.";
      return [
        ["Screen",screen],
        ["Evidence of use",eligible?(evidence[v.acquired]||"Check evidence of acquired distinctive character before application."):"The s 7(2) exception applies only to s 7(1)(b), (c) and (d)."],
        ["Trap","Assess the whole sign. One descriptive word does not settle the result. A sign may be capable of distinguishing while initially having no distinctive character."]
      ];
    },"Trade Marks Act 1998 ss 2 and 7(1)–(3); SILE Trade Marks lecture slides 15–20."),
    ipRemedies:ipChecklist("IP remedies — election",/statutory damages|additional damages|account of profits|remedies|delivery up|counterfeit|double recovery/i,"Choose remedies for the same infringement. Separate distinct infringements before applying the election rule.",[ipChoice("right","IP right",[["copyright","Copyright"],["mark","Trade mark"],["patent","Patent"]]),ipYN("ordinary","Ordinary damages sought?"),ipYN("statutory","Statutory damages sought?"),ipYN("profits","Account of profits also sought?"),{...ipYN("additional","Additional damages sought?"),when:v=>v.right==="copyright"},{...ipYN("counterfeit","Infringement involves a counterfeit trade mark?"),when:v=>v.right==="mark"&&v.statutory==="yes"},{...ipYN("overlap","Have the profits already been counted in computing damages?"),when:v=>v.right!=="patent"&&(v.ordinary==="yes"||v.right==="copyright"&&v.additional==="yes")&&v.profits==="yes"}],v=>{
      const d=v.ordinary==="yes",s=v.statutory==="yes",p=v.profits==="yes",a=v.right==="copyright"&&v.additional==="yes";
      let election="No incompatible combination identified on the selected facts; establish entitlement and applicable conditions.";
      if(v.right==="patent"){election=s?"Statutory damages are not a patent remedy under the course framework.":d&&p?"Not permitted for the same infringement under PA s 67(2). Separate and distinct infringements may support different elections.":election;}
      else if(s&&(d||p||a))election="Not permitted: statutory damages are an alternative to damages (including copyright additional damages) and account of profits.";
      else if(s&&v.right==="mark")election=v.counterfeit==="yes"?"Potentially available under TMA s 31(5), subject to statutory conditions.":v.counterfeit==="no"?"Not available under TMA s 31(5) without counterfeit trade mark infringement.":"Establish whether infringement involves a counterfeit trade mark.";
      else if((d||a)&&p)election=v.overlap==="yes"?"Only profits not already counted in damages may be awarded; exclude overlapping profits.":v.overlap==="no"?"Potentially permitted to the extent profits were not counted in computing damages.":"Limited exception: establish which profits have not been counted in computing damages.";
      else if(a)election="Additional copyright damages may be awarded under s 307 after considering flagrancy, benefit to the defendant and other relevant matters. They are part of the damages remedy.";
      return [["Election",election],["Other remedies","Injunction and delivery up have separate statutory conditions."],["Exam trap","Avoid double recovery. Distinguish separate infringements from multiple remedies for the same infringement."],["Authority",v.right==="copyright"?"CA ss 305(1)–(3), 307–308.":v.right==="mark"?"TMA s 31(2)–(5).":"PA s 67(2)."]];
    },"SILE Remedies lecture 02:37–04:23; Copyright Act ss 305, 307–308; Trade Marks Act s 31; Patents Act s 67(2).")
  });
  Object.assign(topics,{
    ipProtection:ipChecklist("Which IP protection applies? — registrability",/registrab|overlap|trade secret|movie script|copyright notice|geographical indication|plant variety|ip protection/i,"One asset can attract multiple forms of protection. Identify the asset and the right separately.",[ipChoice("asset","Asset or right in the question",[["invention","Technical invention"],["brand","Brand or logo"],["design","Product appearance"],["expression","Original script, code or artwork"],["secret","Secret formula, data or know-how"],["plant","Plant variety"],["gi","Geographical indication"]])],v=>[["Potential protection",({invention:"Patent: application and grant required; assess patentability. Confidentiality before disclosure may also matter.",brand:"Registered trade mark: registration required; original artwork may separately attract copyright.",design:"Registered design: registration required; check eligibility and overlap rules.",expression:"Copyright generally automatic when statutory conditions are met; no copyright notice or registration required.",secret:"Confidentiality: no registration; establish secrecy and obligation of confidence.",plant:"Plant variety protection: separate registration regime.",gi:"Geographical indication: check statutory protection and registration regime."})[v.asset]],["Trap","Registration, subsistence and infringement are separate questions; international protection does not mean every right is automatically enforceable everywhere."]],"IP CS1 slides 7 and 15; applicable Singapore IP statutes."),
    ipCopyrightTerm:ipChecklist("Copyright duration — ordinary authorial work",/copyright duration|copyright term|life plus 70|year of death|sculpture/i,"Use this only when the ordinary identified-author life-plus-70 rule applies.",[{name:"death",label:"Year of author's death (YYYY)",type:"text",example:"2020"}],v=>{const raw=String(v.death||"");const y=Number(raw);if(!/^\d{4}$/.test(raw)||y<1||y>9928)throw Error("Enter a valid four-digit year.");return [["Ordinary end of protection","31 December "+(y+70)],["Public domain from","1 January "+(y+71)],["Scope","Check special categories, joint authors, anonymous works, publication and transitional rules before using this calculation."]];},"Copyright Act 2021; ordinary duration of qualifying authorial works."),
    ipSafeguards:ipChecklist("Confidential information — practical safeguards",/confidentiality safeguard|non.disclosure|nda|access control|protect confidential|trade secret/i,"Protect confidentiality through reasonable contractual and operational measures.",[ipYN("access","Access limited to those who need it?"),ipYN("contract","Confidentiality obligations communicated or agreed?"),ipYN("control","Physical and digital controls in place?")],v=>[["Measures to review",["access","contract","control"].filter(k=>v[k]!=="yes").map(k=>({access:"Restrict access and sharing.",contract:"Use appropriate confidentiality terms and communicate restrictions.",control:"Use secure storage, access logs and return/deletion procedures."})[k]).join(" ")||"All three practical categories indicated."],["Legal distinction","An NDA is useful evidence but not invariably necessary for an obligation of confidence; safeguards do not by themselves establish liability."]],"IP course confidentiality safeguards; equitable breach of confidence.")
  });
  Object.assign(topics,{
    ipNoveltyFacts:ipChecklist("Patent novelty — public disclosure and mosaicking",/novelty|remote island|public access|prior art|mosaick|cross.reference|disclosure|anticipation|published|confidential disclosure/i,"Choose the actual disclosure facts rather than deciding novelty yourself. The test concerns opportunity of public access, not proof anyone read the disclosure.",[
      ipChoice("access","How was the information disclosed?",[["public","Available to public without confidentiality restriction"],["private","Only under obligation of confidentiality"],["breach","Disclosure in breach of confidence"],["unknown","Accessibility not established"]]),
      ipChoice("timing","When was disclosure made?",[["before","Before relevant priority date"],["after","On or after relevant priority date"],["unknown","Not stated"]]),
      ipChoice("content","What do the earlier materials disclose?",[["all","All essential features in one enabling disclosure"],["some","Only some essential features"],["many","Features across separate unrelated documents"],["cross","Earlier documents expressly refer to each other"],["unknown","Not stated"]]),
      {...ipChoice("exception","Who disclosed it and when was the patent application filed?",[["unknown","Not stated or unsure"],["inventor","Inventor or derived source — potentially within 12 months before filing"],["other","Independent disclosure or outside the 12-month window"]]),example:"unknown",when:v=>v.access==="public"&&v.timing==="before"}],v=>{
        let result="Establish relevant facts first.";
        if(v.timing==="after")result="Not ordinary earlier public disclosure; separately check earlier-filed patent applications under s 14(3).";
        else if(v.timing==="before"){
          if(v.access==="private")result="Confidential disclosure is not ordinarily public prior art.";
          else if(v.access==="breach")result="Check the qualifying statutory exception and applicable 12-month period under s 14(4); do not assume every disclosure is excused.";
          else if(v.access==="public")result=v.content==="all"?"Novelty potentially defeated by single enabling earlier disclosure.":v.content==="some"?"Anticipation not established by this disclosure alone.":v.content==="many"?"Do not mosaic unrelated documents for novelty; combining may be relevant to inventive step.":v.content==="cross"?"The express cross-reference exception is limited to the specific parts referred to. Check whether those parts with the original disclosure enable all essential features.":"Establish the content and enablement of disclosure.";
        }
        if(v.access==="public"&&v.timing==="before"&&v.content==="all"&&v.exception==="inventor")result="Potential s 14(4)(e) exception for a disclosure by the inventor or a derived source. Check the 12-month filing window, limitations in ss 14(6)–(7) and evidence under s 14(8) before treating the disclosure as prior art.";
        return [["Novelty assessment",result],["Public access","Opportunity of access can suffice even without proof anyone actually accessed the information. A remote location alone is not decisive."],["Exam trap","Novelty: single enabling disclosure, subject to limited cross-reference qualification. Inventive step: combining references may be permissible where justified."],["Limits","For inventor disclosure, check the s 14(4)(e) window measured back from filing. Earlier-filed applications may separately count under s 14(3)."]];
      },"Patents Act ss 14–15; Pat1 transcript; IP-CMP10; course IP-J26-04, IP-J26-07."),
    ipMedicalPatent:ipChecklist("Patent eligibility — medical method or product",/medical method|surgery|therapy|diagnosis|animal body|human body|substance|composition|industrial application/i,"Distinguish the method performed on a body from products used for the method.",[ipChoice("kind","What is claimed?",[["surgery","Surgical treatment method on human or animal body"],["therapy","Therapeutic method on human or animal body"],["diagnosis","Diagnostic method practised on human or animal body"],["product","Substance or composition for use in a medical method"],["other","Other invention or product"],["unknown","Claim or location not clear"]])],v=>[["Industrial application screen",["surgery","therapy","diagnosis"].includes(v.kind)?"Excluded under s 16(2): treated as not capable of industrial application.":v.kind==="product"?"Section 16(3) product carve-out: not excluded merely because used in a medical method.":v.kind==="unknown"?"Establish the exact claim and whether the method is practised on the body.":"The stated medical-method exclusion does not automatically apply."],["Remaining requirements","Novelty, inventive step, industrial application and other statutory requirements must still be assessed."],["Exam trap","A medical product is not automatically unpatentable just because a treatment method is excluded."]],"Patents Act s 16(2)–(3); Pat2 slides p3–5; IP-CMP9."),
    ipInventiveFacts:ipChecklist("Inventive step — skilled person and obviousness",/skilled person|skilled in the art|expert|windsurfing|obviousness|inventive step|long.felt want|mosaick/i,"The person skilled in the art is a notional construct, not the expert witness. Apply the course inventive-step framework.",[ipChoice("issue","What does the question test?",[["person","Who is the person skilled in the art?"],["combine","Can prior art be combined?"],["obvious","Whether differences are obvious"],["indicators","Long-felt want or other indicators"],["sufficiency","Who must be able to perform the invention?"]])],v=>[["Applicable rule",({person:"Notional reasonably intelligent but unimaginative skilled person with common general knowledge; distinct from a real expert witness.",combine:"For inventive step, combination of prior art may be appropriate if justified; novelty ordinarily requires a single enabling disclosure.",obvious:"Apply Windsurfing: identify inventive concept, skilled person and common general knowledge, differences from prior art, and whether those differences would be obvious without hindsight.",indicators:"Long-felt want may support non-obviousness but is not conclusive.",sufficiency:"Specification must disclose the invention clearly and completely enough for a person skilled in the art to perform it (s 25(4))."})[v.issue]],["Trap","Do not substitute the general public, an inventive genius or the expert witness for the notional skilled person."]],"Patents Act ss 13, 15, 25(4); Pat1 transcript; IP-CMP10–11."),
    ipAssignment:ipChecklist("Trade mark assignment — signature and recordal",/assignor|assignee|recordal|personal property|real property|conflicting interest|unrecorded assignment|s38|s39/i,"Separate validity of assignment from consequences of failing to apply for recordal.",[ipChoice("writing","Assignment documentation",[["assignor","Written and signed by or on behalf of assignor"],["assignee","Only assignee signed"],["oral","Oral / not in writing"],["unknown","Not stated"]]),ipChoice("record","Application to record transaction",[["yes","Applied for"],["no","Not yet applied for"],["unknown","Not stated"]]),ipChoice("issue","Issue asked",[["valid","Validity and property classification"],["conflict","Conflicting interest acquired in ignorance"],["relief","Infringement after transaction before recordal application"]])],v=>[["Assignment form",v.writing==="assignor"?"Formal requirement under s 38(3) indicated; assignment may be total or partial.":v.writing==="unknown"?"Check written assignment and assignor signature.":"Formal requirement not established; assignee signature alone is insufficient."],["Specific issue",v.issue==="valid"?"Registered trade mark is personal property (s 36), not real property.":v.issue==="conflict"?(v.record==="no"?"Under s 39(3), ineffective against person acquiring conflicting interest in ignorance before recordal application.":"Check chronology and knowledge at acquisition."):"Under s 39(4), new proprietor cannot recover damages, account of profits or statutory damages for infringement after transaction and before recordal application. Check s 39(5) and applicable facts."],["Trap","Assignment validity and recordal consequences are distinct. Do not confuse assignor with assignee."]],"Trade Marks Act ss 36, 38(3), 39(3)–(5); TM slides p53–54; IP-R22–23.")
  });
  Object.assign(topics,{
    ipNice:ipChecklist("Nice classification — goods and services",/nice classification|international classification|same class|different class|class number|classification of goods/i,"Classification organises registrations; class number alone does not decide similarity of goods or services.",[ipChoice("issue","What does the question ask?",[["same","Goods or services in the same class"],["different","Goods or services in different classes"],["scope","Scope of the registration"]])],v=>[["Rule",v.issue==="same"?"Same class does not automatically mean similar goods or services.":v.issue==="different"?"Different classes do not automatically mean dissimilar goods or services.":"Read the actual specification of registered goods and services, not just class numbers."],["Next step","Assess actual goods/services and the applicable legal test; classification is not determinative."]],"Trade Marks Act s 6; Nice classification framework; course IP-J26-15.")
  });
  Object.assign(topics,{ipPatentValidity:ipChecklist("Patent validity — defence and counterclaim",/patent validity|patent revocation|counterclaim|non.patentability/i,"Distinguish a challenge to validity from a denial of infringement.",[ipYN("pending","Infringement suit concerning this patent pending?"),ipChoice("ground","Challenge", [["patentability","Invention not patentable"],["other","Other statutory validity ground"],["unknown","Not established"]])],v=>[["Route",v.pending==="yes"?"Validity may be challenged in defence and revocation sought by counterclaim; check applicable grounds. Registrar proceedings concerning the same patent require leave while relevant court proceedings are pending.":"Check appropriate court or Registrar route and standing."],["Ground",v.ground==="patentability"?"Non-patentability is a revocation ground.":"Identify the applicable statutory ground."],["Effect","Successful full revocation removes the basis for the infringement claim; revocation takes effect from grant."]],"SILE Remedies and Patent Part 2 lectures; Patents Act ss 80, 82.")});
  function questionTools(question){
    const ipMap={
      "IP-D25-01":["ipProtection"],"IP-S25J-01":["ipProtection"],"IP-J26-17":["ipProtection","ipMedicalPatent"],"IP-J26-02":["ipCopyrightSubject"],"IP-D25-14":["ipSafeguards"],"IP-D25-18":["ipAssignment"],
      "IP-D25-03":["ipStaywell"],"IP-SQ26-06":["ipStaywell"],"IP-J26-15":["ipNice"],"IP-D25-16":["ipSWOT"],"IP-SQ26-05":["ipSWOT"],"IP-SQ26-09":["ipSWOT"],"IP-J26-16":["ipSWOT"],"IP-D25-17":["ipCommercial"],"IP-J26-08":["ipCommercial"],"IP-J26-11":["ipCommercial"],"IP-D25-09":["ipCopyrightSubject"],"IP-D25-10":["ipCopyrightSubject","ipCopyrightTerm"],"IP-SQ26-04":["ipCopyrightSubject"],"IP-J26-01":["ipCopyrightSubject","ipConfidence","ipAbsolute"],"IP-SQ26-01":["ipAbsolute"],"IP-J26-03":["ipAbsolute"],"IP-D25-12":["ipRemedies"],
      "IP-D25-02":["ipMarkRoute"],"IP-SQ26-07":["ipMarkRoute","ipRemedies"],
      "P2-IP-01":["ipMarkRoute"],"P2-IP-901":["ipMarkRoute"],"P2-IP-902":["ipMarkRoute"],"P2-IP-903":["ipMarkRoute"],"P2-IP-904":["ipMarkRoute"],"P2-IP-905":["ipMarkRoute"],
      "IP-D25-04":["markDates"],"IP-J26-05":["markNonUseOnly","markTermOnly","ipMarkProceeding"],"IP-D25-05":["ipMarkProceeding"],"IP-SQ26-02":["ipMarkProceeding"],"IP-S25J-02":["ipMarkProceeding"],"IP-J26-06":["ipMarkProceeding","ipAbsolute"],
      "IP-D25-06":["ipMedicalPatent","ipInventiveFacts","ipPatentability"],"IP-D25-07":["ipInventiveFacts"],"IP-SQ26-03":["ipNoveltyFacts"],"IP-J26-04":["ipNoveltyFacts"],"IP-J26-07":["ipNoveltyFacts","ipInventiveFacts"],"IP-J26-12":["ipMedicalPatent","ipPatentability"],"P2-IP-02":["ipNoveltyFacts"],
      "IP-D25-08":["ipPatentValidity","ipPatentClaim"],"IP-J26-13":["ipPatentClaim"],
      "IP-SQ26-10":["ipCopyrightOwner"],"IP-J26-09":["ipCopyrightOwner"],
      "IP-D25-11":["ipCopyrightActs"],"IP-D25-13":["ipCopyrightActs"],"IP-J26-14":["ipFairUse"],"P2-IP-03":["ipFairUse"],
      "IP-D25-15":["ipConfidence"],"IP-SQ26-08":["ipConfidence"],"IP-J26-10":["ipConfidence"],"IP-J26-18":["ipConfidence"]
    };
    if(String(question?.topic||"").startsWith("IP-")){
      const fallback={"IP-T01":["ipProtection"],"IP-T02":["ipAbsolute"],"IP-T03":["ipMarkRoute","ipStaywell","ipNice"],"IP-T04":["ipMarkProceeding","markDates"],"IP-T05":["ipAssignment"],"IP-T06":["ipNoveltyFacts","ipMedicalPatent","ipInventiveFacts"],"IP-T07":["ipPatentClaim"],"IP-T08":["ipCopyrightSubject","ipCopyrightOwner"],"IP-T09":["ipCopyrightActs","ipFairUse"],"IP-T10":["ipRemedies"],"IP-T11":["ipConfidence","ipSafeguards"],"IP-T12":["ipSWOT"],"IP-T13":["ipCommercial"]};
      const ids=ipMap[question.id]||fallback[question.topic]||[];
      return ids.filter(id=>new Map(entries()).has(id));
    }
    const original=String(question?.id||"").match(/^P1-(BF|CG|ICR|ADM)-9(\d\d)$/);
    const numbered=original?Number(original[2]):null;
    const exact=Object.entries(examTools).filter(([,tool])=>numbered&&tool.questions.includes(numbered)).map(([id])=>id);
    return exact.length?exact:Object.entries(examTools).filter(([,tool])=>tool.topics.includes(question?.topic)&&tool.match.test(question?.stem||"")).map(([id])=>id);
  }
  function questionActions(question){
    const available=new Map(entries());
    return questionTools(question).filter(id=>available.has(id)).map(id=>'<button type="button" class="secondaryButton" data-question-tool="'+esc(id)+'">Open tool · '+esc(available.get(id).title)+'</button>').join("");
  }

  function relatedQuestions(topic){
    if(!topic.topics||typeof DATA==="undefined"||!DATA)return "";
    const links=DATA.subjects.flatMap(subject=>subject.questions||[]).filter(question=>topic.topics.includes(question.topic)&&
      String(question.category).toUpperCase()==="PAST"&&String(question.answer_status).toUpperCase()!=="EXCLUDED").slice(0,6);
    return links.length?'<details class="readSection"><summary>Related past-year questions</summary><div class="dataActions">'+links.map(q=>
      '<button type="button" class="secondaryButton" data-tool-past="'+esc(q.id)+'">'+esc(q.id)+'</button>').join("")+'</div></details>':"";
  }

  const insolvencyGroups = [
    ["Scheme votes and protection","Creditors are voting on a repayment deal, some abstain, a class objects, or you need the filing or approval dates.",
     ["schemeClasses","cram","schemeStages","lodgment","moratorium"]],
    ["Statutory demands and winding up","A creditor served a demand, the company cannot pay, or you need to know if court permission is required.",
     ["demand","crossclaim","cashflow","windingStages"]],
    ["Judicial management","Check whether the company qualifies and whether a pending or entered process restricts an act.",["judicialEligibility","judicialStay"]],
    ["Recoveries and creditor payouts","Check an older transaction, work out who gets paid from the assets, or net debts owed both ways.",
     ["lookback","waterfall","setoff"]],
    ["Personal bankruptcy","Check the individual’s Singapore connection, restrictions or potential eligibility for a repayment plan.",
     ["bankruptcyJurisdiction","bankruptRestrictions","drs"]],
    ["Foreign companies and proceedings","A company is based abroad or a foreign insolvency order needs recognition or relief.",
     ["recognition","connection"]]
  ];
  const catalogGroups = {
    BF:["Banking & Fundraising",[
      ["Borrowing and loan costs","A borrower draws money and you need the interest or total cash cost.",["loanCost"]],
      ["Facility mechanics and lender remedies","Identify facility clauses, borrowing capacity, security and default remedies.",["facility","clauseFinder","negativePledge","defaultRemedies","chargePool"]],
      ["Share issues and dilution","New shares are offered to existing holders and you need the effect on price or ownership.",["rightsPrice"]]
    ]],
    CG:["Corporate Governance",[
      ["Related-party transactions","A company deals with an interested person and you need to check announcement or approval thresholds.",["iptThresholds"]],
      ["Board and committee composition","Check the chair, independent and non-executive counts and the committee’s own rules.",["boardCount","committees"]],
      ["Governance obligations","Identify the applicable requirement and whether a variation needs disclosure.",["governanceCompliance","disclosure703"]]
    ]],
    ICR:["Insolvency & Corporate Restructuring",insolvencyGroups],
    ADM:["Admiralty",[
      ["Identify the shipping claim","A ship, cargo or service is involved and you need the right HCAJA claim category.",["claimCategory"]],
      ["Can the ship be arrested?","You need to check the vessel, the liable person and their connection at the relevant dates.",["arrestTutor"]],
      ["Who gets the ship sale money?","The vessel has been sold and creditors are competing for what is available.",["priorityTutor","admiraltyPriority"]]
    ]],
    IP:["Intellectual Property",[
      ["Trade mark dates","Find the renewal date or check the period that matters for non-use.",["markDates","markTermOnly","markNonUseOnly"]],
      ["Patent dates","Find the ordinary expiry date and distinguish filing from priority.",["patentDates","patentClaimsDeadline","patentPriorityDeadline"]],["Trade mark infringement","Compare signs, goods and confusion.",["ipMarkRoute"]],["Trade mark proceedings","Distinguish opposition, invalidity and revocation.",["ipMarkProceeding"]],["Patent legal tests","Check patentability and infringement elements.",["ipNoveltyFacts","ipMedicalPatent","ipInventiveFacts","ipPatentability","ipPatentClaim"]],["Copyright legal tests","Check ownership, exclusive rights and fair use.",["ipCopyrightOwner","ipCopyrightActs","ipFairUse"]],["Confidentiality","Distinguish wrongful gain and wrongful loss.",["ipConfidence"]],["Similarity and registration","Check Staywell and absolute grounds.",["ipStaywell","ipAbsolute","ipNice"]],["Copyright protection and remedies","Identify protected subject matter and remedy election.",["ipCopyrightSubject","ipRemedies"]],["IP business strategy","Classify SWOT factors and commercialisation routes.",["ipSWOT","ipCommercial","ipAssignment"]],["Which IP right applies?","Identify protection and registration requirements.",["ipProtection"]],["Copyright duration","Calculate the ordinary identified-author term.",["ipCopyrightTerm"]],["Protect confidential information","Check practical safeguards.",["ipSafeguards"]]
    ]],
    MA:["Mergers & Acquisitions",[
      ["Deal price and completion","Work out what is being bought, the price adjustment, any leakage or ordinary share duty.",["structure","price","locked","shares"]],
      ["Buyer claims after completion","Check a warranty or indemnity and how the minimum claim, basket or cap affects recovery.",["claims","basket"]],
      ["Shareholder rights, voting and dilution","Work out who can buy or sell, what votes count, and what happens when shares are issued or transferred.",["preemption","tag","shareholderVote","board","dilution","amendment","accession"]],
      ["Deadlock and ways to exit","Use the agreed exit route when owners cannot agree or a buy/sell right is triggered.",["deadlock","roulette","shootout","option"]],
      ["Public takeover thresholds and price","Check whether an offer is triggered, what price applies or what acceptance condition is met.",["mgo","creep","concert","offerPrice","acceptance","conditions"]],
      ["Public takeover dates","Find the posting window, closing dates or consequences of keeping an offer open.",["takeover","extension"]]
    ]],
    COMP:["Competition Law",[
      ["Merger market shares","You have sales or market shares and need to measure how concentrated the market becomes.",["mergerShares"]],
      ["Merger harm","The facts describe rivals, suppliers or customers and you need to identify which competitive concern to test.",["mergerTheory"]]
    ]],
    TAX:["Taxation",[
      ["GST charged and payable","Work out the GST in a sale price and the balance after input tax.",["gstNet"]],
      ["Company income tax","Work out the partial exemption and tax before rebates and credits.",["corporatePte","shareholdingCarryForward"]]
    ]]
  };

  const useHints = {
    loanCost:["Amount drawn, interest rate, number of days, day-count basis and charges","Interest and total cash paid"],
    rightsPrice:["Existing and new share counts, market and subscription prices, and shares held","Theoretical ex-rights price and illustrated ownership dilution"],
    iptThresholds:["Latest audited group NTA, current value and amounts to aggregate","Percentages to compare with announcement and approval thresholds"],
    boardCount:["Total seats, independent and non-executive counts and chair status","Which board composition tests the numbers satisfy"],
    claimCategory:["The fact pattern that describes the shipping claim","Likely HCAJA claim category and the next jurisdiction check"],
    arrestTutor:["Claim, liable person, vessel and ownership or charter facts","Whether the illustrated offending-ship or sister-ship route is supported"],
    priorityTutor:["Sale proceeds, qualifying costs and claims by rank","Payout by rank and any shortfall"],
    markDates:["Filing date, date registration completed and relevant use facts","Renewal and initial non-use dates to check"],
    patentDates:["Filing date and any earlier priority date","Ordinary expiry date and the date used to calculate it"],
    mergerShares:["Market shares of the merging firms and the other firms","Combined market share and change in concentration"],
    mergerTheory:["Relationship between the firms, closeness of rivalry and other market facts","Theories of harm to examine and what to check next"],
    gstNet:["Sale price, whether it includes GST and allowable input tax","GST on the sale, price before or after GST, and net GST"],
    corporatePte:["Normal chargeable income before partial exemption","Exempt amounts, remaining income and illustrative company tax"],
    structure:["Whether the transaction buys shares or assets","Which liabilities, contracts and approvals to check"],
    price:["Enterprise value, actual cash, debt and working capital, target and provisional price","Final price, adjustment and who pays whom"],
    locked:["Payments to seller group and amounts permitted under the contract","Potential non-permitted leakage"],
    shares:["Purchase price, share value, signing location and date","Ordinary share duty and stamping deadline"],
    claims:["Type of contractual claim and how the matter was disclosed","Which contractual clause, claim conditions and limits to check"],
    basket:["Claim amounts, minimum per claim, basket and remaining cap","Qualifying claims and illustrated recoverable amount"],
    preemption:["Which right the agreement gives and whether there is a third-party offer","Which offer sequence to check"],
    tag:["Tag or drag right, trigger and notice facts","Who may join or can be required to sell"],
    shareholderVote:["Votes for and against and any reserved-matter condition","Voting percentage and additional consent check"],
    board:["Directors voting, applicable majority and any separate veto","Board vote result and separate veto check"],
    dilution:["Shares held, total shares, new shares and participation","Ownership percentage before and after the issue"],
    amendment:["Document being changed, votes or consent and any special requirements","Approval route and whether the illustrated threshold is met"],
    accession:["Whether the incoming holder signed and which parties are bound","Whether the incoming holder is bound under the agreement"],
    deadlock:["Contract trigger, escalation and waiting-period facts","Next step to check under the deadlock clause"],
    roulette:["Recipient’s buy or sell choice, share counts and price","Who buys, who sells and the consideration"],
    shootout:["Both bids per share and the applicable share count","Illustrated winning bid, buyer and consideration"],
    option:["Put or call right plus trigger and exercise facts","Who can require whom to buy or sell"],
    mgo:["Combined voting rights before and after the acquisition","Whether the illustrated mandatory-offer thresholds are crossed"],
    creep:["Starting combined holding and acquisitions in the six-month window","Cumulative acquisitions and the threshold check"],
    concert:["Voting holdings of the parties acting together","Combined holding for the offer threshold check"],
    offerPrice:["Offer type and qualifying prices in the relevant period","Illustrated minimum offer price"],
    acceptance:["Voting-share denominator, holdings or purchases, acceptances and threshold","Whether the acceptance threshold is reached"],
    conditions:["Offer type and proposed condition","Whether to check a restriction on that condition"],
    takeover:["Announcement date and actual posting date","Posting window, circular deadline, earliest close and Day 60 cutoff"],
    extension:["Original closing date, acceptances and notice facts","Whether the illustrated extension rules apply and which dates to check"],
    schemeTutor:["Yes and no voter counts and admitted debt values","Whether one class passes the ordinary number and value tests"],
    demandTutor:["Company debt, service date and subsequent facts","Debt threshold and three-week date for a company demand"],
    schemeVote:["Voting totals, votes in favour and any court headcount waiver","One class’s voting percentages and result"],
    schemeAbstain:["Yes, no and abstention counts and admitted debts","Which votes count and whether the class passes"],
    schemeClasses:["Voting figures for each class and any waiver","Which classes meet the two voting tests"],
    cram:["Voting figures for supporting and dissenting classes","Whether the preliminary cross-class voting conditions are met"],
    schemeStages:["Voting percentages, court sanction and lodgment","Which stage is complete and what still needs to happen"],
    lodgment:["Vote, sanction and lodgment dates","When the sanctioned scheme takes effect"],
    moratorium:["Application date, prior protection and court decision","Whether the automatic protection is illustrated and when it ends"],
    demand:["Company or individual, debt, service and check dates","Applicable debt threshold and three-week point"],
    crossclaim:["Petition debt and genuine cross-claim amounts","How the amounts compare and what still needs checking"],
    cashflow:["Cash, realistically collectible receipts and debts falling due","Whether the entered cash covers the payments due"],
    windingStages:["Current winding-up stage and any court restraint","Whether to check permission or a restraint on proceedings"],
    lookback:["Relevant date, transaction type and transaction date","Whether the date falls within the illustrated look-back period"],
    bankruptcyJurisdiction:["Domicile, property, residence and business facts","Whether a listed Singapore connection is present"],
    bankruptRestrictions:["Proposed activity and whether permission was obtained","Which bankruptcy restriction to check"],
    drs:["Qualifying debts, income and the other eligibility facts","Whether the case is a potential Debt Repayment Scheme candidate"],
    recognition:["Foreign proceeding, centre of main interests and local establishment","How to classify the proceeding and which relief to check"],
    connection:["Business, assets, governing law and other Singapore links","Which factors support a substantial connection"],
    waterfall:["Available assets and claims for each priority group","How much each group receives and the remaining shortfall"],
    setoff:["Two amounts owed and the facts establishing mutuality","The net amount owed after any qualifying set-off"],
    admiralty:["Claim type, liable person, vessel and ownership or charter facts","Which ship-arrest route may apply"],
    admiraltyPriority:["Ship sale proceeds, costs and competing claims","Who is paid first and how much each claim recovers"]
  };

  function buttons(ids) {
    const tools=new Map(entries());
    return ids.map(id => {
      const topic=tools.get(id);
      if(!topic)return "";
      const type=topic.fields?.some(f=>f.type!=="select")?"Calculator":topic.render?"Interactive guide":"Guided checklist";
      const [inputs,result]=useHints[id.replace(/^existing-/,"")]||[
        topic.fields?.slice(0,3).map(f=>f.label).join(" · "),
        topic.fields?.some(f=>f.type!=="select")?"Result and calculation steps":"The next legal checks for the facts you select"
      ];
      return '<button type="button" class="toolLaunch toolFinderCard" data-simulation-topic="'+id+'"><span class="rowType">'+esc(type)+'</span><strong>'+
        esc(topic.title)+'</strong><small>'+esc(topic.plain)+'</small>'+
        (topic.keywords?'<small class="toolKeywords">'+esc(topic.keywords)+(topic.questions?.length?" · "+topic.questions.map(n=>"Q"+n).join(" · "):"")+'</small>':"")+
        (inputs?'<small><b>Enter</b> '+esc(inputs)+'</small>':"")+
        (result?'<small><b>Gives you</b> '+esc(result)+'</small>':"")+'</button>';
    }).join("");
  }

  function catalog(code) {
    const known=new Set(entries().map(([id])=>id));
    const category=([title,description,ids])=>{
      const cards=ids.map(id=>known.has(id)?id:"existing-"+id).filter(id=>known.has(id));
      return cards.length?'<details class="readSection" data-tool-category><summary>'+esc(title)+' ('+cards.length+')<span class="toolCategoryHint">'+esc(description)+'</span></summary>'+
        '<div class="toolLaunchGrid">'+buttons(cards)+'</div></details>':"";
    };
    const subjectGroups=key=>catalogGroups[key][1].map(category).join("");
    const paper=keys=>keys.map(key=>'<details class="readSection"><summary>'+esc(catalogGroups[key][0])+'</summary>'+subjectGroups(key)+'</details>').join("");
    return '<div class="simulationCatalog">'+(Object.hasOwn(catalogGroups,code)?subjectGroups(code):
      '<h2 class="sectionTitle">Paper 2</h2>'+paper(["IP","MA","COMP","TAX"]))+'</div>';
  }

  function fieldHTML(f) {
    const label = '<span>'+esc(f.label)+'</span>';
    const name = ' name="'+f.name+'"';
    if(f.type==="date"){
      const days=Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join("");
      const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join("");
      return '<div class="calcField"><span>'+esc(f.label)+'</span><div data-fast-date style="display:grid;grid-template-columns:1fr 1.3fr 1.3fr;gap:8px"><select aria-label="Day" data-date-day style="min-height:48px;font-size:18px"><option value="">Day</option>'+days+'</select><select aria-label="Month" data-date-month style="min-height:48px;font-size:18px"><option value="">Month</option>'+months+'</select><input aria-label="Year" data-date-year type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" style="min-width:0;min-height:48px;font-size:18px"></div><input'+name+' type="hidden"><small data-date-error role="status"></small></div>';
    }
    if (f.type === "select") {
      return '<label class="calcField">'+label+'<select'+name+(f.optional ? '' : ' required')+'><option value="">Choose…</option>'+f.options.map(([value, title]) =>
        '<option value="'+value+'">'+esc(title)+'</option>').join("")+'</select></label>';
    }
    return '<label class="calcField">'+label+'<input'+name+(f.type === "date" ? ' type="date"' : f.type === "amount" ? ' data-calculator-number inputmode="decimal" autocomplete="off"' : ' autocomplete="off"')+
      (f.optional ? '' : ' required')+'></label>';
  }

  function formFields(fields){
    let markup="", section;
    for(const field of fields){
      if(section!==field.section){
        if(section)markup+="</fieldset>";
        section=field.section;
        if(section)markup+='<fieldset class="examFieldGroup"><legend>'+esc(section)+'</legend>';
      }
      markup+='<div class="examField" data-tool-field="'+esc(field.name)+'">'+fieldHTML(field)+'</div>';
    }
    return markup+(section?"</fieldset>":"");
  }

  function diagramHTML(boards){
    return boards.map((b,i)=>{
      const title=boards.length===1?"Board diagram":"Option "+String.fromCharCode(65+i)+" board";
      const types=[["ed",b.ed,"ED"],["nined",b.nonind,"NINED"],["ined",b.ind,"INED"]];
      return '<div class="examBoard"><h3>'+title+'</h3><div class="examBoardBar" aria-hidden="true">'+types.map(([kind,total])=>
        total?'<span class="examBoard-'+kind+'" style="flex:'+total+'"></span>':"").join("")+
        '</div><ul class="examBoardLegend">'+types.map(([kind,total,label])=>'<li><span class="examBoard-'+kind+'" aria-hidden="true"></span>'+label+" "+total+"</li>").join("")+"</ul></div>";
    }).join("");
  }

  function tutorPractice(topic) {
    const data=topic.tutor;
    if(!data)return "";
    return '<section class="readSection"><h2>H. Try a question</h2><p>'+esc(data.question)+'</p><div class="toolLaunchGrid">'+
      data.options.map(([option],index)=>'<button type="button" class="toolLaunch" data-paper-one-option="'+index+
        '" aria-pressed="false"><strong>'+String.fromCharCode(65+index)+'. '+esc(option)+'</strong></button>').join("")+
      '</div><div id="paperOnePracticeFeedback" aria-live="polite"></div></section>'+
      '<section class="readSection"><h2>J. Remember this</h2><p>'+esc(data.memory)+'</p></section>';
  }

  function bindPractice(topic) {
    if(!topic.tutor)return;
    const { options,key }=topic.tutor;
    const buttons=[...document.querySelectorAll("[data-paper-one-option]")];
    buttons.forEach((button,index)=>{
      button.onclick=()=>{
        buttons.forEach((candidate,i)=>candidate.setAttribute("aria-pressed",String(i===index)));
        const message=index===key?"Correct.":"Review "+String.fromCharCode(65+key)+".";
        document.getElementById("paperOnePracticeFeedback").innerHTML=
          '<h3>I. '+esc(message)+'</h3><ol class="numberedList">'+options.map(([,why],i)=>
            '<li><strong>'+String.fromCharCode(65+i)+'. '+(i===key?"Correct":"Incorrect")+'</strong><p>'+esc(why)+'</p></li>').join("")+'</ol>';
      };
    });
  }

  function datasetExamples(id) {
    const examples=typeof DATA==="undefined"?null:DATA?.simulationToolExamples?.[id];
    return Array.isArray(examples)?examples.slice(0,20).filter(item=>typeof item?.label==="string"&&item.inputs&&
      typeof item.inputs==="object"&&!Array.isArray(item.inputs)):[];
  }

  function examplesSelect(id,examples){
    return examples.length?'<label class="calcField"><span>Worked example</span><select id="'+id+'"><option value="">General example</option>'+
      examples.map((item,i)=>'<option value="'+i+'">'+esc(item.label)+'</option>').join("")+'</select></label>':"";
  }

  function open(id, back, question) {
    const topic = new Map(entries()).get(id);
    if (!topic) return;
    remember(id);
    document.body.classList.remove("navOpen","focusMode");
    const authorities=window.SILELAWS?.panel(id)||"", examples=question?[]:datasetExamples(id);
    const intro='<div class="reader"><button id="simulationBack" type="button" class="backButton">← Back</button><h1 class="pageTitle">'+
      esc(topic.title)+'</h1>'+
      (topic.tutor?'<section class="readSection"><h2>A. The facts</h2><p>'+esc(topic.tutor.facts)+'</p></section>':'')+
      '<section class="readSection"><h2>'+(topic.questions?"When to use this tool":topic.tutor?"B. In plain English":"In plain English")+'</h2><p>'+esc(topic.plain)+'</p>'+
      (topic.keywords?'<p class="readerMeta">Question keywords · '+esc(topic.keywords)+'</p>'+(topic.questions?.length?'<p class="readerMeta">Simulation · '+topic.questions.map(n=>"Q"+n).join(", ")+'</p>':""):"")+'</section>'+authorities;
    if(topic.render){
      setScreen(intro+'<h2>Try it with these facts</h2>'+topic.render()+'</div>');
      document.getElementById("simulationBack").onclick=back;
      document.getElementById("simulationBack").focus();
      return;
    }
    const method=topic.tutor?'<section class="readSection"><h2>C. How to approach it</h2><ol class="numberedList">'+
      topic.tutor.method.map(step=>'<li>'+esc(step)+'</li>').join("")+'</ol></section><h2>D. Worked example</h2>':"";
    setScreen(intro+method+examplesSelect('simulationPreset',examples)+'<div class="dataActions"><button type="button" id="simulationExample" class="secondaryButton">Load worked example</button></div>'+
      '<h2>'+(topic.tutor?"E. Try it with your own facts":"Try it with your own facts")+'</h2><form id="simulationForm" class="calcForm">'+formFields(topic.fields)+
      '<div class="dataActions"><button type="submit" class="primaryButton">'+(topic.fields.every(f=>f.type==="select") ? "Check next steps" : "Calculate")+
      '</button><button type="reset" class="secondaryButton">Reset</button></div></form>'+
      '<div id="simulationOutput" aria-live="polite"></div>'+
      (topic.steps ? '<section class="readSection"><h2>Transfer steps</h2><ol class="numberedList">'+topic.steps.map(step=>'<li>'+esc(step)+'</li>').join("")+'</ol></section>' : '')+
      '<section class="readSection"><h2>'+(topic.tutor?"G. Common mistake":"Common mistake")+'</h2><p>'+esc(topic.trap)+'</p></section>'+tutorPractice(topic)+
      '<details class="readSection"><summary>Applicable legal rule and sources</summary><p>'+esc(topic.source)+'</p>'+
      (topic.questions?'<p class="readerMeta">Use the legislation, Listing Rules and assumptions specified in your examination or course materials if they differ.</p>':"")+
      (topic.links ? '<ul class="bulletList">'+topic.links.map(([name,url])=>'<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a></li>').join("")+'</ul>' : '')+'</details>'+relatedQuestions(topic)+'</div>');
    const form = document.getElementById("simulationForm");
    const output = document.getElementById("simulationOutput");
    const controls=new Map(topic.fields.map(field=>[field.name,form.elements.namedItem(field.name)]));
    const dateSync=[];
    for(const field of topic.fields.filter(f=>f.type==="date")){
      const input=controls.get(field.name), root=input.closest(".calcField"), day=root.querySelector("[data-date-day]"), month=root.querySelector("[data-date-month]"), year=root.querySelector("[data-date-year]"), error=root.querySelector("[data-date-error]");
      const fromCalendar=()=>{const [y,m,d]=input.value.split("-");year.value=y||"";month.value=m?String(Number(m)):"";day.value=d?String(Number(d)):"";error.textContent="";year.setCustomValidity("");};
      const toCalendar=()=>{const y=year.value,m=Number(month.value),d=Number(day.value);const complete=/^\d{4}$/.test(y)&&Number(y)>0&&m>0&&d>0;const iso=complete?y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0"):"";let valid=false;try{valid=!!iso&&new Date(iso+"T00:00:00Z").toISOString().slice(0,10)===iso;}catch(_){}input.value=valid?iso:"";const partial=!!(year.value||month.value||day.value);const msg=valid||(!partial&&field.optional)?"":"Enter a valid day, month and four-digit year.";year.setCustomValidity(msg);error.textContent=partial?msg:"";};
      [day,month,year].forEach(el=>el.addEventListener("input",toCalendar));
      input.addEventListener("input",fromCalendar);
      dateSync.push(fromCalendar);
    }
    function readValues(){
      const values=Object.fromEntries([...controls].map(([key,input])=>[key,input.value]));
      for(const field of topic.fields){
        if(field.type==="amount")values[field.name]=window.SILENUMBERS?.raw(values[field.name])??values[field.name];
      }
      return values;
    }
    function refreshFields(values){
      for(const field of topic.fields){
        const input=controls.get(field.name), active=!field.when||field.when(values);
        input.disabled=!active;
        const wrap=input.closest("[data-tool-field]");
        wrap.hidden=!active;
        if(field.type==="date")wrap.querySelectorAll("[data-fast-date] select,[data-fast-date] input").forEach(el=>el.disabled=!active);
      }
      form.querySelectorAll(".examFieldGroup").forEach(group=>{group.hidden=!group.querySelector("[data-tool-field]:not([hidden])");});
    }
    function showResult(scroll=false){
      const values=readValues();
      refreshFields(values);
      if(topic.fields.some(f=>f.type==="date"&&!controls.get(f.name).disabled&&!f.optional&&!values[f.name])||!form.checkValidity()){
        output.textContent="Complete the fields shown to see a result.";
        return;
      }
      try {
        const result=topic.calculate(values);
        const diagram=topic.diagram?diagramHTML(topic.diagram(values)):"";
        output.innerHTML='<section class="readSection"><h2>'+(topic.tutor?"F. ":"")+(topic.fields.every(f=>f.type==="select") ? "What to check" : "Result and working")+
          '</h2>'+diagram+'<dl>'+result.map(([label,value,status])=>'<dt><strong>'+esc(label)+'</strong></dt><dd'+
            (["pass","fail","check"].includes(status)?' class="examResult-'+status+'"':"")+'>'+esc(value)+'</dd>').join("")+'</dl></section>';
      }catch(error){output.textContent=error.message;}
      if(scroll)output.scrollIntoView({block:"nearest"});
    }
    form.onsubmit=e=>{e.preventDefault();showResult(true);};
    form.addEventListener("input",()=>{
      if(topic.questions)showResult();
      else{
        refreshFields(readValues());
        output.replaceChildren();
      }
    });
    form.addEventListener("reset",()=>queueMicrotask(()=>{
      dateSync.forEach(sync=>sync());
      refreshFields(readValues());
      output.replaceChildren();
    }));
    const exampleButton=document.getElementById("simulationExample");
    const sourceExample=question?.simulation?.calculator_example?.inputs;
    const questionValues=sourceExample&&typeof sourceExample==="object"&&!Array.isArray(sourceExample)
      ?topic.exampleInput?.(sourceExample)??sourceExample:null;
    function loadExample(values={}){
      topic.fields.forEach(field=>{
        const example=values[field.name]??field.example??"";
        const value=field.type==="select"&&typeof example==="boolean"?(example?"yes":"no"):String(example);
        controls.get(field.name).value=field.type==="amount"?(window.SILENUMBERS?.format(value)??value):value;
      });
      dateSync.forEach(sync=>sync());
      showResult();
    }
    const preset=document.getElementById("simulationPreset");
    const loadSelected=()=>loadExample(questionValues??examples[preset?.value]?.inputs??{});
    exampleButton.onclick=loadSelected;
    if(preset)preset.onchange=loadSelected;
    refreshFields(readValues());
    if(questionValues){
      exampleButton.textContent="Load question facts";
      loadExample(questionValues);
    }
    document.querySelectorAll("[data-tool-past]").forEach(button=>{
      button.onclick=()=>{
        const saved=readValues();
        const reopen=()=>{open(id,back,question);
          Object.entries(saved).forEach(([key,value])=>{
            const input=document.getElementById("simulationForm").elements.namedItem(key);
            if(input)input.value=value;
          });
          document.getElementById("simulationForm").dispatchEvent(new Event("input"));
        };
        window.SILEFIND?.lookupPastQuestion(button.dataset.toolPast,reopen);
      };
    });
    document.getElementById("simulationBack").onclick = back;
    document.getElementById("simulationBack").focus();
    bindPractice(topic);
  }

  function bind(root, back) {
    root.querySelectorAll("[data-simulation-topic]").forEach(button => {
      button.onclick = () => {
        const position = document.getElementById("screen").scrollTop;
        open(button.dataset.simulationTopic, () => back(position, button));
      };
    });
  }

  window.SILESIM = { keysFor, buttons, catalog, bind, recent, open, questionActions, datasetExamples, examplesSelect };
})();
