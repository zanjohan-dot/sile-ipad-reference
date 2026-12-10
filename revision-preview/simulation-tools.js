/* Original worked examples and public references. All calculations run on the device. */
(() => {
  "use strict";

  const day = 86_400_000;
  const dollars = new Intl.NumberFormat("en-SG", {
    style: "currency", currency: "SGD", currencyDisplay: "code"
  });
  const readableDate = new Intl.DateTimeFormat("en-SG", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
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
      // fields, calculate, trap, source and guide are defined once, in the M&A usability layer (TO slide 31).
      fields: [],
      calculate() { return []; },
      trap: "",
      source: ""
    },
    claims: {
      title: "Warranties, indemnities and disclosure",
      match: /\b(?:warrant(?:y|ies)|indemn(?:ity|ities)|disclosure letter|data room|seller liability|fairly disclosed|general disclosure|specific disclosure)\b/i,
      plain: "A warranty is a contractual statement of fact. If the seller fairly discloses a matter against a warranty, there is no breach of that warranty for that matter. A specific indemnity is the buyer’s protection for a known problem: it pays for the specified loss whether or not it was disclosed.",
      fields: [
        { name: "route", label: "What does the buyer rely on?", type: "select", example: "warranty",
          options: [["warranty", "Warranty about a fact"], ["indemnity", "Specific indemnity"], ["unknown", "The agreement is unclear or unavailable"]] },
        { name: "disclosure", label: "How was the matter disclosed?", type: "select", example: "unknown",
          options: [["unknown", "Unclear or not stated"], ["yes", "Fairly and specifically disclosed against this warranty (disclosure letter)"], ["general", "General disclosure (e.g. the whole data room) that the SPA expressly treats as disclosed"], ["dataroom", "Only in the data room; the SPA does not agree it counts as disclosed"], ["no", "Not disclosed"]] }
      ],
      calculate(v) {
        if (v.route === "unknown") return [["First check", "Find the actual clause, the facts that trigger it and any conditions on making a claim."]];
        if (v.route === "indemnity") return [
          ["First check", "Does the event and loss fall within the trigger and wording of the specific indemnity? A specific indemnity is the usual protection for a problem found in due diligence or disclosed against a warranty."],
          ["Next check", "Read its exclusions, notice requirements and limits. See whether the agreement applies disclosure or warranty limits to this indemnity."]
        ];
        const disclosure = {
          yes: ["No breach of that warranty: a matter fairly disclosed against a warranty means the warranty is not breached and the seller has no liability for it. The disclosure qualifies this particular warranty (it “neutralises” it) and passes the risk to the buyer.", "pass"],
          general: ["If the SPA expressly agrees that the general material (e.g. the data room) is deemed disclosed and the matter was fairly disclosed there, it qualifies the warranty in the same way: no breach for that matter.", "pass"],
          dataroom: ["Not automatic: whether data-room contents are deemed disclosed against the warranties is a matter of contention between buyer and seller and depends on what the SPA says. If the SPA has not agreed it, do not treat the matter as disclosed: check whether the warranty was untrue, then loss and the claim conditions.", "check"],
          no: ["Check whether the promised fact was false at the relevant time, then check loss and the claim conditions.", "check"],
          unknown: ["Read the disclosure clause and letter. Check whether general data-room disclosure was agreed and what standard the disclosure must meet."]
        };
        const rows = [["Warranty route", ...disclosure[v.disclosure]]];
        if (["yes", "general", "dataroom"].includes(v.disclosure)) rows.push(["Buyer’s protection", "For a known, disclosed problem the buyer should negotiate a specific indemnity from the seller (or a price adjustment, or restructuring as a business sale that leaves the liability behind)."]);
        rows.push(["Limits", "Check the time bar, notice, cap, basket, de minimis threshold and any exceptions that apply to this claim."]);
        return rows;
      },
      trap: "A disclosed matter is not a breach of warranty, so the buyer needs a specific indemnity to be protected. Specific disclosure works; agreed general disclosure works; a document merely sitting in the data room counts only if the SPA says so.",
      source: "SILE M&A Lecture 2 (Due Diligence) transcript 00:10:31–00:12:10 (warranties; fair disclosure means no breach; data-room deemed disclosure is contested), 00:14:20–00:15:29 (specific indemnity or asset deal for disclosed litigation), 00:43:50–00:44:07; Lecture 1 transcript 00:40:01–00:41:30 (specific indemnity), 00:42:43–00:44:35 (disclosure letter; general vs specific) and slide “SPA: Disclosure Letter”. Apply the actual agreement."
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
    structure:spec(deal,"Share sale or business (asset) sale — comparator",/\b(?:share versus asset|share sale|business sale|asset sale|asset purchase|asset acquisition|business acquisition|share purchase|share acquisition|cherry.pick|lock,? stock)\b/i,
      "Buy shares and you buy the company that owns the business, with all its assets and liabilities. Buy the business and the target company sells you only the assets, contracts and liabilities you agree to take.",
      [choice("route","What are you buying?","assets",[["shares","Shares in the company (share sale)"],["assets","The business or selected assets (business sale)"]]),
       {...choice("focus","Feature to compare (optional)","all",[["all","All features"],["seller","Who is the seller"],["selection","Choosing assets and liabilities"],["transfer","Transfer mechanics and timing"],["proceeds","Who receives the price"],["minority","Objecting minority shareholders"],["gst","GST"],["stamp","Stamp duty"],["employees","Employees"],["dd","Due diligence focus"],["when","When to choose it"]]),optional:true}],
      v=>{const sh=v.route==="shares";
        const f={
          seller:["Seller",sh?"The selling shareholder(s). The target company is not the seller.":"The target company itself. Its shareholders are not the sellers."],
          selection:["Choosing assets and liabilities",sh?"No cherry-picking: the buyer takes the company with all its assets, liabilities and business, “lock, stock and barrel”.":"Yes: the buyer can cherry-pick the assets and only the liabilities it agrees to take, leaving unwanted liabilities (e.g. litigation, unusual tax) behind."],
          transfer:["Transfer mechanics and timing",sh?"Only the shares move: share transfer form and certificate, board resolution approving the transfer, stamp duty, ACRA lodgement (effective when the electronic register of members is updated). Usually quicker, with minimal disruption.":"Every asset, liability and contract must be transferred separately (conveyances, assignments, novations). Counterparties may refuse or renegotiate. Usually slower; business disruption or loss of goodwill is probable."],
          proceeds:["Who receives the price",sh?"The selling shareholders, directly.":"The target company. To pass the money to shareholders it must take further steps (dividend or capital reduction) under capital-maintenance rules."],
          minority:["Objecting minority shareholders",sh?"Cannot be forced to sell unless a drag-along right was agreed.":"The board decides, but a disposal of the whole or substantially the whole of the undertaking or property needs shareholder approval by ordinary resolution (s 160 Companies Act)."],
          gst:["GST",sh?"No GST.":"GST (9%) may apply unless the going-concern exclusion conditions are met."],
          stamp:["Stamp duty",sh?"0.2% of the higher of the consideration and the value of the shares (typically net asset value).":"Depends on the assets: duty arises only if the assets transferred include certain property interests or shares in Singapore companies."],
          employees:["Employees",sh?"No change: the target remains the employer.":"Section 18A Employment Act transfer if the business is sold as a going concern; otherwise terminate and re-employ."],
          dd:["Due diligence focus",sh?"Change-of-control clauses in material contracts, leases and licences (e.g. a landlord’s right to terminate on a change of shareholding).":"Prohibitions on assignment or novation of contracts. Licences and permits are personal to the seller, so the buyer must apply afresh."],
          when:["When to choose it",sh?"Speed matters and the buyer is willing to take the whole company, relying on DD, warranties and indemnities.":"The buyer wants only one line of business, or needs to leave behind material liabilities (e.g. unquantifiable litigation found in due diligence)."]
        };
        const keys=!v.focus||v.focus==="all"?Object.keys(f):[v.focus];
        return [["What changes",sh?"Ownership of the company changes; the target keeps its business, contracts and employees.":"Identify which assets and assumed liabilities transfer."],["What to check",sh?"Existing liabilities stay with the company. Review change-of-control provisions and approvals.":"Check assignments, consents and any liabilities imposed by law."]].concat(keys.map(k=>f[k]));},
      "In a business sale the money goes to the company, not its shareholders. A share buyer cannot cherry-pick. Share sale → look for change-of-control clauses; business sale → look for anti-assignment clauses.",
      "SILE M&A Lecture 1 transcript 00:04:00–00:15:59 and slide “Methods of Acquisition” features table; slide “SPA: Completion”; transcript 00:47:52–00:49:18. Lecture 2 transcript 00:20:33–00:21:00, 00:27:08–00:27:58, 00:35:16–00:35:33."),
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
      v=>v.kind==="rofo"?[["Start here","Right of first offer (soft pre-emption): the selling party offers its shares to the other party first. It does not need a third-party buyer"+(v.third==="yes"?"; an existing third-party offer is not required and does not change the order.":".")],["If not accepted","The seller may then sell to a third party, but at a price not less than the price previously offered."]]:
      [["Start here",v.third==="yes"?"Right of first refusal (hard pre-emption): the bona fide third-party offer triggers the right. Serve the transfer notice so the other party can buy on those terms.":"Right of first refusal (hard pre-emption): it is exercisable only once the seller has identified a bona fide third-party purchaser. No third-party offer, no trigger yet."],["If not exercised","The only permitted sale is to that specific third party, at the price in the transfer notice."]],
      "ROFO arises at the front end (no buyer needed); ROFR at the back end (buyer first). Always apply the actual clause.","SILE M&A Lecture 4 (Joint Ventures) transcript 00:18:09–00:21:20 and slides on pre-emption."),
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
    amendment:spec(equity,"Constitution versus shareholders’ agreement amendment",/\b(?:constitution amendment|amend(?:ing)? the constitution|special resolution|sha amendment|amend(?:ing)? the sha|constitution versus|binds future shareholders)\b/i,
      "The constitution is regulated by the Companies Act, binds all shareholders including future ones, and is amended by special resolution (at least 75%). The shareholders’ agreement is a contract that binds only its parties and changes under its own terms with the parties’ consent.",
      [choice("document","Which document?","constitution",[["constitution","Company constitution"],["sha","Shareholders’ agreement"]]),
       {...amountField("forVotes","Eligible votes cast for","75"),when:v=>v.document!=="sha"},{...amountField("against","Eligible votes cast against","25"),when:v=>v.document!=="sha"},
       yesNo("consent","Constitution: is any separate approval (e.g. entrenchment) satisfied? Shareholders’ agreement: have all parties whose consent the amendment clause requires agreed?","unknown")],
      v=>{if(v.document==="sha")return [["Start with the clause","A shareholders’ agreement is governed solely by contract law and binds only its parties. It is varied under its own amendment clause, normally with the consent of all its parties."],["Effect",v.consent==="yes"?"Varied with the consent of the required parties (check any formalities in the amendment clause, such as writing signed by all parties).":v.consent==="no"?"Not varied: without the required parties’ consent the agreement is unchanged, however the company votes. A company special resolution alone does not vary the agreement.":"Check whether every party whose consent the clause requires has agreed. A company special resolution alone does not vary the agreement.",v.consent==="yes"?"pass":v.consent==="no"?"check":undefined]];
        const a=whole(v,"forVotes"),b=whole(v,"against");if(!a&&!b)throw new Error("Enter at least one vote cast.");
        return [["Votes in favour",percent(10000*a/(a+b))+" (usual threshold is at least 75% of eligible votes cast)."],["What next",4*a<3*(a+b)?"The usual threshold is missed.":v.consent==="yes"?"Arithmetic threshold met. Check notice and procedure.":"Arithmetic threshold met. Check notice, entrenchment or separate approvals."],["Who is bound","The amended constitution binds all shareholders, including future shareholders."]];},
      "A special resolution changes the constitution, not the shareholders’ agreement. An ordinary-resolution majority (more than 50%) cannot amend the constitution. A shareholders’ agreement binds only its parties, so a new shareholder is bound only if it accedes.",companies+" "+"SILE M&A Lecture 4 (Joint Ventures) transcript 00:04:07–00:04:27 and slide “Relationship between shareholders’ agreement and constitution”."),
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
      "One common form: one party names a price per share, and the recipient chooses to buy the sender’s shares or sell its own at that price. The SILE materials do not describe this mechanism.",
      [choice("action","Recipient’s choice","buy",[["buy","Buy sender’s stake"],["sell","Sell recipient’s stake"]]),amountField("sender","Sender’s shares","1000"),amountField("recipient","Recipient’s shares","600"),amountField("price","Price per share","12")],
      v=>{const n=whole(v,v.action==="buy"?"sender":"recipient"),p=amount(v,"price");if(!Number.isSafeInteger(n*p))throw new Error("Enter smaller amounts.");return [["Buyer",v.action==="buy"?"Recipient":"Sender"],["Gross price",money(n*p)+" for "+n+" shares"],["SILE coverage","Caution: the SILE JV lecture lists only “shoot-out” procedures among divorce mechanisms and does not name Russian roulette or explain how such clauses work. This shows one common form; the actual clause controls."]];},
      "The SILE materials mention only “shoot-out” procedures and do not explain their mechanics; do not treat this illustration as course law. Check the response deadline, deemed election and funding in the clause.","SILE M&A Lecture 4 (JV) transcript 00:35:19–00:36:13 and slide “Divorce mechanisms” (winding up, sale of the JV company, put/call options, “shoot-out” and “multi-choice” procedures). The buy-sell mechanics shown are an illustration, not taken from the SILE materials."),
    shootout:spec(exit,"Texas shoot-out",/\b(?:texas shoot[ -]?out|sealed bids|shoot[ -]?out)\b/i,
      "One common form: each party submits a sealed bid and the higher bidder buys the other party’s shares at its bid. The SILE materials name “shoot-out” procedures but do not describe how they work.",
      [amountField("a","First party’s bid per share","11"),amountField("b","Second party’s bid per share","13"),
       amountField("heldA","First party’s shares","1200"),amountField("heldB","Second party’s shares","800")],
      v=>{const caution=["SILE coverage","Caution: the SILE JV lecture lists “shoot-out” procedures as a divorce mechanism but does not explain the mechanics. This shows one common form; the actual clause controls."];
        const a=amount(v,"a"),b=amount(v,"b"),n=whole(v,a>b?"heldB":"heldA");if(a===b)return [["Outcome","Tie. Follow the agreed tie-breaker."],["Working","Both bids are "+money(a)+" per share."],caution];
        if(!Number.isSafeInteger(n*Math.max(a,b)))throw new Error("Enter smaller amounts.");return [["Buyer",a>b?"First party":"Second party"],["Gross price",money(n*Math.max(a,b))+" for "+n+" shares"],caution];},
      "The SILE materials mention only “shoot-out” procedures and do not explain their mechanics; agreements may use a different bidding process, price rule or tie-breaker.","SILE M&A Lecture 4 (JV) transcript 00:35:19–00:36:13 and slide “Divorce mechanisms”. The sealed-bid mechanics shown are an illustration, not taken from the SILE materials."),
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
    concert:spec(offer,"Concert parties — presumed classes and combined holding",/\b(?:concert[ -]part(?:y|ies)|concert[ -]party aggregation|acting in concert|presumed to be acting)\b/i,
      "People acting in concert have their voting rights counted together for the offer rules. First check whether the relationship is a presumed concert-party class (rebuttable before the SIC), then add up the group’s separate holdings.",
      [{...choice("relation","Relationship to check (optional)","",[["parent","A company with its parent, subsidiaries, fellow subsidiaries or their associated companies"],["minor","A company with a company in which it holds less than 20% of the equity"],["finance","A person who gave financial assistance (not a bank in the ordinary course of business) for the purchase of voting rights"],["bank","A bank that gave financial assistance in the ordinary course of its business"],["directors","A company with its directors (and their close relatives and related trusts)"],["pension","A company with its pension funds or employee share schemes"],["fund","A person with a fund it manages on a discretionary basis"],["adviser","A financial or professional adviser (including a stockbroker) with its client"],["targetdirs","Directors of a company subject to an offer, or who believe a bona fide offer is imminent"],["partners","Partners"],["individual","An individual with close relatives, related trusts, persons accustomed to act on his instructions and companies they control"],["other","Other relationship"]]),optional:true},
       {...prompt("holdings","Separate group holdings (%, separated by semicolons)","19; 8; 4"),optional:true}],
      v=>{const rows=[];
        if(v.relation){
          const presumed={parent:"Presumed to be acting in concert (company, parent, subsidiaries, fellow subsidiaries and their associated companies).",finance:"Presumed to be acting in concert (provider of financial assistance for the purchase of voting rights).",directors:"Presumed to be acting in concert (company with its directors, their close relatives and related trusts).",pension:"Presumed to be acting in concert (company with its pension funds and employee share schemes).",fund:"Presumed to be acting in concert (person with a fund it manages on a discretionary basis).",adviser:"Presumed to be acting in concert, in respect of the shareholdings of the adviser and persons controlling, controlled by or under the same control as it.",targetdirs:"Presumed to be acting in concert (directors of a company subject to an offer or where an offer may be imminent).",partners:"Presumed to be acting in concert (partners).",individual:"Presumed to be acting in concert (individual with close relatives, related trusts and persons accustomed to act on his instructions)."};
          const not={minor:"Not presumed under the associated-company limb: an associated company needs ownership or control of at least 20% but not more than 50% of the equity share capital.",bank:"Not presumed: financial assistance by a bank in the ordinary course of business is expressly excluded.",other:"Not a presumed class: concert-party status must then be shown on the facts (an agreement, arrangement or understanding to co-operate, through acquiring shares, to obtain or consolidate effective control)."};
          rows.push(["Presumption",presumed[v.relation]||not[v.relation],presumed[v.relation]?"check":"pass"]);
          rows.push(["Rebuttal","The presumptions apply unless the contrary is established; the offeror applies to the SIC to rebut them."]);
        }
        if(String(v.holdings||"").trim()){
          const parts=list(v.holdings,"holdings").map(x=>pct({value:x},"value")),sum=parts.reduce((a,b)=>a+b,0);
          if(sum>10000)throw new Error("The holdings exceed 100% of voting rights. Check overlap and denominators.");
          rows.push(["Combined holding",percent(sum)],["Working",parts.map(percent).join(" + ")+". Check what acquisition, if any, changed the holding."]);
          rows.push(["Threshold if they are acting in concert",sum>=3000?"30% or more: if these parties are acting in concert, an acquisition that brings the group to 30% or more triggers a mandatory offer (Rule 14). This tool does not decide whether they are in fact acting in concert.":"Below 30%: no mandatory-offer trigger on these holdings.",sum>=3000?"check":"pass"]);
          if(sum>=3000&&sum<=5000)rows.push(["30%–50% band","While the group holds between 30% and 50%, acquiring more than 1% in aggregate in any rolling 6-month period also triggers a mandatory offer (use the six-month tool)."]);
          if(sum>5000)rows.push(["Above 50%","The more-than-1%-in-6-months limb applies only in the 30%–50% band."]);
        }
        if(!rows.length)throw new Error("Choose a relationship or enter the group holdings.");
        return rows;},
      "Do not double-count the same voting rights. A combined percentage alone cannot establish that parties are in concert. Ordinary-course bank lending is excluded from the presumptions, and a holding below 20% is not an associated company.","SILE M&A Lecture 3 slides 18 (mandatory offer triggers) and 48–51 (concert parties and presumed classes); transcript 00:31:58–00:33:37; "+mas+", Definitions and Rule 14.1."),
    offerPrice:spec(offer,"MGO and VGO minimum offer price",/\b(?:offer price|minimum consideration|minimum offer|vgo price|mgo price|look.back)\b/i,
      "Look for the highest price paid by the offeror or any concert party. The look-back is 6 months for a mandatory offer and 3 months for a voluntary offer, plus the offer period.",
      [choice("kind","Offer type","mandatory",[["mandatory","Mandatory general offer"],["voluntary","Voluntary general offer"]]),
       {...prompt("prices","Qualifying prices per share in the applicable window (optional; separate with semicolons)","1.12; 1.25; 1.20"),optional:true}],
      v=>{const rule=v.kind==="mandatory"?"Mandatory offer: not less than the highest price paid by the offeror or any concert party for voting shares during the offer period and the six months leading up to the announcement. Consideration must be in cash or accompanied by a cash alternative.":"Voluntary offer: not less than the highest price paid by the offeror or any concert party for voting shares during the offer period and the three months leading up to the announcement. Consideration may be cash, securities or both.";
        const rows=[["Look-back rule",rule]];
        if(String(v.prices||"").trim()){const p=list(v.prices,"prices").map(sharePrice);rows.unshift(["Illustrated price floor",priceText(Math.max(...p))+" per share"]);}
        rows.push(["Which prices belong?",v.kind==="mandatory"?"Use qualifying purchases during the offer period and the six months before the announcement.":"Use qualifying purchases during the offer period and the three months before the announcement for the basic voluntary price rule."]);
        return rows;},
      "6 months is the MGO look-back; 3 months for a VGO. Separate rules apply where 10% was bought for cash or for securities. Check consideration form and later purchases separately.","SILE M&A Lecture 3 slides 20 (MGO price) and 23 (VGO price); "+mas+", Rules 14.3, 15.2, 17, 20 and 21."),
    acceptance:spec(offer,"General offer acceptance threshold",/\b(?:acceptance threshold|acceptance condition|acceptance calculator|more than 50%|offer acceptances|unconditional as to acceptances)\b/i,
      "Count voting rights already held or acquired by the offeror and its concert parties, then add valid acceptances without double-counting.",
      [amountField("total","Total voting shares in denominator","10000"),amountField("held","Voting shares already held or acquired","3500"),
       amountField("accepted","Additional valid acceptances","1500"),choice("kind","Offer condition to test","basic",[["basic","Basic more-than-50% condition"],["higher","Voluntary offer with a higher, stated threshold"]]),
       {...amountField("target","Higher threshold (%)","75"),when:v=>v.kind==="higher"}],
      v=>{const n=whole(v,"total"),h=whole(v,"held")+whole(v,"accepted"),higher=v.kind==="higher",p=higher?pct(v,"target"):5000;
        if(!n||h>n||higher&&p<=5000)throw new Error("Check total votes, valid acceptances and the selected threshold.");
        const pass=higher?BigInt(h)*10000n>=BigInt(n)*BigInt(p):h*2>n;
        return [["Combined voting rights",percent(10000*h/n)],["Illustrated threshold",pass?"Met.":"Not met."],["Working",h+" voting shares out of "+n+(higher?", tested at or above "+percent(p)+".":", tested strictly above 50%.")]];},
      "Exactly 50% is short of more than 50%. A higher acceptance level (e.g. 75% or 90%) may be stipulated only in a voluntary offer. Apply the offer’s actual wording and any separate conditions.","SILE M&A Lecture 3 slides 19 and 22; "+mas+", Rules 14.2 and 15.1."),
    conditions:spec(offer,"MGO versus VGO offer conditions",/\b(?:offer conditions|mgo versus vgo|mgo vs vgo|mandatory versus voluntary|voluntary general offer)\b/i,
      "A mandatory offer comes from a Code trigger. The Code restricts the conditions an offeror can attach. A voluntary offer has greater scope to set permitted conditions.",
      [choice("kind","Offer type","mgo",[["mgo","Mandatory"],["vgo","Voluntary"]]),choice("condition","Condition to check","extra",[["accept","Acceptance condition"],["extra","Additional condition"]])],
      v=>v.kind==="mgo"?[["Basic position",v.condition==="accept"?"A mandatory offer must be conditional on acceptances giving the offeror and concert parties more than 50% of the voting rights. If they already hold more than 50% when the offer is launched, it is a mandatory unconditional offer.":"Generally no other conditions are permitted in a mandatory offer, except a merger control condition."],["Next check","Confirm the trigger (30%, or more than 1% in 6 months in the 30–50% band) and the offer price."]]:
      [["Basic position",v.condition==="accept"?"A voluntary offer must always be conditional on the offeror and concert parties acquiring more than 50% of the voting rights. A higher acceptance level (e.g. 75% or 90%) may be stipulated.":"Other conditions may be stipulated (e.g. shareholders’ or regulatory approvals), but they must not be subjective, i.e. depend on the offeror’s own interpretation or discretion."],["Next check","Confirm the actual offer terms."]],
      "The label mandatory or voluntary changes which conditions are allowed, even if the same transaction numbers appear.","SILE M&A Lecture 3 slides 18 and 22 (MGO and VGO conditions); Take-over Code Rules 14 and 15."),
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
  Object.assign(topics,{
    maDiligenceJV:spec(deal,"Due diligence findings, seller information control and JV forms",/\b(?:due dil+igence|negative findings?|dd findings?|deal breaker|walk away|change of control|event of default|regulatory consent|condition precedent|long.stop|commercially sensitive|data room|redact\w*|tiered release|ring.fenc\w*|clean team|fishing expedition|non.disclosure agreement|forms? of joint venture|joint venture vehicle|contractual alliance|corporate joint venture|wholly.owned subsidiary|sole proprietorship)\b/i,
      "Three recurring statement-selection patterns. (1) The buyer finds a problem in due diligence: which of the nine course methods fit it? (2) The seller must release commercially sensitive information: what controls should it use? (3) Is an arrangement a joint venture, and which form?",
      [choice("mode","What is the question about?","finding",[["finding","Buyer’s response to a negative due diligence finding"],["info","Seller’s control of commercially sensitive information"],["jv","Form of joint venture"]]),
       {...choice("finding","What did due diligence find?","contract",[["quantifiable","A problem whose cost can be quantified (e.g. an unlawful structure costing S$500,000 to remove)"],["unquantifiable","A liability that cannot be quantified (e.g. material litigation)"],["contract","A material contract or lease: a change of control or shareholding is an event of default or termination right"],["regulator","A licence or regulatory consent is needed on a change of control"],["title","Defective share title or improperly issued shares"],["projections","Doubtful financial information or projections"],["credit","The seller may not be good for claims (e.g. a fund distributing the proceeds)"],["admin","An administrative or low-risk issue (e.g. a nice-to-have licence)"],["incurable","A problem that cannot be remedied and destroys the deal rationale"]]),when:v=>v.mode==="finding"},
       {...choice("structure","Deal structure","share",[["share","Share sale"],["business","Business (asset) sale"]]),when:v=>v.mode==="finding"},
       {...choice("stage","Stage of the sale process","early",[["early","Early stage or competitive auction"],["late","Late stage: a deal with this bidder is imminent"]]),when:v=>v.mode==="info"},
       {...yesNo("competitor","Is the bidder a competitor of the target?","yes"),when:v=>v.mode==="info"},
       {...choice("statement","Statement to check (optional)","",[["nda","Require the bidder to sign a non-disclosure agreement before access"],["redact","Redact sensitive details"],["summaries","Provide summaries instead of full contracts"],["counsel","Release only to the bidder’s legal counsel (anonymised or aggregated) — e.g. “ring-fencing” or a clean team"],["stagger","Withhold or stagger release until a deal is more certain (tiered release)"],["restrict","Control who sees it, how many people and for how long"],["unlimited","Give unlimited, unfettered access"]]),optional:true,when:v=>v.mode==="info"},
       {...choice("participants","How many participants?","two",[["one","One party only"],["two","Two or more parties collaborating"]]),when:v=>v.mode==="jv"},
       {...choice("vehicle","Vehicle described","company",[["company","Jointly owned company (limited by shares) under a shareholders’ agreement"],["contract","Contract only — no separate entity (alliance)"],["subsidiary","A wholly-owned subsidiary of one party"],["sole","A sole proprietorship"],["other","Another vehicle: LLP, company limited by guarantee or general partnership"]]),when:v=>v.mode==="jv"},
       {...yesNo("liability","Does the client want the JV to borrow and contract in its own name, without the client being the contracting party?","no"),when:v=>v.mode==="jv"}],
      v=>{
        if(v.mode==="finding"){
          const m={
            price:"Adjust the price — where the actual and contingent cost can be quantified (DD 00:40:12–00:41:00).",
            restructure:"Restructure as a business sale, carving out the liability and taking only acceptable assets and liabilities (DD 00:41:04–00:42:19; 00:08:30–00:08:51).",
            concessions:"Obtain concessions: a higher warranty cap, a lower single-claim threshold, a longer claims period (DD 00:42:22–00:42:39).",
            cp:"Condition for closing: the seller remedies the problem before completion (DD 00:42:44–00:43:14).",
            earnout:"Earn-out: part of the price paid only if targets are met (DD 00:43:14–00:43:50).",
            indemnity:"Specific indemnity for the problem area, especially where disclosure has negated the warranty (DD 00:43:50–00:44:07).",
            escrow:"Escrow or holdback of part of the price to meet claims (DD 00:44:07–00:44:41).",
            post:"Deal with it after closing — only for administrative or low-risk issues (DD 00:44:41–00:45:10).",
            walk:"Walk away — for deal breakers that cannot be remedied or adequately addressed (DD 00:45:10–00:45:31; 00:08:43–00:08:51)."
          };
          const fit={quantifiable:["price","indemnity","walk"],unquantifiable:["restructure","indemnity","concessions","escrow","walk"],contract:["cp","indemnity","walk"],regulator:["cp","indemnity","walk"],title:["cp","walk"],projections:["earnout","escrow","price"],credit:["escrow","restructure"],admin:["post"],incurable:["walk"]}[v.finding]||[];
          const rows=[["Methods that fit",fit.map(k=>m[k]).join(" ")]];
          if(v.finding==="contract"||v.finding==="regulator"){
            rows.push(["Consent on change of control",(v.finding==="contract"?"Make the counterparty’s consent or waiver of its termination right":"Make the regulator’s consent")+" a condition precedent to completion, with a long-stop date: if it is not obtained by then, the SPA is typically terminated and the parties walk away (PM 00:31:40–00:33:24; DD 00:07:41–00:08:27, JTC lease example). Obtaining the consent is the parties’ practical task in satisfying the CP. If completion proceeds without consent, the breach becomes a post-completion risk for the buyer as the new owner (PM 00:32:01–00:32:22), which is why the buyer would seek a specific indemnity for that loss.","check"]);
            rows.push(["Wording not in the materials","The SILE materials do not mention a “best endeavours” undertaking, and do not separately list “working with the seller to obtain the waiver” as a method. Treat statements relying on them as provisional. Remember: an indemnity pays for loss; it does not supply a missing consent."]);
          }
          if(v.finding==="credit")rows.push(["Seller credit","A warranty is only as good as the warrantor’s creditworthiness; a fund that distributes the proceeds may leave a “paper victory”. W&I insurance can bridge the gap where a seller wants a clean exit (DD 00:13:43–00:14:07; PM 00:41:30–00:42:10)."]);
          rows.push(["Structure switch",v.structure==="business"?"Business sale: look for prohibitions on assigning or novating contracts; licences and permits are personal to the seller, so the buyer must apply afresh (DD 00:20:33–00:20:53, 00:27:52–00:27:58, 00:35:16–00:35:33).":"Share sale: look for change-of-control or change-of-shareholding clauses in material contracts, leases and licences; the target stays the contracting party (DD 00:20:53–00:21:00, 00:27:25–00:27:52)."]);
          rows.push(["All nine course methods","Adjust price; restructure; concessions; conditions for closing; earn-out; indemnities; escrow; deal with post-closing; walk away (DD 00:40:12–00:45:31)."]);
          rows.push(["DD and warranties","Warranties are not a substitute for due diligence; the two are complementary. Warranties are negotiated, qualified, subject to disclosure, subject to limits, and only as good as the warrantor’s credit. Finishing due diligence does not mean the seller stops giving warranties (DD 00:10:51–00:14:20)."]);
          return rows;
        }
        if(v.mode==="info"){
          const rows=[["Process","1. Protect the data first: the bidder signs a non-disclosure agreement before access. 2. Vet the data: include only what is key to the buyer’s due diligence, guard against fishing expeditions (especially by competitors) and check confidentiality restrictions. 3. Consider the stage of negotiations. 4. For sensitive or confidential items use one of four methods: summaries; redaction; release only to the bidder’s legal counsel with information anonymised or aggregated; tiered release. 5. Control distribution: who, how many and for how long (DD 00:15:51–00:18:47)."]];
          rows.push(["On these facts",(v.stage==="early"?"Early stage or auction: hold back commercially sensitive information (e.g. key customer or supplier contracts) until there is greater certainty that a deal is imminent; releasing adverse data at the wrong time can prejudice the seller’s negotiating position.":"Deal imminent: the most sensitive documents can be released now, still under the NDA and access controls.")+(v.competitor==="yes"?" The bidder is a competitor: guard against a fishing expedition and consider counsel-only access with anonymised or aggregated data.":"")]);
          if(v.statement){
            const verdict={nda:["Correct: the first step is to protect the data with a non-disclosure agreement.","pass"],redact:["Correct: redaction is one of the four methods.","pass"],summaries:["Correct: providing summaries of material contracts is one of the four methods.","pass"],counsel:["Correct in substance: releasing to the bidder’s legal counsel only, with data anonymised or aggregated, is one of the four methods. The words “ring-fencing” and “clean team” are not used in the SILE materials.","pass"],stagger:["Correct: hold back sensitive information until a deal is more certain; tiered release is one of the four methods.","pass"],restrict:["Correct: controlling who gets access, how many and for how long is a process step.","pass"],unlimited:["Wrong: unlimited, unfettered access contradicts vetting, staged release and access control.","check"]}[v.statement];
            rows.push(["Statement",...verdict]);
          }
          rows.push(["Terms","Commercially sensitive information (price margins, key client or supplier lists, trade secrets) is not the same as confidential information (documents protected by a confidentiality obligation) (DD 00:06:45–00:07:11)."]);
          return rows;
        }
        const rows=[];
        if(v.participants==="one"||v.vehicle==="sole"||v.vehicle==="subsidiary")rows.push(["Classification","Not a joint venture: a joint venture is a collaborative arrangement between two or more participants with a significant degree of integration. A sole proprietorship or a wholly-owned subsidiary has no co-venturer.","check"]);
        else if(v.vehicle==="company")rows.push(["Classification","Corporate joint venture: two or more parties jointly own a corporate vehicle that holds its own assets and undertakings as a separate legal personality. This is the most common form in Singapore. Documents: the constitution and the shareholders’ (joint venture) agreement.","pass"]);
        else if(v.vehicle==="contract")rows.push(["Classification","Contractual alliance: an unincorporated joint venture based on a simple contract, with no separate legal entity (e.g. a joint marketing arrangement).","pass"]);
        else rows.push(["Classification","Not covered in SILE materials: the course names only corporate joint ventures and contractual alliances, and does not discuss LLPs, companies limited by guarantee or general partnerships. Check the question wording and treat the answer as provisional."]);
        if(v.liability==="yes")rows.push(["Own-name contracting","Within the course framework only the corporate joint venture (a company limited by shares) is a separate legal person that holds its own assets and contracts in its own name; a contractual alliance has no vehicle, so the parties contract themselves. Note that banks may still ask the shareholders for security, with liability apportioned in the shareholders’ agreement (JV 00:15:48–00:16:04). Vehicles other than these two are not covered in SILE materials."]);
        rows.push(["Definition","“Joint venture” is not a legal term of art; it connotes an association of persons for a particular undertaking with a view to mutual profit (JV 00:00:07–00:00:45)."]);
        return rows;
      },
      "An indemnity pays for loss; it does not supply a missing consent. Disclosure neutralises a warranty, so use a specific indemnity. Unlimited access is never right for sensitive information. A wholly-owned subsidiary or sole proprietorship is not a joint venture.",
      "SILE M&A Lecture 2 (Due Diligence) transcript 00:06:31–00:18:47, 00:20:33–00:21:00, 00:27:08–00:27:58, 00:35:16–00:35:33, 00:40:12–00:45:31; Lecture 1 transcript 00:31:03–00:33:24 and slide “SPA: Conditions Precedent”; Lecture 4 (JV) transcript 00:00:07–00:03:43 and slide “Forms of joint ventures”; M&A Contact Session 2 00:26:35–00:28:46."),
    ptCheck:spec(offer,"Take-over Code ambit and approvals by structure",/\b(?:take.?over code (?:applies|ambit|scope)|governed by the (?:singapore )?code|primary listing|secondary listing|business trust|reit|scheme of arrangement|court meeting|amalgamation|voluntary delisting|delisting|exit offer|rule 1307|rule 1309)\b/i,
      "Two checks. Does the Take-over Code apply to this target? It turns on a PRIMARY listing on SGX-ST, or, for unlisted Singapore companies and business trusts, more than 50 holders and net tangible assets of S$5 million or more. Which approvals does the chosen structure need: shareholders, the court, the SGX-ST and the SIC?",
      [choice("mode","What does the question ask?","ambit",[["ambit","Does the Take-over Code apply?"],["approvals","Which approvals does the structure need?"]]),
       {...choice("entity","Target entity","company",[["company","Company"],["trust","Business trust"],["reit","Real estate investment trust (REIT)"]]),when:v=>v.mode==="ambit"},
       {...choice("listed","Listing","primary",[["primary","Primary listing on SGX-ST"],["secondary","Primary listing overseas (any SGX-ST listing is secondary)"],["unlisted","Unlisted"]]),when:v=>v.mode==="ambit"&&v.entity!=="reit"},
       {...yesNo("sgInc","Incorporated or registered in Singapore?","yes"),when:v=>v.mode==="ambit"&&v.entity!=="reit"},
       {...yesNo("holders","More than 50 shareholders or unitholders?","yes"),when:v=>v.mode==="ambit"&&v.entity!=="reit"&&v.listed==="unlisted"},
       {...yesNo("nta","Net tangible assets of S$5 million or more?","yes"),when:v=>v.mode==="ambit"&&v.entity!=="reit"&&v.listed==="unlisted"},
       {...choice("structure","Take-over structure","scheme",[["offer","General offer"],["scheme","Scheme of arrangement (s 210 Companies Act)"],["amalgamation","Amalgamation (ss 215A–215J Companies Act)"],["delisting","Voluntary delisting with exit offer (Listing Manual Rules 1307 and 1309)"]]),when:v=>v.mode==="approvals"}],
      v=>{
        if(v.mode==="ambit"){
          let r,st;
          if(v.entity==="reit"){r="The Code applies: it covers real estate investment trusts (slide 5).";st="check";}
          else if(v.listed==="primary"){r="The Code applies: it covers "+(v.entity==="trust"?"registered business trusts":"corporations")+" with a primary listing on SGX-ST, including foreign-incorporated or foreign-registered ones (slide 4)."+(v.sgInc==="no"?" Because the target is foreign, the SIC may waive the Code on application (slide 6), considering Singapore-based holders, trading in Singapore and protection under foreign take-over rules (slide 7).":"");st="check";}
          else if(v.listed==="secondary"){r=v.sgInc==="yes"?"Not within the primary-listing categories (slide 4). The slides note the SIC may waive the Code for Singapore-incorporated entities with a primary listing overseas (slide 6), so also check whether the Code otherwise applies (e.g. an unlisted-entity test of more than 50 holders and NTA of S$5 million or more).":"Not governed: the Code’s listed categories turn on a primary listing on SGX-ST, and a foreign entity with only a secondary SGX-ST listing is outside them (slides 4–5).";st=v.sgInc==="yes"?undefined:"pass";}
          else{
            if(v.sgInc==="no"){r="Not governed: the unlisted categories cover only Singapore companies and business trusts (slide 5).";st="pass";}
            else if(v.holders==="yes"&&v.nta==="yes"){r="The Code applies: an unlisted Singapore "+(v.entity==="trust"?"business trust with more than 50 unitholders":"company with more than 50 shareholders")+" and net tangible assets of S$5 million or more (slide 5). The SIC may waive it on application (slide 6).";st="check";}
            else if(v.holders==="no"||v.nta==="no"){r="Not governed: an unlisted entity needs BOTH more than 50 holders AND net tangible assets of S$5 million or more (slide 5).";st="pass";}
            else r="Check both: more than 50 holders and net tangible assets of S$5 million or more (slide 5).";
          }
          return [["Does the Code apply?",r,st],["Transaction types","If the Code applies to the target, a general offer, a scheme of arrangement (which must comply with the Code, with SIC exemptions from certain rules) and an amalgamation (SIC clearance) are all caught (slides 35, 47). The Code applies to all offerors and to acts in and outside Singapore (slide 8)."]];
        }
        const t={
          offer:[["Shareholder approval","No meeting. But the offer must be conditional on the offeror and concert parties acquiring more than 50%; a voluntary offer may set a higher level (slide 45)."],["Court sanction","No (slide 46)."],["SIC clearance","Yes (slide 47)."]],
          scheme:[["Shareholder approval","Yes, at a meeting convened with leave of the High Court (the Court Meeting): a majority in number of shareholders present and voting (unless the Court orders otherwise), holding at least 75% in value of the voting shares voted. The offeror and its concert parties must abstain (slide 36)."],["Court sanction","Yes: the Court approves convening the meeting and then sanctions the scheme (slides 37, 46)."],["SGX-ST","If listed: clearance of the scheme document and delisting after the scheme becomes effective (slide 37)."],["SIC clearance","Yes; the SIC exempts the scheme from certain Code rules, subject to conditions (slides 35, 47)."],["Effective","When the court order sanctioning the scheme is lodged with ACRA; the offeror then holds 100%. Only the target board can propose a scheme (slides 35, 37)."]],
          amalgamation:[["Shareholder approval","Yes (slide 45)."],["Court sanction","No court approval required (slides 43, 46)."],["SIC clearance","Yes (slide 47)."],["Limits","Only Singapore-incorporated companies can amalgamate; rarely used because of the solvency statement requirements (slide 43)."]],
          delisting:[["Shareholder approval","Yes: a general meeting (Rule 1307(1)); at least 75% of the issued shares (excluding treasury shares) held by shareholders present and voting, on a poll; the offeror and concert parties abstain (Rule 1307(2); slide 39)."],["Court sanction","No (slide 46)."],["SGX-ST","Clearance of the circular; delisting subject to an exit offer that is fair and reasonable with a cash alternative as the default, and an IFA opinion that it is fair and reasonable (Rule 1309; slide 40)."],["SIC clearance","Yes: the exit offer must comply with the Code; the SIC waives certain rules (including the timeline) on conditions, e.g. the exit offer stays open at least 21 days after despatch (if despatched after approval) or 14 days after the approval announcement (if despatched with the circular) (slide 41)."],["Who starts it","Only the target board can propose a voluntary delisting (slide 38)."]]
        }[v.structure];
        return t;
      },
      "Primary listing, not place of incorporation, decides for listed entities. Unlisted entities need BOTH more than 50 holders AND NTA of S$5 million or more. Only a scheme needs court sanction; the SIC clears all four structures; a general offer needs no shareholder meeting.",
      "SILE M&A Lecture 3 slides 4–8 (ambit of the Take-over Code; SIC waivers), 35–47 (scheme of arrangement, voluntary delisting, amalgamation; approval matrix); transcript 00:01:00–00:02:50.")
  });

  const masRef="https://www.mas.gov.sg/-/media/mas-media-library/securities-industry-council/2025-code-consultation/code-response-2026/annex-2--marked-up-text-of-amended-code-june-2026.pdf";
  for(const id of ["mgo","creep","concert","offerPrice","acceptance","conditions","extension"]){
    topics[id].links=[["MAS Take-over Code",masRef]];
  }
  for(const id of ["amendment","accession"]){
    topics[id].links=[["Companies Act", "https://sso.agc.gov.sg/Act/CoA1967?ProvIds=pr26-%2Cpr26A-%2Cpr39-%2Cpr184-"]];
  }


  const paperTwo=window.SILEPAPER2?.build({
    amountField,dateField,choice,prompt,yesNo,amount,whole,pct,percent,money,date,plusDays,list,spec
  });
  paperTwo?.upgrade(topics);
  /* === M&A usability layer (9 Dec 2026) ===
     Applied after the Paper 2 upgrade so these M&A definitions win. Every rate, threshold and period is cited to
     SILE materials: PM = M&A Lecture 1 (private M&A) ma1/ma1s; DD = Lecture 2 (due diligence) ma2/ma2s;
     TO = Lecture 3 (public take-overs) ma3/ma3s (printed slide numbers); JV = Lecture 4 (joint ventures) ma4/ma4s;
     CS2 = M&A Contact Session 2; Tax L2 = Taxation Lecture 2 slides (stamp duty). Block-scoped: no names leak. */
  {
    const R=["i","ii","iii","iv","v","vi"], L="ABCDEF";
    const blank=x=>String(x??"").trim()==="";
    const joinR=a=>a.length<=1?(a[0]||""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
    const opt=(f,extra={})=>({...f,optional:true,...extra});
    const fmtD=ms=>readableDate.format(ms);
    const sgd=n=>dollars.format(n);
    const STMT_HELP="Optional. Read each numbered statement (or each answer option) in the question and pick the choice that says the same thing. The tool marks each one and tells you which combination to choose.";
    function stmtFields(names,bank,when,section){
      return names.map((name,k)=>({...choice(name,"Statement "+R[k]+" (or option "+L[k]+") says…","",bank.map(b=>[b[0],b[1]])),optional:true,when,section:section||"Check the statements in the question (optional)",help:STMT_HELP}));
    }
    const names=(p,n)=>Array.from({length:n},(_,k)=>p+(k+1));
    function stmtRows(v,list,bank,single){
      const rows=[],ok=[],bad=[],prov=[];let total=0;
      list.forEach((name,k)=>{
        const key=v[name];if(blank(key))return;
        const b=bank.find(x=>x[0]===key);if(!b)return;
        total=k+1;
        const verdict=typeof b[2]==="function"?b[2](v):b[2], why=typeof b[3]==="function"?b[3](v):b[3];
        if(verdict===false)bad.push(R[k]);else ok.push(R[k]);
        if(verdict==="prov")prov.push(R[k]);
        rows.push(["Statement "+R[k]+" — “"+b[1]+"”",(verdict===false?"Incorrect. ":verdict==="prov"?"Treat as correct (provisional — see note). ":"Correct. ")+why,verdict===false?"fail":"pass"]);
      });
      if(!rows.length)return rows;
      const answer=!ok.length?"None of the statements checked is correct":ok.length===1?ok[0]+" only":joinR(ok)+(bad.length?"":" (all of the statements)");
      rows.push(["Correct statements",answer+(prov.length?" — "+joinR(prov)+" provisional":""),"final"]);
      if(single&&ok.length===1)rows.push(["Best option","If you entered options A–"+L[total-1]+" in order in the slots, the answer is option "+L[R.indexOf(ok[0])]+".","final"]);
      rows.push(["How to choose the option","Pick the option that lists exactly "+(ok.length?joinR(ok):"none of them")+(bad.length?" and leaves out "+joinR(bad):"")+".","meaning"]);
      return rows;
    }
    function addMonths(ms,n){const d=new Date(ms),y=d.getUTCFullYear(),m=d.getUTCMonth()+n,dd=d.getUTCDate();const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return Date.UTC(y,m,Math.min(dd,last));}
    const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
    function findDate(s){
      let m=s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
      if(m){const ms=Date.UTC(+m[1],+m[2]-1,+m[3]);if(new Date(ms).getUTCDate()!==+m[3])throw new Error("Check the date "+m[0]+".");return {ms,text:m[0]};}
      m=s.match(/(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})/);
      if(m&&MON[m[2].toLowerCase()]!==undefined)return {ms:Date.UTC(+m[3],MON[m[2].toLowerCase()],+m[1]),text:m[0]};
      return null;
    }
    function items(raw,label){
      if(blank(raw))return [];
      const out=String(raw).split(/[;\n]+/).map(s=>s.trim()).filter(Boolean).map(s=>{
        const d=findDate(s);let rest=d?s.replace(d.text," "):s;
        let price=null;const pm=rest.match(/(?:@|S?\$)\s*(\d+(?:\.\d+)?)/i);if(pm){price=Number(pm[1]);rest=rest.replace(pm[0]," ");}
        const nums=(rest.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>Number(x.replace(/,/g,"")));
        const kind=/secur|paper|share.for.share/i.test(rest)?"securities":/cash/i.test(rest)?"cash":"";
        return {raw:s,date:d?d.ms:null,nums,price,kind};
      });
      if(out.length>60)throw new Error("Enter at most 60 "+label+".");
      return out;
    }
    function unitCtx(v,mode,totalKey){
      if(mode==="percent")return {pct:true,total:10000,toU:x=>{const n=Number(String(x??"").replace(/[,%\s]/g,"")||0);if(!Number.isFinite(n)||n<0||n>100)throw new Error("Enter percentages from 0 to 100.");return Math.round(n*100);},show:u=>(u/100).toLocaleString("en-SG",{maximumFractionDigits:2})+"%"};
      if(blank(v[totalKey]))throw new Error("Enter the total number of issued voting shares (or choose percentages).");
      const total=Number(String(v[totalKey]).replace(/,/g,""));
      if(!Number.isInteger(total)||total<=0)throw new Error("Enter the total issued shares as a whole number above zero.");
      return {pct:false,total,toU:x=>{const n=Number(String(x??"").replace(/,/g,"")||0);if(!Number.isInteger(n)||n<0)throw new Error("Enter whole numbers of shares.");return n;},show:u=>u.toLocaleString("en-SG")+" shares"};
    }
    const pctTxt=(u,total)=>(Math.round(u*1000000/total)/10000).toLocaleString("en-SG",{maximumFractionDigits:4})+"%";
    const atLeast=(u,total,p)=>u*100>=p*total, over=(u,total,p)=>u*100>p*total;
    const MGO_CONSEQ="If triggered, the offeror must make a general offer for all the other voting shares (Rule 14): (1) it must be conditional on acceptances giving the offeror and concert parties MORE than 50% of the voting rights — unless the group already holds more than 50% at launch, when it is a mandatory UNconditional offer (TO slide 19); (2) generally no other condition except a merger-control condition (slide 19); (3) the price must be in cash or with a cash alternative, at not less than the highest price paid by the offeror or any concert party for voting shares during the offer period and the 6 months before the announcement (slide 20).";

    /* Core: concert aggregation + 30% test + 30–50% creeping test (TO slide 18; CS2 00:04:14–00:04:41). */
    function triggerAnalysis(ctx,offeror,concert,acquire,recent,acqDate){
      const rows=[],T=ctx.total;
      const conc=concert.reduce((a,b)=>a+b,0),before=offeror+conc,after=before+acquire;
      if(after>T)throw new Error("The holdings and acquisition add up to more than 100% of the voting shares. Check for double counting.");
      rows.push(["Step 1 · Percentages",ctx.pct?"Holdings were entered as percentages of the voting rights.":"Each holding ÷ total issued voting shares ("+T.toLocaleString("en-SG")+") × 100."]);
      rows.push(["Offeror before",ctx.show(offeror)+(ctx.pct?"":" ÷ "+T.toLocaleString("en-SG")+" = "+pctTxt(offeror,T))]);
      concert.forEach((c,i)=>rows.push(["Concert party "+(i+1)+" before",ctx.show(c)+(ctx.pct?"":" ÷ "+T.toLocaleString("en-SG")+" = "+pctTxt(c,T))]));
      rows.push(["Step 2 · Concert group before","Offeror + concert parties = "+[offeror,...concert].map(ctx.show).join(" + ")+" = "+ctx.show(before)+(ctx.pct?"":" = "+pctTxt(before,T))+". Shares held or acquired by persons acting in concert are added to the offeror’s (TO slides 18, 48)."]);
      rows.push(["Proposed acquisition",ctx.show(acquire)+(ctx.pct?"":" = "+pctTxt(acquire,T))]);
      rows.push(["Step 3 · Concert group after","Group before + acquisition = "+ctx.show(before)+" + "+ctx.show(acquire)+" = "+ctx.show(after)+(ctx.pct?"":" = "+pctTxt(after,T))]);
      if(concert.length)rows.push(["Offeror alone after (a trap — do not stop here)",ctx.show(offeror+acquire)+(ctx.pct?"":" = "+pctTxt(offeror+acquire,T))+". The rule looks at the offeror TOGETHER with its concert parties, not the offeror alone."]);
      const b30=atLeast(before,T,30),t1=!b30&&atLeast(after,T,30);
      rows.push(["Step 4 · Test 1: does the group reach 30% or more?",b30?"The group already held "+pctTxt(before,T)+" (30% or more) before this acquisition, so Test 1 is not crossed again — apply Test 2.":"Before "+pctTxt(before,T)+" < 30%; after "+pctTxt(after,T)+(t1?" ≥ 30% → TRIGGERED. “30% or more” includes exactly 30%.":" < 30% → not reached."),t1?"fail":"pass"]);
      let t2=false,windowSum=acquire;
      const inBand=b30&&!over(before,T,50);
      if(inBand){
        const counted=[],skipped=[],start=acqDate!=null?addMonths(acqDate,-6):null;
        recent.forEach(r=>{if(start!=null&&r.date!=null&&(r.date<=start||r.date>acqDate))skipped.push(r);else counted.push(r);});
        windowSum=acquire+counted.reduce((a,r)=>a+r.u,0);t2=over(windowSum,T,1);
        rows.push(["Step 5 · Test 2: more than 1% in any rolling 6 months while holding 30%–50%","Acquisitions in the window"+(start!=null?" (after "+fmtD(start)+", up to "+fmtD(acqDate)+")":" (no dates given: all listed acquisitions counted)")+": "+[...counted.map(r=>ctx.show(r.u)+(r.date!=null?" on "+fmtD(r.date):"")),ctx.show(acquire)+" (this acquisition)"].join(" + ")+" = "+ctx.show(windowSum)+(ctx.pct?"":" = "+pctTxt(windowSum,T))+(t2?" > 1% → TRIGGERED.":" — not more than 1% → not triggered (exactly 1% does not trigger).")+(skipped.length?" Outside the window, so not counted: "+skipped.map(r=>ctx.show(r.u)+" on "+fmtD(r.date)).join(", ")+".":""),t2?"fail":"pass"]);
      }else rows.push(["Step 5 · Test 2: more than 1% in 6 months",over(before,T,50)?"Not applicable: the group already holds more than 50% ("+pctTxt(before,T)+"). The 1% rule applies only while the group holds between 30% and 50%.":"Not applicable: the group held less than 30% before this acquisition, so Test 1 decides.","pass"]);
      const trig=t1||t2;
      rows.push(["Mandatory general offer?",trig?(t1?"YES — triggered: the concert group goes from "+pctTxt(before,T)+" to "+pctTxt(after,T)+", i.e. 30% or more of the voting rights (Rule 14; TO slide 18).":"YES — triggered: the group holds between 30% and 50% and acquires "+pctTxt(windowSum,T)+" (more than 1%) in a rolling 6-month period (Rule 14; TO slide 18)."):"NO — not triggered on these facts: "+(over(before,T,50)?"the group already holds more than 50%.":b30?"the group acquires not more than 1% in the 6-month window.":"the concert group stays below 30% ("+pctTxt(after,T)+")."),"final"]);
      rows.push(["What this means",trig?MGO_CONSEQ:"No mandatory offer on these facts. Re-check if the group buys more: from below 30%, any purchase that takes the GROUP to 30% or more triggers; between 30% and 50%, more than 1% in any rolling 6 months triggers (TO slide 18).","meaning"]);
      return {rows,trig,before,after,t1,t2};
    }

    /* ---------------- mgo ---------------- */
    const t=topics;
    t.mgo.fields=[
      opt(choice("mode","How does the question give the holdings?","shares",[["shares","As numbers of shares (I will enter the total issued shares)"],["percent","As percentages of the voting rights"]]),{section:"Route 1 — enter the facts as they appear in the question",help:"Choose “numbers of shares” if the question says e.g. “Lake holds 26,000,000 of 100,000,000 shares”; choose percentages if it says “Lake holds 26%”."}),
      opt(amountField("total","Total issued voting shares of the target","100000000"),{when:v=>v.mode!=="percent",section:"Route 1 — enter the facts as they appear in the question",help:"The denominator: all issued shares carrying voting rights, e.g. “the target has 100,000,000 shares in issue”."}),
      opt(amountField("offeror","Offeror’s (buyer’s) existing holding","26000000"),{section:"Route 1 — enter the facts as they appear in the question",help:"What the bidder already holds before the purchase in the question, e.g. “Lake holds 26%” → 26."}),
      opt(prompt("concertHeld","Each concert party’s existing holding (separate with ;)","2000000"),{section:"Route 1 — enter the facts as they appear in the question",help:"Holdings of persons acting in concert with the offeror (parent, subsidiaries, directors, a discretionary fund it manages, etc.), e.g. “its concert party holds 2%” → 2. Several: 2; 1.5. Leave blank if none. Use the concert-party tool if unsure whether someone is a concert party."}),
      opt(amountField("acquire","Shares (or %) the offeror or a concert party now proposes to acquire","2000000"),{section:"Route 1 — enter the facts as they appear in the question",help:"The new purchase in the question, e.g. “proposes to acquire another 2%” → 2."}),
      opt(dateField("acqDate","Date of the proposed acquisition (only for the 6-month test)","",true),{section:"Route 1 — enter the facts as they appear in the question",help:"Needed only if the group already holds 30%–50% and the question lists earlier purchases with dates."}),
      opt(prompt("recent","Earlier acquisitions by the group in the last 6 months: date and amount (separate with ;)",""),{section:"Route 1 — enter the facts as they appear in the question",help:"E.g. “1 March 2026 500000; 10 May 2026 300000” (or “1 March 2026 0.4” in percentage mode). Add “@1.20” to record the price paid — the tool then shows the minimum offer price."}),
      opt(amountField("acquirePrice","Price per share of the proposed acquisition (optional)",""),{section:"Route 1 — enter the facts as they appear in the question",help:"Only needed to work out the minimum mandatory-offer price (highest price paid in the 6 months before the announcement and during the offer period)."}),
      opt(amountField("before","Combined voting rights before acquisition (%)",""),{section:"Route 2 — I already know the group percentages",help:"Only if you have already added up the offeror and concert parties yourself."}),
      opt(amountField("after","Combined voting rights after acquisition (%)",""),{section:"Route 2 — I already know the group percentages"}),
      opt(amountField("acquired","Voting rights acquired in relevant six months (%)",""),{section:"Route 2 — I already know the group percentages"})];
    t.mgo.calculate=function(v){
      const route1=!blank(v.offeror)||!blank(v.acquire)||!blank(v.concertHeld);
      if(!route1){
        if(blank(v.before)||blank(v.after))throw new Error("Enter the holdings from the question (Route 1), or the group percentages before and after (Route 2).");
        const before=pct(v,"before"),after=pct(v,"after"),acquired=blank(v.acquired)?Math.max(0,after-before):pct(v,"acquired");
        const s=threshold(before,after,acquired),trig=!/Neither/.test(s);
        return [["Basic threshold screen",s],["Working",percent(before)+" before → "+percent(after)+" after. Relevant acquisitions: "+percent(acquired)+". Test 1: from below 30% to 30% or more. Test 2: holding 30%–50% and more than 1% acquired in 6 months (TO slide 18)."],
          ["Mandatory general offer?",trig?"YES — "+s+" (Rule 14; TO slide 18).":"NO — neither trigger is shown.","final"],["What this means",trig?MGO_CONSEQ:"No mandatory offer on these figures.","meaning"]];
      }
      const ctx=unitCtx(v,v.mode,"total");
      const conc=items(v.concertHeld,"concert-party holdings").map(x=>{if(x.nums.length!==1)throw new Error("Enter one holding per concert party, separated by semicolons.");return ctx.toU(x.nums[0]);});
      const recent=items(v.recent,"earlier acquisitions").map(x=>({...x,u:ctx.toU(x.nums[0]??0)}));
      const acqDate=blank(v.acqDate)?null:date(v.acqDate,"date of the proposed acquisition");
      const a=triggerAnalysis(ctx,ctx.toU(v.offeror),conc,ctx.toU(v.acquire),recent,acqDate);
      const prices=recent.filter(r=>r.price!=null&&(acqDate==null||r.date==null||r.date>addMonths(acqDate,-6))).map(r=>r.price);
      if(!blank(v.acquirePrice))prices.push(Number(String(v.acquirePrice).replace(/,/g,"")));
      if(a.trig&&prices.length)a.rows.splice(a.rows.length-1,0,["Minimum offer price (if announced now)","Highest price paid by the offeror or a concert party in the 6 months before the announcement (and during the offer period): max("+prices.join(", ")+") = S$"+Math.max(...prices)+" per share, in cash or with a cash alternative (TO slide 20). Use the offer-price tool for dated purchases.","final"]);
      return a.rows;
    };
    t.mgo.trap="Add the concert parties’ holdings to the offeror’s — “Lake alone holds 28%” is the classic wrong answer. “30% or more” includes exactly 30%. The more-than-1%-in-6-months rule applies only while the group holds between 30% and 50%; exactly 1% does not trigger. Above 50% neither test is triggered by further purchases.";
    t.mgo.source="SILE M&A Lecture 3 (public take-overs) slide 18 (mandatory offer triggers), 19 (conditions), 20 (offer price), 48–51 (concert parties); transcript 00:19:31–00:21:17; M&A Contact Session 2 00:01:01–00:04:41 (30% rationale; crossing 30% requires an MGO).";
    t.mgo.guide={when:"Questions asking whether a purchase triggers a mandatory general offer (MGO) — the 30% test and the 1%-in-6-months test for a group already holding 30%–50%. Enter the share numbers or percentages exactly as in the question; the tool works out every percentage and the concert-group total.",
      keywords:"mandatory offer, MGO, Rule 14, 30%, concert party, acting in concert, creeping, 1% in six months, voting rights",
      formula:["Holding % = shares held ÷ total issued voting shares × 100.","Concert group % = offeror % + each concert party % (TO slides 18, 48).","Test 1: group below 30% before and 30% or more after → MGO (TO slide 18).","Test 2: group holds 30%–50% and acquires MORE than 1% in aggregate in any rolling 6-month period → MGO (TO slide 18).","Above 50%: neither test applies to further purchases.","If triggered: offer conditional on >50% acceptances (unconditional if already >50%); cash or cash alternative; price ≥ highest paid in offer period + 6 months before announcement (TO slides 19–20)."],
      interpret:"The F. Answer line says YES or NO. For P2-MA-03 the group goes 28% → 30%, so option C (the concert group’s 30% triggers the offer) is correct; A is wrong because it looks at Lake alone and D is wrong because the 1% rule applies only to a group already at 30%–50%.",
      worked:{qid:"P2-MA-03",label:"Lake 26% + concert party 2% + new 2% → 30%",inputs:{mode:"percent",total:"",offeror:"26",concertHeld:"2",acquire:"2",acqDate:"",recent:"",acquirePrice:"",before:"",after:"",acquired:""}}};

    /* ---------------- creep ---------------- */
    t.creep.fields=[
      opt(choice("mode","How does the question give the holdings?","shares",[["shares","As numbers of shares"],["percent","As percentages"]]),{section:"Route 1 — dated purchases from the question"}),
      opt(amountField("total","Total issued voting shares","100000000"),{when:v=>v.mode!=="percent",section:"Route 1 — dated purchases from the question",help:"The denominator, e.g. “100,000,000 shares in issue”."}),
      opt(amountField("start","Group holding before the first purchase listed (offeror + concert parties)","35000000"),{section:"Route 1 — dated purchases from the question",help:"E.g. “X and its concert parties hold 35%” → 35 (percentage mode)."}),
      opt(prompt("dated","Each purchase: date and amount (separate with ;)","10 January 2026 400000; 2 April 2026 350000; 20 June 2026 300000"),{section:"Route 1 — dated purchases from the question",help:"E.g. “10 January 2026 0.4; 2 April 2026 0.35; 20 June 2026 0.3”. The tool tests every rolling 6-month window."}),
      opt(amountField("before","Combined holding immediately before latest acquisition (%)",""),{section:"Route 2 — I already know the percentages"}),
      opt(prompt("purchases","Qualifying acquisitions in that window (%, separated by semicolons)",""),{section:"Route 2 — I already know the percentages"})];
    t.creep.calculate=function(v){
      if(blank(v.start)&&blank(v.dated)){
        if(blank(v.before)||blank(v.purchases))throw new Error("Enter the starting holding and the dated purchases (Route 1), or the percentages (Route 2).");
        const b=pct(v,"before"),a=list(v.purchases,"acquisitions").map(x=>pct({value:x},"value")).reduce((s,x)=>s+x,0);
        if(a>10000)throw new Error("The acquisition percentages exceed 100%.");
        const band=b>=3000&&b<=5000,trig=band&&a>100;
        return [["Combined acquisitions",percent(a)],["Creeping screen",band?(a>100?"More than 1%: basic trigger indicated.":"1% or less: basic creeping trigger not shown."):"Outside the illustrated 30% to 50% band. Check the separate 30% test."],
          ["Mandatory general offer?",trig?"YES — more than 1% acquired in 6 months while holding 30%–50% (TO slide 18).":band?"NO — not more than 1% in the 6-month window.":"NOT under the 1% rule — the group is outside the 30%–50% band.","final"]];
      }
      const ctx=unitCtx(v,v.mode,"total"),T=ctx.total,h0=ctx.toU(v.start);
      const buys=items(v.dated,"purchases").map(x=>{if(x.date==null)throw new Error("Give a date for each purchase, e.g. 1 March 2026 500000.");return {...x,u:ctx.toU(x.nums[0]??0)};}).sort((a,b)=>a.date-b.date);
      if(!buys.length)throw new Error("Enter at least one dated purchase.");
      const rows=[["Starting group holding",ctx.show(h0)+(ctx.pct?"":" = "+pctTxt(h0,T))]];let held=h0,hit=null;
      buys.forEach((b,i)=>{
        const start=addMonths(b.date,-6),win=buys.slice(0,i+1).filter(x=>x.date>start),sum=win.reduce((s,x)=>s+x.u,0);
        const inBand=atLeast(held,T,30)&&!over(held,T,50);let res;
        if(!atLeast(held,T,30)&&atLeast(held+b.u,T,30)){res="reaches 30% or more → TRIGGERED (Test 1)";hit=hit||{i,why:"the group reaches "+pctTxt(held+b.u,T)+" (30% or more)"};}
        else if(inBand&&over(sum,T,1)){res="holding "+pctTxt(held,T)+" (30%–50%) and "+pctTxt(sum,T)+" acquired in the 6 months after "+fmtD(start)+" (> 1%) → TRIGGERED (Test 2)";hit=hit||{i,why:pctTxt(sum,T)+" (more than 1%) was acquired between "+fmtD(start)+" and "+fmtD(b.date)+" while the group held 30%–50%"};}
        else res=inBand?"6-month window total "+win.map(x=>ctx.show(x.u)).join(" + ")+" = "+pctTxt(sum,T)+" — not more than 1%":over(held,T,50)?"group above 50% — no trigger":"group below 30% and stays below";
        rows.push(["Purchase "+(i+1)+" on "+fmtD(b.date),ctx.show(b.u)+(ctx.pct?"":" = "+pctTxt(b.u,T))+". Holding before "+pctTxt(held,T)+" → after "+pctTxt(held+b.u,T)+". Window: after "+fmtD(start)+" up to "+fmtD(b.date)+": "+res+".",/TRIGGERED/.test(res)?"fail":"pass"]);
        held+=b.u;
      });
      rows.push(["Mandatory general offer?",hit?"YES — triggered by purchase "+(hit.i+1)+" on "+fmtD(buys[hit.i].date)+": "+hit.why+" (Rule 14; TO slide 18).":"NO — no purchase takes the group to 30% and no rolling 6-month window exceeds 1% while the group holds 30%–50%.","final"],
        ["What this means",hit?MGO_CONSEQ:"Purchases may continue within these limits. The slide counts acquisitions “in aggregate”; the SILE materials do not say that sales are netted off.","meaning"]);
      return rows;
    };
    t.creep.trap="The 1% rule applies only while the group (offeror + concert parties) holds between 30% and 50%. “More than 1%” — exactly 1% does not trigger. The window is any rolling 6 months, not a calendar half-year. The slide counts acquisitions in aggregate; do not net off sales unless the question says so.";
    t.creep.source="SILE M&A Lecture 3 slide 18 (“acquire in aggregate more than 1% … in any rolling 6-month period” while holding 30%–50%); slides 48–51 (concert parties).";
    t.creep.guide={when:"A group already holding 30%–50% buys more shares over time: does any rolling 6-month period exceed 1%? Enter the dates and amounts as given; the tool checks every window.",keywords:"creeping, 1%, six months, rolling, 30% to 50%, further acquisitions",
      formula:["Window for a purchase on date d = purchases after (d − 6 months) up to d.","Window total % = sum of purchases in the window ÷ total issued voting shares × 100.","Trigger: group holding 30%–50% before the purchase AND window total > 1% (TO slide 18).","Also checks Test 1: any purchase taking the group from below 30% to 30% or more."],
      interpret:"The first purchase marked TRIGGERED is the one that obliges the MGO.",worked:{qid:"P2-MA-03",label:"Option D context: group at 35% buys 0.6% then 0.5% within 6 months",inputs:{mode:"percent",total:"",start:"35",dated:"2026-01-10 0.6; 2026-05-10 0.5",before:"",purchases:""}}};

    /* ---------------- concert ---------------- */
    const relOpts=[["parent","A company with its parent, subsidiaries, fellow subsidiaries (subsidiaries of its parent) or their associated companies"],["assoc","A company with a company in which it holds 20%–50% of the equity (an associated company)"],["minor","A company with a company in which it holds less than 20% of the equity"],["finance","A person who gave financial assistance (not a bank in the ordinary course of business) for the purchase of voting rights"],["bank","A bank that gave financial assistance in the ordinary course of its business"],["directors","A company with its directors (or their close relatives and related trusts)"],["pension","A company with its pension funds or employee share schemes"],["fund","A person (e.g. a fund manager) with a fund it manages on a discretionary basis"],["adviser","A financial or professional adviser (including a stockbroker) with its client"],["targetdirs","Directors of a company subject to an offer, or who believe a bona fide offer is imminent"],["partners","Partners"],["individual","An individual with close relatives, related trusts, persons accustomed to act on his instructions and companies they control"],["other","Other relationship (e.g. friends, business associates)"]];
    const presumed={parent:"Presumed (TO slide 49): company, parent, subsidiaries, fellow subsidiaries and their associated companies.",assoc:"Presumed (TO slide 49): an associated company is one in which ownership or control is at least 20% but not more than 50% of the equity share capital.",finance:"Presumed (TO slides 49, 51): providers of financial assistance for the purchase of voting rights — but not a bank in the ordinary course of business.",directors:"Presumed (TO slide 50): a company with any of its directors, together with their close relatives and related trusts.",pension:"Presumed (TO slide 50): company with its pension funds and employee share schemes.",fund:"Presumed (TO slide 50): a person with any investment company, unit trust or other fund whose investment it manages on a discretionary basis.",adviser:"Presumed (TO slide 50): adviser with its client, in respect of the shareholdings of the adviser and persons controlling, controlled by or under the same control as it.",targetdirs:"Presumed (TO slide 51): directors of a company subject to an offer or where they believe a bona fide offer may be imminent.",partners:"Presumed (TO slide 51): partners.",individual:"Presumed (TO slide 51): an individual with close relatives, related trusts, any person accustomed to act on his instructions and companies they control."};
    const notPresumed={minor:"Not presumed: below 20% is not an associated company (associated = at least 20% but not more than 50% of equity; TO slide 49).",bank:"Not presumed: financial assistance by a bank in the ordinary course of business is expressly excluded (TO slides 49, 51).",other:"Not a presumed class: concert-party status must be shown on the facts — an agreement, arrangement or understanding to co-operate, through acquiring shares, to obtain or consolidate effective control (TO slide 48)."};
    t.concert.fields=[
      ...["relation","relation2","relation3","relation4"].map((n,k)=>({...choice(n,"Statement "+R[k]+" describes which relationship?","",relOpts),optional:true,section:"Who is presumed to act in concert? (one per statement)",help:k?"Optional: the next statement in the question.":"Pick the relationship in statement i, e.g. “an individual with any person accustomed to act on his instructions” → the individual class."})),
      opt(amountField("total","Total issued voting shares (leave blank if holdings are percentages)",""),{section:"Concert-group holding (optional)",help:"If the question gives numbers of shares, enter the total issued shares here and the holdings below as share numbers."}),
      opt(prompt("holdings","Separate group holdings, offeror first (%, or shares; separate with ;)","19; 8; 4"),{section:"Concert-group holding (optional)",help:"E.g. “Lake holds 26% and its concert party 2%” → 26; 2."}),
      opt(amountField("acquire","Proposed acquisition by any group member (same unit)",""),{section:"Concert-group holding (optional)",help:"If entered, the tool runs the full Rule 14 trigger test on the group."})];
    t.concert.calculate=function(v){
      const rows=[],ok=[],bad=[];
      ["relation","relation2","relation3","relation4"].forEach((n,k)=>{if(blank(v[n]))return;const p=presumed[v[n]];(p?ok:bad).push(R[k]);
        rows.push([k?"Presumption (statement "+R[k]+")":"Presumption",p?"Presumed to be acting in concert. "+p:notPresumed[v[n]],p?"check":"pass"]);});
      if(rows.length){
        rows.push(["Rebuttal","The presumptions apply unless the contrary is established (TO slide 49); the offeror applies to the SIC to rebut them."]);
        rows.push(["Presumed to act in concert",ok.length?(ok.length===1?ok[0]+" only":joinR(ok)):"None of the statements entered","final"],["How to choose the option","Pick the option listing exactly "+(ok.length?joinR(ok):"none")+(bad.length?" and leaving out "+joinR(bad):"")+".","meaning"]);
      }
      if(!blank(v.holdings)){
        const shareMode=!blank(v.total);
        const ctx=unitCtx(v,shareMode?"shares":"percent","total");
        const parts=items(v.holdings,"holdings").map(x=>ctx.toU(x.nums[0]??0)),sum=parts.reduce((a,b)=>a+b,0);
        if(sum>ctx.total)throw new Error("The holdings exceed 100% of voting rights. Check overlap and denominators.");
        rows.push(["Combined holding",shareMode?ctx.show(sum)+" = "+pctTxt(sum,ctx.total):percent(sum)],["Working",(shareMode?parts.map(ctx.show).join(" + ")+" = "+ctx.show(sum)+"; ÷ "+ctx.total.toLocaleString("en-SG")+" × 100":parts.map(percent).join(" + "))+". Do not double-count the same voting rights."]);
        if(!blank(v.acquire)){
          const a=triggerAnalysis(ctx,parts[0],parts.slice(1),ctx.toU(v.acquire),[],null);
          rows.push(...a.rows.filter(r=>!/^Step 1|^Offeror before|^Concert party \d/.test(r[0])));
        }else{
          rows.push(["Threshold if they are acting in concert",atLeast(sum,ctx.total,30)?"30% or more: if these parties are acting in concert, an acquisition that brings the group to 30% or more triggers a mandatory offer (Rule 14; TO slide 18). This tool does not decide whether they are in fact acting in concert.":"Below 30%: no mandatory-offer trigger on these holdings.",atLeast(sum,ctx.total,30)?"check":"pass"]);
          if(atLeast(sum,ctx.total,30)&&!over(sum,ctx.total,50))rows.push(["30%–50% band","While the group holds between 30% and 50%, acquiring more than 1% in aggregate in any rolling 6-month period also triggers a mandatory offer (TO slide 18)."]);
          if(over(sum,ctx.total,50))rows.push(["Above 50%","The more-than-1%-in-6-months limb applies only in the 30%–50% band."]);
          rows.push(["Group holding",(shareMode?pctTxt(sum,ctx.total):percent(sum))+" — enter a proposed acquisition to run the full trigger test.","final"]);
        }
      }
      if(!rows.length)throw new Error("Choose a relationship for a statement, or enter the group holdings.");
      return rows;
    };
    t.concert.guide={when:"(1) “Which parties are PRESUMED to be acting in concert?” — pick the relationship described in each statement. (2) Adding up a concert group’s holdings from share numbers or percentages and testing the 30% trigger.",keywords:"acting in concert, presumed, concert parties, associated company, discretionary fund, partners, close relatives, financial assistance, bank",
      formula:["Concert parties: persons who, under an agreement, arrangement or understanding (formal or informal), co-operate through acquiring shares to obtain or consolidate effective control (TO slide 48).","Presumed classes (rebuttable): company/parent/subsidiaries/fellow subsidiaries/associated companies (20%–50% equity); financiers of voting-share purchases (not banks in the ordinary course); company + directors (with close relatives, related trusts); company + pension funds/employee share schemes; person + discretionary fund it manages; adviser + client; directors of a target in an offer; partners; individual + close relatives, related trusts, persons accustomed to act on his instructions (TO slides 49–51).","Group % = sum of members’ holdings ÷ total voting shares × 100; then apply the 30% and 1%-in-6-months tests (TO slide 18)."],
      interpret:"F. Answer lists the statements that ARE presumed. Choose the option with exactly those numbers. A 15% shareholding is below the 20% associated-company line; ordinary-course bank lending is excluded.",
      worked:{qid:"MA-J26-32",label:"Bank (ordinary course) / discretionary fund / partners",inputs:{relation:"bank",relation2:"fund",relation3:"partners",relation4:"",total:"",holdings:"",acquire:""}}};

    /* ---------------- offerPrice ---------------- */
    t.offerPrice.fields=[t.offerPrice.fields[0],
      opt(dateField("announce","Date the offer (or possible offer) was announced","",true),{section:"Dated purchases (recommended)",help:"The look-back runs back from this date: 6 months for a mandatory offer, 3 months for a voluntary offer. The offer period starts on this date."}),
      opt(prompt("purchases","Purchases by the offeror or concert parties: date @price [shares] [cash/securities] (separate with ;)",""),{section:"Dated purchases (recommended)",help:"E.g. “15 February 2026 @1.12 500000 cash; 3 May 2026 @1.25; 20 July 2026 @1.20”. Include purchases after the announcement (offer period)."}),
      opt(amountField("total","Total issued voting shares (only for the 10% cash/securities rules)",""),{section:"Dated purchases (recommended)"}),
      {...t.offerPrice.fields[1],section:"Or: prices already inside the window",help:"Only if you have already filtered the purchases to the relevant period."}];
    t.offerPrice.calculate=function(v){
      const mgo=v.kind==="mandatory",months=mgo?6:3,rows=[];
      if(!blank(v.purchases)){
        if(blank(v.announce))throw new Error("Enter the announcement date so the look-back period can be worked out.");
        const ann=date(v.announce,"announcement"),start=addMonths(ann,-months);
        const ps=items(v.purchases,"purchases").map(x=>({...x,price:x.price??x.nums[0],shares:x.price!=null?x.nums[0]:x.nums[1]}));
        if(ps.some(p=>p.price==null||!Number.isFinite(p.price)))throw new Error("Give a price for each purchase, e.g. 1 March 2026 @1.20.");
        const inW=ps.filter(p=>p.date==null||p.date>=start),outW=ps.filter(p=>p.date!=null&&p.date<start);
        rows.push(["Step 1 · Look-back window",(mgo?"Mandatory":"Voluntary")+" offer: "+months+" months before the announcement on "+fmtD(ann)+" → from "+fmtD(start)+", plus the offer period from "+fmtD(ann)+" until the offer closes, lapses or is withdrawn (TO slides 20, 23)."]);
        rows.push(["Step 2 · Purchases counted",inW.length?inW.map(p=>"S$"+p.price+(p.date!=null?" on "+fmtD(p.date)+(p.date>=ann?" (offer period)":""):" (undated — counted)")).join("; "):"None"]);
        if(outW.length)rows.push(["Purchases ignored (too early)",outW.map(p=>"S$"+p.price+" on "+fmtD(p.date)).join("; ")+" — before "+fmtD(start)+"."]);
        if(inW.length){const hi=Math.max(...inW.map(p=>p.price));rows.push(["Minimum offer price","S$"+hi+" per share — the highest price paid by the offeror or any concert party for voting shares in the "+months+"-month look-back and the offer period. Include shares acquired by exercising convertibles, options or subscription rights (TO slides 20–21, 23–24).","final"]);}
        else rows.push(["Minimum offer price","No purchase falls in the period, so the look-back sets no floor on these facts.","final"]);
        if(!blank(v.total)){
          const T=Number(String(v.total).replace(/,/g,""));
          const cash=ps.filter(p=>p.date!=null&&p.date>=addMonths(ann,-6)&&p.kind!=="securities"&&p.shares),cs=cash.reduce((a,p)=>a+p.shares,0);
          const sec=ps.filter(p=>p.date!=null&&p.date>=addMonths(ann,-3)&&p.kind==="securities"&&p.shares),ss=sec.reduce((a,p)=>a+p.shares,0);
          rows.push(["10% cash rule (TO slide 32)","Bought for cash in the offer period and the 6 months before: "+cs.toLocaleString("en-SG")+" ÷ "+T.toLocaleString("en-SG")+" = "+pctTxt(cs,T)+(atLeast(cs,T,10)?" → 10% or more: the offer must be in cash or with a cash alternative at not less than the highest price paid (applies to voluntary offers too).":" → below 10%: this rule is not triggered."),atLeast(cs,T,10)?"fail":"pass"]);
          if(ss)rows.push(["10% securities rule (TO slide 33)","Acquired for securities in the offer period and the 3 months before: "+pctTxt(ss,T)+(atLeast(ss,T,10)?" → the same securities must be offered to all other shareholders.":" → not triggered."),atLeast(ss,T,10)?"fail":"pass"]);
        }
      }else if(!blank(v.prices)){
        const p=list(v.prices,"prices").map(sharePrice);
        rows.push(["Illustrated price floor",priceText(Math.max(...p))+" per share"],["Minimum offer price",priceText(Math.max(...p))+" per share (highest qualifying price you entered)","final"]);
      }
      rows.push(["Look-back rule",mgo?"Mandatory offer: not less than the highest price paid by the offeror or any concert party for voting shares during the offer period and the six months leading up to the announcement. Consideration must be in cash or accompanied by a cash alternative (TO slide 20).":"Voluntary offer: not less than the highest price paid by the offeror or any concert party for voting shares during the offer period and the three months leading up to the announcement. Consideration may be cash, securities or both (TO slide 23)."]);
      rows.push(["Which prices belong?",mgo?"Use qualifying purchases during the offer period and the six months before the announcement.":"Use qualifying purchases during the offer period and the three months before the announcement for the basic voluntary price rule."]);
      return rows;
    };
    t.offerPrice.guide={when:"Questions asking the minimum price for a mandatory or voluntary general offer, or whether a statement about the look-back period or form of consideration is right. Enter each purchase with its date and price; the tool picks the ones inside the window.",keywords:"offer price, highest price, look-back, six months, three months, cash alternative, securities, offer period",
      formula:["MGO floor = highest price paid by offeror or concert parties in the offer period + 6 months before announcement; cash or cash alternative (TO slide 20).","VGO floor = highest price in the offer period + 3 months before announcement; cash, securities or both (TO slide 23).","Window start = announcement date − 6 (or 3) months.","Cash rule: ≥10% bought for cash in offer period + 6 months → cash offer at not less than the highest price (TO slide 32). Securities rule: ≥10% acquired for securities in offer period + 3 months → offer the securities to all (TO slide 33)."],
      interpret:"F. Answer gives the minimum price per share. A statement putting the VGO look-back at 6 months is wrong (it is 3).",
      worked:{qid:"MA-J26-33",label:"MGO: purchases 7 months, 4 months and 1 month before announcement",inputs:{kind:"mandatory",announce:"2026-09-01",purchases:"2026-02-01 @1.40; 2026-05-01 @1.25; 2026-08-01 @1.18",total:"",prices:""}}};

    /* ---------------- acceptance ---------------- */
    t.acceptance.fields=[t.acceptance.fields[0],
      {...t.acceptance.fields[1],label:"Voting shares already held or acquired by the offeror",help:"The offeror’s own shares, including shares bought during the offer."},
      opt(prompt("concertHeld","Shares held by each concert party (separate with ;)",""),{help:"These count towards the acceptance condition with the offeror’s shares (TO slides 19, 22). Leave blank if none."}),
      {...t.acceptance.fields[2],help:"Valid acceptances received from other shareholders."},
      opt(choice("offerType","Type of offer (optional)","",[["mgo","Mandatory offer"],["vgo","Voluntary offer"]]),{help:"For a mandatory offer the tool also checks whether the group already holds more than 50% at launch (then the offer is unconditional)."}),
      t.acceptance.fields[3],t.acceptance.fields[4]];
    t.acceptance.calculate=function(v){
      const n=whole(v,"total"),own=whole(v,"held"),conc=items(v.concertHeld,"concert holdings").reduce((a,x)=>a+Math.round(x.nums[0]??0),0),acc=whole(v,"accepted");
      const higher=v.kind==="higher",p=higher?pct(v,"target"):5000,h=own+conc+acc,launch=own+conc;
      if(!n||h>n||higher&&p<=5000)throw new Error("Check total votes, valid acceptances and the selected threshold.");
      const pass=higher?BigInt(h)*10000n>=BigInt(n)*BigInt(p):h*2>n;
      const need=higher?Math.max(0,Math.ceil(n*p/10000)-h):Math.max(0,Math.floor(n/2)+1-h);
      const rows=[["Combined voting rights",percent(Math.floor(10000*h/n))],["Illustrated threshold",pass?"Met.":"Not met."],["Working",h+" voting shares out of "+n+(higher?", tested at or above "+percent(p)+".":", tested strictly above 50%.")+" = offeror "+own+(conc?" + concert parties "+conc:"")+" + acceptances "+acc+"."]];
      if(v.offerType==="mgo"&&launch*2>n)rows.push(["Mandatory unconditional offer","The offeror and concert parties already held "+pctTxt(launch,n)+" (more than 50%) when the offer was launched, so it is a mandatory UNconditional offer (TO slide 19).","check"]);
      rows.push(["Acceptance condition",pass?"MET — the group holds "+pctTxt(h,n)+(higher?" (at least "+percent(p)+").":" (more than 50%)."):"NOT MET — the group holds "+pctTxt(h,n)+"; "+need.toLocaleString("en-SG")+" more valid acceptance(s) needed"+(higher?" to reach "+percent(p)+".":" to exceed 50% (exactly 50% is not enough)."),"final"]);
      if(v.offerType==="mgo"&&higher)rows.push(["Note","A higher acceptance level (e.g. 75% or 90%) may be stipulated only in a voluntary offer (TO slide 22); a mandatory offer’s condition is more than 50% (slide 19).","check"]);
      return rows;
    };
    t.acceptance.guide={when:"Has an offer met its acceptance condition? Enter total shares, the offeror’s and concert parties’ shares and the acceptances; the tool adds them, gives the percentage and how many more acceptances are needed.",keywords:"acceptance condition, more than 50%, unconditional as to acceptances, 75%, 90%, voting rights",
      formula:["Group % = (offeror shares + concert-party shares + valid acceptances) ÷ total voting shares × 100.","MGO and VGO: condition = MORE than 50% (TO slides 19, 22); exactly 50% fails.","VGO may stipulate a higher level, e.g. 75% or 90% (TO slide 22).","MGO launched when the group already holds more than 50% → mandatory unconditional offer (TO slide 19).","Acceptances still needed = (½ × total, rounded down) + 1 − group shares."],
      interpret:"F. Answer says MET or NOT MET and how many acceptances are still needed.",worked:{qid:"MA-J26-33",label:"MGO: offeror 3,500 + concert 500 + acceptances 1,100 of 10,000",inputs:{total:"10000",held:"3500",concertHeld:"500",accepted:"1100",offerType:"mgo",kind:"basic",target:""}}};

    /* ---------------- conditions (statement bank for MGO / VGO features) ---------------- */
    const condBank=[
      ["vgoForm","VGO: price may be cash, securities or a combination",true,"VGO consideration may be cash or securities or a combination (TO slide 23)."],
      ["vgo6m","VGO: price ≥ highest paid in the offer period and the 6 months before announcement",false,"The VGO look-back is 3 months, not 6 (TO slide 23; transcript 00:14:54–00:15:16). Six months is the MGO period (slide 20)."],
      ["vgo3m","VGO: price ≥ highest paid in the offer period and the 3 months before announcement",true,"TO slide 23."],
      ["vgoMustSH","VGO: offeror MUST impose shareholder approval as a condition",false,"Other conditions MAY be stipulated (e.g. shareholders’ or regulatory approval where applicable); they are not compulsory (TO slide 22)."],
      ["vgo50","VGO: must be conditional on the group acquiring more than 50%",true,"TO slide 22."],
      ["vgoHigher","VGO: a higher acceptance level (e.g. 75% or 90%) may be set",true,"TO slide 22."],
      ["vgoSubjective","VGO: may be conditional on due diligence to the offeror’s satisfaction",false,"Conditions must not be subjective or depend on the offeror’s discretion; the SIC will not accept a DD-to-satisfaction condition (TO slide 22; transcript 00:14:21–00:14:50)."],
      ["mgo6m","MGO: price ≥ highest paid in the offer period and the 6 months before announcement",true,"TO slide 20."],
      ["mgoForm","MGO: consideration may be cash, securities or both in all cases",false,"An MGO must be in cash or accompanied by a cash alternative (TO slide 20)."],
      ["mgoCash","MGO: in cash or accompanied by a cash alternative",true,"TO slide 20."],
      ["mgo50","MGO: must be conditional on acceptances giving the group more than 50%",true,"TO slide 19 (unless the group already holds more than 50% at launch — then it is unconditional)."],
      ["mgoOther","MGO: other conditions (e.g. shareholder approval) are generally permitted",false,"Generally no other conditions except a merger-control condition (TO slide 19)."]];
    const condBase=t.conditions.calculate;
    t.conditions.fields=[...t.conditions.fields,...stmtFields(names("co",3),condBank)];
    t.conditions.calculate=function(v){return condBase(v).concat(stmtRows(v,names("co",3),condBank));};
    t.conditions.guide={when:"Statement questions about what an MGO or VGO must contain: conditions, look-back period, form of consideration. Pick what each statement says; the tool marks it and gives the combination.",keywords:"voluntary general offer, mandatory general offer, conditions, offer price, cash alternative, securities, shareholder approval, subjective condition",
      formula:["MGO: conditional on >50% (unconditional if already >50%); no other conditions except merger control; cash or cash alternative; 6-month look-back (TO slides 19–20).","VGO: conditional on >50%; higher level (75%/90%) allowed; other objective conditions may be stipulated; cash, securities or both; 3-month look-back (TO slides 22–23)."],
      interpret:"F. Answer lists the correct statements. If only one statement is correct and no option matches (e.g. MA-D25-33: only i), the question cannot be scored on the SILE materials — report it rather than guess.",
      worked:{qid:"MA-J26-33",label:"MGO statements: 6-month look-back / cash-or-securities / >50% condition",inputs:{kind:"mgo",condition:"accept",co1:"mgo6m",co2:"mgoForm",co3:"mgo50"}}};

    /* ---------------- takeover timetable (re-applied after the Paper 2 upgrade) ---------------- */
    const ttBank=[
      ["postWindow","The offer document is posted within the normal window",v=>{if(blank(v.announcement)||blank(v.posting))return "prov";const g=Math.round((date(v.posting,"posting")-date(v.announcement,"announcement"))/day);return g>=14&&g<=21;},v=>{if(blank(v.announcement)||blank(v.posting))return "Enter both dates to test it. Normal window: D+14 to D+21 (TO slide 31).";const g=Math.round((date(v.posting,"posting")-date(v.announcement,"announcement"))/day);return "Posted on D+"+g+"; the normal window is D+14 to D+21 (TO slide 31).";}],
      ["notBefore14","The offer document may not be despatched earlier than 14 days after the announcement",true,"T falls between D+14 and D+21 (TO slide 31)."],
      ["notAfter21","The offer document must not be despatched later than 21 days after the announcement",true,"T falls between D+14 and D+21 (TO slide 31)."],
      ["circularDate","The offeree (target board) circular is due by a stated date","prov","Enter the posting date and the date stated in the statement to test it."],
      ["circular14","The offeree circular must be issued within 14 days after posting the offer document",true,"T+14 (TO slide 31)."],
      ["circular14Ann","The offeree circular must be issued within 14 days after the announcement",false,"The 14 days run from posting (T), not the announcement (D) (TO slide 31)."],
      ["closeDate","The earliest (first) closing date is a stated date","prov","Enter the posting date and the date stated in the statement to test it."],
      ["open28Post","The offer must stay open at least 28 days after posting (earliest closing date T+28)",true,"T+28 is the earliest possible closing date, unless extended (TO slide 31)."],
      ["open28Ann","The offer must stay open at least 28 days after the announcement",false,"The 28 days run from posting (T+28), not from the announcement (TO slide 31)."],
      ["day60Date","The Day 60 deadline (unconditional as to acceptances) is a stated date","prov","Enter the posting date and the date stated in the statement to test it."],
      ["day60Post","Latest date to become unconditional as to acceptances = 60 days after posting/despatch",true,"T+60 (TO slide 31)."],
      ["day60Ann","Latest date to become unconditional as to acceptances = 60 days after the announcement",false,"Day 60 counts from posting (T+60), not the announcement (TO slide 31)."],
      ["closeDay60","The offer must close on Day 60",false,"T+60 is the latest date for the offer to become or be declared unconditional as to ACCEPTANCES, not a compulsory closing date; T+28 is only the earliest closing date (TO slide 31)."],
      ["settle7","Settlement is due within 7 business days after the offer becomes unconditional in all respects",true,"Slide 31 footnote."]];
    const ttNames=names("ts",5),tdNames=names("td",5);
    const needsDate=k=>["circularDate","closeDate","day60Date"].includes(k);
    t.takeover.fields=[
      opt(dateField("announcement","Firm offer announcement date (D)","2026-12-01",true),{help:"The date the offeror announces the offer, e.g. “announced on 1 October 2026”."}),
      opt(dateField("posting","Date offer document first posted / despatched (T)","2026-12-18",true),{help:"E.g. “the offer document is first posted on 20 October 2026”. All later deadlines run from this date."}),
      ...ttNames.flatMap((n,k)=>[{...choice(n,"Statement "+R[k]+" says…","",ttBank.map(b=>[b[0],b[1]])),optional:true,section:"Check the statements in the question (optional)",help:STMT_HELP},
        opt(dateField(tdNames[k],"Date stated in statement "+R[k],"",true),{section:"Check the statements in the question (optional)",when:v=>needsDate(v[n]),help:"Copy the date in the statement, e.g. “by 3 November 2026”. A time of day is not needed."})])];
    t.takeover.calculate=function(v){
      const rows=[],D=blank(v.announcement)?null:date(v.announcement,"firm offer announcement"),T=blank(v.posting)?null:date(v.posting,"first posting");
      if(D!=null){rows.push(["Target holding announcement and IFA appointed (D+1)",plusDays(D,1)],["Offer document posted (D+14 to D+21 = T)",plusDays(D,14)+" to "+plusDays(D,21)]);}
      const dyn=[...ttBank],dynV={...v};
      if(T!=null){
        if(D!=null){if(T<D)throw new Error("The first posting date must be on or after the announcement.");
          const gap=Math.round((T-D)/day);rows.push(["Posting check",(gap<14||gap>21)?"Posted on D+"+gap+": outside the normal window of D+14 to D+21. Check whether a variation applies; the later dates still run from actual posting (T).":"Posted on D+"+gap+": within the normal window of D+14 to D+21.",gap<14||gap>21?"fail":"pass"]);}
        const due={circular:T+14*day,close:T+28*day,d60:T+60*day};
        rows.push(["Offeree circular (T+14)",plusDays(T,14)],["Earliest possible closing date (T+28, unless extended)",plusDays(T,28)],["Latest date to become or be declared unconditional as to acceptances (T+60)",plusDays(T,60)],["Settlement","Within 7 business days after the offer becomes unconditional in all respects (slide 31 footnote)."],["Code references","The SILE slide labels this timetable “Rule 22” and gives days only. Sub-rule numbers (e.g. Rule 22.9 for the Day 60 rule) and any time-of-day cut-off come from the Take-over Code text, not the SILE slides — judge statements on the dates."]);
        rows.push(["Key dates","Circular by "+plusDays(T,14)+" · earliest close "+plusDays(T,28)+" · Day 60 "+plusDays(T,60),"final"]);
        const labels={circular:"offeree circular (T+14)",close:"earliest closing date (T+28)",d60:"Day 60 (T+60)"};
        ttNames.forEach((n,k)=>{const key={circularDate:"circular",closeDate:"close",day60Date:"d60"}[v[n]];if(!key)return;
          let verdict,why;
          if(blank(v[tdNames[k]])){verdict="prov";why="Enter the date stated in the statement to test it.";}
          else{const s=date(v[tdNames[k]],"date in statement "+R[k]);verdict=s===due[key];
            why="The "+labels[key]+" is "+fmtD(due[key])+"; the statement says "+fmtD(s)+(s===due[key]?" — same date.":s<due[key]?" — too early (count from posting, not the announcement?).":" — too late.")+(key==="d60"&&s===due[key]?" SILE slide 31 gives only the day; any time of day in the statement comes from the Code text, not the SILE slides, so judge the statement on its date.":"");}
          const base=ttBank.find(b=>b[0]===v[n]);dyn.push(["dyn"+k,base[1],verdict,why]);dynV[n]="dyn"+k;
        });
      }else rows.push(["Next step","Enter the actual first posting date (T) to calculate the remaining dates."]);
      return rows.concat(stmtRows(dynV,ttNames,dyn));
    };
    t.takeover.trap="Count T+14, T+28 and T+60 from the date the offer document is actually posted (T), not from the announcement (D). T+28 is only the EARLIEST closing date; the offer can be extended. T+60 is the latest date to become or be declared unconditional as to acceptances — the offer does not have to close on that day. Settlement is within 7 business days after the offer becomes unconditional in all respects. Scheme timetables are separate.";
    t.takeover.source="SILE M&A Lecture 3 slide 31 (“Indicative Timetable for General Offers (Rule 22)”: D; D+1; D+14 to D+21 = T; T+14; T+28; T+60; settlement within 7 business days) and transcript 00:19:31–00:19:57 (“familiarise yourself with the requirements of Rule 22”). The SILE slide gives days only: sub-rule numbers and any time-of-day cut-off are not in the SILE materials.";
    t.takeover.links=[];
    t.takeover.guide={when:"Dates in a general-offer timetable: posting window, offeree circular, earliest closing date, Day 60, and statements about them. Enter the announcement and posting dates from the question; the tool counts the days and tests the dates each statement gives.",keywords:"Rule 22, timetable, despatch, posting, offer document, offeree circular, first closing date, Day 60, unconditional as to acceptances, 14 days, 21 days, 28 days",
      inputs:{},formula:["D = announcement; T = date offer document posted; normal window T = D+14 to D+21 (TO slide 31).","Offeree circular: T+14.","Earliest closing date: T+28 (unless extended).","Latest date to become or be declared unconditional as to acceptances: T+60.","Settlement: within 7 business days after the offer becomes unconditional in all respects (slide 31 footnote).","Days are counted as calendar days from D or T."],
      interpret:"For P2-MA-973 (D = 1 Oct, T = 20 Oct 2026): I posted on D+19 — correct; II circular by 3 Nov — correct; III earliest close 29 Oct — wrong (17 Nov); IV Day 60 = 19 Dec — correct on the date (the time of day in IV is from the Code, not SILE); V must close on Day 60 — wrong. Answer: I, II and IV (option B).",
      worked:{qid:"P2-MA-973",label:"Announced 1 Oct 2026, posted 20 Oct 2026",inputs:{announcement:"2026-10-01",posting:"2026-10-20",ts1:"postWindow",td1:"",ts2:"circularDate",td2:"2026-11-03",ts3:"closeDate",td3:"2026-10-29",ts4:"day60Date",td4:"2026-12-19",ts5:"closeDay60",td5:""}}};

    /* ---------------- extension ---------------- */
    const extBase=t.extension.calculate;
    t.extension.calculate=function(v){return extBase(v).concat([["SILE coverage","Caution: the 14-day extension rule used here (Rule 22.6) is from the Take-over Code text, not the SILE materials. SILE slide 31 says only that T+28 is the earliest closing date “unless extended” and T+60 is the latest date to become or be declared unconditional as to acceptances. Use the timetable tool for SILE-based dates.","check"]]);};
    t.extension.source="Singapore Code on Take-overs and Mergers, Rules 22.4–22.7 and 22.9 (not reproduced in the SILE materials). SILE M&A Lecture 3 slide 31 covers only T+28 (earliest close, unless extended) and T+60.";
    t.extension.guide={when:"Only for a question that gives the Code’s extension rule itself. No SILE past question turns on it — the SILE slides do not set out extension periods.",keywords:"extension, keep open, 14 days after unconditional",formula:["Code Rule 22.6 (not in SILE): after an offer becomes unconditional as to acceptances it normally stays open at least 14 more days.","SILE slide 31: T+28 earliest close unless extended; T+60 latest date to become unconditional as to acceptances."],interpret:"Treat the result as outside the SILE materials."};

    /* ---------------- price (completion accounts: enterprise value → equity value bridge) ---------------- */
    const PS1="Step 1 — Enterprise value (base price)",PS2="Step 2 — Net debt",PS3="Step 3 — Actual working capital",PS4="Step 4 — Target working capital and the price already paid",PS5="Only if the agreement sets targets for cash or debt, or the question gives estimates (optional)";
    t.price.fields=[
      opt(amountField("enterprise","Enterprise value or base price (enter directly)","5000000"),{section:PS1,help:"E.g. “Enterprise value is S$8,000,000”. Leave blank if the question gives EBITDA and a multiple instead."}),
      opt(amountField("ebitda","EBITDA (only if the question values the business as EBITDA × multiple)",""),{section:PS1,help:"EBITDA is not mentioned in the SILE materials (PM 00:27:39–00:28:02 refers to “a multiple of net asset value or a multiple of enterprise value”). Use this only if the question supplies EBITDA and a multiple."}),
      opt(prompt("multiple","Valuation multiple (e.g. 8 or 7.5)",""),{section:PS1,help:"E.g. “valued at 8 times EBITDA” → 8."}),
      opt(amountField("cash","Actual cash at completion","200000"),{section:PS2,help:"From the completion accounts, e.g. “actual cash is S$450,000”."}),
      opt(amountField("debt","Actual debt at completion","800000"),{section:PS2,help:"E.g. “actual debt is S$1,500,000” (borrowings)."}),
      opt(amountField("netDebt","Or: net debt entered directly (negative = net cash)",""),{section:PS2,help:"Only if the question states net debt itself, e.g. “net debt of S$1,050,000” (or “net cash of S$200,000” → −200000). Leave blank to compute debt − cash."}),
      opt(amountField("actual","Actual working capital at completion (enter directly)","400000"),{section:PS3,help:"E.g. “actual working capital is S$850,000”. Leave blank to build it from the components below."}),
      opt(amountField("inventory","Inventory (stock)",""),{section:PS3,help:"Working-capital components: do NOT include cash or borrowings here — they are already in net debt (double counting). The SPA definitions control."}),
      opt(amountField("receivables","Trade receivables",""),{section:PS3}),
      opt(amountField("otherWCA","Other working-capital assets (e.g. prepayments)",""),{section:PS3}),
      opt(amountField("payables","Trade payables",""),{section:PS3}),
      opt(amountField("otherWCL","Other working-capital liabilities (e.g. accruals)",""),{section:PS3}),
      {...amountField("target","Target (agreed normal) working capital","500000"),section:PS4,help:"The pre-agreed level, e.g. “target working capital is S$1,000,000”."},
      opt(amountField("provisional","Estimated / provisional price already paid at completion","4500000"),{section:PS4,help:"E.g. “Meridian paid a provisional S$7,500,000”. Leave blank if you enter the estimates below instead."}),
      opt(amountField("targetCash","Target cash (only if the formula compares cash with a target)",""),{section:PS5,help:"Leave blank for the usual formula (add actual cash, deduct actual debt)."}),
      opt(amountField("targetDebt","Target debt (only if the formula compares debt with a target)",""),{section:PS5}),
      opt(amountField("estCash","Estimated cash used for the provisional price",""),{section:PS5}),
      opt(amountField("estDebt","Estimated debt used for the provisional price",""),{section:PS5}),
      opt(amountField("estWC","Estimated working capital used for the provisional price",""),{section:PS5})];
    t.price.calculate=function(v){
      const g=k=>blank(v[k])?0:amount(v,k),sc=k=>blank(v[k])?0:cents(v[k],k);
      const rows=[];
      // Step 1 EV
      let ev;
      const hasMult=!blank(v.ebitda)&&!blank(v.multiple);
      if(hasMult){const m=Number(String(v.multiple).replace(/[x×\s]/gi,""));if(!Number.isFinite(m)||m<=0)throw new Error("Enter the multiple as a number, e.g. 8 or 7.5.");var evM=Math.round(amount(v,"ebitda")*m);}
      if(!blank(v.enterprise)){ev=amount(v,"enterprise");rows.push(["Step 1 · Enterprise value","Entered directly: "+money(ev)+(hasMult?" (EBITDA × multiple would give "+money(evM)+"; the direct figure is used).":"")]);}
      else if(hasMult){ev=evM;rows.push(["Step 1 · Enterprise value","EBITDA × multiple = "+money(amount(v,"ebitda"))+" × "+v.multiple+" = "+money(ev)+". (EBITDA is not in the SILE materials — arithmetic only, because the question supplies it; PM 00:27:39–00:28:02 refers to multiples of net asset value or enterprise value.)"]);}
      else throw new Error("Enter the enterprise value, or EBITDA and a multiple.");
      // Step 2 net debt
      const tc=g("targetCash"),td=g("targetDebt");let nd,cash=null,debt=null;
      if(!blank(v.netDebt)){nd=cents(v.netDebt,"net debt");rows.push(["Step 2 · Net debt","Entered directly: "+money(nd)+(nd<0?" (negative = net cash of "+money(-nd)+", which increases the price).":".")]);}
      else{if(blank(v.cash)&&blank(v.debt))throw new Error("Enter actual cash and debt at completion, or net debt directly.");
        cash=g("cash");debt=g("debt");nd=(debt-td)-(cash-tc);
        rows.push(["Net debt at completion","Debt − cash = "+money(debt)+" − "+money(cash)+" = "+money(debt-cash)+((debt-cash)<0?" (net cash of "+money(cash-debt)+")":"")]);
        if(tc||td)rows.push(["Cash adjustment","Actual cash − target cash = "+money(cash)+" − "+money(tc)+" = "+money(cash-tc)],["Debt adjustment","Actual debt − target debt = "+money(debt)+" − "+money(td)+" = "+money(debt-td)+" (deducted)"],["Net debt used","("+money(debt-td)+") − ("+money(cash-tc)+") = "+money(nd)]);}
      // Step 3 WC
      let wcA;
      const comp=["inventory","receivables","otherWCA","payables","otherWCL"].some(k=>!blank(v[k]));
      if(!blank(v.actual)){wcA=cents(v.actual,"actual working capital");rows.push(["Step 3 · Actual working capital","Entered directly: "+money(wcA)]);}
      else if(comp){const a=sc("inventory"),r=sc("receivables"),o=sc("otherWCA"),p=sc("payables"),q=sc("otherWCL");wcA=a+r+o-p-q;
        rows.push(["Step 3 · Actual working capital","Inventory + trade receivables + other WC assets − trade payables − other WC liabilities = "+money(a)+" + "+money(r)+" + "+money(o)+" − "+money(p)+" − "+money(q)+" = "+money(wcA)+". Cash and borrowings are excluded (already in net debt)."]);}
      else throw new Error("Enter actual working capital, or its components.");
      const wcT=cents(v.target,"target working capital"),wc=wcA-wcT;
      rows.push(["Step 4 · Direction",wc>0?"Actual exceeds target: a working-capital SURPLUS of "+money(wc)+" INCREASES the price.":wc<0?"Actual is below target: a working-capital SHORTFALL of "+money(-wc)+" REDUCES the price.":"Actual equals target: no working-capital adjustment."]);
      rows.push(["Working capital adjustment",money(wcA)+" − "+money(wcT)+" = "+money(wc)]);
      const final=ev-nd+wc;
      rows.push(["Final price",cash!=null&&!tc&&!td?money(ev)+" + "+money(cash)+" − "+money(debt)+" + ("+money(wc)+") = "+money(final):money(ev)+" − ("+money(nd)+") + ("+money(wc)+") = "+money(final)]);
      rows.push(["Step 5 · Equity value","Enterprise value − net debt + WC adjustment = "+money(ev)+" − ("+money(nd)+") + ("+money(wc)+") = "+money(final)+(cash!=null&&!tc&&!td?"; equivalently EV + cash − debt + WC adjustment.":".")]);
      let paid=null,how="";
      if(!blank(v.provisional))paid=amount(v,"provisional");
      else if(!blank(v.estCash)||!blank(v.estDebt)||!blank(v.estWC)){
        const ec=g("estCash"),ed=g("estDebt"),ew=blank(v.estWC)?wcT:cents(v.estWC,"estimated working capital");paid=ev+(ec-tc)-(ed-td)+(ew-wcT);
        how=" (provisional price from the estimates: "+money(ev)+" + "+money(ec-tc)+" − "+money(ed-td)+" + ("+money(ew-wcT)+") = "+money(paid)+")";
      }
      rows.push(["Final consideration",money(final),"final"]);
      if(paid!=null){
        const diff=final-paid,who=diff>0?"Buyer pays seller "+money(diff):diff<0?"Seller refunds buyer "+money(-diff):"No additional payment.";
        rows.push(["Who pays whom?",who],["Step 6 · Completion payment adjustment","Final "+money(final)+" − provisional paid "+money(paid)+" = "+money(diff)+how+(diff>0?" → the buyer pays more.":diff<0?" → the seller refunds the excess.":" → no further payment.")],
          ["Payment after completion accounts",who+(diff?" (final "+money(final)+" vs "+money(paid)+" paid).":""),"final"]);
        rows.push(["How to match the option","Look for the option stating final consideration "+money(final)+" and "+(diff>0?"the buyer paying "+money(diff):diff<0?"the seller(s) refunding "+money(-diff):"no further payment")+". Options that add the working-capital shortfall, or swap who pays, are the traps.","meaning"]);
      }
      rows.push(["What this means","A working-capital shortfall against target reduces the price; a surplus increases it. More cash increases the price; more debt reduces it. Final below what was paid → seller refunds; above → buyer tops up (PM 00:28:07–00:29:17).","meaning"]);
      return rows;
    };
    t.price.trap="Use actual minus target for working capital (a shortfall reduces the price). Do not put cash or borrowings into working capital — they are already in net debt. Deduct net debt (or add net cash). Then compare the final price with the provisional amount already paid to see who pays whom. A locked box has no completion accounts — use the locked-box tool. The SPA’s definitions control.";
    t.price.source="SILE M&A Lecture 1 transcript 00:27:39–00:28:02 (valuation by a multiple of net asset value or of enterprise value), 00:28:07–00:29:17 (post-completion adjustments for “any shortfall or excess in the actual amount of working capital or cash or debt … as of the completion date versus a pre-agreed target”; completion accounts drawn up after completion; buyer and seller pay or repay the difference) and slide “SPA: Consideration” (post-completion accounts: price calculated on estimated assets and liabilities, post-closing adjustment required). EBITDA × multiple and the WC component split are arithmetic aids not found in the SILE materials.";
    t.price.guide={when:"Completion-accounts price questions: the question gives enterprise value (or EBITDA × multiple), cash and debt (or net debt), actual working capital (or its components) and a target, and what was paid at completion. Enter the figures as stated; the tool does the whole bridge.",keywords:"completion accounts, post-completion adjustment, working capital, target working capital, net debt, net cash, enterprise value, equity value, EBITDA multiple, provisional price, refund, true-up",
      formula:["Step 1: EV = given, or EBITDA × multiple (arithmetic only; EBITDA not in SILE).","Step 2: Net debt = debt − cash (negative = net cash).","Step 3: Actual WC = inventory + trade receivables + other WC assets − trade payables − other WC liabilities (no cash or debt).","Step 4: WC adjustment = actual WC − target WC (surplus +, shortfall −) (PM 00:28:07–00:28:23).","Step 5: Equity value (final consideration) = EV − net debt + WC adjustment = EV + cash − debt + WC adjustment.","Step 6: Final − provisional paid: positive → buyer pays more; negative → seller refunds (PM 00:28:33–00:28:56)."],
      interpret:"For P2-MA-964: 8,000,000 + 450,000 − 1,500,000 + (850,000 − 1,000,000) = S$6,800,000; paid S$7,500,000, so the sellers refund S$700,000 → option A.",
      worked:{qid:"P2-MA-964",label:"Meridian: EV 8m, cash 450k, debt 1.5m, WC 850k vs 1m, paid 7.5m",inputs:{enterprise:"8000000",ebitda:"",multiple:"",cash:"450000",debt:"1500000",netDebt:"",actual:"850000",inventory:"",receivables:"",otherWCA:"",payables:"",otherWCL:"",target:"1000000",provisional:"7500000",targetCash:"",targetDebt:"",estCash:"",estDebt:"",estWC:""}}};
    /* ---------------- locked box (and PCA statement classifier) ---------------- */
    const pxBank=[
      ["histBS","Price calculated from an agreed recent historical balance sheet before signing","locked","Locked box: price calculated using a recent historical balance sheet of the target before signing (PM slide “SPA: Consideration”; 00:29:51–00:30:14)."],
      ["leakage","Leakage protection: seller reimburses value transferred from the target to the seller after an agreed date","locked","Locked box: leakage protection — contractual restrictions and a seller indemnity for value leaked to the seller between the locked-box date and completion (PM 00:30:14–00:30:50)."],
      ["certainty","Price is certain when the SPA is signed","locked","Locked box: certainty of price at signing (PM slide)."],
      ["enhancedDD","Simpler and cheaper, though enhanced due diligence is usually required","locked","Locked box (PM slide; 00:30:45–00:30:50)."],
      ["complAcc","Completion accounts must be prepared to work out post-completion adjustments","pca","Post-completion accounts: completion accounts are drawn up after completion and the parties pay or repay the difference (PM 00:28:33–00:28:56)."],
      ["actualAtCompletion","Price based on the actual level of assets and liabilities at completion","pca","Post-completion accounts: price set on actual assets and liabilities at completion, estimated first then adjusted (PM slide; 00:28:07–00:28:33)."],
      ["riskToCompletion","Economic benefit and risk of the business stays with the seller until completion","pca","Post-completion accounts align economic risk with the legal completion date (PM slide; 00:28:56–00:29:05)."],
      ["delayCost","Delay in fixing the final price; costs of preparation/review and potential dispute","pca","Post-completion accounts (PM slide; 00:29:05–00:29:23)."]];
    const pxVerdict=b=>v=>(v.asked||"locked")===b;
    const pxB=pxBank.map(b=>[b[0],b[1],pxVerdict(b[2]),v=>b[3]+((v.asked||"locked")===b[2]?"":" So it does NOT describe "+((v.asked||"locked")==="pca"?"post-completion accounts":"a locked box")+".")]);
    t.locked.title="Locked box and leakage (vs completion accounts)";
    t.locked.fields=[
      opt(choice("asked","Which pricing mechanism does the question ask about?","locked",[["locked","Locked box"],["pca","Post-completion accounts (completion accounts)"]]),{help:"E.g. “statements accurately describe a ‘Locked-Box’ pricing mechanism” → locked box."}),
      ...stmtFields(names("ls",3),pxB),
      opt(amountField("lockedPrice","Agreed locked-box price (optional)",""),{section:"Leakage calculation (optional)",help:"The fixed price in the SPA based on the locked-box accounts."}),
      opt(amountField("payment","Value paid or transferred to the seller or its connected parties after the locked-box date","120000"),{section:"Leakage calculation (optional)",help:"Add up dividends, management fees, bonuses, waived debts etc. paid to the seller side after the locked-box date, e.g. “a dividend of S$500,000”."}),
      opt(amountField("permitted","Of that, agreed permitted leakage","20000"),{section:"Leakage calculation (optional)",help:"Items the SPA expressly allows (e.g. agreed salaries). Enter 0 if none."})];
    t.locked.calculate=function(v){
      const rows=[];
      if(!blank(v.payment)){
        const a=amount(v,"payment"),b=blank(v.permitted)?0:amount(v,"permitted");if(b>a)throw new Error("Permitted leakage cannot exceed the payments.");
        rows.push(["Potential non-permitted leakage",money(a-b)],["Working",money(a)+" − "+money(b)+" permitted = "+money(a-b)+". Check that each payment falls within the leakage definition."]);
        rows.push(["Seller must repay (leakage indemnity)",money(a-b),"final"]);
        if(!blank(v.lockedPrice)){const p=amount(v,"lockedPrice");rows.push(["Effective price to the seller",money(p)+" − "+money(a-b)+" = "+money(p-(a-b))+" (the price itself is fixed; leakage is repaid pound for pound under the indemnity).","final"]);}
      }
      rows.push(...stmtRows(v,names("ls",3),pxB));
      rows.push(["Locked box vs completion accounts","Locked box: price fixed on a historical (pre-signing) balance sheet; leakage protection and seller indemnity; price certain at signing; no completion accounts. Completion accounts: estimated price at completion, completion accounts prepared afterwards, price trued up to actual assets/liabilities, cash, debt and working capital (PM slide “SPA: Consideration”).","meaning"]);
      return rows;
    };
    t.locked.trap="A locked box does NOT need completion accounts — that is the post-completion accounts method. Leakage = value going to the seller side after the locked-box date; agreed permitted leakage is excluded.";
    t.locked.source="SILE M&A Lecture 1 transcript 00:28:07–00:30:50 and slide “SPA: Consideration” (post-completion accounts vs locked box; leakage protection; seller indemnity for leakage).";
    t.locked.guide={when:"(1) “Which statements describe a locked-box / post-completion accounts mechanism?” — choose the mechanism asked about and what each statement says. (2) Leakage: value paid to the seller after the locked-box date.",keywords:"locked box, leakage, permitted leakage, historical balance sheet, completion accounts, post-completion accounts, price certainty",
      formula:["Non-permitted leakage = payments/value to seller group after the locked-box date − agreed permitted leakage; repaid by the seller under the leakage indemnity (PM 00:30:14–00:30:50).","Locked box features: historical pre-signing balance sheet; leakage protection; price certainty at signing; simpler but enhanced DD (PM slide).","Completion-accounts features: price on actual assets/liabilities at completion; completion accounts and post-closing adjustment; seller bears benefit/risk until completion; delay, cost, dispute (PM slide)."],
      interpret:"F. Answer lists the statements that describe the mechanism asked about, and the leakage to be repaid.",
      worked:{qid:"MA-J26-23",label:"Locked box: leakage / historical balance sheet / completion accounts",inputs:{asked:"locked",ls1:"leakage",ls2:"histBS",ls3:"complAcc",lockedPrice:"",payment:"",permitted:""}}};

    /* ---------------- basket: de minimis, basket (tipping/deductible), cap, time limit ---------------- */
    t.basket.fields=[
      {...t.basket.fields[0],help:"Each separate warranty claim, e.g. “claims of S$75,000, S$50,000 and S$5,000” → 75000; 50000; 5000."},
      {...t.basket.fields[1],help:"De minimis: claims below this single-claim minimum are ignored entirely, e.g. “no claim under S$10,000”."},
      {...t.basket.fields[2],help:"Aggregate threshold (basket): qualifying claims must add up to more than this before anything is recoverable."},
      {...t.basket.fields[3],help:"Tipping (first dollar): once the basket is exceeded the whole amount is recoverable. Deductible (excess only): only the amount above the basket. Look for words like “from the first dollar” vs “only the excess”."},
      opt({...t.basket.fields[4],example:"120000"},{help:"Maximum total liability, e.g. “capped at S$1m”. Leave blank and use the two fields below if the cap is a % of the price."}),
      opt(t.basket.fields[5],{help:"Earlier claims already paid that count against the cap. 0 if none."}),
      opt(amountField("consideration","Purchase price (only if the cap is a % of it)",""),{section:"Cap as a percentage (optional)"}),
      opt(amountField("capPct","Cap as % of the purchase price",""),{section:"Cap as a percentage (optional)",help:"SILE examples: fundamental and tax warranties often 100% of the consideration; business warranties 20%–50% (PM 00:45:50–00:46:26)."}),
      opt(choice("basketTest","Basket wording","exceeds",[["exceeds","Claims must EXCEED the basket"],["reaches","Claims must REACH (equal or exceed) the basket"]]),{help:"Read the clause: “exceeds” vs “equals or exceeds”."}),
      opt(dateField("completion","Completion date (for the time limit)","",true),{section:"Time limit (optional)"}),
      opt(dateField("notice","Date the claim notice was given","",true),{section:"Time limit (optional)"}),
      opt(amountField("periodMonths","Claim period in the SPA (months)",""),{section:"Time limit (optional)",help:"SILE examples: business warranties usually 18 months–3 years; fundamental and tax 6–7 years; the statutory time bar for contract claims is 6 years (PM 00:46:29–00:47:06)."})];
    t.basket.calculate=function(v){
      const minimum=amount(v,"minimum"),basket=amount(v,"basket"),paid=blank(v.paid)?0:amount(v,"paid");
      const parts=String(v.claims??"").split(/[;\n]+|,\s+/).map(x=>x.replace(/S?\$|SGD/gi,"").trim()).filter(Boolean);
      if(!parts.length||parts.length>60)throw new Error("Enter 1 to 60 claim amounts separated by semicolons, new lines or “, ”.");
      const all=parts.map(value=>amount({value},"value")),qualifying=all.filter(x=>x>=minimum),excluded=all.filter(x=>x<minimum);
      const total=qualifying.reduce((a,b)=>a+b,0),tip=v.type==="tipping",reached=v.basketTest==="reaches"?total>=basket:total>basket;
      const after=reached?(tip?total:total-basket):0;
      let cap=null,capHow="";
      if(!blank(v.cap)){cap=amount(v,"cap");capHow=money(cap);}
      else if(!blank(v.consideration)&&!blank(v.capPct)){const c=amount(v,"consideration"),p=pct(v,"capPct");cap=Math.round(c*p/10000);capHow=money(c)+" × "+(p/100)+"% = "+money(cap);}
      const remaining=cap==null?null:Math.max(0,cap-paid),rec=remaining==null?after:Math.min(after,remaining);
      const rows=all.map((x,i)=>["Claim "+(i+1)+": "+money(x),x>=minimum?"≥ de minimis "+money(minimum)+" → counts":"< de minimis "+money(minimum)+" → ignored",x>=minimum?"pass":"fail"]);
      rows.push(["Step 1 · De minimis","Each claim must be at least "+money(minimum)+". Counted: "+(qualifying.map(money).join(" + ")||"none")+(excluded.length?"; ignored: "+excluded.map(money).join(", "):"")+"."],
        ["Qualifying claims",qualifying.length+" totalling "+money(total)],
        ["Step 2 · Basket",money(total)+(reached?(v.basketTest==="reaches"?" ≥ ":" > ")+money(basket)+" → basket passed. "+(tip?"Tipping basket: recover the whole qualifying total from the first dollar.":"Deductible: recover only the excess: "+money(total)+" − "+money(basket)+" = "+money(total-basket)+"."):" does not "+(v.basketTest==="reaches"?"reach ":"exceed ")+money(basket)+" → nothing recoverable yet.")],
        ["After basket",money(after)],
        ["Step 3 · Cap",cap==null?"No cap entered.":"Cap "+capHow+"; already used "+money(paid)+"; remaining "+money(remaining)+"."]);
      if(cap!=null)rows.push(["Remaining cap",money(remaining)]);
      rows.push(["Illustrated recoverable amount",money(rec)]);
      if(!blank(v.completion)&&!blank(v.notice)&&!blank(v.periodMonths)){
        const c=date(v.completion,"completion"),n=date(v.notice,"claim notice"),m=whole(v,"periodMonths"),end=addMonths(c,m);
        const inTime=n<=end;rows.push(["Step 4 · Time limit","Claim period ends "+m+" months after completion ("+fmtD(c)+") = "+fmtD(end)+"; notice given "+fmtD(n)+(inTime?" → in time.":" → OUT OF TIME: the seller is no longer liable."),inTime?"pass":"fail"]);
        if(!inTime){rows.push(["Amount the buyer can recover",money(0)+" — the claim is time-barred under the SPA.","final"]);return rows;}
      }
      rows.push(["Amount the buyer can recover",money(rec)+(cap!=null&&after>remaining?" (limited by the cap)":"")+(reached?"":" (basket not passed)"),"final"]);
      rows.push(["What this means","Order: remove claims below the de minimis → add the rest → apply the basket (tipping = all; deductible = excess only) → cap → time limit. These are the seller’s financial and time limits on warranty liability (PM slide “SPA: Limitations of Liability”).","meaning"]);
      return rows;
    };
    t.basket.trap="Apply the de minimis to each claim first, then the basket to the total of the remaining claims. Tipping = recover from the first dollar once the basket is passed; deductible = only the excess. Check whether the clause says “exceeds” or “equals or exceeds”. Then the cap, then the claim period.";
    t.basket.source="SILE M&A Lecture 1 transcript 00:44:35–00:47:37 (financial limits: de minimis, single and aggregate basket, deductible vs first dollar, caps — fundamental/tax up to 100% of consideration, business warranties 20%–50%; time limits — 6-year statutory bar, fundamental/tax 6–7 years, business 18 months–3 years) and slide “SPA: Limitations of Liability”.";
    t.basket.guide={when:"Warranty-claim calculations: several claims, a per-claim de minimis, an aggregate basket (tipping or deductible), a cap (amount or % of price) and a claim period. Enter the figures as stated.",keywords:"de minimis, basket, threshold, tipping, deductible, first dollar, excess only, cap, limitation of liability, claim period, time limit",
      formula:["Qualifying claims = claims ≥ de minimis (single-claim minimum).","Basket test: total of qualifying claims > basket (or ≥ if the clause says so).","Tipping: recoverable = whole total; deductible: recoverable = total − basket (PM 00:45:29–00:45:47).","Cap = stated amount or purchase price × cap %; recoverable = min(after basket, cap − amounts already paid).","Time limit: notice must be given within the SPA claim period after completion (PM 00:46:29–00:47:06)."],
      interpret:"F. Answer is the amount the buyer can recover. The seller limits liability by de minimis, basket, cap and time limits — and by disclosure (see the claims tool).",
      worked:{qid:"MA-D25-24",label:"Variation: claims 75k, 50k, 5k; de minimis 10k; basket 100k tipping; cap 20% of S$500k",inputs:{claims:"75000; 50000; 5000",minimum:"10000",basket:"100000",type:"tipping",cap:"",paid:"0",consideration:"500000",capPct:"20",basketTest:"exceeds",completion:"",notice:"",periodMonths:""}}};

    /* ---------------- claims: disclosure and seller limits ---------------- */
    const clBank=[
      ["cap","Seller negotiates a cap (maximum liability) on warranty claims",true,"Caps are a financial limitation of liability (PM 00:45:50–00:46:26; slide “SPA: Limitations of Liability”)."],
      ["deminimis","Seller negotiates a de minimis / basket / threshold",true,"Financial limits (PM 00:44:51–00:45:47)."],
      ["timeLimit","Seller negotiates a time limit for claims",true,"Time limits (PM 00:46:29–00:47:06)."],
      ["specificDL","Seller makes specific disclosures of known issues in a disclosure letter",true,"Disclosure against the warranties protects the seller from a claim for breach (PM 00:42:43–00:43:51; DD 00:11:29–00:11:54)."],
      ["generalDL","Seller makes general and/or specific disclosures in a disclosure letter",true,"Sellers try to broaden disclosures, including general disclosure (PM 00:43:51–00:44:05; slide “SPA: Disclosure Letter”)."],
      ["deemedDD","Information provided in due diligence is (contractually) deemed disclosed / buyer deemed aware",true,"A seller typically seeks general disclosure of all information provided in due diligence; it works if the SPA says so (PM 00:43:51–00:44:05; DD 00:11:54–00:12:10)."],
      ["qualifies","The disclosure letter qualifies the warranties by disclosing matters that would otherwise be a breach",true,"The disclosure letter is read with the SPA to qualify the warranties (PM 00:42:43–00:43:51; slide “SPA: Disclosure Letter”)."],
      ["disclosedNoBreach","The agreed disclosure qualifies the warranty for the disclosed matter (no breach for it)",true,"A matter fairly disclosed against a warranty is not a breach of it (DD 00:11:42–00:11:54)."],
      ["terminates","The disclosure letter automatically terminates the warranties",false,"It qualifies them only to the extent of what is disclosed; the warranties remain (PM slide “SPA: Disclosure Letter”)."],
      ["replaces","The disclosure letter replaces the SPA",false,"It is read together with the SPA (PM 00:44:25–00:44:31)."],
      ["preventsDD","The disclosure letter prevents the buyer from doing due diligence",false,"DD and disclosure are complementary (DD 00:10:51–00:11:29)."],
      ["lawsuitAuto","A filed lawsuit breaches the warranty regardless of disclosure",false,"Fair disclosure qualifies the warranty for that matter (DD 00:11:42–00:11:54)."],
      ["indemnityAuto","A specific indemnity arises automatically from disclosure",false,"An indemnity must be negotiated; disclosure removes the warranty claim, which is why the buyer seeks a specific indemnity (DD 00:14:46–00:15:29; 00:43:50–00:44:07)."],
      ["destroysAll","Disclosure destroys every unrelated warranty",false,"Disclosure qualifies only the warranty against which the matter is disclosed."]];
    const clBase=t.claims.calculate;
    t.claims.fields=[{...t.claims.fields[0],options:[...t.claims.fields[0].options,["limit","How can a seller limit its warranty liability? (list)"]],help:"Choose “How can a seller limit…” for a statement question on seller protections."},
      {...t.claims.fields[1],when:v=>v.route!=="limit"},...stmtFields(names("cl",4),clBank)];
    t.claims.calculate=function(v){
      let rows;
      if(v.route==="limit")rows=[["Seller’s protections","(1) Disclosure: specific disclosures, and general disclosure (e.g. everything provided in due diligence, public searches) if the SPA deems it disclosed — a fairly disclosed matter is not a breach (PM 00:42:43–00:44:31). (2) Financial limits: de minimis (single claim and basket), threshold/deductible, caps (PM 00:44:35–00:46:26). (3) Time limits: claim period, statutory 6-year bar (00:46:29–00:47:06). (4) Others: no indirect/consequential loss, change in law (slide “SPA: Limitations of Liability”)."]];
      else{rows=clBase(v);if(v.route==="warranty"&&v.disclosure==="yes")rows.push(["Effect of the disclosure","No breach of that warranty for the disclosed matter, so no warranty claim for it. To keep protection the buyer must negotiate a specific indemnity (or a price adjustment / restructure).","final"]);
        if(v.route==="warranty"&&v.disclosure==="no")rows.push(["Effect","A warranty claim is possible if the warranted fact was untrue — subject to loss and the limitation clauses (use the basket tool for amounts).","final"]);}
      return rows.concat(stmtRows(v,names("cl",4),clBank,true));
    };
    t.claims.guide={when:"(1) Does a disclosed matter give a warranty claim? (2) How can a seller limit its liability? (3) What does a disclosure letter do? For single-answer questions enter options A–D in the statement slots in order.",keywords:"warranty, disclosure letter, fairly disclosed, general disclosure, specific disclosure, indemnity, limitation of liability, cap",
      formula:["Fair disclosure against a warranty → no breach for that matter (DD 00:11:42–00:11:54).","Buyer’s fix for a known problem: specific indemnity, price adjustment or restructure (DD 00:14:46–00:15:29).","Seller limits: disclosure (specific; general incl. DD material if agreed), de minimis/basket/threshold, caps, time limits, other exclusions (PM 00:42:43–00:47:37)."],
      interpret:"F. Answer gives the correct statements, or the best option for single-answer questions.",
      worked:{qid:"MA-D25-24",label:"Seller limits: cap / deemed DD disclosure / specific disclosure",inputs:{route:"limit",disclosure:"",cl1:"cap",cl2:"deemedDD",cl3:"specificDL",cl4:""}}};

    /* ---------------- shares: stamp duty and transfer steps ---------------- */
    const shBank=[
      ["transferForm","Seller executes and delivers a share transfer form (with share certificate)",true,"PM 00:48:19–00:48:32; slide “SPA: Completion”."],
      ["boardRes","Target’s board passes resolutions approving the share transfer",true,"PM 00:48:32–00:48:44; slide “SPA: Completion”."],
      ["stampDuty","Stamp duty is paid on the instrument of transfer / on the share purchase",true,"0.2% of the higher of consideration and value (PM 00:13:54–00:14:10; Tax L2 slide 9)."],
      ["acraEROM","Notice of transfer lodged with ACRA; transfer effective when ACRA updates the EROM",true,"PM 00:48:56–00:49:18; slide “SPA: Completion”."],
      ["effectiveSigning","The transfer is legally effective when the transfer form is signed",false,"It is effective when the electronic register of members is updated (PM 00:49:08–00:49:18)."],
      ["noStamp","No stamp duty is payable on a share sale",false,"Stamp duty applies to a share acquisition (PM slide “Methods of Acquisition” item 6)."]];
    t.shares.fields=[opt({...t.shares.fields[0],example:"150000"},{help:"The consideration in the SPA."}),opt({...t.shares.fields[1],example:"200500"},{help:"Market value of the shares; if there is no market value, net asset value is used (typically for a company incorporated more than 18 months — PM 00:13:54–00:14:10; Tax L2 slide 9)."}),
      {...choice("target","Whose shares are being transferred? (check this first)","sg",[["sg","Shares in a Singapore company"],["foreignReg","Shares in a foreign company with a share or branch register in Singapore"],["foreignNo","Shares in a foreign company with NO Singapore register"]]),help:"E.g. 'its wholly-owned Hong Kong subsidiary' with no Singapore register → the third option (Tax L2 slide 9).",optional:true},
      opt(t.shares.fields[2],{help:"Signed in Singapore → 14 days; signed overseas → 30 days after receipt in Singapore (Tax L2 slide 8, s 46 SDA)."}),t.shares.fields[3],...stmtFields(names("sh",3),shBank)];
    t.shares.calculate=function(v){
      const rows=[];
      if(v.target==="foreignNo"&&(!blank(v.price)||!blank(v.value))){
        rows.push(["Stamp duty payable","None: outside the charge. Duty applies to instruments transferring shares in a Singapore company, or in a foreign company that keeps a share or branch register in Singapore (Tax L2 slide 9).","final"]);
      }else if(!blank(v.price)||!blank(v.value)){
        const price=blank(v.price)?0:amount(v,"price"),value=blank(v.value)?0:amount(v,"value"),base=Math.max(price,value),exact=Math.round(base*0.002),rounded=Math.max(1,Math.floor(base/50_000))*100;
        rows.push(["Dutiable amount",money(base)+" (the higher amount) — higher of consideration "+money(price)+" and value "+money(value)+"."],
          ["Ordinary share duty",money(rounded)+" at 0.2%: "+money(base)+" × 0.2% = "+money(exact)+(exact!==rounded?"; IRAS practice rounds down to the whole dollar with a SGD 1 minimum (rounding is not in the SILE materials).":"")],
          ["Stamp duty payable",money(rounded)+" (0.2% × "+money(base)+")","final"]);
        if(!blank(v.event)&&v.place){const days=v.place==="overseas"?30:14;rows.push(["Ordinary stamping deadline",plusDays(date(v.event,"the relevant signing or receipt date"),days)+" ("+days+" days after the date entered; Tax L2 slide 8).","final"]);}
      }
      rows.push(["Share transfer steps","(1) Share transfer form and share certificate; (2) target board resolutions approving the transfer (and new directors); (3) payment of stamp duty; (4) lodgement with ACRA — the transfer is effective when the electronic register of members is updated (PM 00:48:19–00:49:18; slide “SPA: Completion”)."]);
      rows.push(...stmtRows(v,names("sh",3),shBank));
      if(rows.length===1)rows.push(["Next step","Enter the price and value to compute stamp duty, or pick the statements to check."]);
      return rows;
    };
    t.shares.source="SILE M&A Lecture 1 transcript 00:13:54–00:14:30 (0.2% of the higher of consideration and value; NAV basis; business sale duty depends on assets), 00:48:19–00:49:18 and slide “SPA: Completion”; Taxation Lecture 2 slides 8–9 (s 46 SDA: 14 days if executed in Singapore, 30 days after receipt if executed overseas; 0.2% on the higher of consideration and market value; NAV proxy). Rounding to whole dollars is IRAS practice, not in the SILE materials.";
    t.shares.links=[];
    t.shares.guide={when:"Share-sale completion: stamp duty on a share transfer (rate, base, deadline) and the transfer steps (form, board resolution, stamp duty, ACRA/EROM). Enter the price and value as given.",keywords:"stamp duty, share transfer, 0.2%, net asset value, instrument of transfer, ACRA, EROM, electronic register of members, board resolution",
      formula:["Stamp duty = 0.2% × higher of (consideration, value of shares) (PM 00:13:54; Tax L2 slide 9).","Value = market value; if none, net asset value as a proxy (Tax L2 slide 9).","Deadline: 14 days after execution in Singapore; 30 days after receipt in Singapore if executed overseas (Tax L2 slide 8).","Business (asset) sale: duty only if the assets include Singapore immovable property or shares (PM 00:14:14–00:14:29)."],
      interpret:"F. Answer gives the duty and deadline, or the correct statements.",
      worked:{qid:"MA-J26-24",label:"Transfer form / board resolutions / ACRA–EROM",inputs:{price:"",value:"",place:"",event:"",sh1:"transferForm",sh2:"boardRes",sh3:"acraEROM"}}};

    /* ---------------- structure: share vs business sale statements ---------------- */
    const S=v=>v.route==="shares";
    const sbBank=[
      ["spaShareholders","The SPA is entered into with the target’s shareholders",v=>S(v),v=>S(v)?"In a share sale the sellers are the shareholders (PM 00:24:00–00:24:17).":"In a business sale the seller is the target company itself, not its shareholders (PM slide “Methods of Acquisition”; 00:24:09–00:24:17)."],
      ["pickChoose","Buyer can pick and choose the assets and/or liabilities it acquires",v=>!S(v),v=>S(v)?"No: in a share sale the buyer takes the company “lock, stock and barrel” (PM slide item 1).":"Yes: cherry-picking assets and liabilities (PM slide item 1)."],
      ["identifyAssets","Buyer must identify the assets (and liabilities) it wishes to acquire",v=>!S(v),v=>S(v)?"No: a share buyer acquires the whole company; it does not select assets.":"Yes: in a business sale the buyer identifies the assets to take."],
      ["noLiabsUnless","Buyer does not assume the target’s liabilities unless agreed",v=>!S(v),v=>S(v)?"No: in a share sale all liabilities stay in the company the buyer now owns.":"Yes: liabilities pass only if agreed (PM slide item 1)."],
      ["allAssetsLiabs","Buyer acquires all the target’s assets and liabilities",v=>S(v),v=>S(v)?"Yes: buying the shares means owning the company with all its assets and liabilities.":"No: only the agreed assets and liabilities pass."],
      ["paidShareholders","Consideration is paid to the selling shareholders",v=>S(v),v=>S(v)?"Yes: proceeds go to the shareholders (PM slide item 3).":"No: in a business sale the proceeds go to the company (PM slide item 3)."],
      ["paidTarget","Consideration is paid to the target company",v=>!S(v),v=>S(v)?"No: in a share sale the proceeds go to the shareholders (PM slide item 3).":"Yes: proceeds go to the company (PM slide item 3)."],
      ["employeesNoAction","No action is needed to transfer the employees",v=>S(v),v=>S(v)?"Yes: the employer does not change (PM slide item 7; 00:14:32–00:15:01).":"No: employees transfer under s 18A Employment Act or are re-employed (PM slide item 7)."],
      ["stampAssets","Stamp duty depends on the nature of the assets acquired",v=>!S(v),v=>S(v)?"No: on a share sale stamp duty is 0.2% on the shares (PM slide item 6).":"Yes: business-sale duty depends on the assets (PM slide item 6; 00:14:14–00:14:29)."],
      ["stampShares","Stamp duty is payable on the purchase of shares",v=>S(v),v=>S(v)?"Yes: 0.2% of the higher of consideration and value (PM 00:13:54).":"Only if the assets include shares or Singapore immovable property."],
      ["remainsTenant","The target remains the tenant/contracting party; check the change-of-control clause",v=>S(v),v=>S(v)?"Yes: the company stays the contracting party; review change-of-control provisions (DD 00:07:45–00:08:30; 00:20:53–00:21:00).":"In a business sale the lease must be assigned/novated with consent."],
      ["leaseAssigned","The lease is automatically assigned to the buyer",false,"No: in a share sale nothing is assigned — the company remains the tenant; in a business sale assignment needs the landlord’s consent."],
      ["consentIrrelevant","The change-of-control consent clause is irrelevant when shares change hands",false,"Wrong: a change-of-control clause is triggered precisely by a change in shareholding (DD 00:07:45–00:08:30)."],
      ["leaseTerminates","The lease automatically terminates on every sale of shares",false,"Wrong: the lease continues; only its terms (e.g. a change-of-control clause) can give the landlord a right."]];
    const sbBase=t.structure.calculate;
    t.structure.fields=[{...t.structure.fields[0],help:"Share sale: the buyer buys shares from the shareholders. Business/asset sale: the company sells assets/business."},t.structure.fields[1],...stmtFields(names("sb",4),sbBank)];
    t.structure.calculate=function(v){return sbBase(v).concat(stmtRows(v,names("sb",4),sbBank,true));};
    t.structure.guide={when:"Statement questions comparing a share acquisition with a business (asset) acquisition: who is the seller, who gets the money, selecting assets/liabilities, employees, stamp duty, contracts/leases.",keywords:"share sale, business sale, asset acquisition, cherry-pick, consideration paid to, employees, s 18A, stamp duty, change of control, lease",
      formula:["PM slide “Methods of Acquisition”: 1 selection of assets/liabilities (share No / business Yes); 2 disruption (minimal / probable); 3 proceeds (to shareholders / to company); 4 minority objections; 5 GST (none / possible exemption); 6 stamp duty (yes / depends on assets); 7 employees (no change / s 18A EA)."],
      interpret:"F. Answer lists the correct statements, or the best option where you entered options A–D.",
      worked:{qid:"MA-J26-22",label:"Share sale: all assets & liabilities / paid to target / stamp duty",inputs:{route:"shares",focus:"all",sb1:"allAssetsLiabs",sb2:"paidTarget",sb3:"stampShares",sb4:""}}};

    /* ---------------- preemption ---------------- */
    const peBank=[
      ["firstOpportunity","The non-selling shareholder has the first opportunity to consider buying",true,"Both ROFO and ROFR give the non-selling party the first opportunity (JV slide “Pre-emption rights”)."],
      ["noThirdParty","Selling shareholder offers on its own terms without first finding a third-party buyer",v=>v.kind==="rofo",v=>v.kind==="rofo"?"Right of first offer: the seller is not obliged to identify a third-party purchaser first (JV slide).":"That is a right of first OFFER; under a right of first refusal the seller must first identify a bona fide third-party purchaser (JV slide)."],
      ["thirdPartyFirst","Selling shareholder must first find a third-party buyer, then offer on the same terms",v=>v.kind==="rofr",v=>v.kind==="rofr"?"Right of first refusal: the seller must identify a bona fide third-party purchaser before the right arises (JV slide).":"That is a right of first REFUSAL; under a ROFO no third-party buyer is needed first (JV slide)."],
      ["afterRofo","If not accepted, seller may sell to a third party at not less than the price offered",v=>v.kind==="rofo",v=>v.kind==="rofo"?"ROFO (JV slide).":"That describes a ROFO; under a ROFR the seller may sell only to the specified third party at the notice price."],
      ["afterRofr","If not exercised, seller may sell only to the specified third party at the notice price",v=>v.kind==="rofr",v=>v.kind==="rofr"?"ROFR (JV slide).":"That describes a ROFR; under a ROFO the seller may sell to any third party at not less than the price offered."]];
    const peBase=t.preemption.calculate;
    t.preemption.fields=[{...t.preemption.fields[0],help:"The right the question asks about: “right of first offer” (ROFO) or “right of first refusal” (ROFR)."},opt(t.preemption.fields[1],{help:"Has the seller already found a bona fide third-party buyer?"}),...stmtFields(names("pe",3),peBank)];
    t.preemption.calculate=function(v){return (blank(v.third)?[]:peBase(v)).concat(stmtRows(v,names("pe",3),peBank));};
    t.preemption.guide={when:"Statement questions on a right of first offer (ROFO) or right of first refusal (ROFR) in a shareholders’ agreement.",keywords:"pre-emption, right of first offer, right of first refusal, ROFO, ROFR, transfer notice, third-party buyer",
      formula:["ROFO: seller not obliged to find a third party first; non-seller has first opportunity; if not accepted, seller may sell to a third party at not less than the price offered (JV slide “Pre-emption rights”).","ROFR: seller must first identify a bona fide third-party purchaser; non-seller has first opportunity; if not exercised, seller may sell only to that third party at the notice price (JV slide)."],
      interpret:"F. Answer lists the statements that describe the right asked about.",worked:{qid:"MA-D25-28",label:"ROFR statements",inputs:{kind:"rofr",third:"",pe1:"firstOpportunity",pe2:"noThirdParty",pe3:"thirdPartyFirst"}}};

    /* ---------------- deadlock ---------------- */
    const dlBank=[
      ["escalation","Escalate to senior officers to negotiate in good faith",true,"“Internal escalation” is a mechanism enabling continuity (JV slide “Mechanisms enabling continuity”)."],
      ["mediation","Refer the deadlock to mediation or expert determination",true,"JV slide “Mechanisms enabling continuity”."],
      ["windingUp","Wind up the JV company if the deadlock is unresolved (after a stated period)",true,"Winding up is a “divorce” mechanism (JV slide “Divorce mechanisms”). Winding up follows the statutory process."],
      ["windOrSale","Wind up or sell the JV company if the partners cannot resolve the deadlock",true,"Winding up and sale of the JV company are divorce mechanisms (JV slide)."],
      ["putCall","A put or call option triggered by an unresolved deadlock",true,"Put/call options are divorce mechanisms (JV slide)."],
      ["shootout","One party acquires the other’s shares through a “shoot-out” procedure",true,"“Shoot-out” procedures are listed divorce mechanisms (JV slide; JV 00:35:58–00:36:02). The SILE materials do not explain their mechanics."],
      ["multichoice","A “multi-choice” procedure",true,"JV slide “Divorce mechanisms”."],
      ["casting","An additional (casting) vote or an independent director’s swing vote",true,"JV slide “Mechanisms enabling continuity”."],
      ["panel","Refer to a dispute review panel",true,"JV slide “Mechanisms enabling continuity”."],
      ["roulette","Russian roulette: one party names a price; the other elects to buy or sell at that price","prov","Consistent with a buy-sell “shoot-out” type procedure, which the slides list; the name and mechanics are not described in the SILE materials."],
      ["texasLower","Texas shoot-out: the LOWER sealed bidder buys the higher bidder’s shares",false,"In the usual form the HIGHER bidder buys the other’s shares at its bid. (Mechanics are not described in the SILE materials, but “lower bidder buys” defeats the purpose of a sealed-bid buy-out.)"],
      ["texasHigher","Texas shoot-out: the higher sealed bidder buys the other party’s shares","prov","The usual form; the SILE materials only name shoot-out procedures."],
      ["designAvoid","Design the management structure so deadlock does not arise (e.g. one party has control)",true,"JV slide “Designs to avoid deadlocks”."]];
    const dlBase=t.deadlock.calculate;
    t.deadlock.fields=[opt(t.deadlock.fields[0]),opt(t.deadlock.fields[1]),...stmtFields(names("dl",6),dlBank)];
    t.deadlock.calculate=function(v){
      const rows=(blank(v.trigger)&&blank(v.escalated))?[]:dlBase(v);
      rows.push(["Course framework","Three ways to deal with deadlock: (1) design the structure to avoid it; (2) mechanisms enabling the JV to continue — additional vote, independent director’s swing vote, internal escalation, dispute review panel, mediation or expert determination; (3) “divorce” — winding up, sale of the JV company, put/call options, “shoot-out” and “multi-choice” procedures (JV slides “Dealing with deadlocks” to “Divorce mechanisms”)."]);
      return rows.concat(stmtRows(v,names("dl",6),dlBank));
    };
    t.deadlock.guide={when:"Which mechanisms can resolve a JV deadlock? Pick what each statement describes (up to six).",keywords:"deadlock, escalation, senior officers, mediation, expert determination, winding up, shoot-out, Russian roulette, Texas shoot-out, put option, call option, divorce",
      formula:["Avoid: clear control, area leadership, executive-level decisions, fewer reserved matters.","Continue: additional vote, swing vote, internal escalation, dispute review panel, mediation/expert determination.","Divorce: winding up, sale of JV company, put/call options, shoot-out, multi-choice (JV slides)."],
      interpret:"F. Answer lists the correct mechanisms. Russian roulette/Texas shoot-out mechanics are outside SILE — the tool flags them provisional; “lower bidder buys” is wrong.",
      worked:{qid:"P2-MA-971",label:"Alpha/Beta 50:50 — six descriptions",inputs:{trigger:"",escalated:"",dl1:"escalation",dl2:"mediation",dl3:"roulette",dl4:"texasLower",dl5:"putCall",dl6:"windingUp"}}};
    for(const id of ["roulette","shootout","option","tag","board","dilution","accession","shareholderVote"]){
      const g={roulette:"Buy-sell clause arithmetic (who buys, total price). The SILE course only names “shoot-out” procedures.",shootout:"Sealed-bid buy-out arithmetic (who buys, total price). Mechanics are not in the SILE materials.",option:"Put and call options: who buys and the total exercise price (JV slides list put/call options among divorce and default mechanisms).",tag:"Tag-along (minority joins a majority sale on the same terms) and drag-along (majority obliges others to sell at the same price) — JV slides “Tag-along right”, “Drag-along right”.",board:"Board voting with a veto or required affirmative vote.",dilution:"Percentage before and after a share issue: held ÷ total × 100. Protection against dilution is a minority right to negotiate (JV slide “What to negotiate for”).",accession:"Whether a new shareholder is bound by the shareholders’ agreement (only if it accedes) — the constitution binds all members (JV slide).",shareholderVote:"Whether a resolution passes a percentage threshold and any separate consent (reserved matters)."}[id];
      t[id].guide={when:g,formula:[g],interpret:"Read the working rows; the actual clause controls."};
    }

    /* ---------------- amendment ---------------- */
    const amBank=[
      ["conBindsAll","The constitution binds all shareholders, including future shareholders",true,"Constitutions are regulated by the Companies Act and bind all shareholders, including future shareholders (JV slide “Relationship between shareholders’ agreement and constitution”)."],
      ["conVsSha","Constitution binds all shareholders (incl. future); the SHA binds only its parties",true,"JV slide; JV 00:04:07–00:04:27."],
      ["conAmendSR","The constitution can be amended by special resolution (at least 75%) in general meeting",true,"Shareholders with at least 75% of the voting rights can amend it (JV slide)."],
      ["conAmendOR","The constitution can be amended by ordinary resolution",false,"An ordinary resolution (more than 50%) is not enough; at least 75% (special resolution) is needed (JV slide)."],
      ["shaConsent","The SHA can (generally) only be amended with the consent of its parties",true,"An SHA is governed solely by contract law and binds only its parties, so it is varied by them (JV slide)."],
      ["shaBySR","The SHA can be amended by a special resolution of the company",false,"A company resolution does not vary a contract between the shareholders (JV slide: SHA governed solely by contract law)."],
      ["shaBindsFuture","The SHA automatically binds future shareholders",false,"It binds only its parties; a new shareholder is bound only if it accedes (JV slide)."]];
    const amBase=t.amendment.calculate;
    t.amendment.fields=[opt(t.amendment.fields[0]),...t.amendment.fields.slice(1,3).map(f=>opt(f)),opt(t.amendment.fields[3]),...stmtFields(names("am",3),amBank)];
    t.amendment.calculate=function(v){
      let rows=[];
      if(!blank(v.document)&&(v.document==="sha"||!blank(v.forVotes)||!blank(v.against)))rows=amBase(v);
      if(v.document!=="sha"&&!blank(v.forVotes)){const a=whole(v,"forVotes"),b=whole(v,"against");rows.push(["Special resolution?",4*a<3*(a+b)?"NOT passed: "+percent(10000*a/(a+b))+" is below 75%.":"Passed: "+percent(10000*a/(a+b))+" is at least 75%.","final"]);}
      return rows.concat(stmtRows(v,names("am",3),amBank));
    };
    t.amendment.guide={when:"Statement questions on the constitution versus the shareholders’ agreement (who is bound, how each is amended), and whether a vote passes 75%.",keywords:"constitution, shareholders’ agreement, special resolution, 75%, ordinary resolution, future shareholders, amend",
      formula:["Constitution: Companies Act; binds all shareholders incl. future; amended by ≥75% (special resolution) (JV slide).","SHA: contract; binds only its parties; amended with the parties’ consent (JV slide).","Special resolution test: votes for ÷ votes cast ≥ 75%."],
      interpret:"F. Answer lists the correct statements.",worked:{qid:"MA-SQ-02",label:"I binds future / II SHA by consent / III ordinary resolution",inputs:{document:"",forVotes:"",against:"",consent:"",am1:"conBindsAll",am2:"shaConsent",am3:"conAmendOR"}}};

    /* ---------------- minority protections (new) ---------------- */
    const miBank=[
      ["board","Board representation (right to appoint a director)",true,"JV slide “What to negotiate for”."],
      ["info","Information rights (regular information from the JV company)",true,"JV slide “What to negotiate for”."],
      ["boardInfo","Board representation and information rights",true,"JV slide “What to negotiate for”."],
      ["reserved","Reserved matters needing the minority’s (or all shareholders’) consent — a veto",true,"Major business decisions (reserved matters) – veto right (JV slide)."],
      ["antiDilution","Protection against dilution by later share issues (e.g. pre-emptive rights on new shares)",true,"JV slide “What to negotiate for”."],
      ["tag","Tag-along right if the majority sells to a third party",true,"A sensible precaution for a minority so it is not locked in with a newcomer (JV slide “Tag-along right”)."],
      ["exit","Exit rights (e.g. a put option for the minority)",true,"JV slide “What to negotiate for” (exit)."],
      ["safeguards","Safeguards against breaches by the majority shareholder",true,"JV slide."],
      ["transferRestrictMinority","Transfer restrictions on the minority shareholder’s own shares",false,"Restrictions on the minority’s shares limit the minority; they protect the other side, not the minority."],
      ["callMajority","A call option letting the majority buy out the minority",false,"A call option held by the majority benefits the majority (CS2 00:05:32–00:06:28)."],
      ["rightsIssueMajority","Majority right to conduct a rights issue (minority pays fair value)",false,"Majority control of share issues creates dilution risk for the minority."],
      ["dragMajority","A drag-along right for the majority",false,"Drag-along enables the majority to deliver 100% to a buyer (JV slide “Drag-along right”)."]];
    t.minority=spec(equity,"Minority shareholder protections in a JV",/\b(?:minority (?:shareholder )?protection|minority rights|reserved matters?|information rights|board representation|anti.?dilution)\b/i,
      "A minority’s statutory rights are limited, so stronger rights are negotiated in the shareholders’ agreement: board seats, information, reserved-matter vetoes, anti-dilution, tag-along and exit.",
      [opt(amountField("stake","Minority’s shareholding (%)","30"),{help:"E.g. “your client will hold 30%”. Used to check the statutory blocking power over special resolutions (more than 25%)."}),...stmtFields(names("mi",4),miBank)],
      v=>{const rows=[];
        if(!blank(v.stake)){const s=pct(v,"stake");rows.push(["Can the minority block a special resolution (75%)?",s>2500?"Yes — more than 25%":"No — 25% or less","final"],["Statutory position",s>2500?"Holds "+percent(s)+" (> 25%): can block decisions needing 75% approval, e.g. amending the constitution (JV slide “Minority protection under Companies Act”).":"Holds "+percent(s)+" (25% or less): cannot block a special resolution alone."],["Other statutory rights","Call meetings, information or investigations; derivative action; unfair prejudice remedy; just-and-equitable winding up (JV slide)."]);}
        rows.push(["What to negotiate for","Board representation; information rights; reserved matters (veto); protection against dilution; safeguards against majority breaches; exit (JV slide “What to negotiate for”)."]);
        return rows.concat(stmtRows(v,names("mi",4),miBank));},
      "Rights that favour the majority (call option over the minority’s shares, drag-along, majority control of share issues, transfer restrictions on the minority) are not minority protections.",
      "SILE M&A Lecture 4 (JV) slides “Minority protection”, “Minority protection under Companies Act”, “What to negotiate for”, “Tag-along right”; JV transcript 00:10:02–00:12:16; M&A Contact Session 2 00:05:22–00:06:28.");
    t.minority.guide={when:"“Which rights should a minority shareholder negotiate for?” statement questions.",keywords:"minority shareholder, protections, reserved matters, veto, board representation, information rights, tag-along, dilution",
      formula:["Negotiate for: board representation; information rights; reserved matters (veto); anti-dilution; safeguards; exit (JV slide).","Statutory: > 25% blocks 75% decisions; meetings/information/investigations; derivative action; unfair prejudice; just-and-equitable winding up (JV slide)."],
      interpret:"F. Answer lists the protections that favour the minority.",worked:{qid:"MA-SQ-10",label:"30% client: reserved matters / director + information / majority call option",inputs:{stake:"30",mi1:"reserved",mi2:"boardInfo",mi3:"callMajority",mi4:""}}};

    /* ---------------- maDiligenceJV: statement banks ---------------- */
    const fsBank=[
      ["rectify","Require the seller to rectify the issues (before completion)",true,"Condition for closing: the seller remedies the problem before completion (DD 00:42:44–00:43:14)."],
      ["indemnity","Seek an indemnity from the seller for losses from the findings",true,"Specific indemnity (DD 00:43:50–00:44:07)."],
      ["reducePrice","Negotiate a reduction in the price",true,"Adjust the price (DD 00:40:12–00:41:00)."],
      ["walk","Do not proceed if the findings are material and cannot be dealt with",true,"Walk away (DD 00:45:10–00:45:31)."],
      ["escrow","Escrow or holdback of part of the price",true,"DD 00:44:07–00:44:41."],
      ["earnout","Earn-out",true,"DD 00:43:14–00:43:50."],
      ["restructure","Restructure as a business sale to leave the liability behind",true,"DD 00:41:04–00:42:19."],
      ["cpConsent","Make the counterparty’s waiver / regulator’s consent a condition precedent to completion",true,"Consents identified in DD become CPs to completion (PM 00:31:40–00:33:24)."],
      ["workWaiver","Work with the seller and target to obtain the counterparty’s waiver","prov","Implicit in satisfying the consent CP (PM 00:31:40–00:32:01); not listed as a separate method in the SILE materials."],
      ["indemnityNoConsent","Seller indemnity for loss if the waiver/consent is not obtained but completion proceeds","prov","If completion proceeds without consent the breach becomes the buyer’s post-completion risk (PM 00:32:01–00:32:22), so a specific indemnity is the natural protection (DD 00:43:50–00:44:07) — inferred, not stated."],
      ["bestEndeavours","Seller undertakes to use its best endeavours to obtain the consent","prov","“Best endeavours” is not mentioned in the SILE materials; it is consistent with the CP process."],
      ["ddPurpose","A purpose of legal DD is to identify legal risks that may affect the decision to proceed",true,"DD 00:00:30–00:01:30 and slides on the purpose of DD."],
      ["negotiateWIP","If DD reveals material risks, negotiate warranties, indemnities or a price adjustment",true,"DD 00:40:12–00:45:31."],
      ["warrantiesNoLonger","Once DD is complete the seller need not give warranties",false,"Warranties are not a substitute for DD; the two are complementary (DD 00:10:51–00:14:20)."]];
    const jsBank=[
      ["sole","A party establishing a sole proprietorship",false,"No co-venturer: a JV is a collaborative arrangement between parties (JV slide “What are joint ventures?”)."],
      ["whollyOwned","A company establishing a wholly-owned subsidiary",false,"No co-venturer, so not a JV (JV slide)."],
      ["alliance","Two parties in a contractual alliance to cooperate in a business",true,"Contractual alliance: unincorporated, based on a simple contract (JV slide “Forms of joint ventures”)."],
      ["companySHA","Parties jointly establish a company under a shareholders’ agreement",true,"Corporate joint venture (JV slide “Forms of joint ventures”)."],
      ["companyShares","A private company limited by shares (jointly owned)",true,v=>v.liability==="yes"?"Best fit: a separate legal person that borrows and contracts in its own name, so the shareholders are not parties to its contracts (JV 00:03:11–00:03:30).":"Corporate JV vehicle (JV slide)."],
      ["guarantee","A company limited by guarantee",v=>v.liability==="yes"?false:"prov",v=>"Not covered in the SILE materials, which use the company limited by shares as the corporate JV vehicle"+(v.liability==="yes"?"; not the best answer.":".")],
      ["gp","A general partnership",v=>v.liability==="yes"?false:"prov",v=>v.liability==="yes"?"Partners contract for the firm; no separate company to shield them (outside SILE detail). Not the best answer.":"Not covered in the SILE materials."],
      ["llp","A limited liability partnership",v=>v.liability==="yes"?false:"prov",()=>"LLPs are not covered in the SILE materials; the course answer is the company limited by shares (treat as provisional)."],
      ["allianceLiab","A contractual alliance (no vehicle)",v=>v.liability==="yes"?false:true,v=>v.liability==="yes"?"No separate entity: the parties themselves contract, so the client would bear contractual liability (JV slide; CS2 00:27:26–00:27:42).":"Contractual alliance (JV slide)."]];
    const isB=[["nda","Require a non-disclosure agreement before access"],["redact","Redact sensitive details"],["summaries","Provide summaries instead of full contracts"],["counsel","Release only to the bidder’s legal counsel (anonymised or aggregated) — e.g. “ring-fencing” or a clean team"],["stagger","Restrict, withhold or stagger release until a deal is more certain"],["restrictCompetitor","Restrict access to highly sensitive information, especially for a competitor (e.g. ring-fencing), until a deal is more certain"],["restrict","Control who sees it, how many people and for how long"],["unlimited","Give unlimited, unfettered access"]];
    const isBank=isB.map(([k,l])=>[k,l,k!=="unlimited",{nda:"First step: protect the data with an NDA (DD 00:15:51–00:16:04).",redact:"One of the four methods (DD 00:17:33–00:18:20).",summaries:"One of the four methods (DD 00:17:33–00:18:20).",counsel:"Counsel-only access with anonymised/aggregated data is one of the four methods; “ring-fencing”/“clean team” are not SILE terms (DD 00:17:33–00:18:20).",stagger:"Hold back sensitive information until there is greater certainty; tiered release (DD 00:17:03–00:18:20).",restrictCompetitor:"Guard against fishing expeditions by competitors and hold back sensitive items until a deal is more certain (DD 00:16:36–00:17:33); “ring-fencing” is not a SILE term but matches counsel-only/tiered release.",restrict:"Control distribution: who, how many, how long (DD 00:18:34–00:18:47).",unlimited:"Contradicts vetting, staged release and access control (DD 00:16:36–00:18:47)."}[k]]);
    const ddBase=t.maDiligenceJV.calculate,ddF=t.maDiligenceJV.fields;
    const stIdx=ddF.findIndex(f=>f.name==="statement");
    const infoStmt=["statement","statement2","statement3"].map((n,k)=>({...choice(n,"Statement "+R[k]+" says…","",isB),optional:true,when:v=>v.mode==="info",section:"Check the statements in the question (optional)",help:STMT_HELP}));
    t.maDiligenceJV.fields=[...ddF.slice(0,stIdx),...ddF.slice(stIdx+1),...infoStmt,...stmtFields(names("fs",3),fsBank,v=>v.mode==="finding"),...stmtFields(names("js",4),jsBank,v=>v.mode==="jv")];
    t.maDiligenceJV.calculate=function(v){
      // statement i is still explained by the base tool (stage/competitor-specific wording); the bank below gives the combined answer.
      const rows=ddBase(v.mode==="info"&&v.statement==="restrictCompetitor"?{...v,statement:"stagger"}:v);
      const st=v.mode==="info"?stmtRows(v,["statement","statement2","statement3"],isBank):v.mode==="finding"?stmtRows(v,names("fs",3),fsBank):stmtRows(v,names("js",4),jsBank,true);
      if(v.mode==="jv"&&v.liability==="yes"&&!st.length)rows.push(["Best vehicle","A private company limited by shares (corporate joint venture): separate legal personality, contracts and borrows in its own name.","final"]);
      return rows.concat(st);
    };
    t.maDiligenceJV.guide={when:"Three statement patterns: (1) how a buyer deals with negative DD findings (incl. change-of-control / regulatory consent); (2) how a seller controls commercially sensitive information; (3) what is a JV and which vehicle avoids contractual liability. Choose the mode, describe the finding, then pick what each statement says.",keywords:"due diligence, negative findings, rectify, indemnity, walk away, condition precedent, change of control, regulatory consent, NDA, redact, ring-fencing, joint venture, contractual alliance, wholly-owned subsidiary, company limited by shares",
      formula:["Nine methods for negative findings: adjust price; restructure; concessions; conditions for closing; earn-out; indemnities; escrow; deal with post-closing; walk away (DD 00:40:12–00:45:31).","Consents on change of control → condition precedent with long-stop date (PM 00:31:40–00:33:24).","Sensitive information: NDA → vet → stage → methods (summaries, redaction, counsel-only, tiered release) → control distribution (DD 00:15:51–00:18:47).","JV forms: corporate JV (jointly owned company under SHA) and contractual alliance; no co-venturer → not a JV (JV slides)."],
      interpret:"F. Answer lists the correct statements (provisional ones flagged where the wording is not in the SILE materials).",
      worked:{qid:"MA-D25-21",label:"Change of shareholding is an event of default under a material contract",inputs:{mode:"finding",finding:"contract",structure:"share",stage:"",competitor:"",participants:"",vehicle:"",liability:"",statement:"",statement2:"",statement3:"",fs1:"indemnityNoConsent",fs2:"workWaiver",fs3:"cpConsent",js1:"",js2:"",js3:"",js4:""}}};

    /* ---------------- ptCheck: statements mode ---------------- */
    const ptBank=[
      ["foreignSecondary","Offer for a foreign company with only a secondary SGX-ST listing (primary listing overseas)",false,"The Code covers corporations with a PRIMARY listing on SGX-ST (TO slide 4); a secondary SGX listing is outside."],
      ["trustPrimary","Scheme/offer for a business trust with a primary SGX-ST listing",true,"Registered business trusts with a primary SGX-ST listing (TO slide 4)."],
      ["foreignPrimary","Scheme/offer for a foreign-incorporated company with a primary SGX-ST listing",true,"Includes foreign-incorporated companies with a primary SGX-ST listing (TO slide 4); the SIC may waive on application (slide 6)."],
      ["amalgamationListed","Amalgamation involving a Singapore company with a primary SGX-ST listing",true,"Amalgamations of Code companies need SIC clearance (TO slides 43, 47)."],
      ["unlistedBig","Offer for an unlisted Singapore company/business trust with more than 50 holders and NTA ≥ S$5m",true,"TO slide 5."],
      ["unlistedSmall","Offer for an unlisted company/business trust with 50 or fewer holders (or NTA below S$5m)",false,"Both conditions are needed: more than 50 holders AND NTA of S$5m or more (TO slide 5)."],
      ["reit","Offer for a REIT",true,"TO slide 5."],
      ["schemeAbstain","Scheme: offeror and concert parties abstain at the Court Meeting",true,"TO slide 36."],
      ["schemeSanction","Scheme: must be sanctioned by the High Court",true,"TO slides 37, 46."],
      ["schemeLeave","Scheme: leave of the High Court is needed to convene the Court Meeting",true,"TO slides 36–37."],
      ["scheme75SR","Scheme: approved by special resolution, i.e. at least 75% of the value of votes cast",false,"The test is a majority in NUMBER of shareholders present and voting AND at least 75% in VALUE of the shares voted — not a special resolution (TO slide 36)."],
      ["scheme75x10","Scheme: at least 75% in value with not more than 10% in value voting against",false,"The SILE test is majority in number + 75% in value (TO slide 36); no 10% limit appears in the materials."],
      ["delistSIC","Voluntary delisting: SIC approval/clearance",true,"TO slides 41, 47."],
      ["delistSGX","Voluntary delisting: SGX-ST approval",true,"TO slide 40."],
      ["delistSH","Voluntary delisting: shareholders’ approval in general meeting",true,"Rule 1307; TO slide 39 (75%, offeror and concert parties abstain)."],
      ["delistCourt","Voluntary delisting: sanction of the High Court",false,"No court sanction (TO slide 46)."],
      ["offerMeeting","General offer: shareholders’ approval at a meeting",false,"No meeting; acceptances >50% instead (TO slide 45)."],
      ["amalgCourt","Amalgamation: court approval",false,"No court approval required (TO slides 43, 46)."]];
    const ptBase=t.ptCheck.calculate,ptF=t.ptCheck.fields;
    t.ptCheck.fields=[{...ptF[0],options:[...ptF[0].options,["statements","Check several statements (transactions or approvals) at once"]]},...ptF.slice(1),...stmtFields(names("pt",4),ptBank,v=>v.mode==="statements")];
    t.ptCheck.calculate=function(v){return v.mode==="statements"?stmtRows(v,names("pt",4),ptBank).concat([["Rules used","Code ambit: primary SGX-ST listing (incl. foreign-incorporated), unlisted Singapore companies/business trusts with >50 holders AND NTA ≥ S$5m, REITs (TO slides 4–5). Approvals matrix: shareholder approval — offer No / scheme, amalgamation, delisting Yes; court — scheme only; SIC — all four (TO slides 45–47)."]]):ptBase(v);};
    t.ptCheck.guide={when:"Is a transaction governed by the Take-over Code, and which approvals does a scheme, amalgamation, delisting or general offer need? Use “Check several statements” for i/ii/iii questions.",keywords:"Take-over Code applies, primary listing, secondary listing, business trust, REIT, scheme of arrangement, court meeting, amalgamation, voluntary delisting, SIC, SGX-ST",
      formula:["Code applies: primary SGX-ST listing (incl. foreign-incorporated/registered); unlisted Singapore companies/business trusts with more than 50 holders AND NTA ≥ S$5m; REITs (TO slides 4–5).","Scheme: Court Meeting with leave of court; majority in number + ≥75% in value of shares voted; offeror and concert parties abstain; court sanction; SGX clearance; effective on lodging court order with ACRA (TO slides 35–37).","Delisting: shareholders ≥75% (offeror abstains), SGX-ST, SIC; no court (TO slides 38–41, 46)."],
      interpret:"F. Answer lists the correct statements.",worked:{qid:"MA-D25-34",label:"Bermuda secondary listing / business trust primary / unlisted 100 holders NTA S$10m",inputs:{mode:"statements",entity:"",listed:"",sgInc:"",holders:"",nta:"",structure:"",pt1:"foreignSecondary",pt2:"trustPrimary",pt3:"unlistedBig",pt4:""}}};
  }
  const paperTwoTools=paperTwo?.newTools||{};

  function entriesAll() {
    return Object.entries({...paperTwoTools,...topics});
  }

  // Paper 2 scope. M&A tools carry sub-group labels (deal, equity, exit, offer), so admit them explicitly.
  let paperTwoGroups=null;
  function entries(){
    paperTwoGroups=paperTwoGroups||new Set([...['IP','MA','COMP','TAX'].map(k=>catalogGroups[k][0]),deal,equity,exit,offer]);
    return entriesAll().filter(([,t])=>paperTwoGroups.has(t.group));
  }
  function keysFor(query) {
    const phrase=String(query||"").trim().toLowerCase();
    if(!phrase)return [];
    const reference=phrase.match(/^q(?:uestion\s+)?(\d+)$/);
    const extra={
      mgo:/\b(?:rule 14|mandatory (?:general )?offer|\d+(?:\.\d+)?\s*%.*\b(?:buys?|acquires?|purchases?)\b|\b(?:buys?|acquires?|purchases?)\b.*\d+(?:\.\d+)?\s*%)/i,
      creep:/\b(?:creep\w*|1\s*%\s*(?:in|within|over)|six months|6 months|rule 14|\d+(?:\.\d+)?\s*%.*\b(?:buys?|acquires?)\b.*\d+(?:\.\d+)?\s*%)/i,
      offerPrice:/\b(?:highest price|offer price|look.?back|price paid)\b/i,
      compPenalty:/\b(?:cartel fine|fine|penalt(?:y|ies)|relevant turnover|infringement ended|duration|penalty cap|10\s*% (?:of )?turnover|turnover.*three years)\b/i,
      mergerShares:/\b(?:market shares?|combined (?:market )?share|cr3|concentration ratio|sales figures|merg\w+.*(?:share|sales))\b/i};
    const words=phrase.split(/[^a-z0-9%.]+/).filter(w=>w.length>2);
    const hit=(id,topic)=>topic.match.test(query)||(extra[id]?.test(query))||topic.title.toLowerCase().includes(phrase)||(reference&&topic.questions?.includes(Number(reference[1])));
    const score=(id,topic)=>(extra[id]?.test(query)?3:0)+words.filter(w=>topic.match.test(w)||topic.title.toLowerCase().includes(w)||(extra[id]?.test(w))).length;
    return entries().filter(([id,topic])=>hit(id,topic)).map(([id,topic],i)=>[id,score(id,topic),i]).sort((a,b)=>b[1]-a[1]||a[2]-b[2]).map(([id])=>id);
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
    const ids=recentIds().filter(id=>available.has(id)&&(!group||available.get(id).group===group));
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
    ipCopyrightActs:ipChecklist("Copyright — identify the exclusive right",/adaptation|reproduction|translation|musical arrangement|public performance|copyright infringement/i,"Classify the act before checking permission or exceptions.",[ipChoice("act","Act described",[["copy","Copying or 2D to 3D artistic reproduction"],["adapt","Translation, novel to screenplay, or musical arrangement"],["publish","Publication"],["communicate","Communication to public"],["perform","Public performance"],["import","Commercial importation of infringing copies"],["other","Other or uncertain"]])],v=>[["Likely route",({copy:"Reproduction; check substantial part and protected expression.",adapt:"Potential adaptation of an eligible literary, dramatic or musical work.",publish:"Check publication right for applicable work category.",communicate:"Check communication to the public right for applicable work category.",perform:"Check the applicable public performance right.",import:"Commercial dealing with an infringing article (importing for sale, selling, exhibiting for sale and similar): check secondary infringement, including knowledge requirements. No act comprised in the copyright is needed, but the claimant must show that the defendant knew or ought reasonably to know that the article infringed copyright (SILE Copyright Part 2 transcript 00:10:39–00:11:10).",other:"Identify work category and precise act first."})[v.act]],["Further checks","Subsistence, ownership, permission and permitted uses remain separate questions."]],"Copyright Act 2021, ss 17–19, 147–148; applicable exclusive rights."),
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
        else route=v.stage==="app"?"Substantive examination by Registrar. After acceptance and publication, opposition may be available.":"Opposition before Registrar — any person may give notice of opposition within the prescribed time from the date of publication of the accepted application (s 13(2)). The SILE materials do not state the length of that period; do not assume a figure the question does not give.";
      }
      return [["Applicable route",route],["Forum",reg&&(invalid||revoke)?(v.court==="yes"?"Apply to the Court under "+(invalid?"s 23(5)":"s 22(5)")+".":v.court==="unknown"?"Registrar or Court ordinarily; verify whether relevant Court proceedings are pending.":"Registrar or Court."):"Check the applicable procedural stage."],["Scope",reg&&v.ground==="nonuse"?(v.used==="some"?"Possible partial revocation under s 22(6), limited to goods/services for which grounds exist.":v.used==="all"?"Non-use not established on entered facts; check periods and evidence.":"Assess genuine use, proper reasons and resumption; use the separate non-use date calculator."):"This tool identifies the route, not whether the substantive ground succeeds."],["Resumption",reg&&v.ground==="nonuse"?(v.resume==="early"?"Genuine resumption more than 3 months before application may prevent revocation.":v.resume==="late"?(v.prepared==="yes"?"Resumption may count if preparations began before awareness of possible application.":v.prepared==="no"?"Disregard late resumption where preparations began only after awareness.":"Check timing of preparations and awareness before deciding."):"Check qualifying five-year period, genuine use and proper reasons."):"Not applicable."],["Effect",reg&&invalid?"Invalidity generally treats registration as never made, preserving transactions past and closed (s 23(10)).":reg&&revoke?"Revocation takes effect from the application date or an earlier date when grounds existed, as determined under s 22(7).":"Check relevant procedure and deadline."]];
    },"Trade Marks Act ss 7, 8, 13(1)–(2), 22, 23; SILE Trade Marks transcript 00:25:03–00:29:40 (opposition is pre-registration; invalidation and revocation post-registration, in the High Court or before the Registrar).")
  });
  Object.assign(topics,{
    ipStaywell:ipChecklist("Staywell — sequential similarity test",/staywell|relative grounds|nice class|goods similarity|earlier mark/i,"Do not balance away a failed threshold. Same or different Nice classes do not create a presumption of similarity.",[ipYN("marks","Marks similar overall?"),ipYN("goods","Goods or services similar on actual specification?"),ipYN("confusion","Likelihood of confusion arising from similarities?")],v=>[["Result",v.marks==="no"?"Fails marks threshold.":v.marks!=="yes"?"Assess visual, aural and conceptual similarity first.":v.goods==="no"?"Fails goods/services threshold.":v.goods!=="yes"?"Assess actual nature, purpose, users and trade channels.":v.confusion==="yes"?"All three elements indicated.":v.confusion==="no"?"Confusion not established.":"Assess likelihood of confusion separately."],["Order","Steps 1 (marks) and 2 (goods/services) are threshold gateways taken in order. A high degree of mark similarity cannot make up for goods that are not similar; if either gateway fails, step 3 is not reached."],["Step 3 — extraneous factors","Permissible: factors intrinsic to the nature of the goods, or that show how the similarity of marks and goods is likely to affect the consumer’s perception of the source (e.g. degree of mark similarity; goods needing technical assistance in selection, so more care). Impermissible: differences created by a trader, such as differences in price, packaging and marketing choices."]],"SILE Trade Marks transcript 00:12:52–00:13:34 (three steps; thresholds), 00:20:28–00:22:28 (step 3: permissible and impermissible extraneous factors); IP Contact Session 2 00:03:58–00:07:12; Trade Marks Act s 8(2)(b); Staywell [2014] 1 SLR 911."),
    ipSWOT:ipChecklist("IP portfolio — SWOT classifier",/swot|strength|weakness|opportunity|threat|portfolio/i,"Classify the stated factor by where it arises (inside the company or in its external environment) and whether it helps or hurts. To check an exam statement, also enter the label the statement gives it. For a 'pair of statements' question, check both halves.",[ipChoice("origin","Where does the factor arise?",[["internal","Within the company"],["external","External environment"]]),ipChoice("effect","Effect",[["positive","Favourable"],["negative","Unfavourable"]]),
      {...ipChoice("claimed","Label the statement gives it (optional)",[["S","Strength"],["W","Weakness"],["O","Opportunity"],["T","Threat"]]),optional:true},
      {...ipChoice("pair","Check a second statement in the same pair?",[["no","No"],["yes","Yes"]]),optional:true},
      {...ipChoice("origin2","Second factor — where does it arise?",[["internal","Within the company"],["external","External environment"]]),when:v=>v.pair==="yes"},
      {...ipChoice("effect2","Second factor — effect",[["positive","Favourable"],["negative","Unfavourable"]]),when:v=>v.pair==="yes"},
      {...ipChoice("claimed2","Label the statement gives the second factor",[["S","Strength"],["W","Weakness"],["O","Opportunity"],["T","Threat"]]),when:v=>v.pair==="yes"}],v=>{
      const names={S:"Strength",W:"Weakness",O:"Opportunity",T:"Threat"};
      const code=(o,e)=>o==="internal"?(e==="positive"?"S":"W"):(e==="positive"?"O":"T");
      const first=code(v.origin,v.effect),rows=[["Classification",names[first]]];
      const check=(claimed,actual)=>claimed===actual?"Label correct ("+names[actual]+").":"Label wrong: the statement calls it "+names[claimed]+", but it is "+(actual==="S"||actual==="O"?"an ":"a ")+names[actual]+".";
      if(v.claimed)rows.push(["Statement label check",check(v.claimed,first),v.claimed===first?"pass":"check"]);
      if(v.pair==="yes"){
        const second=code(v.origin2,v.effect2);
        rows.push(["Second factor",names[second]]);
        if(v.claimed2)rows.push(["Second label check",check(v.claimed2,second),v.claimed2===second?"pass":"check"]);
        if(v.claimed&&v.claimed2)rows.push(["Pair verdict",v.claimed===first&&v.claimed2===second?"Both labels are correct, so the pair is correct.":"The pair is wrong: a pair is correct only if both halves are labelled correctly.",v.claimed===first&&v.claimed2===second?"pass":"check"]);
      }
      rows.push(["Examples","Expert staff or a strong patent portfolio = strength (internal, helpful); unprotected inventions or confidential documents left lying around the office = weakness (internal, harmful); government tax rebates or foreign demand = opportunity (external, helpful); rebates withdrawn, tax rises or a competitor (including an ex-employee's competing business) = threat (external, harmful)."]);
      return rows;
    },"SILE IP in Business transcript 00:02:42–00:06:55 (SWOT: strengths and weaknesses are internal; opportunities and threats are external)."),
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
      else if(s&&(d||p||a))election=v.right==="mark"?"Not permitted: statutory damages are an alternative to damages and an account of profits. Under TMA s 31(4) damages, an account of profits and statutory damages are mutually exclusive, except that profits not taken into account in computing damages may be added to damages (s 31(3)).":"Not permitted: statutory damages are an alternative to damages (including additional damages) and an account of profits (CA s 305(2)).";
      else if(s&&v.right==="mark")election=v.counterfeit==="yes"?"Potentially available under TMA s 31(5), subject to statutory conditions.":v.counterfeit==="no"?"Not available under TMA s 31(5) without counterfeit trade mark infringement.":"Establish whether infringement involves a counterfeit trade mark.";
      else if((d||a)&&p)election=v.overlap==="yes"?"Only profits not already counted in damages may be awarded; exclude overlapping profits.":v.overlap==="no"?"Potentially permitted to the extent profits were not counted in computing damages.":"Limited exception: establish which profits have not been counted in computing damages.";
      else if(a)election="Additional copyright damages may be awarded under s 307 after considering flagrancy, benefit to the defendant and other relevant matters. They are part of the damages remedy.";
      return [["Election",election],["Other remedies","Injunction and delivery up have separate statutory conditions."],["Exam trap","Avoid double recovery. Distinguish separate infringements from multiple remedies for the same infringement."],["Authority",v.right==="copyright"?"CA ss 305(1)–(3), 307–308.":v.right==="mark"?"TMA s 31(2)–(5).":"PA s 67(2)."]];
    },"SILE Remedies lecture 02:37–04:23; Copyright Act ss 305, 307–308; Trade Marks Act s 31; Patents Act s 67(2).")
  });
  Object.assign(topics,{
    ipProtection:ipChecklist("Which IP protection applies? — registrability",/registrab|overlap|trade secret|movie script|copyright notice|geographical indication|plant variety|ip protection/i,"One asset can attract multiple forms of protection. Identify the asset and the right separately.",[ipChoice("asset","Asset or right in the question",[["invention","Technical invention"],["brand","Brand or logo"],["design","Product appearance"],["expression","Original script, code or artwork"],["secret","Secret formula, data or know-how"],["plant","Plant variety"],["gi","Geographical indication"]])],v=>[["Potential protection",({invention:"Patent: application and grant required; assess patentability. Confidentiality before disclosure may also matter.",brand:"Registered trade mark: registration required; original artwork may separately attract copyright.",design:"Registered design: registration required; check eligibility and overlap rules.",expression:"Copyright generally automatic when statutory conditions are met; no copyright notice or registration required.",secret:"Confidentiality: no registration; establish secrecy and obligation of confidence.",plant:"Plant variety protection: separate registration regime.",gi:"Geographical indication: check statutory protection and registration regime."})[v.asset]],["Trap","Registration, subsistence and infringement are separate questions; international protection does not mean every right is automatically enforceable everywhere."]],"IP CS1 slides 7 and 15; applicable Singapore IP statutes."),
    ipCopyrightTerm:ipChecklist("Copyright duration — ordinary authorial work",/copyright duration|copyright term|life plus 70|year of death|sculpture/i,"Use this only when the ordinary identified-author life-plus-70 rule applies.",[{name:"death",label:"Year of author's death (YYYY)",type:"text",example:"2020"}],v=>{const raw=String(v.death||"");const y=Number(raw);if(!/^\d{4}$/.test(raw)||y<1||y>9928)throw Error("Enter a valid four-digit year.");return [["Ordinary end of protection","31 December "+(y+70)],["Public domain from","1 January "+(y+71)],["Scope","Check special categories, joint authors, anonymous works, publication and transitional rules before using this calculation."]];},"Copyright Act 2021; ordinary duration of qualifying authorial works."),
    ipSafeguards:ipChecklist("Confidential information — practical safeguards",/confidentiality safeguard|non.disclosure|\bnda\b|access control|protect confidential|trade secret/i,"Protect confidentiality through reasonable contractual and operational measures.",[ipYN("access","Access limited to those who need it?"),ipYN("contract","Confidentiality obligations communicated or agreed?"),ipYN("control","Physical and digital controls in place?")],v=>[["Measures to review",["access","contract","control"].filter(k=>v[k]!=="yes").map(k=>({access:"Restrict access and sharing.",contract:"Use appropriate confidentiality terms and communicate restrictions.",control:"Use secure storage, access logs and return/deletion procedures."})[k]).join(" ")||"All three practical categories indicated."],["Legal distinction","An NDA is useful evidence but not invariably necessary for an obligation of confidence; safeguards do not by themselves establish liability."]],"IP course confidentiality safeguards; equitable breach of confidence.")
  });
  Object.assign(topics,{
    ipNoveltyFacts:ipChecklist("Patent novelty — public disclosure and mosaicking",/novelty|remote island|public access|prior art|mosaick|cross.reference|disclosure|anticipation|published|confidential disclosure/i,"Choose the actual disclosure facts rather than deciding novelty yourself. The test concerns opportunity of public access, not proof anyone read the disclosure.",[
      ipChoice("access","How was the information disclosed?",[["public","Available to public without confidentiality restriction"],["private","Only under obligation of confidentiality"],["breach","Disclosure in breach of confidence"],["unknown","Accessibility not established"]]),
      ipChoice("timing","When was disclosure made?",[["before","Before relevant priority date"],["after","On or after relevant priority date"],["unknown","Not stated"]]),
      ipChoice("content","What do the earlier materials disclose?",[["all","All essential features in one enabling disclosure"],["some","Only some essential features"],["many","Features across separate unrelated documents"],["cross","Earlier documents expressly refer to each other"],["unknown","Not stated"]]),
      {...ipChoice("exception","Who disclosed it and when was the patent application filed?",[["unknown","Not stated or unsure"],["inventor","Inventor or derived source — potentially within 12 months before filing"],["other","Independent disclosure or outside the 12-month window"]]),example:"unknown",when:v=>v.access==="public"&&v.timing==="before"},
      {...ipChoice("window","When did the breach-of-confidence disclosure happen, counted back from the date the patent application was filed?",[["unknown","Not stated — ask this first"],["within","Within the 12 months immediately before the filing date"],["outside","More than 12 months before the filing date"]]),when:v=>v.access==="breach"&&v.timing!=="after"}],v=>{
        let result="Establish relevant facts first.";
        if(v.timing==="after")result="Not ordinary earlier public disclosure; separately check earlier-filed patent applications under s 14(3).";
        else if(v.timing==="before"){
          if(v.access==="private")result="Confidential disclosure is not ordinarily public prior art.";
          else if(v.access==="breach")result=v.window==="within"?"Disregarded under s 14(4)(a)/(b): a disclosure made in breach of confidence (or of matter obtained unlawfully or in breach of confidence from the inventor) within the 12 months immediately before the filing date is ignored when assessing novelty.":v.window==="outside"?"Not disregarded: the s 14(4) grace period covers only disclosures within the 12 months immediately before the filing date. Earlier, the disclosure counts as state of the art if it made the matter available to the public before the priority date (s 14(2)).":"Ask when the disclosure happened relative to the filing date. Under s 14(4)(a)/(b) a breach-of-confidence disclosure is disregarded only if it occurred within the 12 months immediately before the filing date. Use the patent rules tool (grace period) to count the dates.";
          else if(v.access==="public")result=v.content==="all"?"Novelty potentially defeated by single enabling earlier disclosure.":v.content==="some"?"Anticipation not established by this disclosure alone.":v.content==="many"?"Do not mosaic unrelated documents for novelty; combining may be relevant to inventive step.":v.content==="cross"?"The express cross-reference exception is limited to the specific parts referred to. Check whether those parts with the original disclosure enable all essential features.":"Establish the content and enablement of disclosure.";
        }
        if(v.access==="public"&&v.timing==="before"&&v.content==="all"&&v.exception==="inventor")result="Potential s 14(4)(e) exception for a disclosure by the inventor or a derived source. Check the 12-month filing window, limitations in ss 14(6)–(7) and evidence under s 14(8) before treating the disclosure as prior art.";
        return [["Novelty assessment",result],["Public access","Opportunity of access can suffice even without proof anyone actually accessed the information. A remote location alone is not decisive."],["Exam trap","Novelty: single enabling disclosure, subject to limited cross-reference qualification. Inventive step: combining references may be permissible where justified."],["Limits","Grace period (s 14(4)): a disclosure is disregarded only if it falls within the 12 months immediately before the filing date AND fits one of the listed categories: (a) matter obtained unlawfully or in breach of confidence; (b) disclosure in breach of confidence; (c) international exhibition; (d) paper before a learned society; (e) disclosure by the inventor or someone who obtained it from the inventor (subject to s 14(6)–(7)). Earlier-filed applications may separately count under s 14(3)."]];
      },"Patents Act ss 14(1)–(4), 15; SILE Patents Part 1 transcript 00:06:38–00:08:42 (state of the art; global standard; priority date as cut-off), 00:15:58–00:16:29 (s 14(4) exceptions and 12-month grace period)."),
    ipMedicalPatent:ipChecklist("Patent eligibility — medical method or product",/medical method|medical treatment|method of treatment|treatment method|surgery|therapy|diagnosis|animal body|human body|substance|composition|industrial application/i,"Distinguish the method performed on a body from products used for the method.",[ipChoice("kind","What is claimed?",[["surgery","Surgical treatment method on human or animal body"],["therapy","Therapeutic method on human or animal body"],["diagnosis","Diagnostic method practised on human or animal body"],["product","Substance or composition for use in a medical method"],["other","Other invention or product"],["unknown","Claim or location not clear"]])],v=>[["Industrial application screen",["surgery","therapy","diagnosis"].includes(v.kind)?"Excluded under s 16(2): treated as not capable of industrial application.":v.kind==="product"?"Section 16(3) product carve-out: not excluded merely because used in a medical method.":v.kind==="unknown"?"Establish the exact claim and whether the method is practised on the body.":"The stated medical-method exclusion does not automatically apply."],["Remaining requirements","Novelty, inventive step, industrial application and other statutory requirements must still be assessed."],["Exam trap","A medical product is not automatically unpatentable just because a treatment method is excluded."]],"Patents Act s 16(2)–(3); Pat2 slides p3–5; IP-CMP9."),
    ipInventiveFacts:ipChecklist("Inventive step — skilled person and obviousness",/skilled person|skilled in the art|expert|windsurfing|obviousness|inventive step|long.felt want|mosaick/i,"The person skilled in the art is a notional construct, not the expert witness. Apply the course inventive-step framework.",[ipChoice("issue","What does the question test?",[["person","Who is the person skilled in the art?"],["combine","Can prior art be combined?"],["obvious","Whether differences are obvious"],["indicators","Long-felt want or other indicators"],["sufficiency","Who must be able to perform the invention?"]])],v=>[["Applicable rule",({person:"Notional reasonably intelligent but unimaginative skilled person with common general knowledge; distinct from a real expert witness.",combine:"For inventive step, combination of prior art may be appropriate if justified; novelty ordinarily requires a single enabling disclosure.",obvious:"Apply Windsurfing: identify inventive concept, skilled person and common general knowledge, differences from prior art, and whether those differences would be obvious without hindsight.",indicators:"Long-felt want may support non-obviousness but is not conclusive.",sufficiency:"Specification must disclose the invention clearly and completely enough for a person skilled in the art to perform it (s 25(4))."})[v.issue]],["Trap","Do not substitute the general public, an inventive genius or the expert witness for the notional skilled person."]],"Patents Act ss 13, 15, 25(4); Pat1 transcript; IP-CMP10–11."),
    ipAssignment:ipChecklist("Trade mark assignment — signature and recordal",/assignor|assignee|recordal|personal property|real property|conflicting interest|unrecorded assignment|s38|s39/i,"Separate validity of assignment from consequences of failing to apply for recordal.",[ipChoice("writing","Assignment documentation",[["assignor","Written and signed by or on behalf of assignor"],["assignee","Only assignee signed"],["oral","Oral / not in writing"],["unknown","Not stated"]]),ipChoice("record","Application to record transaction",[["yes","Applied for"],["no","Not yet applied for"],["unknown","Not stated"]]),ipChoice("issue","Issue asked",[["valid","Validity and property classification"],["conflict","Conflicting interest acquired in ignorance"],["relief","Infringement after transaction before recordal application"]])],v=>[["Assignment form",v.writing==="assignor"?"Formal requirement under s 38(3) indicated; assignment may be total or partial.":v.writing==="unknown"?"Check written assignment and assignor signature.":"Formal requirement not established; assignee signature alone is insufficient."],["Specific issue",v.issue==="valid"?"Registered trade mark is personal property (s 36), not real property.":v.issue==="conflict"?(v.record==="no"?"Under s 39(3), ineffective against person acquiring conflicting interest in ignorance before recordal application.":"Check chronology and knowledge at acquisition."):"Under s 39(4), new proprietor cannot recover damages, account of profits or statutory damages for infringement after transaction and before recordal application. Check s 39(5) and applicable facts."],["Trap","Assignment validity and recordal consequences are distinct. Do not confuse assignor with assignee."]],"Trade Marks Act ss 36, 38(3), 39(3)–(5); TM slides p53–54; IP-R22–23.")
  });
  Object.assign(topics,{
    ipNice:ipChecklist("Nice classification — goods and services",/nice classification|international classification|same class|different class|class number|classification of goods/i,"Classification organises registrations; class number alone does not decide similarity of goods or services.",[ipChoice("issue","What does the question ask?",[["same","Goods or services in the same class"],["different","Goods or services in different classes"],["scope","Scope of the registration"]])],v=>[["Rule",v.issue==="same"?"Same class does not automatically mean similar goods or services.":v.issue==="different"?"Different classes do not automatically mean dissimilar goods or services.":"Read the actual specification of registered goods and services, not just class numbers."],["Next step","Assess actual goods/services and the applicable legal test; classification is not determinative."]],"Trade Marks Act s 6; Nice classification framework; course IP-J26-15.")
  });
  Object.assign(topics,{ipPatentValidity:ipChecklist("Patent validity — defence and counterclaim",/patent validity|patent revocation|counterclaim|non.patentability/i,"Distinguish a challenge to validity from a denial of infringement.",[ipYN("pending","Infringement suit concerning this patent pending?"),ipChoice("ground","Challenge", [["patentability","Invention not patentable"],["other","Other statutory validity ground"],["unknown","Not established"]])],v=>[["Route",v.pending==="yes"?"Validity may be challenged in defence and revocation sought by counterclaim; check applicable grounds. Registrar proceedings concerning the same patent require the court’s permission (s 82(7)) while relevant court proceedings are pending.":"No infringement action pending: any person may apply to the court or the Registrar for revocation (Patents Act s 80(1)). Revocation is available only on the grounds listed in s 80(1)."],["Ground",v.ground==="patentability"?"Non-patentability is a revocation ground (s 80(1)(a): the invention is not a patentable invention).":"Identify the applicable statutory ground."],["Effect","Successful full revocation removes the basis for the infringement claim; revocation takes effect from grant."]],"SILE Remedies and Patent Part 2 lectures; Patents Act ss 80, 82.")});
  const calendarMonths=(t,n)=>{const d=new Date(t),dd=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(dd,last));return +d;};
  const dayText=t=>plusDays(t,0);
  const labelUse=v=>["label","docs","advert"].includes(v.act);
  Object.assign(topics,{
    ipMarkInfringeFull:ipChecklist("Trade mark infringement — full checklist (ss 27–29)",/trade.?mark infringement|course of trade|parallel import|exhaust|section 27|s ?27\(5\)|section 28|section 29|private use|non.commercial use|labels? without knowledge|counterfeit/i,
      "Work through every element in order: (1) use in the course of trade without consent, (2) the special knowledge rule for labels, documents and advertising, (3) which limb of s 27 applies, (4) exhaustion for genuine goods, (5) statutory defences. Then think about remedies.",[
      ipChoice("trade","Is the sign used in the course of trade?",[["yes","Yes — commercial use"],["private","No — private or non-commercial use only"],["unknown","Not stated"]]),
      ipChoice("consent","Did the proprietor (or a licensee) consent to this use?",[["no","No"],["yes","Yes"],["unknown","Not stated"]]),
      ipChoice("act","What did the person do with the sign?",[["goods","Applied it to goods or their packaging (s 27(4)(a))"],["sell","Offered, exposed, stocked or sold goods, or offered or supplied services, under it (s 27(4)(b))"],["import","Imported or exported goods under it (s 27(4)(c))"],["label","Applied it to labelling or packaging material (s 27(5)(a))"],["docs","Used it on invoices, catalogues or other business documents (s 27(4)(d), (5)(b))"],["advert","Used it in advertising (s 27(4)(e), (5)(b))"]]),
      {...ipChoice("knowledge","At the time, did the person know or have reason to believe the proprietor or licensee had not consented?",[["unknown","Not stated"],["yes","Knew or had reason to believe"],["no","Neither knew nor had reason to believe"]]),when:labelUse},
      ipChoice("sign","Sign compared with the registered mark",[["same","Identical"],["similar","Similar"],["different","Not similar"]]),
      ipChoice("goods","Goods or services compared with the registration",[["same","Identical"],["similar","Similar"],["different","Not similar"]]),
      {...ipChoice("confusion","Likelihood of confusion on the part of the public?",[["unknown","Not established"],["yes","Likely (actual confusion is not needed)"],["no","Not likely"]]),when:v=>v.sign!=="different"&&!(v.sign==="same"&&v.goods==="same")&&(v.goods!=="different"||v.wellknown==="yes")},
      {...ipChoice("wellknown","Is the mark well known in Singapore, with the use indicating a connection with the proprietor and likely to damage its interests?",[["unknown","Not stated"],["yes","Yes"],["no","No"]]),when:v=>v.sign!=="different"&&v.goods==="different"},
      ipChoice("genuine","Where do the goods come from?",[["unknown","Not stated or not relevant"],["fake","Counterfeit, or not the proprietor's goods"],["genuine","Genuine goods first put on the market (in Singapore or overseas) by the proprietor or with its consent"]]),
      {...ipChoice("changed","Condition of the genuine goods since they were first marketed",[["unchanged","Unchanged"],["dilution","Changed or impaired, and the use dilutes the mark's distinctive character in an unfair manner"],["changedonly","Changed or impaired, but no unfair dilution shown"],["unknown","Not stated"]]),when:v=>v.genuine==="genuine"},
      ipChoice("defence","Statutory defence relied on",[["none","None"],["name","Own name or place of business (s 28(1)(a))"],["describe","Indicates kind, quality, purpose, value, origin or another characteristic (s 28(1)(b))"],["purpose","Indicates intended purpose, e.g. accessories or spare parts (s 28(1)(c))"],["prior","Continuous prior use of an unregistered mark (s 28(2))"],["registered","Use of its own registered mark for its registered goods (s 28(3))"],["comparative","Fair use in comparative advertising (s 28(4)(a))"],["noncommercial","Non-commercial purpose (s 28(4)(b))"],["news","News reporting or commentary (s 28(4)(c))"]]),
      {...ipChoice("honest","Is the use in accordance with honest practices in industrial or commercial matters?",[["unknown","Not stated"],["yes","Yes"],["no","No"]]),when:v=>["name","describe","purpose"].includes(v.defence)},
      {...ipChoice("prior","Did the continuous use begin before both the registration date and the proprietor's first use?",[["unknown","Not stated"],["yes","Yes"],["no","No"]]),when:v=>v.defence==="prior"}
    ],v=>{
      const rows=[];let stop=null;const block=t=>{if(!stop)stop=t;};
      let use;
      if(v.consent==="yes"){use="The proprietor consented, so this is not infringing use: s 27 covers only use without the proprietor's consent.";block("No infringement: the use was with consent.");}
      else if(v.trade==="private"){use="Not use in the course of trade. Section 27(1)–(3) require use in the course of trade; s 28(4)(b) also excludes use for a non-commercial purpose.";block("No infringement: private, non-commercial use is not use in the course of trade.");}
      else if(v.trade==="unknown"||v.consent==="unknown")use="Establish first that the sign was used in the course of trade without consent (s 27(1)–(2)).";
      else use="Use in the course of trade without consent indicated.";
      rows.push(["1. Use in the course of trade without consent",use]);
      if(labelUse(v)){
        if(v.knowledge==="no")block("No infringement: deemed not to use the sign (s 27(5)).");
        rows.push(["2. Labels, documents and advertising (s 27(5))",v.knowledge==="no"?"Deemed NOT to use the sign: when applying it to labelling or packaging material, or using it on business documents or in advertising, the person neither knew nor had reason to believe that the proprietor or a licensee had not consented.":v.knowledge==="yes"?"Counts as use: the person knew or had reason to believe there was no consent.":"A mental element applies (s 27(5)): ask whether the person knew or had reason to believe there was no consent."]);
      }else rows.push(["2. Kind of use",({goods:"Applying the sign to goods or their packaging is use (s 27(4)(a)).",sell:"Offering, exposing, stocking or selling goods, or offering or supplying services, under the sign is use (s 27(4)(b)).",import:"Importing or exporting goods under the sign is use (s 27(4)(c)). For genuine goods, check exhaustion at step 4."})[v.act]||"Identify the act (s 27(4))."]);
      let route,ok=null;
      if(v.sign==="different"){route="The sign is neither identical nor similar to the mark: no infringement under s 27(1)–(3).";ok=false;}
      else if(v.goods==="different"){
        route=v.wellknown==="no"?"Goods are not similar and the mark is not well known: no infringement under s 27(1)–(3).":"Goods are not similar, so only s 27(3) can apply: the mark must be well known in Singapore, the use must indicate a connection with the proprietor, there must be a likelihood of confusion, and the proprietor's interests must be likely to be damaged."+(v.wellknown==="yes"?(v.confusion==="yes"?" These conditions are indicated.":v.confusion==="no"?" No likelihood of confusion, so s 27(3) is not met.":" Establish likelihood of confusion."):" Establish whether the mark is well known.");
        ok=v.wellknown==="no"||v.wellknown==="yes"&&v.confusion==="no"?false:v.wellknown==="yes"&&v.confusion==="yes"?true:null;
      }else if(v.sign==="same"&&v.goods==="same"){route="Section 27(1) (double identity): identical sign on identical goods or services. No likelihood of confusion needs to be shown.";ok=true;}
      else{
        route=(v.sign==="same"?"Section 27(2)(a): identical sign, similar goods":"Section 27(2)(b): similar sign, "+(v.goods==="same"?"identical":"similar")+" goods")+". This infringes only if there is a likelihood of confusion on the part of the public. "+(v.confusion==="yes"?"Likelihood of confusion established (actual confusion is not required).":v.confusion==="no"?"No likelihood of confusion, so no infringement under s 27(2). Similar is not the same as confusingly similar.":"Establish likelihood of confusion (Staywell step 3).");
        ok=v.confusion==="yes"?true:v.confusion==="no"?false:null;
      }
      if(ok===false)block("No infringement: the elements of s 27 are not met.");
      rows.push(["3. Which limb of s 27?",route]);
      let ex="Not in issue on these facts (counterfeit goods, or the source of the goods is not stated).";
      if(v.genuine==="genuine"){
        if(v.changed==="unchanged"){ex="Rights exhausted (s 29(1)): the goods were put on the market, in Singapore or outside Singapore, by the proprietor or with its express or implied consent (conditional or otherwise). Parallel imports of such goods do not infringe, even without separate Singapore permission.";block("No infringement: rights exhausted under s 29(1).");}
        else if(v.changed==="dilution")ex="Exhaustion does not apply (s 29(2)): the condition of the goods was changed or impaired after marketing AND the use dilutes the mark's distinctive character in an unfair manner.";
        else if(v.changed==="changedonly"){ex="Section 29(2) needs BOTH a change or impairment AND unfair dilution. Without unfair dilution, s 29(1) still applies and the rights are exhausted.";block("No infringement: rights exhausted under s 29(1) (s 29(2) not satisfied).");}
        else ex="Genuine goods: check whether their condition was changed or impaired and whether the use causes unfair dilution (s 29(2)).";
      }
      rows.push(["4. Exhaustion (s 29)",ex]);
      let df="No defence relied on.";
      if(["noncommercial","comparative","news","registered"].includes(v.defence)){df=({noncommercial:"Section 28(4)(b): use for a non-commercial purpose does not infringe.",comparative:"Section 28(4)(a): fair use in comparative commercial advertising or promotion does not infringe.",news:"Section 28(4)(c): use for news reporting or news commentary does not infringe.",registered:"Section 28(3): use of another registered trade mark for the goods or services for which it is registered does not infringe."})[v.defence];block("No infringement: statutory defence under s 28.");}
      else if(["name","describe","purpose"].includes(v.defence)){df="Section 28(1)"+({name:"(a) own name or place of business",describe:"(b) descriptive indication",purpose:"(c) intended purpose, e.g. accessories or spare parts"})[v.defence]+": available only if the use is in accordance with honest practices in industrial or commercial matters. "+(v.honest==="yes"?"Honest practice indicated: defence available.":v.honest==="no"?"Not honest practice: the defence fails.":"Establish honest practice.");if(v.honest==="yes")block("No infringement: s 28(1) defence.");}
      else if(v.defence==="prior"){df="Section 28(2): continuous use in the course of trade of an unregistered mark from a time before the earlier of the registration date and the proprietor's first use. "+(v.prior==="yes"?"Condition met: defence available.":v.prior==="no"?"The use did not start early enough: the defence fails.":"Check when the continuous use began.");if(v.prior==="yes")block("No infringement: s 28(2) prior continuous use.");}
      rows.push(["5. Defences (s 28)",df]);
      const pending=v.consent!=="no"||v.trade!=="yes"||ok!==true||labelUse(v)&&v.knowledge!=="yes"||v.genuine==="genuine"&&v.changed==="unknown"||["name","describe","purpose"].includes(v.defence)&&v.honest!=="no"||v.defence==="prior"&&v.prior!=="no";
      rows.push(["Overall",stop||(pending?"Not yet established: complete the missing facts above.":"Infringement indicated on the facts entered."),stop?"pass":pending?undefined:"check"]);
      rows.push(["Remedies","Damages, an account of profits and statutory damages are mutually exclusive (s 31(4)), except that profits not counted in damages may be added (s 31(3)). Statutory damages are available only where a counterfeit trade mark is used (s 31(5)). Use the IP remedies tool for the election."]);
      return rows;
    },"Trade Marks Act 1998 ss 27(1)–(5), 28, 29, 31; SILE Trade Marks transcript 00:29:47–00:32:06 (s 27; s 27(5) mental element; Staywell applies to infringement; s 28 defences); IP Contact Session 2 00:28:36–00:32:18 (s 29: goods put on the market anywhere with consent; parallel imports)."),
    ipPatentRules:ipChecklist("Patent rules — conditions, priority, grace period, sufficiency",/patentab|grace period|section 14\(4\)|s ?14\(4\)|breach of confidence.*(?:patent|filing)|priority|earlier application|later application|sufficien|skilled in the art|state of the art|prior art|overseas website|worldwide/i,
      "Pick the rule the statement tests. Patentability needs all three of novelty, inventive step and industrial application. Priority comes only from an earlier application filed within the previous 12 months. Some disclosures made in the 12 months before filing are disregarded (the grace period). The specification must enable a person skilled in the art. Prior art can come from anywhere in the world.",[
      ipChoice("issue","What does the statement test?",[["conditions","Conditions for a patentable invention"],["priority","Claiming priority from another application"],["grace","Grace period for a disclosure before filing"],["sufficiency","Sufficiency of the specification"],["territory","Where prior art can come from"]]),
      {...ipYN("novel","Is the invention new?"),when:v=>v.issue==="conditions"},
      {...ipYN("inventive","Does it involve an inventive step?"),when:v=>v.issue==="conditions"},
      {...ipYN("industrial","Is it capable of industrial application?"),when:v=>v.issue==="conditions"},
      {...ipYN("offensive","Would publishing or exploiting it generally be expected to encourage offensive, immoral or anti-social behaviour?"),when:v=>v.issue==="conditions"},
      {...ipChoice("which","Priority is claimed from",[["earlier","An earlier application"],["later","A later application"]]),when:v=>v.issue==="priority"},
      {...ipChoice("relevant","Was the earlier application filed in Singapore or a convention country (Paris Convention or WTO member)?",[["yes","Yes"],["no","No"],["unknown","Not stated"]]),when:v=>v.issue==="priority"&&v.which==="earlier"},
      {...dateField("earlierDate","Filing date of the earlier application (optional)","2025-03-10",true),when:v=>v.issue==="priority"&&v.which==="earlier"},
      {...ipChoice("type","What kind of disclosure was it? (s 14(4))",[["a","Matter obtained unlawfully or in breach of confidence from the inventor, then disclosed (a)"],["b","Disclosure in breach of confidence by someone who received it in confidence (b)"],["c","Inventor displayed the invention at an international exhibition (c)"],["d","Paper read before, or published by, a learned society (d)"],["e","Disclosure to the public by the inventor or someone who obtained it from the inventor (e)"],["none","None of these, e.g. an independent third party's own publication"]]),when:v=>v.issue==="grace"},
      {...dateField("disclosed","Date of the disclosure (optional)","2025-11-01",true),when:v=>v.issue==="grace"},
      {...dateField("filing","Date the patent application was filed (optional)","2026-02-15",true),when:v=>v.issue==="grace"||v.issue==="priority"&&v.which==="earlier"},
      {...ipChoice("gap","No dates? How long before the filing date was the disclosure?",[["unknown","Use the dates entered"],["within","12 months or less"],["outside","More than 12 months"]]),when:v=>v.issue==="grace"}
    ],v=>{
      if(v.issue==="conditions"){
        const c=[v.novel,v.inventive,v.industrial];
        return [["Rule","A patentable invention must satisfy ALL three conditions: (a) it is new, (b) it involves an inventive step, and (c) it is capable of industrial application (s 13(1)). It is not patentable if its publication or exploitation would generally be expected to encourage offensive, immoral or anti-social behaviour; behaviour is not treated as such only because a law prohibits it (s 13(2)–(3)). The specification must also be sufficient (s 25(4))."],
          ["Result",v.offensive==="yes"?"Not patentable: excluded under s 13(2).":c.includes("no")?"Not a patentable invention: all three conditions in s 13(1) must be met.":c.every(x=>x==="yes")&&v.offensive==="no"?"The three conditions are met and s 13(2) does not apply. Check sufficiency and the other statutory requirements.":"Establish each of the three conditions and the s 13(2) exclusion.",v.offensive==="yes"||c.includes("no")?"check":undefined],
          ["Exam trap","A statement that an invention is patentable 'as long as it is novel and capable of industrial application' is wrong: it leaves out inventive step."]];
      }
      if(v.issue==="priority"){
        const rows=[["Rule","Priority may be claimed only from an EARLIER relevant application, and the Singapore application must be filed within the 12 months immediately following the earlier filing date (s 17(2)–(3)(a)). The invention must be supported by matter disclosed in the earlier application; its priority date is then that earlier filing date (s 17(2)(a)). The priority date is the cut-off for the state of the art (s 14(2))."]];
        if(v.which==="later")return rows.concat([["Result","Wrong: priority cannot be claimed from a later application. Only an earlier relevant application can give a priority date.","check"]]);
        if(v.relevant==="no")return rows.concat([["Result","Not a relevant application (s 17(9)–(10)): priority cannot be claimed from it.","check"]]);
        if(v.earlierDate&&v.filing){
          const e=date(v.earlierDate,"earlier filing date"),f=date(v.filing,"filing date");
          if(f<e)throw new Error("The Singapore filing date cannot be before the earlier application.");
          const end=calendarMonths(e,12);
          rows.push(["Working",dayText(e)+" + 12 months = "+dayText(end)+". Singapore filing: "+dayText(f)+"."]);
          rows.push(["Result",f<=end?"Within the 12-month period: priority can be claimed for matter supported by the earlier application"+(v.relevant==="yes"?".":", if it is a relevant application."):"Outside the ordinary 12-month period: priority is not available unless the Registrar grants a late declaration request under s 17(4)–(6).",f<=end?"pass":"check"]);
        }else rows.push(["Result",v.relevant==="yes"?"An earlier relevant application can found priority if the Singapore application is filed within 12 months of it. Enter both dates to check the timing.":"Check that the earlier application was filed in Singapore or a convention country, and the 12-month timing."]);
        return rows;
      }
      if(v.issue==="grace"){
        const labels={a:"s 14(4)(a)",b:"s 14(4)(b)",c:"s 14(4)(c)",d:"s 14(4)(d)",e:"s 14(4)(e)"};
        const rows=[["Rule","A disclosure is disregarded for novelty only if it occurs within the 12 months immediately before the date the patent application is filed AND falls within one of the categories in s 14(4)(a)–(e). This is the grace period: 12 months from the disclosure. After that, the disclosure is no longer disregarded."]];
        let within=null;
        if(v.disclosed&&v.filing){
          const d=date(v.disclosed,"disclosure date"),f=date(v.filing,"filing date");
          if(d>=f)return rows.concat([["Result","The disclosure is on or after the filing date. It is not prior art against this application (the state of the art is what was made public before the priority date, s 14(2)), so the grace period is not needed."]]);
          const start=calendarMonths(f,-12),latest=calendarMonths(d,12);
          within=d>=start;
          rows.push(["Working","Disclosure "+dayText(d)+"; filing "+dayText(f)+". The 12 months before filing start on "+dayText(start)+". To keep this disclosure within the grace period, the application had to be filed by "+dayText(latest)+"."+(d===start?" Boundary case: the disclosure falls on the first day of the 12-month period; check the exact computation.":"")]);
        }else if(v.gap==="within")within=true;else if(v.gap==="outside")within=false;
        let result,status;
        if(v.type==="none"){result="Not disregarded: none of the s 14(4)(a)–(e) categories applies. A disclosure that made the matter available to the public before the priority date forms part of the state of the art (s 14(2)).";status="check";}
        else if(within===true){result="Disregarded under "+labels[v.type]+": the disclosure falls within the 12 months immediately before filing."+(v.type==="e"?" For publications by an IP office, s 14(6)–(7) limit this exception.":"")+" The applicant must file supporting evidence when relying on s 14(4) (s 14(8)).";status="pass";}
        else if(within===false){result="Outside the grace period: the disclosure was more than 12 months before filing, so it is not disregarded and forms part of the state of the art if it made the matter available to the public before the priority date.";status="check";}
        else result="Enter the disclosure and filing dates, or say whether the gap is 12 months or less.";
        rows.push(["Result",result,status]);
        rows.push(["Exam trap","Count back from the date the patent application was filed, not from grant or publication. A breach-of-confidence disclosure one month before filing is disregarded."]);
        return rows;
      }
      if(v.issue==="sufficiency")return [["Rule","The specification must disclose the invention in a manner which is clear and complete for the invention to be performed by a person skilled in the art (s 25(4)). This is the patent bargain: a monopoly in exchange for disclosure."],["Test","Two steps: identify the invention and what it claims to enable the skilled person to do; then ask whether the specification enables the skilled person to do it."],["Exam trap","The standard is the person skilled in the art, not a member of the public, an expert witness or an inventive genius."]];
      return [["Rule","The state of the art comprises all matter made available to the public before the priority date, whether in Singapore or elsewhere, by written or oral description, by use or in any other way (s 14(2)). This is a global standard."],["Contrast","Patent rights themselves are territorial: they must be obtained separately in each country. Prior art, however, can come from anywhere, so an overseas website can destroy novelty in Singapore."]];
    },"Patents Act 1994 ss 13, 14(2), (4), (6)–(8), 17(2)–(6), (9)–(10), 25(4); SILE Patents Part 1 transcript 00:04:05–00:04:37 (territorial rights), 00:04:55–00:05:18 (three criteria plus sufficiency), 00:06:38–00:09:38 (state of the art: global standard; priority date as cut-off; s 17), 00:15:58–00:16:29 (s 14(4) exceptions; 12-month grace period); Part 2 transcript 00:02:06–00:03:40 (sufficiency; immoral inventions), 00:07:01–00:07:20 (priority within 12 months).")
  });
  Object.assign(topics.ipMarkInfringeFull,{trap:"Identical sign on identical goods needs no confusion (s 27(1)). Similar is not the same as confusingly similar, and only a likelihood of confusion (not actual confusion) is needed under s 27(2). Parallel imports of unchanged genuine goods do not infringe (s 29(1)). Applying a sign to labels, documents or advertising without knowing or having reason to believe there was no consent is not use (s 27(5)). Private, non-commercial use is not use in the course of trade."});
  Object.assign(topics.ipPatentRules,{trap:"The grace period runs back 12 months from the Singapore filing date and covers only the listed categories. Priority needs an EARLIER application within 12 months. Sufficiency is judged by the person skilled in the art. Prior art is worldwide although patents are territorial."});
  Object.assign(topics.ipStaywell,{trap:"Steps 1 and 2 are gateways in a fixed order, and strong mark similarity cannot make up for dissimilar goods. At step 3 only factors that show how the similarity affects consumers' perception of source are permissible; differences a trader creates (price, packaging, marketing) are impermissible."});
  Object.assign(topics.ipSWOT,{trap:"Classify by where the factor arises (internal or external) and whether it helps or harms, not by how serious it is. Leaving confidential documents lying around is an internal weakness, not a threat. A pair is correct only if both halves are labelled correctly."});
  Object.assign(topics.ipNoveltyFacts,{trap:"A disclosure in breach of confidence is disregarded only if it fell within the 12 months before filing (s 14(4)(a)/(b)). Novelty needs a single enabling disclosure; do not mosaic documents."});
  /* ===== IP usability layer (9 Dec 2026). Date tools take the dates exactly as a question gives them, pick the legally relevant start date and explain why; decision tools carry a guide and an F. Answer row. ===== */
  (()=>{
    const P=paperTwoTools||{};
    const fmt=t=>plusDays(t,0);
    const addYears=(t,n)=>{const d=new Date(t),m=d.getUTCMonth(),dd=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()+n);d.setUTCMonth(m+1,0);d.setUTCDate(Math.min(dd,d.getUTCDate()));return +d;};
    const optDate=(v,k,label)=>v[k]?date(v[k],label):null;
    const count=(raw,label,max)=>{const s=String(raw??"").trim()||"0";if(!/^\d{1,2}$/.test(s)||+s>max)throw new Error("Enter "+label+" as a whole number from 0 to "+max+".");return +s;};
    const year=(raw,label)=>{const s=String(raw??"").trim();if(!s)return null;if(!/^\d{4}$/.test(s)||+s<1000||+s>9900)throw new Error("Enter "+label+" as a four-digit year, or leave it blank if the question does not give it.");return +s;};
    const sel=(name,label,options,extra={})=>({name,label,type:"select",options,example:options[0][0],...extra});
    const TM_SRC="Trade Marks Act 1998 (SILE course copy) s 15(2)–(3) (registered as of the filing date; certificate issued on registration), s 18(1)–(2) (10 years from the date of registration, renewable for further 10-year periods), s 19(6) (renewal runs from expiry of the previous registration), s 22(1)(a)–(b), (3)–(7) (non-use revocation); SILE Trade Marks transcript 00:22:31–00:23:03 (filed 2 Feb 2024 → registered until 2 Feb 2034), 00:27:04–00:29:40 (5-year non-use, burden on owner, partial revocation, 3-month resumption rule, effective date example); IP Contact Session 2 00:23:20–00:23:40 (non-use period is 5 years following completion of registration; anyone may apply after that date).";

    /* ---------- Integrated trade mark date tool ---------- */
    function nonUseAnalysis(v,rows,base){
      // base = {start, end, label, ground}
      const app=optDate(v,"revApp","date of the revocation application"), resumed=optDate(v,"resumed","date use started or resumed");
      const earliest=base.end+day;
      if(app!==null){
        if(app<earliest){rows.push(["Revocation application dated "+fmt(app),"Premature for "+base.ground+": the 5-year period ends on "+fmt(base.end)+", so an application can be made only from "+fmt(earliest)+".","check"]);return {app,premature:true};}
        rows.push(["Revocation application dated "+fmt(app),"Made on or after "+fmt(earliest)+", so the 5-year period for "+base.ground+" has expired.","pass"]);
      }
      if(resumed!==null){
        if(resumed<=base.end)rows.push(["Use on "+fmt(resumed),"This falls inside the 5-year period ("+fmt(base.start+day)+" to "+fmt(base.end)+"), so the mark WAS used in that period and "+base.ground+" fails for the goods so used. A later 5-year suspension would have to be counted from the last use (s 22(1)(b)).","pass"]);
        else if(app===null)rows.push(["Use started or resumed on "+fmt(resumed),"After the 5-year period. Under s 22(3) it saves the registration if it happens before the revocation application, but s 22(4) disregards use in the 3 months before the application unless preparations began before the owner knew an application might be made. Enter the application date to apply this.","check"]);
        else if(resumed>=app)rows.push(["Use started or resumed on "+fmt(resumed),"On or after the revocation application, so it cannot save the registration (s 22(3) requires use before the application is made).","fail"]);
        else{
          const window=calendarMonths(app,-3);
          rows.push(["3-month window (s 22(4))","Application "+fmt(app)+" − 3 months = "+fmt(window)+". Use resumed on or after "+fmt(window)+" is disregarded unless preparations began before the owner became aware that the application might be made."]);
          if(resumed<window)rows.push(["Effect of resumption","Resumed on "+fmt(resumed)+", which is more than 3 months before the application: s 22(3) applies and the registration must NOT be revoked on this ground.","final"]);
          else rows.push(["Effect of resumption","Resumed on "+fmt(resumed)+", inside the 3 months before the application. "+(v.prepared==="yes"?"Preparations began before the owner knew of a possible application, so the use counts and the registration is saved (s 22(4)).":v.prepared==="no"?"Preparations began only after the owner became aware of a possible application, so the use is disregarded (s 22(4)) and the ground remains (lecture example: application 5 May 2024, use resumed 4 Apr 2024 → disregarded).":"Disregarded unless preparations began before the owner became aware that the application might be made — the outcome turns on that fact. Both outcomes: preparations earlier → saved; preparations later → disregarded."),"final"]);
        }
      }
      return {app,premature:false};
    }
    function markAll(v){
      const filed=date(v.filed,"filing date"), done=date(v.complete,"date registration was completed");
      if(done<filed)throw new Error("Registration cannot be completed before the application was filed. Check the two dates.");
      const r=count(v.renewed,"completed renewals",20);
      const firstEnd=addYears(filed,10), termEnd=addYears(filed,10*(r+1)), nuEnd=addYears(done,5);
      const rows=[];
      rows.push(["Step 1 — which date starts the 10-year term?","The FILING date ("+fmt(filed)+"). A mark is registered as of the date of the application, and that date is deemed to be the date of registration (TMA s 15(2)); registration lasts 10 years from the date of registration (s 18(1)). The date the registration was completed or the certificate issued ("+fmt(done)+") does not start the term."]);
      rows.push(["Step 2 — count 10 years","Filing date "+fmt(filed)+" + 10 years = "+fmt(firstEnd)+(r?"; each renewal adds a further 10 years from the expiry of the previous registration (s 18(2), s 19(6)): "+fmt(filed)+" + "+(10*(r+1))+" years = "+fmt(termEnd)+".":".")]);
      rows.push([r?"Registration (after "+r+" renewal"+(r>1?"s":"")+") expires at the end of":"Registration expires at the end of (10-year term)",fmt(termEnd),"final"]);
      rows.push(["Step 3 — which date starts the non-use clock?","The date the registration procedure was COMPLETED ("+fmt(done)+") — the day the mark was actually entered on the register; the certificate is issued on registration (s 15(3)), so 'certificate issued on X' means completion on X. Section 22(1)(a) counts 'the period of 5 years following the date of completion of the registration procedure'. Do not use the filing date ("+fmt(filed)+"). Source conflict: IP Contact Session 1 (00:21:39) loosely says the 5 years run from filing; the statute (s 22(1)(a)) and IP Contact Session 2 (00:23:20–00:23:40) run it from completion of registration — follow the statute. Counting from filing would give "+fmt(addYears(filed,5))+" — a trap answer."]);
      rows.push(["Step 4 — count 5 years",fmt(done)+" + 5 years = "+fmt(nuEnd)+". The protected period runs from "+fmt(done+day)+" to "+fmt(nuEnd)+" inclusive."]);
      rows.push(["Use the mark (genuine use in the course of trade in Singapore) no later than",fmt(nuEnd),"final"]);
      rows.push(["Earliest date anyone can apply to revoke for non-use (s 22(1)(a))",fmt(nuEnd+day)+" — the day after the 5-year period ends","final"]);
      const use=v.used||"unknown";
      const scope={no:"No genuine use in the 5 years: the s 22(1)(a) ground is available from "+fmt(nuEnd+day)+" for all the goods/services, unless there are proper reasons for non-use or use is commenced before the application (s 22(3)–(4)). The burden of proving use is on the owner.",
        some:"Use for only SOME of the registered goods/services: revocation can relate only to the goods/services not used (s 22(6)) — partial revocation. The goods actually used stay registered (assuming the use is genuine).",
        yes:"Genuine use for all the registered goods/services within the 5 years: the initial non-use ground (s 22(1)(a)) is not available. A later uninterrupted 5-year suspension of use could still found s 22(1)(b) — enter the date use stopped.",
        unknown:"Use not stated. The dates above show WHEN the ground can arise; whether it succeeds depends on genuine use, proper reasons and resumption."}[use];
      rows.push(["Step 5 — was the mark used?",scope,use==="no"||use==="some"?"check":undefined]);
      if(use==="some")rows.push(["Revocation scope",(v.usedGoods?"Used for: "+v.usedGoods+". ":"")+"Revocation may be ordered for the unused goods/services only (s 22(6)); revocation for ALL the goods would require the use to be shown not to be genuine.","final"]);
      let base={start:done,end:nuEnd,ground:"initial non-use (s 22(1)(a))"};
      const stopped=optDate(v,"stopped","date genuine use stopped");
      if(stopped!==null){
        if(stopped<done)throw new Error("The date use stopped cannot be before registration was completed.");
        const sEnd=addYears(stopped,5);
        rows.push(["Subsequent non-use (s 22(1)(b))","Use suspended from "+fmt(stopped)+": the uninterrupted 5-year period runs to "+fmt(sEnd)+" (last use + 5 years). Count from the date use stopped, NOT from filing or completion."]);
        rows.push(["Earliest revocation application for suspended use (s 22(1)(b))",fmt(sEnd+day),"final"]);
        base={start:stopped,end:sEnd,ground:"suspended use (s 22(1)(b))"};
      }
      const res=nonUseAnalysis(v,rows,base);
      if(res.app!==null&&!res.premature&&use!=="yes")rows.push(["If revoked — effective date (s 22(7))","Rights cease from the date of the application ("+fmt(res.app)+"), or from an earlier date if the Registrar or Court is satisfied the grounds existed earlier — here the earliest possible is "+fmt(base.end+day)+" (the day after the 5-year period)."]);
      const asOf=optDate(v,"asOf","date to review");
      if(asOf!==null)rows.push(["Position on "+fmt(asOf),(asOf<=nuEnd?"The initial 5-year non-use period is still running (ends "+fmt(nuEnd)+"); no s 22(1)(a) application yet. ":"The initial 5-year non-use period has ended; s 22(1)(a) is available if there was no genuine use. ")+(asOf>termEnd?"The calculated term ("+fmt(termEnd)+") has passed: the mark is removed unless renewed (s 19(7)); check the register.":"Registration within its term (ends "+fmt(termEnd)+").")]);
      rows.push(["How to use this in the question","Blank or option about EXPIRY / renewal → the filing-date answer ("+fmt(termEnd)+"). 'Use the mark no later than' → "+fmt(nuEnd)+". 'Earliest date to apply for revocation' → "+fmt(nuEnd+day)+". An option built on the other date (completion for expiry, filing for non-use) or one day out is the trap.","meaning"]);
      return rows;
    }
    topics.markDates={...(P.markDates||{}),group:"Intellectual Property",title:"Trade mark dates — expiry, renewal and non-use revocation",
      match:/\b(?:trade[ -]?mark (?:renewal|duration|expiry|non[ -]?use)|mark registration|registration certificate|initial non[ -]?use|non[ -]?use|revocation for non[ -]?use|genuine use)\b/i,
      plain:"Enter the dates exactly as the question gives them. The tool works out which date starts each clock: the FILING date starts the 10-year term; the date registration was COMPLETED (certificate issued) starts the 5-year non-use period; the date use STOPPED starts a later 5-year suspension.",
      fields:[
        {...dateField("filed","Application filing date","2025-01-03"),help:"The date the trade mark application was filed — e.g. 'You filed … on 3 January 2025' → 3 Jan 2025."},
        {...dateField("complete","Date registration was completed / certificate issued","2025-07-10"),help:"The date the mark was actually registered — e.g. 'the registration certificate … issued on 10 July 2025' or 'the registration procedure was completed on 9 August 2019'."},
        {...amountField("renewed","Completed 10-year renewals (0 if none)","0"),help:"0 for a first registration. Enter 1 if the question says the mark has been renewed once, etc."},
        {...sel("used","Genuine use in Singapore during the first 5 years after registration?",[["unknown","Not stated"],["no","No use at all"],["some","Used for SOME of the registered goods/services only"],["yes","Used for all the goods/services"]]),help:"e.g. 'Since then, Jim has only used the mark for camera lenses' (registered for four items) → used for some only."},
        {...prompt("usedGoods","Goods/services actually used (optional)",""),optional:true,when:v=>v.used==="some",help:"Copy them from the question, e.g. 'camera lenses'."},
        {...dateField("stopped","Date genuine use stopped (optional — later suspension)","",true),help:"Only if the question says the owner used the mark and then stopped, e.g. 'stopped using the mark on 1 March 2018'."},
        {...dateField("revApp","Date of the revocation application (optional)","",true),help:"e.g. 'The challenger files an application for revocation on 5 May 2024'."},
        {...dateField("resumed","Date use started or resumed (optional)","",true),help:"e.g. 'the owner resumed use on 4 April 2024'."},
        {...sel("prepared","Did preparations for that use begin before the owner knew an application might be made?",[["unknown","Not stated"],["yes","Yes — before"],["no","No — only after becoming aware"]]),when:v=>!!v.resumed&&!!v.revApp},
        {...dateField("asOf","Date to review (optional)","",true),help:"Optional: 'today' in the question, to say where the registration stands on that date."}
      ],
      calculate:markAll,
      trap:"The two classic traps: counting the 10-year term from the certificate/completion date, and counting the 5-year non-use period from the filing date. Also watch day-after options: use must occur by the 5th anniversary of completion; the revocation application can be made from the next day. Resumed use within 3 months before the application is disregarded unless preparations began before the owner knew of it (s 22(4)).",
      source:TM_SRC};

    topics.markTermOnly={...(P.markTermOnly||{}),group:"Intellectual Property",title:"Trade mark expiry — from the filing date",
      match:/trade.?mark.*(?:expiry|duration|renewal)|registration certificate|ten.year term/i,
      plain:"Quick expiry check. Enter the filing date (and, optionally, the completion/certificate date so the tool can show why it is not used).",
      fields:[{...dateField("filed","Application filing date","2025-01-03"),help:"The date the application was filed, e.g. 'filed on 3 January 2025'."},
        {...amountField("renewed","Completed 10-year renewals (0 if none)","0"),help:"0 unless the question says the mark has been renewed."},
        {...dateField("complete","Certificate / completion date (optional, to show the trap)","",true),help:"e.g. 'the registration certificate was issued on 10 July 2025'."}],
      calculate(v){
        const filed=date(v.filed,"filing date"),r=count(v.renewed,"completed renewals",20),end=addYears(filed,10*(r+1));
        const done=optDate(v,"complete","completion date");
        const rows=[["Which date?","The filing date: TMA s 15(2) deems the filing date to be the date of registration; s 18(1) gives 10 years from that date; renewals add 10 years each from expiry (s 18(2), s 19(6))."],
          ["Working",fmt(filed)+" + "+(10*(r+1))+" years = "+fmt(end)],["Registration expires at the end of",fmt(end),"final"]];
        if(done!==null)rows.push(["Trap",fmt(done)+" is the completion/certificate date. It starts the 5-year non-use period ("+fmt(addYears(done,5))+"), not the term; "+fmt(addYears(done,10*(r+1)))+" would be the wrong expiry.","meaning"]);
        return rows;
      },
      trap:"Do not count from the registration certificate. Renewal runs from the expiry of the previous registration.",source:TM_SRC};

    topics.markNonUseOnly={...(P.markNonUseOnly||{}),group:"Intellectual Property",title:"Trade mark non-use — 5-year period and earliest revocation date",
      match:/non.use|genuine use|revocation date|use stopped|suspended use/i,
      plain:"Choose the ground and enter its start date: completion of registration (initial non-use) or the date use stopped (later suspension). Optionally enter the filing date to see the trap answer.",
      fields:[sel("basis","Which non-use ground?",[["initial","Never used since registration — s 22(1)(a)"],["later","Used, then stopped — s 22(1)(b)"]]),
        {...dateField("start","Start date: completion of registration (initial) / date use stopped (later)","2019-08-09"),help:"Initial non-use: the date 'the registration procedure was completed' or the certificate issued — NOT the filing date. Later suspension: the date of the last genuine use."},
        {...dateField("filedRef","Filing date (optional, shows the trap)","",true),help:"If the question also gives the filing date (e.g. 'filed on 2 March 2019'), enter it to see why it is the wrong start date."}],
      calculate(v){
        const start=date(v.start,"start date"),end=addYears(start,5),f=optDate(v,"filedRef","filing date");
        const initial=v.basis!=="later";
        const rows=[["Which date?",initial?"Section 22(1)(a): 'the period of 5 years following the date of completion of the registration procedure' — start from completion ("+fmt(start)+"). (IP Contact Session 1 00:21:39 loosely says 'from filing'; the statute and Contact Session 2 00:23:20 say completion — follow the statute.)":"Section 22(1)(b): use 'suspended for an uninterrupted period of 5 years' — start from the date use stopped ("+fmt(start)+")."],
          ["Working",fmt(start)+" + 5 years = "+fmt(end)+"; the period runs "+fmt(start+day)+" to "+fmt(end)+"."],
          ["Last day of the 5-year period (use needed by)",fmt(end),"final"],["Earliest revocation application",fmt(end+day),"final"],
          ["Qualifications","Revocation also needs no proper reasons for non-use; partial revocation for unused goods only (s 22(6)); use commenced/resumed after the period but before the application saves the mark unless within 3 months before it without earlier preparations (s 22(3)–(4)); the owner bears the burden of proving use."]];
        if(f!==null&&initial){if(f>start)throw new Error("The filing date cannot be after completion of registration.");rows.push(["Trap","Counting from the filing date "+fmt(f)+" gives "+fmt(addYears(f,5)+day)+" — an option giving that date is WRONG.","meaning"]);}
        return rows;
      },
      trap:"Initial non-use runs from completion of registration, not filing. The earliest application is the day after the 5-year period ends.",source:TM_SRC};

    /* ---------- Patent dates ---------- */
    const PAT_SRC="Patents Act 1994 (SILE course copy) s 17(1)–(3) (priority date; 12 months immediately following the earlier relevant application), s 17(4)–(6) (late declaration request), s 36(1) (patent in force until the end of 20 years beginning with the date of filing); SILE Patents Part 1 transcript 00:00:40 (maximum 20 years), 00:08:30–00:09:38 (priority date = cut-off for state of the art; no priority claim → filing date); Part 2 transcript 00:06:02–00:09:23 (filing date; priority within 12 months; publication after 18 months from filing or declared priority; in force from grant until 20 years from filing; renewal fees from end of 4th year, payable in the 3 months before each anniversary).";
    topics.patentDates={...(P.patentDates||{}),group:"Intellectual Property",title:"Patent dates — term, priority, publication and renewal",
      match:/\b(?:patent term|patent expiry|patent duration|patent renewal|patent filing|patent priority|20 years)\b/i,
      plain:"Enter the dates as the question gives them. The FILING date of the Singapore application starts the 20-year term. A claimed priority date does not extend or shorten the term: it moves the cut-off date for prior art. Grant is when the patent takes effect, not when the term starts.",
      fields:[{...dateField("filed","Singapore application filing date","2020-05-20"),help:"e.g. 'filed in Singapore on 20 May 2020'."},
        {...dateField("priority","Earlier application relied on for priority (optional)","",true),help:"e.g. 'claiming priority from a US application filed on 1 June 2019'."},
        {...dateField("grant","Grant date (optional)","",true),help:"e.g. 'the patent was granted on 3 March 2023'."},
        {...dateField("asOf","Date to review (optional)","",true),help:"e.g. 'In 2041, can the patent still be enforced?'"}],
      calculate(v){
        const filed=date(v.filed,"filing date"),pr=optDate(v,"priority","priority date"),grant=optDate(v,"grant","grant date"),asOf=optDate(v,"asOf","review date");
        if(pr!==null&&pr>filed)throw new Error("A priority date comes from an EARLIER application, so it cannot be after the filing date (s 17(2)).");
        if(grant!==null&&grant<filed)throw new Error("Grant cannot be before filing.");
        const anniv=addYears(filed,20),last=anniv-day;
        const rows=[["Step 1 — which date starts the term?","The filing date of the Singapore application ("+fmt(filed)+"): the patent continues in force until the end of the period of 20 years beginning with the date of filing (PA s 36(1)). Not the priority date, not the grant date."],
          ["Step 2 — count 20 years",fmt(filed)+" + 20 years = 20th anniversary "+fmt(anniv)+". Because the period 'begins with' the filing date, its last day is "+fmt(last)+"."],
          ["Maximum term ends (20 years from filing)",fmt(anniv)+" (20th anniversary of filing; last day in force on the strict 'beginning with' reading: "+fmt(last)+")","final"]];
        if(pr!==null){const lim=calendarMonths(pr,12);
          rows.push(["Priority date",fmt(pr)+" is the priority date (if the invention is supported by the earlier application): it is the cut-off date for the state of the art (s 14(2), s 17(2)). It does NOT change the term.","final"]);
          rows.push(["Was priority claimed in time?",fmt(pr)+" + 12 months = "+fmt(lim)+". Singapore filing "+fmt(filed)+(filed<=lim?" is within the 12 months immediately following the earlier filing (s 17(3)(a)).":" is OUTSIDE the 12 months: priority is available only if the Registrar grants a late-declaration request (s 17(4)–(6))."),filed<=lim?"pass":"check"]);
          rows.push(["Trap — term from priority",fmt(addYears(pr,20))+" (priority + 20 years) is the wrong expiry.","meaning"]);}
        else rows.push(["Priority date","No earlier application: the priority date is the filing date "+fmt(filed)+" (s 17(1))."]);
        const pubBase=pr??filed;rows.push(["Publication","As soon as possible after 18 months from "+(pr!==null?"the declared priority date":"filing")+": "+fmt(calendarMonths(pubBase,18))+" (earlier publication can be requested). After publication the content can no longer be kept confidential."]);
        rows.push(["Renewal fees","Payable annually from the end of the 4th year from filing ("+fmt(addYears(filed,4))+"), within the 3 months before each anniversary of filing. Non-payment ends the patent (s 36(2)), subject to restoration rules."]);
        if(grant!==null)rows.push(["Grant","Takes effect on grant ("+fmt(grant)+", s 36(1)) but the term is still counted from filing; protection after grant lasts until "+fmt(anniv)+" at most. Trap: grant + 20 years = "+fmt(addYears(grant,20))+" is wrong.","meaning"]);
        if(asOf!==null)rows.push(["Position on "+fmt(asOf),asOf>=anniv?"The 20-year term has ended: the invention is free to use.":"Within the 20-year term (if granted and renewal fees paid).",asOf>=anniv?"check":"pass"]);
        return rows;
      },
      trap:"Term runs from FILING (not priority, not grant). Priority only moves the novelty cut-off and must come from an EARLIER application filed within the previous 12 months.",
      source:PAT_SRC};

    topics.patentPriorityDeadline={...(P.patentPriorityDeadline||{}),group:"Intellectual Property",title:"Patent priority — 12-month deadline",
      match:/patent priority|priority date|priority deadline|priority period|first filing|paris convention|earlier application|later application/i,
      plain:"Enter the filing date of the EARLIER application (the first filing) and, if given, the date of the Singapore application. The tool gives the last day to file in Singapore while claiming priority and says which date is the priority date.",
      fields:[{...dateField("first","Filing date of the earlier relevant application","2026-02-01"),help:"The first filing, e.g. 'filed in Japan on 1 February 2026'. If several earlier applications disclose the matter, enter the earliest (s 17(3)(a))."},
        {...dateField("later","Singapore application filing date (optional)","",true),help:"e.g. 'filed in Singapore on 31 January 2027'."},
        {...sel("relevant","Was the earlier application filed in Singapore or a Paris Convention / WTO country?",[["unknown","Not stated"],["yes","Yes"],["no","No"]]),optional:true}],
      calculate(v){
        const first=date(v.first,"earlier filing"),end=calendarMonths(first,12),later=optDate(v,"later","Singapore filing");
        const rows=[["Which date?","The filing date of the earlier relevant application ("+fmt(first)+"). Priority can only come from an EARLIER application; the Singapore application must be filed within 'the period of 12 months immediately following' that date (s 17(3)(a))."],
          ["Working",fmt(first)+" + 12 months = "+fmt(end)],["Last day to file in Singapore claiming priority",fmt(end),"final"]];
        if(later!==null){
          if(later<first)rows.push(["Result","The Singapore application is BEFORE the other application. A later application cannot give priority; the Singapore priority date is its own filing date ("+fmt(later)+").","final"]);
          else rows.push(["Result",later<=end?"Filed "+fmt(later)+": within the 12 months, so the priority date is "+fmt(first)+" for matter supported by the earlier application (s 17(2)).":"Filed "+fmt(later)+": OUTSIDE the 12 months. Priority is lost unless the Registrar grants a late-declaration request (s 17(4)–(6)); otherwise the priority date is "+fmt(later)+".","final"]);
        }
        if(v.relevant==="no")rows.push(["Relevant application?","Not filed in Singapore or a convention country: not a relevant application (s 17(9)–(10)), so no priority.","check"]);
        rows.push(["Why it matters","Prior art is everything made public before the priority date (s 14(2)); an earlier priority date shrinks the prior art. The term is still 20 years from the Singapore filing date (s 36(1)).","meaning"]);
        return rows;
      },
      trap:"Priority comes only from an EARLIER application filed within the previous 12 months. It does not change the patent term.",source:PAT_SRC};

    if(P.patentClaimsDeadline)topics.patentClaimsDeadline={...P.patentClaimsDeadline,
      calculate(v){return P.patentClaimsDeadline.calculate(v).map((r,i)=>i===0?[r[0],r[1],"final"]:r).concat([["Source limit","PA s 26(12)(a) says the claims must be filed 'before the end of such period as may be prescribed'. The 12-month / 2-month periods come from the Patents Rules, which are not reproduced in the SILE materials; no dataset question tests them.","meaning"]]);},
      source:"Patents Act 1994 s 26(12)(a) (period prescribed by the Patents Rules — not reproduced in the SILE materials)."};

    /* ---------- Copyright duration ---------- */
    const yrEnd=y=>"31 December "+y, pd=y=>"1 January "+(y+1);
    topics.ipCopyrightTerm={group:"Intellectual Property",title:"Copyright duration — all categories (Copyright Act 2021 ss 114–132, 174)",
      match:/copyright duration|copyright term|copyright expire|life plus 70|year of death|years after the end of the year|sculpture|public domain/i,
      plain:"Pick the kind of work and enter the years the question gives (death of the author, made, first published). The tool picks the statutory rule, counts from the END of the relevant year and gives the expiry. Leave a year blank if the question does not give it: you still get the rule in words.",
      fields:[
        {...sel("cat","What kind of subject matter? (blank = ordinary authorial work, life + 70)",[["literary","Literary, dramatic or musical work (book, script, song, code) or an engraving"],["artistic","Artistic work (painting, drawing, sculpture, ice sculpture, building) — not a photograph"],["photo","Photograph"],["film","Film"],["sound","Sound recording"],["edition","Published edition (typographical arrangement)"],["broadcast","Broadcast"],["cable","Cable programme"],["performance","Live performance (performer's protection)"]]),optional:true,example:"artistic"},
        {...sel("identified","Is the author identified (named / known)?",[["yes","Yes — the author is known"],["no","No — anonymous or never identified"],["unknown","Not stated"]]),optional:true,when:v=>["","literary","artistic","photo"].includes(v.cat||""),help:"Usually yes: 'Helen, a Singaporean, carved…' identifies Helen. For joint authors, the work has an identified author if any joint author is identified (s 116(4))."},
        {...prompt("death","Year the author died (last surviving identified joint author)",""),optional:true,when:v=>["","literary","artistic","photo"].includes(v.cat||"")&&v.identified!=="no",help:"e.g. 'Helen died in 2050' → 2050. Leave blank if not given."},
        {...prompt("made","Year the work was made (or broadcast made / performance given / cable programme first included)",""),optional:true},
        {...prompt("published","Year first published (optional)",""),optional:true,when:v=>!["broadcast","cable","performance"].includes(v.cat)},
        {...prompt("available","Year first made available to the public other than by publication (performed, exhibited, communicated) (optional)",""),optional:true,when:v=>["","literary","artistic","photo","film"].includes(v.cat||"")},
        {...sel("gov","Made or published by or under the direction or control of the Government?",[["no","No / not stated"],["yes","Yes"]]),optional:true,when:v=>["","literary","artistic","photo"].includes(v.cat||"")}
      ],
      calculate(v){
        const death=year(v.death,"the year of death"),made=year(v.made,"the year made"),pub=year(v.published,"the year first published"),avail=year(v.available,"the year first made available");
        const rows=[];
        const end=(base,n,why,rule)=>{rows.push(["Rule",rule]);if(base===null){rows.push(["Copyright expires",n+" years after the end of the year in which "+why+" (the year is not given — this is the answer in words)","final"]);}else{rows.push(["Working","End of "+base+" + "+n+" years = "+yrEnd(base+n)]);rows.push(["Copyright expires",yrEnd(base+n)+" ("+n+" years after the end of "+base+", the year in which "+why+")","final"]);rows.push(["In the public domain from",pd(base+n),"final"]);}};
        const c=v.cat;
        if(c==="edition"){end(pub,25,"the edition is first published","s 119: 25 years after the end of the year of first publication.");}
        else if(c==="broadcast"){end(made,50,"the broadcast is made","s 128: 50 years after the end of the year the broadcast is made (repeat broadcasts: s 129).");}
        else if(c==="cable"){end(made,50,"the programme is first included in the cable programme service","s 132: 50 years.");}
        else if(c==="performance"){end(made,70,"the performance is given","s 174: protected from the day the performance is given until 70 years after the end of that year.");}
        else if(c==="sound"){
          if(pub!==null&&pub<=2022)end(pub,70,"the recording is first published","s 122(2): recording first published on or before 31 Dec 2022 — 70 years after the end of the year of first publication.");
          else if(pub!==null&&(made===null||pub-made<=50))end(pub,70,"the recording is first published","s 122(1)(a): published within 50 years after the end of the year made — 70 years after first publication.");
          else end(made,70,"the recording is made","s 122(1)(b): not published within 50 years — 70 years after the end of the year made.");}
        else if(c==="film"){
          if(pub!==null&&pub<=2022)end(pub,70,"the film is first published","s 125(2): film first published on or before 31 Dec 2022 — 70 years after first publication.");
          else if(pub!==null&&(made===null||pub-made<=50))end(pub,70,"the film is first published","s 125(1)(a): 70 years after the end of the year of first publication.");
          else if(avail!==null)end(avail,70,"the film is first made available to the public","s 125(1)(b): 70 years after first made available.");
          else end(made,70,"the film is made","s 125(1)(c): 70 years after the end of the year made.");}
        else{
          const ident=v.identified;
          // transitional rules s 115
          if(v.gov==="yes"&&c==="artistic"&&made!==null&&made<=2021){end(made,70,"the work is made","s 115(3): Government artistic work made before 21 Nov 2021 — 70 years after the end of the year made (check the exact date if made in 2021).");}
          else if(v.gov==="yes"&&c==="literary"&&pub!==null&&pub<=2022){end(pub,70,"the work is first published","s 115(2)(c): Government literary/dramatic/musical work or engraving made or first published on or before 31 Dec 2022 — 70 years after first publication.");}
          else if(c==="photo"&&pub!==null&&pub<=2022){end(pub,70,"the photograph is first published","s 115(2)(b): photograph first published on or before 31 Dec 2022 — 70 years after the end of the year of first publication (not life + 70).");}
          else if(ident==="no"&&pub!==null&&pub<=2022){end(pub,70,"the work is first published","s 115(2)(a): work first published on or before 31 Dec 2022 with no identified author by then — 70 years after first publication.");}
          else if(c==="literary"&&ident==="yes"&&death!==null&&death<=2021&&avail!==null&&avail>death&&avail<=2022){end(avail,70,"the work is first made available to the public","s 115(1): author died before 21 Nov 2021 and the work was first made available after death and by 31 Dec 2022 — 70 years after it was first made available."+(death===2021?" Author died in 2021: confirm the death was before 21 November 2021, otherwise s 114 (life + 70) applies.":""));}
          else if(ident==="no"){
            if(pub!==null&&(made===null||pub-made<=50))end(pub,70,"the work is first published","s 114(1)(b): author not identified — 70 years after the end of the year of first publication.");
            else if(avail!==null)end(avail,70,"the work is first made available to the public","s 114(2)(b): author not identified — 70 years after first made available.");
            else end(made,70,"the work is made","s 114(3)(b): author not identified and work not made public — 70 years after the end of the year made.");}
          else{
            const sub=pub===null&&avail===null&&made===null?"s 114(1)(a), (2)(a) or (3)(a) (all give the same result for an identified author)":pub!==null&&(made===null||pub-made<=50)?"s 114(1)(a)":avail!==null?"s 114(2)(a)":"s 114(3)(a)";
            end(death,70,"the author dies",sub+": identified author — 70 years after the end of the year in which the author dies (life + 70). For joint authors, the last surviving identified author (s 116(4)).");
            if(ident==="unknown")rows.push(["If the author is not identified","Then the term runs 70 years from the end of the year of first publication (or making available / making) instead (s 114(1)(b)–(3)(b))."]);
          }
          rows.push(["Exam trap","The period is 70 years, not 50, and it runs from the END of the year (31 December), not from the date of death. Fixation in a transient medium (e.g. an ice sculpture) does not prevent copyright in an artistic work.","meaning"]);
        }
        rows.push(["Check","Copyright that never subsisted cannot expire: check subsistence first. Section 110(1)(b) (expiry on publication) and the older-work transitional rules (ss 519, 522) can displace these results."]);
        return rows;
      },
      trap:"70 years, not 50; counted from the end of the calendar year. Photographs and anonymous works published by 31 Dec 2022 run from publication (s 115(2)). Films and sound recordings run from publication, not from the life of any author. Published editions: 25 years; broadcasts and cable programmes: 50 years.",
      source:"Copyright Act 2021 (SILE course copy) ss 114–116 (authorial works; transitional rules; joint authorship), 119 (published editions), 122 (sound recordings), 125 (films), 128–129 (broadcasts), 132 (cable programmes), 174 (performances); SILE Copyright Part 2 transcript 00:04:50–00:05:00 and slide 'Duration of Copyright'; IP Contact Session 1 00:37:13–00:37:35."};
  })();
  /* ===== IP decision tools (9 Dec 2026): multi-scenario trade mark infringement, F. Answer rows and A–J guides ===== */
  (()=>{
    const ROM=["I","II","III","IV","V"];
    const sf=[];
    sf.push({name:"n",label:"How many scenarios / traders / statements does the question give?",type:"select",options:[["1","1"],["2","2"],["3","3"],["4","4"],["5","5"]],example:"1",help:"Count the traders (Alan, Brenda…) or the numbered statements (I, II, III…) that describe a use of a sign."});
    sf.push({name:"names",label:"Names for the scenarios (optional, separate with ;)",type:"text",example:"",optional:true,help:"e.g. 'Alan; Brenda; Charles; Diana'. Leave blank to use I, II, III…"});
    for(let k=1;k<=5;k++){
      const on=v=>Number(v.n||1)>=k, sec="Scenario "+ROM[k-1];
      sf.push({name:"s"+k+"use",section:sec,label:"How is the sign used?",type:"select",example:"trade",when:on,options:[["trade","In the course of trade, without the proprietor's consent"],["private","Private / non-commercial use only (not in trade)"],["consent","With the proprietor's (or licensee's) consent"],["labelnk","Applied to labels, packaging, business papers or adverts WITHOUT knowing or having reason to believe there was no consent (s 27(5))"],["labelk","Applied to labels, packaging, business papers or adverts KNOWING / having reason to believe there was no consent"]],help:"'sells', 'offers for sale', 'imports', 'advertises' as a business → in the course of trade. 'prop in an office play', 'private family camping' → private."});
      sf.push({name:"s"+k+"sign",section:sec,label:"Sign compared with the registered mark",type:"select",example:"same",when:on,options:[["same","Identical (e.g. NORDEN v NORDEN)"],["similar","Similar but not identical (e.g. ZENTO v ZENTA)"],["different","Not similar"]]});
      sf.push({name:"s"+k+"goods",section:sec,label:"Goods/services compared with the registration",type:"select",example:"same",when:on,options:[["same","Identical (inside the registered specification)"],["similar","Similar"],["different","Not similar (e.g. windchimes v clothing)"]],help:"Compare with the goods the mark is REGISTERED for, e.g. 'Class 25: clothing, footwear, caps' covers shoes, shirts and caps."});
      sf.push({name:"s"+k+"conf",section:sec,label:"Likelihood of confusion on the part of the public?",type:"select",example:"unknown",when:v=>on(v)&&!(v["s"+k+"sign"]==="same"&&v["s"+k+"goods"]==="same")&&v["s"+k+"sign"]!=="different",options:[["unknown","Not stated"],["yes","Likely / established (actual confusion not needed)"],["no","Not likely / absent"]]});
      sf.push({name:"s"+k+"genuine",section:sec,label:"Are these genuine goods already put on the market (anywhere) by or with the consent of the proprietor?",type:"select",example:"no",when:on,options:[["no","No / not stated / counterfeit"],["yes","Yes, unchanged (parallel import)"]]});
      sf.push({name:"s"+k+"claim",section:sec,label:"What does the statement say about this scenario? (optional)",type:"select",example:"none",when:on,options:[["none","Nothing — just tell me the result"],["inf","It infringes"],["not","It does NOT infringe"],["conf","Proof of likelihood of confusion is required"],["noconf","No likelihood of confusion needs to be shown"]],help:"Use this for 'Which statements are correct?' questions. For a question asking 'which traders infringe', leave it on 'Nothing'."});
    }
    function scen(v,k){
      const use=v["s"+k+"use"],sign=v["s"+k+"sign"],goods=v["s"+k+"goods"],conf=v["s"+k+"conf"],gen=v["s"+k+"genuine"];
      let inf=null,why,needConf=false,route="";
      if(use==="consent"){inf=false;why="Used with consent: s 27 only covers use without consent.";}
      else if(use==="private"){inf=false;why="Not use in the course of trade (s 27 requires it; s 28(4)(b) non-commercial purpose).";}
      else if(use==="labelnk"){inf=false;why="Deemed not to use the sign: s 27(5) requires that the person knew or had reason to believe the proprietor had not consented.";}
      else if(sign==="different"){inf=false;why="The sign is not similar to the mark: s 27(1)–(2) cannot apply.";}
      else if(goods==="different"){inf=false;why="Goods/services not similar: no infringement under s 27(1)–(2). Only s 27(3) (mark well known in Singapore, connection, confusion and damage) could apply — not on these facts.";route="s 27(3)?";}
      else if(sign==="same"&&goods==="same"){inf=true;route="s 27(1)";why="s 27(1) double identity: identical sign on identical goods. No likelihood of confusion needs to be shown.";}
      else{needConf=true;route=sign==="same"?"s 27(2)(a)":"s 27(2)(b)";why=route+": "+(sign==="same"?"identical sign, similar goods":"similar sign, "+(goods==="same"?"identical":"similar")+" goods")+" — infringes only if there is a likelihood of confusion. "+(conf==="yes"?"Likelihood established (actual confusion is not required).":conf==="no"?"No likelihood of confusion, so no infringement. Similar is not the same as confusingly similar.":"Not stated: infringement turns on likelihood of confusion — likely → infringes; not likely → no infringement.");inf=conf==="yes"?true:conf==="no"?false:null;}
      if(inf!==false&&gen==="yes"){inf=false;why+=" BUT the goods are genuine and were put on the market (in Singapore or abroad) by or with the proprietor's consent: rights exhausted under s 29(1), so no infringement — no separate Singapore permission is needed.";}
      return {inf,why,needConf:needConf||false,route};
    }
    function markScenarios(v){
      const n=Number(v.n||1),names=String(v.names||"").split(/[;,]/).map(s=>s.trim()).filter(Boolean),rows=[],infr=[],notinf=[],open=[],ok=[],bad=[];
      for(let k=1;k<=n;k++){
        const nm=names[k-1]||ROM[k-1],r=scen(v,k),claim=v["s"+k+"claim"]||"none";
        rows.push([nm+" — "+(r.inf===true?"INFRINGES":r.inf===false?"does NOT infringe":"depends on likelihood of confusion"),r.why,r.inf===true?"check":r.inf===false?"pass":undefined]);
        (r.inf===true?infr:r.inf===false?notinf:open).push(nm);
        if(claim!=="none"){
          let truth=null;
          if(claim==="inf")truth=r.inf;else if(claim==="not")truth=r.inf===null?null:!r.inf;
          else if(claim==="conf")truth=v["s"+k+"sign"]==="same"&&v["s"+k+"goods"]==="same"?false:r.needConf?true:null;
          else if(claim==="noconf")truth=v["s"+k+"sign"]==="same"&&v["s"+k+"goods"]==="same"?true:r.needConf?false:null;
          rows.push(["Statement "+nm,truth===true?"CORRECT":truth===false?"INCORRECT":"Cannot tell on these facts",truth===true?"pass":truth===false?"fail":undefined]);
          (truth===true?ok:truth===false?bad:[]).push(nm);
        }
      }
      const fin=[];
      fin.push(["Infringing",infr.length?infr.join(", "):"None","final"]);
      fin.push(["Not infringing",notinf.length?notinf.join(", "):"None","final"]);
      if(open.length)fin.push(["Depends on likelihood of confusion (not stated)",open.join(", ")+" — central issue under s 27(2): whether the public is likely to be confused (likely, not actual, confusion).","final"]);
      if(ok.length||bad.length){fin.push(["Correct statements",ok.length?ok.join(", "):"None","final"]);fin.push(["Incorrect statements",bad.length?bad.join(", "):"None","final"]);}
      return fin.concat(rows,[["Rules applied","s 27(1): identical sign + identical goods → infringes without proof of confusion. s 27(2)(a)/(b): identical sign + similar goods, or similar sign + identical/similar goods → infringes only with a LIKELIHOOD of confusion (actual confusion not needed; Staywell step 3). s 27(3): dissimilar goods only for marks well known in Singapore. Use must be in the course of trade without consent; s 27(5) knowledge rule for labels, documents and advertising; s 28 defences; s 29(1) exhaustion for genuine goods marketed anywhere with consent."],
        ["How to pick the option","Match the 'Infringing' list (for 'which traders/scenarios infringe') or the 'Correct statements' list (for 'which statements are correct') to the option letters. For 'which is NOT an infringement', pick the scenario under 'Not infringing'.","meaning"]]);
    }
    topics.ipMarkScenarios={group:"Intellectual Property",title:"Trade mark infringement — several traders or statements at once (s 27)",
      match:/trade.?mark|infring|identical sign|similar sign|likelihood of confusion|which traders|parallel import|course of trade/i,
      plain:"For questions that list several traders or numbered scenarios. For each one, enter how the sign is used, whether sign and goods are identical, similar or different, and whether confusion is likely. The tool applies s 27(1)/(2), s 27(5), s 28(4)(b) and s 29(1) to each and lists which infringe and which statements are correct.",
      fields:sf,calculate:markScenarios,
      trap:"Identical/identical needs no confusion (s 27(1)). Every other combination needs a likelihood (not proof of actual) confusion. Dissimilar goods: only s 27(3) for well-known marks. Private use is not in trade. Labels applied without knowledge are not use (s 27(5)). Genuine goods first marketed abroad with consent: exhausted (s 29(1)).",
      source:"Trade Marks Act 1998 ss 27(1)–(5), 28(4), 29(1)–(2); SILE Trade Marks transcript 00:29:47–00:32:06; IP Contact Session 2 00:28:36–00:31:15 (international exhaustion)."};

    /* F. Answer: mark the decisive rows of each decision tool as final */
    const finals={ipMarkRoute:["Ordinary route"],ipPatentability:["Screen"],ipPatentClaim:["Screen","Purposive construction"],ipCopyrightOwner:["Ownership route","Authorship"],ipCopyrightActs:["Likely route"],ipFairUse:["Assessment","1. Purpose and character"],
      ipConfidence:["Applicable test"],ipMarkProceeding:["Applicable route","Forum","Scope","Effect"],ipStaywell:["Result"],ipSWOT:["Classification","Statement label check","Second factor","Second label check","Pair verdict"],ipCommercial:["Classification","Control of the IP"],
      ipCopyrightSubject:["Route","Copyright notice","First publication overseas","Contractual restrictions","Authorship"],ipAbsolute:["Screen","Evidence of use"],ipRemedies:["Election"],ipProtection:["Potential protection","Trap"],ipSafeguards:["Measures to review","Legal distinction"],
      ipNoveltyFacts:["Novelty assessment"],ipMedicalPatent:["Industrial application screen","Exam trap"],ipInventiveFacts:["Applicable rule"],ipAssignment:["Assignment form","Specific issue"],ipNice:["Rule"],ipPatentValidity:["Route","Ground","Effect"],ipMarkInfringeFull:["Overall"],ipPatentRules:["Result","Rule"]};
    for(const [id,labels] of Object.entries(finals)){
      const t=topics[id];if(!t||t.__ipFinal)continue;const calc=t.calculate;
      t.calculate=function(v){const rows=calc.call(this,v);if(rows.some(r=>r[2]==="final"))return rows;let any=false;const out=rows.map(r=>labels.includes(r[0])?(any=true,[r[0],r[1],"final"]):r);if(!any&&out.length)out[0]=[out[0][0],out[0][1],"final"];return out;};
      t.__ipFinal=true;
    }

    /* A–J guides */
    const G={
      markDates:{when:"Any trade mark question with dates: when the registration expires or must be renewed, by when the mark must be used, the earliest date to apply for revocation for non-use, suspended use, resumed use before a revocation application.",keywords:"filed on, registration certificate issued, registration procedure completed, expires at the end of, renew, use no later than, revocation for non-use, earliest date, genuine use, resumed use",
        formula:["Expiry = filing date + 10 years (TMA s 15(2): registered as of the filing date; s 18(1): 10 years from the date of registration); each renewal + 10 years (s 18(2), s 19(6)).","Initial non-use period = completion of registration (certificate date) + 5 years (s 22(1)(a)); use needed by that date; revocation application possible from the next day.","Suspended use = date use stopped + 5 years (s 22(1)(b)).","Resumed use after the 5 years but before the application saves the mark (s 22(3)), unless within 3 months before the application and preparations began only after awareness (s 22(4)).","Partial use → partial revocation for unused goods only (s 22(6)); revocation effective from the application date or an earlier date when grounds existed (s 22(7))."],
        interpret:"F. Answer gives each date. Match the option that uses the filing date for expiry and the completion date for non-use. Options one day out (e.g. 4 Jan / 11 Jul) or with the dates swapped are traps.",worked:{qid:"IP-D25-04",label:"Filed 3 Jan 2025, certificate 10 Jul 2025 → expires 3 Jan 2035; use by 10 Jul 2030"}},
      markTermOnly:{when:"Only the expiry/renewal date of a registered trade mark is asked.",keywords:"expires, renewal, ten years, registration certificate",formula:["Expiry = filing date + 10 years × (renewals + 1) (TMA ss 15(2), 18, 19(6))."],interpret:"Pick the option equal to the F. Answer date; the certificate date gives the trap answer.",worked:{qid:"IP-D25-04",label:"Filed 3 Jan 2025 → 3 Jan 2035"}},
      markNonUseOnly:{when:"Only the 5-year non-use period or the earliest revocation date is asked.",keywords:"non-use, revocation, earliest date, registration procedure was completed, stopped using",formula:["Initial: completion of registration + 5 years (s 22(1)(a)); earliest application = next day.","Later suspension: last use + 5 years (s 22(1)(b))."],interpret:"An option counted from the filing date is wrong.",worked:{qid:"IP-J26-05",label:"Completed 9 Aug 2019 → earliest application 10 Aug 2024 (not 3 Mar 2024)"}},
      patentDates:{when:"Questions on how long a patent lasts, when it expires, whether a priority date or grant date changes the term, publication or renewal timing.",keywords:"patent expires, 20 years, filing date, priority date, granted on, renewal fee",formula:["Term: in force from grant until the end of 20 years beginning with the Singapore filing date (PA s 36(1)).","Priority date = filing date of earlier relevant application (if filed within 12 months before), else the filing date (s 17(1)–(3)); it is the prior-art cut-off (s 14(2)), not the term start.","Publication: after 18 months from filing or declared priority; renewal fees from end of year 4 (Patents Part 2 transcript 00:07:28–00:09:23)."],interpret:"Choose the option counting 20 years from FILING. Priority + 20 or grant + 20 are traps.",worked:null},
      patentPriorityDeadline:{when:"Deadline to file in Singapore while claiming priority; whether a later or earlier application can give priority.",keywords:"priority, earlier application, first filed, Paris Convention, within 12 months, later application",formula:["Last day = earlier relevant application filing date + 12 months (s 17(3)(a)).","Only an EARLIER relevant application (Singapore, Paris Convention or WTO country) can found priority (s 17(2), (9)–(10)); late declarations need the Registrar's permission (s 17(4)–(6))."],interpret:"A statement that priority can be claimed from a LATER application is wrong (IP-SQ26-03 B).",worked:null},
      ipCopyrightTerm:{when:"How long copyright lasts or when it expires for a book, artwork, sculpture, photograph, film, sound recording, edition, broadcast or performance.",keywords:"copyright expires, years after the end of the year, dies, life, published, public domain",formula:["Identified author: 70 years after the end of the year the author dies (CA s 114(1)(a)/(2)(a)/(3)(a)); joint authors: last surviving identified author (s 116(4)).","Author not identified: 70 years after the end of the year of first publication / making available / making (s 114(1)(b)–(3)(b)).","Transitional (s 115): photographs and unidentified-author works published by 31 Dec 2022 → 70 years from publication; Government works.","Films and sound recordings: 70 years from first publication (s 125, s 122); published editions 25 years (s 119); broadcasts and cable programmes 50 years (ss 128, 132); performances 70 years (s 174)."],interpret:"If the death year is not given, the answer is the rule in words: '70 years after the end of the year in which the author dies' — a statement saying 50 years is wrong.",worked:{qid:"IP-D25-10",label:"Helen's ice sculpture: life + 70, not 50"}},
      ipMarkScenarios:{when:"Questions listing several traders or numbered scenarios and asking which infringe, which statements are correct, or which act is NOT an infringement.",keywords:"which traders infringe, identical sign, similar sign, similar goods, likelihood of confusion, course of trade, parallel import, private use, statements I–V",formula:["s 27(1): identical sign + identical goods → infringement, no confusion needed.","s 27(2)(a)/(b): identical sign + similar goods, or similar sign + identical/similar goods → infringement only if likelihood of confusion (not actual confusion).","Dissimilar goods: only s 27(3) for marks well known in Singapore.","Not use: private/non-commercial (s 28(4)(b)); labels etc. without knowledge (s 27(5)); consent; exhaustion of genuine goods marketed anywhere with consent (s 29(1))."],interpret:"Read off the 'Infringing' list or the 'Correct statements' list and choose the matching option.",worked:{qid:"P2-IP-902",label:"Alan, Brenda, Charles, Diana"}},
      ipMarkRoute:{when:"A single use of a sign: which limb of s 27 applies and whether confusion is needed.",keywords:"identical, similar, likelihood of confusion, s 27(1), s 27(2)",formula:["Identical/identical → s 27(1), no confusion needed.","Otherwise similar → s 27(2), likelihood of confusion needed."],interpret:"For several traders use the multi-scenario tool.",worked:{qid:"P2-IP-01",label:"NIMBO / NIMBOW"}},
      ipMarkInfringeFull:{when:"A single detailed infringement scenario with use, s 27(5) knowledge, exhaustion and s 28 defences.",keywords:"course of trade, labels, parallel import, own name, descriptive use, comparative advertising, prior use",formula:["1 use in trade without consent; 2 s 27(5) knowledge for labels/documents/adverts; 3 s 27(1)/(2)/(3); 4 s 29 exhaustion; 5 s 28 defences."],interpret:"The 'Overall' row is the answer for that scenario.",worked:{qid:"IP-SQ26-07",label:"Busy Bees"}},
      ipStaywell:{when:"Staywell three-step test under s 8(2)(b) or s 27(2): order of steps, thresholds, extraneous factors.",keywords:"Staywell, marks similarity, goods similarity, extraneous factors, step 3, pricing, packaging",formula:["Step 1 marks similar? (threshold) → Step 2 goods similar? (threshold) → Step 3 likelihood of confusion, using only permissible extraneous factors.","Impermissible: trader-created differences (price, packaging, marketing)."],interpret:"A failed threshold cannot be cured at step 3.",worked:{qid:"IP-D25-03",label:"Merry Berry / Marry Barry"}},
      ipNice:{when:"Whether Nice classes create any presumption of similarity.",keywords:"Nice classification, same class, different class",formula:["No presumption either way: compare the actual goods/services."],interpret:"Choose the 'no presumption' statement.",worked:{qid:"IP-J26-15",label:"No presumption"}},
      ipAbsolute:{when:"Absolute grounds for refusal (s 7): descriptive, non-distinctive, customary, incapable of distinguishing, acquired distinctiveness.",keywords:"descriptive, devoid of distinctive character, capable of distinguishing, acquired distinctiveness, s 7(1)",formula:["s 7(1)(a) not a trade mark (no s 7(2) cure); (b) devoid of distinctive character; (c) exclusively descriptive; (d) customary — (b)–(d) curable by acquired distinctiveness before application (s 7(2))."],interpret:"Descriptive signs usually also lack distinctiveness, but the grounds are independent.",worked:{qid:"IP-J26-03",label:"Fun Place for arcades"}},
      ipMarkProceeding:{when:"Which proceeding (examination, opposition, invalidity, revocation) and forum, and which grounds belong to which.",keywords:"opposition, invalidity, revocation, s 8(2)(b), s 7(1)(b), non-use, counterclaim, Registrar or Court",formula:["Before registration: examination, then opposition after publication (s 13).","After registration: invalidity for s 7/s 8 grounds (s 23); revocation for non-use, genericness, misleading (s 22).","Court must hear it if court proceedings about the mark are pending (s 22(5), s 23(5))."],interpret:"Relative grounds (s 8) are used in opposition and invalidity, never revocation; distinctiveness (s 7(1)(b)) is never a revocation ground.",worked:{qid:"IP-SQ26-02",label:"DEX v HILT"}},
      ipAssignment:{when:"Assignment of a registered trade mark: property type, signature, recordal consequences.",keywords:"assignment, personal property, signed by assignor, register particulars, conflicting interest, damages",formula:["Personal property (s 36); assignment must be in writing signed by the assignor (s 38(3)); unrecorded: ineffective against later conflicting interest in ignorance (s 39(3)); no damages, account of profits or statutory damages for infringement before the recordal application (s 39(4))."],interpret:"Each sentence of the write-up maps to one of these rules.",worked:{qid:"IP-D25-18",label:"Newsletter write-up"}},
      ipPatentRules:{when:"Statements about patentability conditions, priority, the s 14(4) grace period, sufficiency, worldwide prior art.",keywords:"patentable, novel, inventive step, industrial application, priority, grace period, breach of confidence, skilled in the art, overseas",formula:["s 13(1): novel + inventive step + industrial application.","s 17: priority only from an earlier application within 12 months.","s 14(4): disclosures in the 12 months before filing in listed categories are disregarded.","s 25(4): enabling for a person skilled in the art.","s 14(2): prior art is worldwide."],interpret:"Choose the issue the statement tests, enter the facts, and the Result row says whether the statement holds.",worked:{qid:"IP-SQ26-03",label:"Breach-of-confidence disclosure 1 month before filing"}},
      ipNoveltyFacts:{when:"Novelty: public disclosure, remote locations, mosaicking, cross-references, disclosure timing.",keywords:"novelty, public, remote island, available to the public, mosaicking, express reference, prior art",formula:["State of the art = everything made available to the public anywhere before the priority date (s 14(2)); opportunity of access suffices.","Single enabling disclosure; mosaicking only through an express cross-reference."],interpret:"The 'Novelty assessment' row answers the question.",worked:{qid:"IP-J26-04",label:"Jane's tent"}},
      ipInventiveFacts:{when:"Who is the skilled person, inventive step, Windsurfing, sufficiency audience.",keywords:"skilled in the art, expert, unimaginative, obvious, Windsurfing",formula:["Skilled person: notional, reasonably intelligent but unimaginative, with common general knowledge — not the expert witness."],interpret:"Statements equating the skilled person with an expert are wrong.",worked:{qid:"IP-D25-07",label:"Skilled person"}},
      ipMedicalPatent:{when:"Methods of treatment/diagnosis/surgery on the human or animal body versus products.",keywords:"diagnosis, surgery, therapy, treatment, human or animal body, product",formula:["s 16(2): methods of surgery, therapy or diagnosis practised on the body are not capable of industrial application; s 16(3): products for use in them are not excluded."],interpret:"Methods excluded; products not.",worked:{qid:"IP-D25-06",label:"Industrial application"}},
      ipPatentability:{when:"Is this subject matter potentially patentable (method, discovery, recipe, medical method)?",keywords:"potentially patentable, discovery, recipe, method",formula:["Invention must be new, inventive, industrially applicable (s 13); discoveries as such are not inventions; medical methods excluded (s 16(2))."],interpret:"The 'Screen' row tells you whether the subject matter can proceed.",worked:{qid:"IP-J26-12",label:"E-waste method"}},
      ipPatentClaim:{when:"Patent infringement: claim construction, integers, purposive interpretation.",keywords:"claim, integer, perpendicular, oblique, purposive, equivalents",formula:["Purposive construction: what a skilled person would understand the patentee to mean; every essential integer must be present; no separate doctrine of equivalents."],interpret:"Choose the statement framed in terms of the skilled reader's understanding.",worked:{qid:"IP-J26-13",label:"Fan blades"}},
      ipPatentValidity:{when:"Challenging validity in infringement proceedings: defence, counterclaim, forum, effect.",keywords:"revoke, counterclaim, Registrar, not a patentable invention",formula:["Validity can be put in issue by defence and counterclaim for revocation (PA s 80, s 82); revocation on s 80(1) grounds; Registrar proceedings need leave while court proceedings pending (s 82(7))."],interpret:"The 'Route' row identifies the permissible step.",worked:{qid:"IP-D25-08",label:"Immunotech v Jim"}},
      ipCopyrightSubject:{when:"Is this protected by copyright? (types of work, ideas, confidential information, transient medium, notices, foreign works)",keywords:"can be protected by copyright, idea, formula, compilation, mime, computer program, sculpture, notice",formula:["Authorial works: literary, dramatic, musical, artistic (CA s 13); films, recordings, broadcasts, editions are separate categories; ideas, facts, methods and confidential information as such are not protected."],interpret:"Exclude any option containing an idea, method, formula or bare information.",worked:{qid:"IP-SQ26-04",label:"Compilation, program, mime, script"}},
      ipCopyrightOwner:{when:"Who is the author and who is the first owner (employee, commissioned work, agreement).",keywords:"employee, contract of service, first owner, author, written agreement",formula:["Employee in the course of employment: employer is first owner (CA s 134(3)), author stays the employee; periodical split (s 134(4)); agreements can vary (s 134(5)); assignment of future copyright (s 140)."],interpret:"First ownership never changes who the author is.",worked:{qid:"IP-SQ26-10",label:"Illustrator employed by book publisher"}},
      ipCopyrightActs:{when:"Which exclusive right is engaged (reproduction, adaptation, performance) or secondary infringement by importation.",keywords:"adaptation, musical arrangement, reproduction, import, perform in public",formula:["Adaptation: translation, dramatisation, musical arrangement; 2D→3D is reproduction; importing for sale with knowledge is secondary infringement."],interpret:"The 'Likely route' row classifies the act.",worked:{qid:"IP-D25-11",label:"Musical arrangement"}},
      ipFairUse:{when:"Fair use under s 191: factors, commercial use, acknowledgement.",keywords:"fair use, commercial, educational, amount copied, acknowledgement, market",formula:["Four factors weighed together: purpose and character (incl. commercial), nature, amount and substantiality, market effect (s 191); acknowledgement only for specific purposes (s 192)."],interpret:"Commercial use is not excluded; acknowledgement does not cure.",worked:{qid:"P2-IP-03",label:"Commercial course pack"}},
      ipRemedies:{when:"Which combinations of remedies are permitted (damages, account of profits, statutory, additional damages).",keywords:"statutory damages, additional damages, account of profits, delivery up, counterfeit",formula:["CA s 305(2)/TMA s 31(4): statutory damages are an alternative to damages and an account of profits; profits not counted in damages may be added (CA s 305(3), TMA s 31(3)); TM statutory damages only for counterfeit marks (s 31(5))."],interpret:"Any combination with statutory damages plus damages/profits is NOT permissible.",worked:{qid:"IP-D25-12",label:"Copyright remedies"}},
      ipConfidence:{when:"Breach of confidence: wrongful gain (Coco v Clark) or wrongful loss (I-Admin), burdens, inadvertent taking.",keywords:"confidential, copied, wrongful gain, wrongful loss, I-Admin, conscience, account of profits",formula:["Quality of confidence + obligation of confidence must be proved by the claimant.","Wrongful loss (I-Admin): unauthorised taking → defendant must show conscience unaffected.","Wrongful gain (Coco v Clark): unauthorised use or disclosure must be shown; account of profits available."],interpret:"The 'Applicable test' row tells you who has to prove what.",worked:{qid:"IP-J26-10",label:"Horace's sambal recipe"}},
      ipSafeguards:{when:"Practical advice on protecting confidential information.",keywords:"staff briefing, NDA, access control, encrypt, collaboration",formula:["Reasonable access, contractual and operational controls."],interpret:"Plausible advice = access limits, training, contract terms; decrypting or patenting secrets are wrong.",worked:{qid:"IP-D25-14",label:"Advice to client"}},
      ipProtection:{when:"Which IP rights can protect an asset; registrability; overlaps; territoriality.",keywords:"registrable, concurrently protected, patent and confidence, copyright registration, global",formula:["Copyright and confidence: no registration; patents, trade marks, designs: registration; rights are territorial."],interpret:"Copyright is not registrable in Singapore; IP is not automatically global.",worked:{qid:"IP-D25-01",label:"Concurrent protection"}},
      ipSWOT:{when:"SWOT classification of IP position statements.",keywords:"strength, weakness, opportunity, threat",formula:["Internal + favourable = Strength; internal + unfavourable = Weakness; external + favourable = Opportunity; external + unfavourable = Threat."],interpret:"Enter the label the statement gives to see whether it is right.",worked:{qid:"IP-SQ26-05",label:"Documents left around = weakness"}},
      ipCommercial:{when:"Commercialisation routes: assignment, licences, franchise, collateral; background/foreground IP.",keywords:"assignment, licence, franchise, collateral, background, foreground",formula:["Assignment transfers title; licences and franchises keep ownership; background = brought to project; foreground = developed in the project."],interpret:"Only an assignment gives up control.",worked:{qid:"IP-J26-08",label:"Retaining control"}}
    };
    for(const [id,g] of Object.entries(G)){const t=topics[id];if(!t)continue;const gg={...g};if(!gg.worked)delete gg.worked;t.guide={...(t.guide||{}),...gg};}
  })();
  /* ===== IP decision-tool refinements (9 Dec 2026): extra answer rows derived from the facts entered ===== */
  (()=>{
    const fmt=t=>plusDays(t,0);
    const wrap=(id,fn)=>{const t=topics[id];if(!t)return;const calc=t.calculate;t.calculate=function(v){return fn(calc.call(this,v),v);};};
    wrap("ipStaywell",(rows,v)=>{
      if(v.marks==="yes"&&v.goods==="yes")return rows;
      const failed=v.marks==="no"?"step 1 (marks)":v.goods==="no"?"step 2 (goods/services)":v.marks!=="yes"?"step 1 (marks) is not yet decided":"step 2 (goods/services) is not yet decided";
      return rows.concat([["Step 3 reached?","No — "+failed+". Step 3 is not reached until BOTH thresholds are met. A statement that leaves goods (or marks) similarity unclear and 'resolves it at step 3', or lets strong mark similarity make up for dissimilar goods, is INCORRECT.","final"]]);
    });
    const where={abs:"Examination by the Registrar (s 7), opposition after publication (s 13), declaration of invalidity after registration (s 23(1)). NOT revocation (s 22) and NOT renewal.",
      rel:"Examination (the examiner may cite an earlier mark), opposition after publication (s 13 with s 8) and declaration of invalidity after registration (s 23(3)). NOT revocation (s 22) and NOT renewal.",
      fraud:"Opposition (before registration) or declaration of invalidity (s 23(4)) after registration. NOT revocation.",
      nonuse:"Revocation only (s 22(1)(a)–(b)), after registration. NOT opposition, examination or invalidity.",
      generic:"Revocation only (s 22(1)(c)–(d)), after registration. NOT opposition or invalidity.",
      renew:"Renewal is administrative (s 19): no ground of refusal is relied on."};
    wrap("ipMarkProceeding",(rows,v)=>{
      const out=rows.slice();
      if(where[v.ground])out.push(["Where this ground can be relied on",where[v.ground],"final"]);
      if(v.stage==="reg")out.push(["Opposition?","Opposition is no longer available: the mark is registered, and opposition is a pre-registration procedure (s 13; Trade Marks transcript 00:25:03–00:25:40). A registered mark is attacked by invalidity or revocation — in infringement proceedings, by counterclaim in court (s 22(5), s 23(5)).","final"]);
      if(v.stage==="unknown")out.push(["Stage not stated","If the mark is still an application → examination/opposition. If registered → invalidity (s 7/s 8 grounds) or revocation (non-use etc.)."]);
      return out;
    });
    if(topics.ipConfidence&&!topics.ipConfidence.fields.some(f=>f.name==="nda"))topics.ipConfidence.fields=topics.ipConfidence.fields.concat([
      {name:"nda",label:"Was a written non-disclosure agreement (NDA) signed? (optional)",type:"select",example:"",optional:true,options:[["yes","Yes"],["no","No — nothing in writing"]]},
      {name:"registered",label:"Is the information protected by a patent or other registration? (optional)",type:"select",example:"",optional:true,options:[["yes","Yes"],["no","No"]]}]);
    wrap("ipConfidence",(rows,v)=>{
      const extra=[];
      if(v.nda==="no")extra.push(["No written NDA","Not fatal. The obligation of confidence can come from the circumstances in which the information was given — e.g. it was disclosed in negotiations and marked or described as confidential (Coco v Clark element 2: 'circumstances importing an obligation of confidence'; Confidential Information slides on the three elements and transcript 00:06:56–00:07:29). An NDA is a practical way to protect information, not a precondition of the equitable action (slides: freestanding NDAs and confidentiality clauses).","final"]);
      if(v.registered==="no")extra.push(["No patent or registration","Not needed. Confidential information is any information that is not public and not trivial (Confidential Information transcript 00:00:31–00:00:36); it is protected by the equitable action without registration. A process is not protected by copyright merely because it is valuable.","final"]);
      return extra.length?rows.concat(extra):rows;
    });
    wrap("ipConfidence",(rows,v)=>{
      const out=rows.slice();
      out.push(["Burden (both kinds of claim)","The claimant must ALWAYS prove (1) the information has the necessary quality of confidence and (2) it was imparted or obtained in circumstances importing an obligation of confidence. Confidentiality is never presumed. I-Admin reverses only the third element: in a wrongful-LOSS claim, once (1) and (2) are shown and the material was taken without consent, the defendant must show his conscience was unaffected (e.g. came across it by accident)."+(v.quality==="unknown"?" Here quality of confidence is not established, so the claimant still has to prove it.":""),"final"]);
      if(v.interest==="gain")out.push(["Wrongful gain — remedies and test","Coco v Clark applies: the claimant proves unauthorised use or disclosure. The I-Admin presumption does not apply. Gain-based relief such as an account of profits is available.","final"]);
      if(v.interest==="unknown")out.push(["If not stated","Gain (defendant used/disclosed and profited) → Coco v Clark, claimant proves misuse; Loss (information taken/copied without consent) → I-Admin, defendant must rebut affected conscience."]);
      return out;
    });
    const defs={background:"Background IP = IP a party BRINGS to the collaborative project (owned before it).",foreground:"Foreground IP = IP developed by the parties IN THE COURSE of the collaborative project.",sideground:"Sideground IP = related IP produced during the project period but outside the collaboration.",postground:"Postground IP = related IP produced by a partner after the project ends.",thirdparty:"Third-party IP is neither background nor foreground unless brought in by a party under the agreement."};
    wrap("ipCommercial",(rows,v)=>defs[v.route]?rows.concat([["Definition",defs[v.route],"final"]]):rows);
    wrap("ipFairUse",(rows,v)=>rows.concat([["Acknowledgement","Giving credit does not make the s 191 factors irrelevant: all four factors are always weighed. Sufficient acknowledgement is a specific requirement only for some purposes, e.g. news reporting and criticism or review (s 192); the general fair-use provision does not require it.","final"]]));
    wrap("ipCopyrightOwner",(rows,v)=>rows.concat([["Can the default be changed?","Yes: a written agreement (made on or after 21 Nov 2021) can vary the s 134 default (s 134(5)); a written assignment signed by the assignor can transfer copyright, including future copyright (ss 138, 140).","final"]]));
    /* Patent date tool: accept a disclosure date as well and run the s 14(4) grace period */
    const pd=topics.patentDates;
    if(pd&&!pd.fields.some(f=>f.name==="disclosed")){
      pd.fields=pd.fields.concat([{...dateField("disclosed","Date of an earlier disclosure of the invention (optional)","",true),help:"e.g. 'the invention was disclosed in breach of confidence on 1 March 2020' or 'shown at an exhibition on …'."},
        {name:"dtype",label:"Who / how was it disclosed?",type:"select",example:"unknown",when:v=>!!v.disclosed,options:[["unknown","Not stated"],["a","Matter obtained unlawfully or in breach of confidence from the inventor (s 14(4)(a))"],["b","Disclosure in breach of confidence (s 14(4)(b))"],["c","Inventor showed it at an international exhibition (s 14(4)(c))"],["d","Paper before / published by a learned society (s 14(4)(d))"],["e","Inventor (or someone who got it from the inventor) disclosed it (s 14(4)(e))"],["none","Independent third party's own publication"]]}]);
      const base=pd.calculate;
      pd.calculate=function(v){
        const rows=base.call(this,v);if(!v.disclosed)return rows;
        const d=date(v.disclosed,"disclosure date"),f=date(v.filed,"filing date"),pr=v.priority?date(v.priority,"priority date"):null,cut=pr??f;
        if(d>=cut)return rows.concat([["Earlier disclosure","Disclosed "+fmt(d)+", on or after the priority date "+fmt(cut)+": not part of the state of the art (s 14(2)), so novelty is unaffected.","final"]]);
        const start=calendarMonths(f,-12),within=d>=start;
        rows.push(["Grace period working","Filing "+fmt(f)+" − 12 months = "+fmt(start)+". Disclosure "+fmt(d)+" is "+(within?"WITHIN":"OUTSIDE")+" the 12 months immediately before filing (s 14(4)). Count back from the Singapore FILING date."]);
        const ok=["a","b","c","d","e"].includes(v.dtype);
        rows.push(["Effect of the disclosure on novelty",v.dtype==="none"?"Not disregarded: an independent publication is not a s 14(4) category, so it is prior art (s 14(2)).":v.dtype==="unknown"?(within?"Within 12 months: disregarded IF it falls in a s 14(4)(a)–(e) category (breach of confidence, exhibition, learned society, inventor's own disclosure); otherwise prior art.":"Outside 12 months: prior art whatever its category."):within&&ok?"Disregarded under s 14("+"4)("+v.dtype+"): within 12 months before filing. Evidence must be filed (s 14(8)).":"Not disregarded: more than 12 months before filing, so it is prior art if it made the invention available to the public.","final"]);
        return rows;
      };
    }
  })();
  function questionTools(question){
    const pre=Object.keys(question?.toolPrefill20261209||{});
    const merged=baseQuestionTools(question);
    const sim=(Array.isArray(question?.simulation20261210)?question.simulation20261210:[]).flatMap(e=>Array.isArray(e?.tools)?e.tools:[]);
    const have=new Map(entries());
    return [...new Set([...pre.filter(id=>have.has(id)),...merged,...sim.filter(id=>have.has(id))])];
  }
  function baseQuestionTools(question){
    const ipMap={
      "IP-D25-01":["ipProtection"],"IP-S25J-01":["ipProtection"],"IP-J26-17":["ipProtection","ipMedicalPatent"],"IP-J26-02":["ipCopyrightSubject"],"IP-D25-14":["ipSafeguards"],"IP-D25-18":["ipAssignment"],
      "IP-D25-03":["ipStaywell"],"IP-SQ26-06":["ipStaywell"],"IP-J26-15":["ipNice"],"IP-D25-16":["ipSWOT"],"IP-SQ26-05":["ipSWOT"],"IP-SQ26-09":["ipSWOT"],"IP-J26-16":["ipSWOT"],"IP-D25-17":["ipCommercial"],"IP-J26-08":["ipCommercial"],"IP-J26-11":["ipCommercial"],"IP-D25-09":["ipCopyrightSubject"],"IP-D25-10":["ipCopyrightSubject","ipCopyrightTerm"],"IP-SQ26-04":["ipCopyrightSubject"],"IP-J26-01":["ipCopyrightSubject","ipConfidence","ipAbsolute"],"IP-SQ26-01":["ipAbsolute"],"IP-J26-03":["ipAbsolute"],"IP-D25-12":["ipRemedies"],
      "IP-D25-02":["ipMarkInfringeFull","ipMarkRoute"],"IP-SQ26-07":["ipMarkInfringeFull","ipRemedies"],
      "P2-IP-01":["ipMarkInfringeFull","ipMarkRoute"],"P2-IP-901":["ipMarkInfringeFull","ipMarkRoute"],"P2-IP-902":["ipMarkInfringeFull","ipMarkRoute"],"P2-IP-903":["ipMarkInfringeFull","ipMarkRoute"],"P2-IP-904":["ipMarkInfringeFull","ipMarkRoute"],"P2-IP-905":["ipMarkInfringeFull","ipMarkRoute"],
      "IP-D25-04":["markDates"],"IP-J26-05":["markNonUseOnly","markTermOnly","ipMarkProceeding"],"IP-D25-05":["ipMarkProceeding"],"IP-SQ26-02":["ipMarkProceeding"],"IP-S25J-02":["ipMarkProceeding"],"IP-J26-06":["ipMarkProceeding","ipAbsolute"],
      "IP-D25-06":["ipMedicalPatent","ipInventiveFacts","ipPatentability"],"IP-D25-07":["ipInventiveFacts"],"IP-SQ26-03":["ipPatentRules","ipNoveltyFacts"],"IP-J26-04":["ipNoveltyFacts","ipPatentRules"],"IP-J26-07":["ipNoveltyFacts","ipInventiveFacts"],"IP-J26-12":["ipMedicalPatent","ipPatentability"],"P2-IP-02":["ipNoveltyFacts","ipPatentRules"],
      "IP-D25-08":["ipPatentValidity","ipPatentClaim"],"IP-J26-13":["ipPatentClaim"],
      "IP-SQ26-10":["ipCopyrightOwner"],"IP-J26-09":["ipCopyrightOwner"],
      "IP-D25-11":["ipCopyrightActs"],"IP-D25-13":["ipCopyrightActs"],"IP-J26-14":["ipFairUse"],"P2-IP-03":["ipFairUse"],
      "IP-D25-15":["ipConfidence"],"IP-SQ26-08":["ipConfidence"],"IP-J26-10":["ipConfidence"],"IP-J26-18":["ipConfidence"]
    };
    const p2Map={
      "TAX-T10":["pillar2Scope"],
      "TAX-T03":["taxDeduction","taxChargeable"],
      "COMP-T10":["compTriage"],
      "COMP-T01":["compTriage"],
      "MA-T01":["maDiligenceJV","claims"],"MA-T02":["structure","price","locked"],"MA-T03":["claims","basket","shares"],"MA-T04":["claims"],"MA-T06":["amendment","shareholderVote"],"MA-T07":["minority","preemption","tag","shareholderVote","board"],"MA-T08":["deadlock","roulette","shootout","option"],
      "MA-T05":["maDiligenceJV"],"MA-T09":["ptCheck","acceptance","conditions"],"MA-T10":["mgo","offerPrice","acceptance","takeover","conditions"],"MA-T11":["concert"],"MA-T12":["acceptance","takeover"],
      "COMP-T02":["compS34"],"COMP-T03":["compS34"],"COMP-T04":["compTriage", "compPenalty"],"COMP-T05":["compS47"],"COMP-T06":["marketDefinition", "compS47"],"COMP-T07":["mergerShares","mergerTheory"],"COMP-T08":["compTriage", "mergerShares"],"COMP-T09":["compTriage", "mergerTheory"],"COMP-T11":["compPenalty"],"COMP-T12":["compS34"],
      "TAX-T01":["taxYA"],"TAX-T02":["taxForeignGain"],"TAX-T04":["taxDeduction", "taxChargeable", "taxCarry"],"TAX-T05":["taxCarry"],"TAX-T06":["taxGstReg","gstNet"],"TAX-T07":["taxDealRoute", "taxStamp"],"TAX-T08":["taxStamp"],"TAX-T09":["taxForeignGain"],"TAX-T11":["taxWht"]
    };
    const p2Id={"P2-TAX-02":["taxDeduction"],"TAX-SQ-08":["taxDeduction"],"TAX-SQ-07":["pillar2Scope"],"TAX-SQ-03":["taxDeduction"],"TAX-SQ-01":["taxForeignGain"],"TAX-SJ25-03":["taxForeignGain"],"TAX-SJ25-02":["taxDealRoute", "taxDeduction"],"TAX-J26-59":["taxDeduction", "taxWht", "taxStamp"],"TAX-J26-58":["taxDealRoute"],"TAX-J26-52":["taxDeduction"],"TAX-J26-51":["taxForeignGain"],"TAX-J26-50":["taxForeignGain", "taxDeduction"],"TAX-D25-60":["pillar2Scope"],"TAX-D25-59":["taxForeignGain", "taxDealRoute"],"TAX-D25-58":["taxForeignGain"],"TAX-D25-57":["taxStamp", "taxDealRoute"],"P2-COMP-03":["compTriage", "mergerShares"],"COMP-SQ-09":["marketDefinition", "compS47"],"COMP-SQ-08":["compTriage", "mergerShares"],"COMP-SQ-04":["marketDefinition", "compS47"],"COMP-J26-47":["compTriage", "mergerShares"],"COMP-J26-46":["compTriage", "mergerShares"],"COMP-J26-45":["compTriage", "compPenalty"],"COMP-J26-42":["compTriage"],"COMP-J26-41":["compTriage"],"COMP-J26-38":["compTriage"],"COMP-D25-48":["marketDefinition", "compS47"],"COMP-D25-47":["compTriage"],"COMP-D25-44":["compTriage", "mergerShares"],"COMP-D25-43":["compTriage", "mergerShares"],"COMP-D25-40":["compTriage"],"COMP-D25-39":["compTriage"],"TAX-D25-51":["taxDeduction"],"TAX-J26-53":["taxDeduction"],"TAX-SQ-04":["taxDeduction"],"TAX-D25-56":["taxStamp"],"TAX-D25-53":["taxDealRoute", "taxStamp", "taxGstReg"],"TAX-SQ-06":["taxForeignGain"],"TAX-J26-60":["taxDealRoute", "taxStamp", "taxForeignGain"],"TAX-SQ-10":["taxWht"],"TAX-J26-56":["taxWht"],"TAX-SQ-09":["taxDealRoute", "taxGstReg"],
      "COMP-SQ-03":["compTriage", "mergerShares"],"COMP-D25-37":["mergerTheory","mergerShares"],"COMP-SQ-06":["mergerTheory"],"COMP-SQ-02":["compS34","compS47"],
      "MA-D25-19":["maDiligenceJV"],"MA-J26-19":["maDiligenceJV"],"MA-SQ-06":["maDiligenceJV","claims"],"MA-D25-21":["maDiligenceJV","structure"],"MA-J26-21":["maDiligenceJV","structure"],
      "MA-D25-20":["maDiligenceJV"],"MA-J26-20":["maDiligenceJV"],"MA-SJ25-03":["maDiligenceJV"],"MA-D25-27":["maDiligenceJV"],"MA-J26-27":["maDiligenceJV"],"MA-SQ-01":["maDiligenceJV"],"MA-SQ-08":["maDiligenceJV"],
      "MA-D25-22":["structure"],"MA-D25-26":["structure"],"MA-J26-22":["structure","shares"],"MA-J26-26":["structure"],"P2-MA-01":["structure","maDiligenceJV"],
      "MA-D25-23":["price","locked"],"MA-J26-23":["locked","price"],"P2-MA-964":["price"],
      "MA-D25-24":["claims","basket"],"MA-J26-25":["claims","basket"],"MA-D25-25":["shares","structure"],"MA-J26-24":["shares","structure"],"MA-SQ-07":["claims"],"P2-MA-02":["claims"],
      "MA-D25-28":["preemption"],"MA-J26-28":["preemption"],
      "MA-D25-29":["deadlock","option","shootout","roulette"],"MA-J26-29":["deadlock","option","shootout","roulette"],"P2-MA-971":["deadlock","option","shootout","roulette"],
      "MA-D25-30":["amendment","accession"],"MA-J26-31":["amendment","accession"],"MA-SQ-02":["amendment","accession"],"MA-SQ-09":["amendment","accession"],
      "MA-D25-33":["offerPrice","conditions","acceptance"],"MA-J26-33":["offerPrice","conditions","mgo"],"P2-MA-03":["concert","mgo","creep"],
      "MA-D25-32":["concert"],"MA-J26-32":["concert"],"MA-SQ-05":["concert"],
      "MA-D25-34":["ptCheck"],"MA-J26-34":["ptCheck"],"MA-D25-35":["ptCheck"],"MA-J26-35":["ptCheck"],"MA-SQ-04":["ptCheck"],
      "MA-D25-36":["takeover","extension"],"MA-J26-36":["takeover","extension"],"P2-MA-973":["takeover"]};
    if(/^(MA|COMP|TAX)-/.test(String(question?.topic||""))){
      const ids=p2Id[question.id]||p2Map[question.topic]||[];
      return ids.filter(id=>new Map(entries()).has(id));
    }
    if(String(question?.topic||"").startsWith("IP-")){
      const fallback={"IP-T01":["ipProtection"],"IP-T02":["ipAbsolute"],"IP-T03":["ipMarkInfringeFull","ipMarkRoute","ipStaywell","ipNice"],"IP-T04":["ipMarkProceeding","markDates"],"IP-T05":["ipAssignment"],"IP-T06":["ipPatentRules","ipNoveltyFacts","ipMedicalPatent","ipInventiveFacts"],"IP-T07":["ipPatentClaim"],"IP-T08":["ipCopyrightSubject","ipCopyrightOwner"],"IP-T09":["ipCopyrightActs","ipFairUse"],"IP-T10":["ipRemedies"],"IP-T11":["ipConfidence","ipSafeguards"],"IP-T12":["ipSWOT"],"IP-T13":["ipCommercial"]};
      const ids=ipMap[question.id]||fallback[question.topic]||[];
      return ids.filter(id=>new Map(entries()).has(id));
    }
    return [];
  }
  function questionActions(question){
    const available=new Map(entries());
    return questionTools(question).filter(id=>available.has(id)).map(id=>'<button type="button" class="secondaryButton" data-question-tool="'+esc(id)+'">'+(question?.toolPrefill20261209?.[id]?'Solve with this tool (question facts loaded) · ':'Open tool · ')+esc(window.SILEUX2?.toolMeta?.(id)?.name||available.get(id).title)+'</button>').join("");
  }

  function relatedQuestions(topic){
    if(!topic.topics||typeof DATA==="undefined"||!DATA)return "";
    const links=DATA.subjects.flatMap(subject=>subject.questions||[]).filter(question=>topic.topics.includes(question.topic)&&
      String(question.category).toUpperCase()==="PAST"&&String(question.answer_status).toUpperCase()!=="EXCLUDED").slice(0,6);
    return links.length?'<details class="readSection"><summary>Related past-year questions</summary><div class="dataActions">'+links.map(q=>
      '<button type="button" class="secondaryButton" data-tool-past="'+esc(q.id)+'">'+esc(q.id)+'</button>').join("")+'</div></details>':"";
  }

  const catalogGroups = {
    IP:["Intellectual Property",[
      ["Trade mark dates","Find the renewal date or check the period that matters for non-use.",["markDates","markTermOnly","markNonUseOnly"]],
      ["Patent dates","Find the ordinary expiry date and distinguish filing from priority.",["patentDates","patentClaimsDeadline","patentPriorityDeadline"]],["Trade mark infringement","Full s 27–29 checklist, a quick sign/goods/confusion route, or several traders/statements at once.",["ipMarkInfringeFull","ipMarkScenarios","ipMarkRoute"]],["Trade mark proceedings","Distinguish opposition, invalidity and revocation.",["ipMarkProceeding"]],["Patent legal tests","Check patentability, infringement elements and validity challenges.",["ipPatentRules","ipNoveltyFacts","ipMedicalPatent","ipInventiveFacts","ipPatentability","ipPatentClaim","ipPatentValidity"]],["Copyright legal tests","Check ownership, exclusive rights and fair use.",["ipCopyrightOwner","ipCopyrightActs","ipFairUse"]],["Confidentiality","Distinguish wrongful gain and wrongful loss.",["ipConfidence"]],["Similarity and registration","Check Staywell and absolute grounds.",["ipStaywell","ipAbsolute","ipNice"]],["Copyright protection and remedies","Identify protected subject matter and remedy election.",["ipCopyrightSubject","ipRemedies"]],["IP business strategy","Classify SWOT factors and commercialisation routes.",["ipSWOT","ipCommercial","ipAssignment"]],["Which IP right applies?","Identify protection and registration requirements.",["ipProtection"]],["Copyright duration","Calculate the ordinary identified-author term.",["ipCopyrightTerm"]],["Protect confidential information","Check practical safeguards.",["ipSafeguards"]]
    ]],
    MA:["Mergers & Acquisitions",[
      ["Deal price and completion","Work out what is being bought, the price adjustment, any leakage or ordinary share duty.",["structure","price","locked","shares"]],
      ["Due diligence and joint venture forms","Responses to negative findings, seller control of sensitive information, and JV forms.",["maDiligenceJV"]],
      ["Buyer claims after completion","Check a warranty or indemnity and how the minimum claim, basket or cap affects recovery.",["claims","basket"]],
      ["Shareholder rights, voting and dilution","Work out who can buy or sell, what votes count, and what happens when shares are issued or transferred.",["minority","preemption","tag","shareholderVote","board","dilution","amendment","accession"]],
      ["Deadlock and ways to exit","Use the agreed exit route when owners cannot agree or a buy/sell right is triggered.",["deadlock","roulette","shootout","option"]],
      ["Public takeover thresholds and price","Check whether an offer is triggered, what price applies or what acceptance condition is met.",["mgo","creep","concert","offerPrice","acceptance","conditions"]],
      ["Take-over Code scope and approvals","Whether the Code applies, approvals for schemes, amalgamations and delistings, and presumed concert parties (concert-party tool is in the group above).",["ptCheck"]],
      ["Public takeover dates","Find the posting window, closing dates or consequences of keeping an offer open.",["takeover","extension"]]
    ]],
    COMP:["Competition Law",[
      ["Merger market shares","You have sales or market shares and need to measure how concentrated the market becomes.",["mergerShares"]],
      ["Merger harm","The facts describe rivals, suppliers or customers and you need to identify which competitive concern to test.",["mergerTheory"]],
      ["Anti-competitive agreements (s 34)","Agreements or concerted practices, price-fixing, bid-rigging, information exchange and exclusions.",["compS34"]],
      ["Abuse of dominance (s 47)","Dominance at 60%, forms of abuse and objective justification.",["compS47"]],
      ["Financial penalties","Six-step penalty calculation with the statutory maximum.",["compPenalty"]],
      ["Scope, merger filing and enforcement", "Does the Act apply? Must a merger be notified, and what if it is not? Leniency, investigation powers, appeals and private actions.", ["compTriage"]],
      ["Market definition", "SSNIP, substitutes, supply side, self-supply and the geographic market (SATS/SFI).", ["marketDefinition"]],
      ["Statement checker (Competition)", "Multi-statement and 'MOST accurate' questions on scope, merger process, investigation powers, remedies, commitments, leniency, penalty basis, dominance and market definition.", ["compStatements"]]
    ]],
    TAX:["Taxation",[
      ["Year of assessment","Basis period and YA from a financial year end.",["taxYA"]],
      ["Carry-forward of allowances and losses","Shareholding test comparison dates and the same business test.",["taxCarry"]],
      ["GST","Registration thresholds, OVR, and GST inside or added to a price.",["taxGstReg","gstNet"]],
      ["Stamp duty","Share transfer versus new issue; 0.2% of the higher value.",["taxStamp"]],
      ["Is it taxable? Source, receipt and s 10L", "s 10(1), s 10(25) receipt and s 10L foreign-asset gains.", ["taxForeignGain"]],
      ["Deductions and allowances", "s 14/15 deductions, interest (direct link), capital allowances, s 19B, balancing charge.", ["taxDeduction"]],
      ["Chargeable income", "From accounting profit to chargeable income: add back depreciation and other disallowed items, deduct capital allowances.", ["taxChargeable"]],
      ["Deal routes and restructuring", "Share sale, asset sale, liquidation or amalgamation: income tax, attributes, GST/TOGC, stamp duty and relief.", ["taxDealRoute"]],
      ["Pillar 2", "Scope (more than EUR 750m), start date, IIR and domestic top-up tax.", ["pillar2Scope"]],
      ["Statement checker (Tax)", "Multi-statement questions on CIT scope, deductions, capital allowances, GST, stamp duty, withholding, s 10L and Pillar 2.", ["taxStatements"]],
      ["Share gains and withholding tax", "Section 13W safe harbour (not examinable) and 10% royalty / 15% interest withholding.", ["tax13W", "taxWht"]]
    ]]
  };

  const useHints = {
    compTriage:["Which question: scope, merger process or enforcement; the control acquired, thresholds and deal stage", "Whether the Act applies, whether it is a merger, filing and timing risks, or the enforcement step"],
    marketDefinition:["How buyers would react to a price rise, supply-side gaps, self-supply and geography", "Whether to widen the market and why the market chosen matters"],
    taxForeignGain:["Income or gain, source, asset type, disposal date and what happened to the money", "Whether it is taxable under s 10(1), s 10(25) or s 10L"],
    taxChargeable:["Accounting profit (or revenue and expenses), depreciation and other disallowed items, capital allowances", "Adjusted profit, chargeable income before exemptions, and the matching option"],
    taxDeduction:["The type of cost or asset, and how borrowed money was used", "Whether it is deductible, attracts allowances, or triggers a balancing charge"],
    taxDealRoute:["Deal route, the type of company, GST status, TOGC and s 34C facts", "Income tax, attributes, GST, stamp duty, relief and deal protection"],
    pillar2Scope:["Group revenue, financial year start, effective tax rate and parent location", "Scope, start date, which rule collects top-up tax"],
    markDates:["Filing date, date registration completed and relevant use facts","Renewal and initial non-use dates to check"],
    patentDates:["Filing date and any earlier priority date","Ordinary expiry date and the date used to calculate it"],
    mergerShares:["Market shares of the merging firms and the other firms","Combined market share and change in concentration"],
    mergerTheory:["Relationship between the firms, closeness of rivalry and other market facts","Theories of harm to examine and what to check next"],
    gstNet:["Sale price, whether it includes GST and allowable input tax","GST on the sale, price before or after GST, and net GST"],
    corporatePte:["Normal chargeable income before partial exemption","Exempt amounts, remaining income and illustrative company tax"],
    structure:["Share sale or business sale, and the feature to compare","Seller, cherry-picking, proceeds, minority, GST, stamp duty, employees and DD focus"],
    maDiligenceJV:["DD finding, information-control stage, or JV vehicle facts","Which course methods fit, statement verdicts and JV classification"],
    ptCheck:["Target listing and holders, or the take-over structure","Whether the Code applies and which approvals are needed"],
    price:["Enterprise value, actual cash, debt and working capital, target and provisional price","Final price, adjustment and who pays whom"],
    locked:["Payments to seller group and amounts permitted under the contract","Potential non-permitted leakage"],
    shares:["Purchase price, share value, signing location and date","Ordinary share duty and stamping deadline"],
    claims:["Type of contractual claim and how the matter was disclosed","Whether a disclosed matter is a breach, and the buyer’s protection"],
    basket:["Claim amounts, minimum per claim, basket and remaining cap","Qualifying claims and illustrated recoverable amount"],
    preemption:["Which right the agreement gives and whether there is a third-party offer","Which offer sequence to check"],
    minority:["The minority’s stake and the protections listed in the statements","Whether it can block a special resolution and which protections favour the minority"],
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
    concert:["The relationship between the parties and/or their holdings","Presumed concert party or not, combined holding and the 30% threshold"],
    offerPrice:["Offer type and, optionally, qualifying prices","The 6- or 3-month look-back rule and the illustrated price floor"],
    acceptance:["Voting-share denominator, holdings or purchases, acceptances and threshold","Whether the acceptance threshold is reached"],
    conditions:["Offer type and proposed condition","Whether to check a restriction on that condition"],
    takeover:["Announcement date and actual posting date","Posting window, circular deadline, earliest close and Day 60 cutoff"],
    extension:["Original closing date, acceptances and notice facts","Whether the illustrated extension rules apply and which dates to check"]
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

  function fieldHTML(f, help) {
    const opt=f.optional&&!/optional/i.test(f.label)?' <em class="fieldOptional">optional</em>':'';
    const hint=help?'<small class="fieldHelp">'+esc(help)+'</small>':'';
    const label = '<span>'+esc(f.label)+opt+'</span>'+hint;
    const name = ' name="'+f.name+'"';
    if(f.type==="date"){
      const days=Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join("");
      const months=["January","February","March","April","May","June","July","August","September","October","November","December"].map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join("");
      return '<div class="calcField">'+label+'<div data-fast-date style="display:grid;grid-template-columns:1fr 1.3fr 1.3fr;gap:8px"><select aria-label="Day" data-date-day style="min-height:48px;font-size:18px"><option value="">Day</option>'+days+'</select><select aria-label="Month" data-date-month style="min-height:48px;font-size:18px"><option value="">Month</option>'+months+'</select><input aria-label="Year" data-date-year type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" style="min-width:0;min-height:48px;font-size:18px"></div><input'+name+' type="hidden"><small data-date-error role="status"></small></div>';
    }
    if (f.type === "select") {
      return '<label class="calcField">'+label+'<select'+name+(f.optional ? '' : ' required')+'><option value="">Choose…</option>'+f.options.map(([value, title]) =>
        '<option value="'+value+'">'+esc(title)+'</option>').join("")+'</select></label>';
    }
    return '<label class="calcField">'+label+'<input'+name+(f.type === "date" ? ' type="date"' : f.type === "amount" ? ' data-calculator-number inputmode="decimal" autocomplete="off"' : ' autocomplete="off"')+
      (f.optional ? '' : ' required')+'></label>';
  }

  function formFields(fields, helpOf){
    let markup="", section;
    for(const field of fields){
      if(section!==field.section){
        if(section)markup+="</fieldset>";
        section=field.section;
        if(section)markup+='<fieldset class="examFieldGroup"><legend>'+esc(section)+'</legend>';
      }
      markup+='<div class="examField" data-tool-field="'+esc(field.name)+'">'+fieldHTML(field, helpOf?helpOf(field):"")+'</div>';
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
    return '<section class="readSection"><h2>Practice question</h2><p>'+esc(data.question)+'</p><div class="toolLaunchGrid">'+
      data.options.map(([option],index)=>'<button type="button" class="toolLaunch" data-paper-one-option="'+index+
        '" aria-pressed="false"><strong>'+String.fromCharCode(65+index)+'. '+esc(option)+'</strong></button>').join("")+
      '</div><div id="paperOnePracticeFeedback" aria-live="polite"></div></section>'+
      '<section class="readSection"><h2>Remember this</h2><p>'+esc(data.memory)+'</p></section>';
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
    const g=topic.guide||{};
    const helpOf=f=>(g.inputs&&g.inputs[f.name])||f.help||"";
    const sec=(h,body)=>body?'<section class="readSection toolGuide"><h2>'+h+'</h2>'+body+'</section>':"";
    const list=(items,ordered)=>'<'+(ordered?'ol class="numberedList"':'ul class="bulletList"')+'>'+items.map(x=>'<li>'+esc(x)+'</li>').join("")+'</'+(ordered?'ol':'ul')+'>';
    const inputGuide=topic.fields.map(f=>'<li><strong>'+esc(f.label)+'</strong>'+(helpOf(f)?' — '+esc(helpOf(f)):(f.type==="select"?' — choose the option that matches the question facts.':''))+'</li>').join("");
    const worked=(()=>{const w=g.worked;if(!w)return null;const qq=typeof DATA!=="undefined"&&DATA?[...DATA.subjects.flatMap(x=>x.questions||[]),...(DATA.originalPractice?.questions||[])].find(x=>x.id===w.qid):null;
      const inputs=w.inputs||qq?.toolPrefill20261209?.[id];return inputs?{...w,inputs}:null;})();
    const tutorBlock=topic.tutor?'<p>'+esc(topic.tutor.facts)+'</p>'+list(topic.tutor.method,true):"";
    const cat=window.SILEUX2?.toolMeta?.(id)||null;
    const factsNote=question?'<p class="prefillNote"><strong>Facts from '+esc(question.id)+' are filled in.</strong> A blank field means the question does not state that fact — the tool never fills it with a demonstration value. Change any fact to practise a variation.</p>':'';
    const about='<section class="readSection toolAbout"><h2>A. What this tool does and when to use it</h2>'+
      (cat?.answers?'<p class="toolAnswers"><strong>It answers:</strong> '+esc(cat.answers)+'</p>':'')+
      '<p><strong>Use it when:</strong> '+esc(g.when||cat?.when||topic.plain)+'</p>'+
      ((cat?.keywords?.length||g.keywords)?'<p><strong>Words to look for in the question:</strong> '+esc(cat?.keywords?.length?cat.keywords.join(" · "):g.keywords)+'</p>':'')+
      (cat?.needs?'<p><strong>B. Facts you need:</strong> '+esc(cat.needs)+'. Each box below explains where to find it.</p>':'<p><strong>B. Facts you need:</strong> each box below explains what to enter.</p>')+
      (cat?.gives?'<p><strong>You get:</strong> '+esc(cat.gives)+'</p>':'')+'</section>';
    const formulaSec=sec("C. Formula or legal test",g.formula?list(g.formula,true):'<p>'+esc(topic.plain)+'</p>');
    const after=
      sec("H. Exceptions and examiner traps",'<p>'+esc(topic.trap)+'</p>')+
      sec("I. Worked example",(worked?'<p>'+esc(worked.label||("Past question "+worked.qid))+'</p><div class="dataActions"><button type="button" id="toolWorkedExample" class="secondaryButton">Load worked example ('+esc(worked.qid)+')</button></div>':'')+tutorBlock+
        (topic.steps?list(topic.steps,true):''))+
      sec("J. Supporting source",'<p>'+esc(topic.source)+'</p>'+(topic.links?'<ul class="bulletList">'+topic.links.map(([name,url])=>'<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a></li>').join("")+'</ul>':''))+authorities;
    const interpretSec=sec("G. What the result means",g.interpret?'<p>'+esc(g.interpret)+'</p>':'');
    setScreen('<div class="reader toolScreen"><button id="simulationBack" type="button" class="backButton">'+(question?'← Back to '+esc(question.id):'← Back')+'</button><h1 class="pageTitle">'+esc(cat?.name||topic.title)+'</h1>'+
      (cat?'<p class="toolLegalName">'+esc(cat.legal||topic.title)+'</p>':'')+about+
      '<section class="readSection toolFormCard"><h2>Enter the facts</h2>'+factsNote+
      examplesSelect('simulationPreset',examples)+'<form id="simulationForm" class="calcForm">'+formFields(topic.fields,helpOf)+
      '<div class="dataActions toolActions"><button type="submit" class="primaryButton">'+(topic.fields.every(f=>f.type==="select") ? "Check the answer" : "Calculate")+
      '</button><button type="button" id="simulationExample" class="secondaryButton">Load example</button><button type="reset" class="secondaryButton">Reset (clear all)</button></div></form></section>'+
      '<div id="simulationGiven"></div>'+formulaSec+
      '<div id="simulationOutput" aria-live="polite"></div>'+interpretSec+after+tutorPractice(topic)+relatedQuestions(topic)+'</div>');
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
        const finals=result.filter(r=>r[2]==="final"), meaning=result.filter(r=>r[2]==="meaning"), work=result.filter(r=>r[2]!=="final"&&r[2]!=="meaning");
        const row=([label,value,status])=>'<dt><strong>'+esc(label)+'</strong></dt><dd'+(["pass","fail","check"].includes(status)?' class="examResult-'+status+'"':"")+'>'+esc(value)+'</dd>';
        const given=topic.fields.filter(f=>!controls.get(f.name).disabled&&String(values[f.name]??"").trim()!=="").map(f=>{const raw=String(values[f.name]);const shown=f.type==="select"?(f.options.find(o=>o[0]===raw)?.[1]??raw):f.type==="amount"?(window.SILENUMBERS?.format(raw)??raw):raw;return '<li><span class="givenLabel">'+esc(f.label)+'</span> <span class="givenValue">'+esc(shown)+'</span></li>';});
        const givenBox=document.getElementById("simulationGiven");
        if(givenBox)givenBox.innerHTML=given.length?'<section class="readSection givenFacts"><h2>Your facts <small>(provided — from the question or typed by you)</small></h2><ul class="givenList">'+given.join("")+'</ul></section>':"";
        output.innerHTML='<section class="readSection derivedWork"><h2>'+(topic.fields.every(f=>f.type==="select")?"D–E. Conditions checked against your facts":"D–E. Working: each step with your figures")+
          ' <small>(calculated by the tool)</small></h2>'+diagram+'<dl>'+work.map(row).join("")+'</dl></section>'+
          (finals.length?'<section class="readSection toolFinal"><h2>F. Answer</h2><dl>'+finals.map(([l,v])=>'<dt><strong>'+esc(l)+'</strong></dt><dd class="examResult-pass toolFinalValue">'+esc(v)+'</dd>').join("")+'</dl></section>':"")+
          (meaning.length?'<section class="readSection"><h2>G. What this result means</h2><dl>'+meaning.map(row).join("")+'</dl></section>':"");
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
      output.replaceChildren();document.getElementById("simulationGiven")?.replaceChildren();
    }));
    const exampleButton=document.getElementById("simulationExample");
    const sourceExample=question?.toolPrefill20261209?.[id]??((!question?.simulation?.tool||question.simulation.tool===id)?question?.simulation?.calculator_example?.inputs:null);
    const questionValues=sourceExample&&typeof sourceExample==="object"&&!Array.isArray(sourceExample)
      ?topic.exampleInput?.(sourceExample)??sourceExample:null;
    function loadExample(values={},exact=false){
      topic.fields.forEach(field=>{
        const example=values[field.name]??(exact&&field.type!=="select"?"":field.example)??"";
        const value=field.type==="select"&&typeof example==="boolean"?(example?"yes":"no"):String(example);
        controls.get(field.name).value=field.type==="amount"?(window.SILENUMBERS?.format(value)??value):value;
      });
      dateSync.forEach(sync=>sync());
      showResult();
    }
    const preset=document.getElementById("simulationPreset");
    const loadSelected=()=>loadExample(questionValues??examples[preset?.value]?.inputs??{});
    exampleButton.onclick=loadSelected;
    const workedBtn=document.getElementById("toolWorkedExample");if(workedBtn)workedBtn.onclick=()=>{loadExample(worked.inputs,true);showResult(true);};
    if(preset)preset.onchange=loadSelected;
    refreshFields(readValues());
    if(questionValues){
      exampleButton.textContent="Reload question facts";
      exampleButton.onclick=()=>loadExample(questionValues,true);
      loadExample(questionValues,true);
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
    window.SILETAXQ?.enhance(id,question);
  }

  function bind(root, back) {
    root.querySelectorAll("[data-simulation-topic]").forEach(button => {
      button.onclick = () => {
        const position = document.getElementById("screen").scrollTop;
        open(button.dataset.simulationTopic, () => back(position, button));
      };
    });
  }

  const paperTwoToolIds=()=>entries().map(([id])=>id);
  window.SILESIM = { keysFor, buttons, catalog, bind, recent, open, questionActions, datasetExamples, examplesSelect, paperTwoToolIds };
})();
