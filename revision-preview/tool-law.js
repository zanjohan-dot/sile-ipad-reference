/* Offline study summaries of public legislation, listing rules and regulatory codes. */
(() => {
  "use strict";

  const sso = "https://sso.agc.gov.sg/Act/";
  const hcaja = sso+"HCAJA1961";
  const ca = sso+"CoA1967";
  const irda = sso+"IRDA2018";
  const sgx = "https://rulebook.sgx.com/rulebook/";
  const masCode = "https://www.mas.gov.sg/-/media/mas-media-library/securities-industry-council/2025-code-consultation/code-response-2026/annex-2--marked-up-text-of-amended-code-june-2026.pdf";
  const esc = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const entry = (title,legal,plain,url) => ({title,legal,plain,url});
  const section = (url,no) => url+"?ProvIds=pr"+no+"-";

  const claimRows = [
    ["ownership","a","Possession or ownership","Claims to possession or ownership of a ship, or ownership of a share in it.","Who is entitled to own or possess this vessel or an ownership share?"],
    ["coowners","b","Disputes between co-owners","Disputes between ship co-owners over possession, use or earnings.","People who already share ownership disagree about who can use the ship or who gets its income."],
    ["mortgage","c","Ship mortgage or charge","Claims relating to a mortgage or charge over the ship or a share of it.","A lender claims on security over the ship or an ownership share."],
    ["collision","d","Damage done by a ship","Claims for damage caused by a ship.","The ship allegedly did the damage, for example to a pier."],
    ["received","e","Damage received by a ship","Claims for damage suffered by a ship.","The claim is about the damage to the vessel itself."],
    ["injury","f","Death or personal injury","Death or injury caused by a ship defect or a qualifying wrongful act, neglect or default involving navigation, management, cargo handling or the movement of people on or off the ship.","Someone was hurt or killed. Check what went wrong, who was responsible and whether the activity fits the limb."],
    ["cargo","g","Lost or damaged cargo","Claims for loss of or damage to goods carried in a ship.","A cargo claimant says goods carried on board disappeared or arrived damaged."],
    ["hire","h","Carriage, use or hire agreement","Claims arising from an agreement about carrying goods in a ship, or using or hiring the ship.","The dispute comes from a shipping or charter contract, such as unpaid hire."],
    ["salvage","i","Salvage","Convention, contractual or other salvage claims and specified corresponding aircraft claims, subject to Merchant Shipping Act section 168.","Someone claims payment for saving a vessel or property in danger. Check the applicable salvage route and forum."],
    ["towage","j","Towage","Claims in the nature of towage involving a ship or qualifying waterborne aircraft.","Someone claims for providing a tow, such as a tug pulling a vessel."],
    ["pilotage","k","Pilotage","Claims in the nature of pilotage involving a ship or qualifying waterborne aircraft.","Someone claims in connection with guiding a vessel through the waters."],
    ["supplies","l","Supplies for operation or maintenance","Claims for goods or materials supplied to operate or maintain the ship.","Someone supplied fuel, stores or parts the vessel needs and claims payment."],
    ["repairs","m","Construction, repair, equipment or dock charges","Claims about building, repairing or equipping a ship or about dock charges or dues.","A shipyard, repairer or dock operator claims payment for its work or charges."],
    ["wages","n","Master and crew claims","Master or crew wage claims and qualifying claims recoverable as wages or in the same manner under the Merchant Shipping Act. Section 4(6) limits actions in rem under this limb.","Check whether the claim includes wages. Some qualifying crew claims fit the category without satisfying the separate arrest restriction."],
    ["disbursements","o","Disbursements on the ship’s account","Claims by a master, shipper, charterer or agent for payments made on the ship’s account.","One of the named parties paid a ship expense and wants to be reimbursed."],
    ["average","p","General average","Claims arising from an act said to be a general average act.","A sacrifice or extra cost was incurred for the common safety of ship and cargo. The issue is who contributes to that cost."],
    ["bottomry","q","Bottomry","Claims arising from bottomry.","This is a historical voyage loan secured on the vessel and tied to maritime risk."],
    ["forfeiture","r","Forfeiture, condemnation, restoration or droits","Specified forfeiture, condemnation or restoration claims involving ships or relevant goods, or claims for droits of admiralty.","Check who can take, keep or recover a seized ship or cargo, or claim property falling to the State under admiralty law."]
  ];
  const claims = claimRows.map(([id,letter,label,legal,plain])=>({
    id,label,title:"HCAJA s 3(1)("+letter+") · "+label,legal,plain,url:section(hcaja,3)
  }));
  const gateways = [
    entry("HCAJA s 4(1) · In personam","Admiralty jurisdiction may be invoked against the person liable, subject to section 5.","Sue the person or company that owes the obligation. Check special limits for certain collision-related claims.",section(hcaja,4)),
    entry("HCAJA s 4(2) · Ship or property in question","For claims under section 3(1)(a), (b), (c) or (r), the action in rem is against the ship or property in question.","For a dispute over ownership, a ship mortgage or the other listed categories, start with the vessel or property the dispute is actually about.",section(hcaja,4)),
    entry("HCAJA s 4(3) · Maritime lien or other charge","A maritime lien or other charge securing the amount claimed permits an action in rem against the property it attaches to.","If the law already gives this claim a special right against that vessel or property, use that specific vessel or property. First establish that the right exists.",section(hcaja,4)),
    entry("HCAJA s 4(4)(a)–(b) · Claim and cause-of-action date","For a section 3(1)(d)–(q) claim connected to a ship, identify the person liable in personam. When the claim arose, that person must have owned or chartered the ship or been in possession or control of it.","First ask who owes you. Then look back to when the claim arose and check that person’s connection with the original vessel.",section(hcaja,4)),
    entry("HCAJA s 4(4)(c) · The offending ship","When the action is brought, the relevant person must beneficially own all the shares in the ship connected to the claim or be its demise charterer.","For the vessel involved in the dispute, check the defendant’s position at filing: full beneficial ownership or a bareboat charter.",section(hcaja,4)),
    entry("HCAJA s 4(4)(d) · A different ship","At the time the action is brought, the relevant person must beneficially own all shares in the other ship.","To proceed against another ship, show the same liable person really owns the whole other vessel. A bareboat charter alone does not qualify.",section(hcaja,4)),
    entry("HCAJA s 4(5) · Aircraft towage or pilotage","For qualifying aircraft towage or pilotage, an action in rem may be brought against that aircraft if the person liable in personam beneficially owns it when the action is brought.","The towage or pilotage route for a waterborne aircraft depends on who owns that aircraft when proceedings start.",section(hcaja,4)),
    entry("HCAJA s 4(6) · Wages restriction","A section 3(1)(n) action in rem requires the claim to relate wholly or partly to wages, including specified wage sums.","A crew-related claim alone is insufficient. Check whether any part of it is about wages.",section(hcaja,4)),
    entry("HCAJA s 4(7) · Sale proceeds","If the Court orders a sale in Admiralty jurisdiction, it can determine disputes over title to the proceeds.","The Court can decide competing claims to the money from a court-ordered sale. Work out priorities separately.",section(hcaja,4)),
    entry("HCAJA s 4(8) · Assumed Singapore connection","For the personal-liability inquiry under sections 4(4) and (5), assume the person habitually resides or has a place of business in Singapore.","When identifying the person liable for these tests, do not rule them out merely because they are based overseas.",section(hcaja,4))
  ];
  const admOther = [
    entry("HCAJA ss 1–2 · Name and definitions","Section 1 supplies the short title. Section 2 defines terms including ship, goods and master, with context-specific rules for aircraft towage and pilotage.","HCAJA means High Court (Admiralty Jurisdiction) Act 1961. Check its definitions before assuming a word has its everyday meaning.",hcaja),
    entry("HCAJA s 3(2)–(6) · Scope and qualifications","These subsections address co-owner remedies, particular salvage claims, foreign ships and claims, mortgages or charges, the Merchant Shipping Act qualification and the Salvage Convention definition.","The list covers more than Singapore ships. For salvage, co-ownership and foreign security, check the added qualifications.",section(hcaja,3)),
    entry("HCAJA s 5 · Collision and related actions in personam","For specified collision or manoeuvre-related claims, check the required Singapore connection or submission to jurisdiction and any relevant earlier foreign proceedings.","If suing a person over a collision, check why Singapore can hear it and whether another case about the same incident must end first.",section(hcaja,5)),
    entry("HCAJA s 6 · Crew wage proceedings","The Act preserves the Court’s power to decline a master’s or crew member’s action for wages on a non-Singapore ship.","For a wage case involving a non-Singapore ship, check whether the Court can decline to hear the claim as well as whether a gateway exists.",section(hcaja,6)),
    entry("HCAJA s 7 · Rhine navigation cases","The Court lacks jurisdiction over a claim or question certified by the Minister as falling to be determined under the Rhine Navigation Convention.","A narrow international exception for claims assigned elsewhere.",section(hcaja,7)),
    entry("HCAJA s 8 · Saving","Section 8 preserves the wreck receiver’s power under Merchant Shipping Act section 172. It does not authorise in rem proceedings against the Government or arrest, detention or sale of the specified Government property.","Check the separate rules for salvage detention and Government property. This Act does not itself let you arrest a covered government ship or its cargo.",section(hcaja,8))
  ];

  const law = {
    prospectus:entry("Securities and Futures Act 2001, s 240 · Prospectus requirement","The offer rules generally require the appropriate registered disclosure document unless an applicable exception or exemption applies.","Start by asking what is being offered and to whom. If relying on an exemption, identify and satisfy its exact conditions.",section(sso+"SFA2001",240)),
    placements:entry("Securities and Futures Act 2001, ss 272A–272B · Small offers and private placements","These are distinct prospectus exemptions with separate scope, aggregation and other conditions.","Small offers and private placements ask different counting questions. Meeting a dollar or headcount limit does not settle the remaining conditions.",section(sso+"SFA2001","272A")),
    investors:entry("Securities and Futures Act 2001, ss 274–275 · Qualifying investors","Section 274 concerns offers to institutional investors. Section 275 covers relevant persons and offers that meet its other conditions, with applicable resale restrictions.","Check whether each buyer actually qualifies for the route you are using. Then check what can happen on resale.",section(sso+"SFA2001",274)),
    listing:entry("SGX Mainboard Rule 210 · Admission requirements","The Mainboard Listing Rules set admission criteria, including applicable financial or market-capitalisation tests and other requirements.","First select the correct admission route. Then test each condition in that route. One good metric does not prove eligibility.",sgx+"210"),
    ipt905:entry("SGX Mainboard Rule 905 · Announcement","A qualifying transaction at 3% or more of latest audited group net tangible assets, or qualifying same-person aggregation reaching 3%, triggers the announcement rules subject to exceptions.","Check 3% against the group's audited NTA. Check which related transactions count before adding them.",sgx+"905-0"),
    ipt906:entry("SGX Mainboard Rule 906 · Shareholder approval","Approval is generally required when a qualifying transaction or same-year aggregate reaches 5% of group NTA. Transaction exclusions and treatment of approvals matter.","Check 5% separately. The earlier transactions used for the announcement test may differ from those used for approval.",sgx+"part-iii-general-requirements"),
    ipt908:entry("SGX Mainboard Rule 908 · Same interested person","Specified associates and interested persons in the same group can be treated as the same interested person for aggregation.","Two different names may still belong in the same total. The S$100,000 exclusion has qualifications, including possible SGX aggregation.",sgx+"908-0"),
    board:entry("SGX Mainboard Rule 210(5)(c) · Board independence","The SGX Mainboard Listing Rules require independent directors to comprise at least one-third of the board.","First check the listing minimum. Four independent directors on a board of eight meets one-third but is not a majority.",sgx+"board-matters-2"),
    boardCode:entry("Code of Corporate Governance, Provisions 2.2 and 2.3","Where the chair is not independent, independent directors make up a majority. Non-executive directors make up a majority separately.","Check two counts. When the chair is not independent, more than half should be independent. More than half should also be non-executive.",sgx+"board-matters-2"),
    disclose:entry("SGX Mainboard Rule 703 · Continuous disclosure","Disclose information needed to avoid a false market or likely to materially affect the securities, subject to Rule 703 exceptions and guidance.","If important information could affect trading, check whether an exception still applies. Confidentiality can stop holding after a leak.",sgx+"part-ii-equity-securities-immediate-announcements-0"),
    scheme:entry("Companies Act 1967, s 210(3AB) · Scheme voting","The ordinary class vote requires a majority in number of eligible creditors or members present and voting, unless the Court orders otherwise, representing at least three-fourths in value.","Two totals: people who actually vote and the value of their votes. More than half by count and at least three-quarters by value in the usual case.",section(ca,210)),
    lodge:entry("Companies Act 1967, s 210(5) · Effective date","A sanction order generally has no effect until a copy is lodged with the Registrar. The Court can specify an earlier effective date subject to the section.","Voting and court approval are not the last step. Check when the order was lodged and whether the Court gave an earlier date.",section(ca,210)),
    mora:entry("IRDA ss 64(1), 64(8)–(9) · Scheme moratorium","The Court may restrain listed actions. A separate automatic moratorium operates after a qualifying application, subject to statutory limits and repeat-use rules.","Filing can buy time if the requirements are met. Distinguish automatic protection from a separate court order.",section(irda,64)),
    cram:entry("IRDA s 70 · Cross-class cram-down","The Court can approve a qualifying scheme that binds dissenting classes if the statutory voting conditions and fairness protections are satisfied.","One class can vote against the plan. A court can still bind it only if the separate cram-down tests are met.",section(irda,70)),
    demand:entry("IRDA s 125(2)(a) · Company statutory demand","A company may be deemed unable to pay debts where a due sum exceeds S$15,000, the demand is served as prescribed and the company has neglected for three weeks to pay, secure or compound it satisfactorily.","For this company route, exactly S$15,000 is short. Check valid service and what happened in the next three weeks.",section(irda,125)),
    cashflow:entry("IRDA s 125(2)(c) · Inability to pay debts","Inability may be proved to the Court. In assessing it the Court accounts for contingent and prospective liabilities.","Look at debts and realistic cash as they fall due. A single balance-sheet total does not settle whether the company can pay.",section(irda,125)),
    personal:entry("IRDA ss 311–312 · Personal bankruptcy debt and demand","The bankruptcy application grounds under s 311 and the statutory-demand presumption under s 312 are distinct from the company route. The ordinary applicable debt floor is S$15,000.","For an individual, check the personal rules. Do not copy the company rule that the sum must exceed S$15,000.",section(irda,311)),
    winding:entry("IRDA ss 126, 129 and 133 · Winding-up stages","Section 126 sets deemed commencement. Section 129 concerns interim restraint of proceedings before a winding-up order. Section 133 restricts proceedings after a winding-up order or provisional liquidator appointment, subject to permission.","Separate the filing date from the stage that restricts lawsuits. Ask whether there is an interim order, a provisional appointment or a final order.",section(irda,126)),
    lookback:entry("IRDA ss 217 and 226 · Relevant date and look-back","Identify the statutory relevant date, category and applicable time period. Qualifying moratorium periods can extend the time calculation under section 226.","Pick the start point and transaction type before counting back. Being inside the period is only one part of avoidance.",section(irda,226)),
    debtor:entry("IRDA s 310(1) · Bankruptcy connection","An individual debtor must have one of the specified Singapore connections, such as domicile, property, residence or business within the statutory period where applicable.","Check why the case belongs in Singapore before testing the debt amount and remaining conditions.",section(irda,310)),
    bankrupt:entry("IRDA ss 400, 401 and 412 · Bankruptcy restrictions","These provisions address disqualifications, restrictions and specified offences, including applicable permission and disclosure requirements.","The rules differ for travel, proceedings and other activities. For credit, check when the person must disclose bankruptcy.",section(irda,401)),
    drs:entry("IRDA · Debt Repayment Scheme","The Debt Repayment Scheme operates through the bankruptcy process and assessment by the Official Assignee under the Act and applicable regulations.","Meeting a debt threshold does not automatically put someone on a repayment plan. Suitability and the remaining conditions still matter.",irda),
    foreign:entry("IRDA Third Schedule · Model Law on Cross-Border Insolvency","Articles 6 and 17 concern public policy and recognition. Articles 19–22 concern provisional relief, effects of main recognition, further relief and safeguards. Article 30 concerns cooperation among foreign proceedings.","First ask whether Singapore recognises the foreign proceeding as main or non-main. Then ask what orders or automatic effects follow and how creditors are protected.",irda),
    connect:entry("IRDA s 246(3) · Foreign company substantial connection","The listed factors may support a substantial Singapore connection. The Court’s assessment is not a numerical checklist.","Look at real links to Singapore, such as business, assets or applicable law. The quality of the links matters.",section(irda,246)),
    waterfall:entry("IRDA s 203 · Preferential debts","The provision governs priorities for statutory preferential debts in a winding up, subject to specified categories, limits and rules.","Some claims get paid ahead of ordinary creditors. First identify what money is available and which claims fit the ranking.",section(irda,203)),
    setoff:entry("IRDA s 219 · Mutual dealings and set-off","Qualifying mutual dealings are brought into account, leaving only the net balance provable or payable, subject to statutory qualifications.","If the same parties owe each other money in the same capacity, check whether only the difference is payable or can be claimed.",section(irda,219)),
    capital:entry("Companies Act 1967, ss 26, 26A, 39 and 184 · Constitution and special resolution","A constitution generally binds the company and its members as provided by section 39. Amendment ordinarily requires a special resolution, subject to the Act and entrenchment. A special resolution ordinarily requires at least 75% of votes cast.","Change the constitution using company-law procedure. Changing a shareholders’ agreement instead depends on that contract. Check any higher or additional approval.",section(ca,26)),
    transfer:entry("Companies Act 1967, s 126 · Private-company share transfer","The company generally needs a proper instrument to lodge the transfer. A private-company share transfer takes effect when the Registrar updates the electronic register of members.","Paying duty or lodging the form does not itself change the member on the register. Check the Registrar’s update.",section(ca,126)),
    duty:entry("Stamp Duties Act 1929, First Schedule and ss 42, 43 and 46 · Shares and stamping","Qualifying share transfers attract duty on the relevant valuation base. Check pre-execution rules and the ordinary 14-day or 30-day timing for stamping without late penalty, as applicable.","Use the higher of purchase price or share value in the ordinary calculator. For the deadline, check where it was signed and when it first arrived in Singapore.",sso+"SDA1929?ProvIds=pr42-,pr43-,pr46-"),
    takeoverTrigger:entry("Singapore Take-over Code, Definitions and Rule 14.1 · Mandatory offers","The ordinary triggers include reaching 30% of voting rights, or a qualifying acquisition of more than 1% in six months when holdings are already between 30% and 50%, inclusive. Aggregate concert-party voting rights as required.","Add everyone who is acting together. Reaching 30% can trigger an offer. In the middle band, check acquisitions across six months. Exactly 1% is not more than 1%.",masCode),
    takeoverAccept:entry("Singapore Take-over Code, Rules 14.2 and 15.1 · Acceptance condition","Check the ordinary more-than-50% voting-rights condition in each route, and whether a higher or additional condition is permitted for the offer concerned.","Exactly half does not satisfy “more than half”. An offer may have other conditions. Check whether it is mandatory or voluntary and read its actual terms.",masCode),
    takeoverPrice:entry("Singapore Take-over Code, Rules 14.3, 15.2, 17, 20 and 21 · Offer price","The basic look-back is six months for a mandatory offer and three months for a voluntary offer, alongside qualifying offer-period purchases. Separate rules can affect the form of consideration or price after later purchases.","Find the highest qualifying price in the right period. Then separately check whether cash is required and whether later dealings move the floor.",masCode),
    takeoverDates:entry("Singapore Take-over Code, Rules 22.1–22.3 · Announcement and posting clock","Ordinary timetable: post 14–21 days after announcement, board circular within 14 days of posting and initial closing no earlier than 28 days from posting.","Use the announcement date only for the first posting window. For the circular and first closing, start from the actual date the offer document went out.",masCode),
    takeoverEnd:entry("Singapore Take-over Code, Rules 22.4–22.7 and 22.9 · Keeping an offer open","These rules govern extensions, continued acceptance after becoming unconditional as to acceptances and the ordinary Day 60 cutoff, subject to qualifications and Council permission.","The first closing date, the cutoff for becoming unconditional on acceptances, and the final date shareholders can accept can be different.",masCode),
    marks:entry("Trade Marks Act 1998, ss 15, 18 and 22 · Registration, renewal and non-use","Registration is normally dated from filing and lasts ten years per term. The initial non-use period is five years after completion of registration, subject to the statutory qualifications.","Filing starts the ordinary term. Actual completion of registration starts the first non-use clock. They can be months apart.",sso+"TMA1998?ProvIds=pr15-,pr18-,pr22-"),
    patents:entry("Patents Act 1994, s 36 · Patent duration","The ordinary patent term runs for 20 years from filing, subject to statutory extensions, renewal and other qualifications.","Count from filing, not grant or the earlier priority date. Check whether the patent was granted and kept in force.",section(sso+"PA1994",36)),
    competition:entry("Competition Act 2004, s 54 · Merger assessment","The prohibition concerns mergers that have resulted, or may be expected to result, in a substantial lessening of competition in a market in Singapore, subject to exceptions.","Ask how choices, prices or quality might change because of the merger. Market-share arithmetic helps you ask questions, but does not decide legality.",section(sso+"50B",54)),
    gst:entry("Goods and Services Tax Act 1993, ss 8, 16–17 and 19–20 · GST and input tax","These provisions cover qualifying taxable supplies, the standard rate and valuation, and deduction of allowable input tax from output tax.","On a 9% standard-rated sale, add 9% to a price before GST. To extract GST from a price already including it use 9/109. Subtract only input GST you can claim.",sso+"GSTA1993?ProvIds=pr8-,pr16-,pr17-,pr19-,pr20-"),
    income:entry("Income Tax Act 1947, s 43 · Corporate income tax and exemptions","The ordinary company rate is 17%. For regular partial tax exemption from YA 2020, qualifying normal chargeable income is 75% exempt on the first S$10,000 and 50% exempt on the next S$190,000.","First take the exempt slices out of normal chargeable income, then charge 17% on what remains. This worksheet stops before rebates or credits.",section(sso+"ITA1947",43)),
    foreignTax:entry("Income Tax Act 1947, s 10L · Gains from foreign assets","Qualifying gains on disposal of foreign assets by entities in relevant groups may be taxed if received in Singapore, subject to the statutory scope and exceptions.","Check the asset, group, receipt in Singapore and exclusions. Who the buyer is does not by itself decide the tax.",section(sso+"ITA1947", "10L"))
  };

  const tools = {
    "BF-MBQT":["listing"],"BF-PROSEX":["prospectus","placements","investors"],"BF-PROSPECTUS":["prospectus","placements","investors"],"BF-AI":["investors"],
    iptThresholds:["ipt905","ipt906","ipt908"],boardCount:["board","boardCode"],schemeTutor:["scheme"],demandTutor:["demand"],
    "existing-schemeVote":["scheme"],"existing-schemeAbstain":["scheme"],"existing-schemeClasses":["scheme"],
    "existing-cram":["scheme","cram"],"existing-schemeStages":["scheme","lodge"],"existing-lodgment":["lodge"],"existing-moratorium":["mora"],
    "existing-demand":["demand","personal"],"existing-cashflow":["cashflow"],"existing-windingStages":["winding"],
    "existing-lookback":["lookback"],"existing-bankruptcyJurisdiction":["debtor"],"existing-bankruptRestrictions":["bankrupt"],
    "existing-drs":["drs"],"existing-recognition":["foreign"],"existing-connection":["connect"],"existing-waterfall":["waterfall"],"existing-setoff":["setoff"],
    shares:["transfer","duty"],amendment:["capital"],accession:["capital"],
    mgo:["takeoverTrigger"],creep:["takeoverTrigger"],concert:["takeoverTrigger"],offerPrice:["takeoverPrice"],
    acceptance:["takeoverAccept"],conditions:["takeoverAccept"],takeover:["takeoverDates","takeoverEnd"],extension:["takeoverEnd"],
    markDates:["marks"],patentDates:["patents"],mergerShares:["competition"],mergerTheory:["competition"],gstNet:["gst"],corporatePte:["income"],
    "CG-IPT":["ipt905","ipt906","ipt908"],"CG-IPT-TEST":["ipt905","ipt906","ipt908"],"CG-DISCLOSE":["disclose"],
    "CG-INDEP":["board","boardCode"],"ICR-CLAWBACK":["lookback"],"ICR-AVOID":["lookback"],"ICR-WINDUP":["demand","cashflow","winding"],
    "ICR-SD":["demand","personal"],"ICR-SETOFF":["setoff"],"ICR-SCHEME":["scheme","lodge","cram"],"ICR-DRS":["drs"],
    "IP-TMTERM":["marks"],"IP-TMNONUSE":["marks"],"IP-PATTERM":["patents"],"MA-MGO":["takeoverTrigger"],"MA-CONCERT":["takeoverTrigger"],
    "MA-PRICE":["takeoverPrice"],"MA-ACCEPT":["takeoverAccept"],"MA-R22":["takeoverDates","takeoverEnd"],
    "COMP-MERGER":["competition"],"COMP-WHICH":["competition"],"TAX-SD-SHARES":["duty"],"TAX-SD-DUE":["duty"],
    "TAX-GST-OUT":["gst"],"TAX-CIT":["income"],"TAX-10L":["foreignTax"]
  };

  const admiralty = new Set(["claimCategory","arrestTutor","priorityTutor","existing-admiralty","existing-admiraltyPriority",
    "ADM-SECURITY","ADM-CLAIM","ADM-GATEWAY","ADM-BM5","ADM-LIEN","ADM-SISTER"]);

  function item(rule) {
    return '<div class="conceptCard"><h3 class="conceptTerm">'+esc(rule.title)+'</h3>'+
      '<p><strong>Legal meaning</strong> '+esc(rule.legal)+'</p><p><strong>In plain English</strong> '+esc(rule.plain)+'</p>'+
      '<p><a href="'+esc(rule.url)+'" target="_blank" rel="noopener noreferrer">Read official source</a></p></div>';
  }

  function group(title, rows) {
    return '<details class="readSection"><summary>'+esc(title)+'</summary>'+rows.map(item).join("")+'</details>';
  }

  function panel(id) {
    if (admiralty.has(id)) {
      return '<section class="readSection"><h2>HCAJA · Admiralty law guide</h2>'+
        '<p>The High Court (Admiralty Jurisdiction) Act 1961 explains what claims the Court can hear and how to bring them. In personam means against a person or company. In rem means against the vessel or other property.</p>'+
        group("Section 3(1)(a)–(r) · All 18 claim categories",claims)+
        group("Section 4 · Which route can I use?",gateways)+
        group("Other HCAJA provisions · Definitions, scope and limits",admOther)+'</section>';
    }
    if (!Object.hasOwn(tools,id)) return "";
    return group("Statutes and rules · Legal and plain-English meanings",tools[id].map(key=>law[key]));
  }

  function findAdmiraltyProvision(query) {
    const act = /\b(?:hcaja|high court admiralty jurisdiction act(?: 1961)?)\b/;
    if (!act.test(query)) return [];
    const citation = query.match(/\b(?:section|s) ([1-8])(?: (\d)(?: ([a-r]))?)?\b/);
    if (!citation) return /^(?:the )?(?:hcaja|high court admiralty jurisdiction act(?: 1961)?)$/.test(query)?[admOther[0]]:[];
    const [,number,subsection,letter] = citation;
    if (number==="3"&&subsection==="1") return letter?claims.filter(rule=>rule.id===claimRows.find(row=>row[1]===letter)?.[0]):claims;
    if (number==="4") return gateways.filter(rule=>!subsection||rule.title.startsWith("HCAJA s 4("+subsection+")"))
      .filter(rule=>!letter||rule.title.includes("("+letter+")"));
    if (number==="1"||number==="2") return subsection?[]:[admOther[0]];
    if (number==="3"&&!subsection) return [admOther[1],...claims];
    return admOther.filter(rule=>rule.title.startsWith("HCAJA s "+number+(number==="3"?"(":" ·")));
  }

  window.SILELAWS = { claims, panel, findAdmiraltyProvision };
})();
