/* Offline study summaries of public legislation, listing rules and regulatory codes. */
(() => {
  "use strict";

  const sso = "https://sso.agc.gov.sg/Act/";
  const ca = sso+"CoA1967";
  const masCode = "https://www.mas.gov.sg/-/media/mas-media-library/securities-industry-council/2025-code-consultation/code-response-2026/annex-2--marked-up-text-of-amended-code-june-2026.pdf";
  const esc = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const entry = (title,legal,plain,url) => ({title,legal,plain,url});
  const section = (url,no) => url+"?ProvIds=pr"+no+"-";

  // Paper 2 statutory references only.
  const law = {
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
    income:entry("Income Tax Act 1947, ss 10(1), 23 and 37 · Corporate income tax (SILE Taxation Lectures 1–2)","The company rate is 17% of chargeable income, assessed on a preceding-year basis: income of the financial year ending in one year is assessed in the next Year of Assessment. Unutilised capital allowances (s 23) and losses (s 37) carry forward only if at least 50% of shares are held by the same persons on the two comparison dates, unless an exemption is granted; the same business test then applies.","YA = year the financial year ends + 1. Carry-forward: CA uses the last day of the YA it arose; losses use the last day of the year incurred; both use the first day of the YA of use.",section(sso+"ITA1947",23)),
    compAgree:entry("Competition Act 2004, s 34 and Third Schedule · Anti-competitive agreements (SILE Competition Lecture 2)","Agreements, decisions and concerted practices with the object or effect of preventing, restricting or distorting competition in Singapore are prohibited. Price-fixing, bid-rigging, market-sharing and output limitation are presumed appreciable. Exclusions include vertical agreements and net economic benefit (Third Schedule para 9).","Hardcore by object needs no effects proof. A vertical relationship does not automatically exclude a horizontal arrangement.",section(sso+"CA2004",34)),
    compDominance:entry("Competition Act 2004, s 47 · Abuse of dominance (SILE Competition Lecture 3)","Conduct amounting to abuse of a dominant position in any market in Singapore is prohibited. Define the market (SSNIP); dominance is indicatively presumed at 60%; dominance itself is not an offence; objective justification may answer an allegation.","Market → dominance → abuse → justification.",section(sso+"CA2004",47)),
    compPenalty:entry("Competition Act 2004, s 69 · Financial penalties (SILE Competition Lecture 4 slides 28–32)","The CCCS six-step approach: base (seriousness % × relevant Singapore turnover in the last business year); duration; aggravating/mitigating; other factors; statutory maximum of 10% of Singapore turnover for up to 3 years; immunity, leniency and fast-track discounts.","Last business year = the financial year before the year the infringement ended.",section(sso+"CA2004",69)),
    gstReg:entry("GST Act 1993, s 8 and First Schedule paras 1(1) and 8 · Registration (SILE Taxation Lecture 1 slides 14–19)","Compulsory registration if taxable supplies exceeded S$1m in a calendar year (retrospective) or are expected to exceed S$1m in the next 12 months (prospective). OVR: global turnover above S$1m and B2C remote services to Singapore above S$100,000. Voluntary registration lasts at least two years. Standard rate 9% from 1 January 2024.","'Exceed' means more than the threshold.",sso+"GSTA1993?ProvIds=pr8-"),
    withholding:entry("Income Tax Act 1947, ss 12(7) and 43(3A) · Royalty withholding (SILE Taxation Lecture 2 slides 21–22)","Royalties borne by a Singapore resident or PE, or deductible against Singapore income, are deemed Singapore-sourced. Paid to a non-resident, they attract withholding at 10% of the gross payment, subject to treaty relief.","The payer withholds; the burden can be shifted by contract.",section(sso+"ITA1947","43")),
    foreignTax:entry("Income Tax Act 1947, s 10L · Gains from foreign assets","Qualifying gains on disposal of foreign assets by entities in relevant groups may be taxed if received in Singapore, subject to the statutory scope and exceptions.","Check the asset, group, receipt in Singapore and exclusions. Who the buyer is does not by itself decide the tax.",section(sso+"ITA1947", "10L"))
  };

  const tools = {
    shares:["transfer","duty"],amendment:["capital"],accession:["capital"],
    mgo:["takeoverTrigger"],creep:["takeoverTrigger"],concert:["takeoverTrigger"],offerPrice:["takeoverPrice"],
    acceptance:["takeoverAccept"],conditions:["takeoverAccept"],takeover:["takeoverDates","takeoverEnd"],extension:["takeoverEnd"],
    markDates:["marks"],markTermOnly:["marks"],markNonUseOnly:["marks"],patentDates:["patents"],
    mergerShares:["competition"],mergerTheory:["competition"],gstNet:["gst"],compS34:["compAgree"],compS47:["compDominance"],compPenalty:["compPenalty"],taxYA:["income"],taxCarry:["income"],taxGstReg:["gstReg","gst"],taxStamp:["duty"],taxWht:["withholding"],tax13W:["income","foreignTax"],
    "IP-TMTERM":["marks"],"IP-TMNONUSE":["marks"],"IP-PATTERM":["patents"],"MA-MGO":["takeoverTrigger"],"MA-CONCERT":["takeoverTrigger"],
    "MA-PRICE":["takeoverPrice"],"MA-ACCEPT":["takeoverAccept"],"MA-R22":["takeoverDates","takeoverEnd"],
    "COMP-MERGER":["competition"],"COMP-WHICH":["competition"],"TAX-SD-SHARES":["duty"],"TAX-SD-DUE":["duty"],
    "TAX-GST-OUT":["gst"],"TAX-CIT":["income"],"TAX-10L":["foreignTax"]
  };

  function item(rule) {
    return '<div class="conceptCard"><h3 class="conceptTerm">'+esc(rule.title)+'</h3>'+
      '<p><strong>Legal meaning</strong> '+esc(rule.legal)+'</p><p><strong>In plain English</strong> '+esc(rule.plain)+'</p>'+
      '<p><a href="'+esc(rule.url)+'" target="_blank" rel="noopener noreferrer">Read official source</a></p></div>';
  }

  function group(title, rows) {
    return '<details class="readSection"><summary>'+esc(title)+'</summary>'+rows.map(item).join("")+'</details>';
  }

  function panel(id) {
    if (!Object.hasOwn(tools,id)) return "";
    return group("Statutes and rules · Legal and plain-English meanings",tools[id].map(key=>law[key]));
  }

  window.SILELAWS = { panel };
})();
