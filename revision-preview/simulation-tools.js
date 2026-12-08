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

  function keysFor(query) {
    return Object.keys(topics).filter(id => topics[id].match.test(query));
  }

  function buttons(ids) {
    return ids.map(id => '<button type="button" class="toolLaunch" data-simulation-topic="'+id+'"><strong>'+
      esc(topics[id].title)+'</strong><small>'+esc(topics[id].fields[0].type === "select" ? "Guided checklist" : "Offline calculator")+'</small></button>').join("");
  }

  function catalog() {
    return '<section class="readSection"><h2>M&A simulation tools</h2><div class="toolLaunchGrid">'+buttons(Object.keys(topics))+'</div></section>';
  }

  function fieldHTML(f) {
    const label = '<span>'+esc(f.label)+'</span>';
    const name = ' name="'+f.name+'"';
    if (f.type === "select") {
      return '<label class="calcField">'+label+'<select'+name+'>'+f.options.map(([value, title]) =>
        '<option value="'+value+'">'+esc(title)+'</option>').join("")+'</select></label>';
    }
    return '<label class="calcField">'+label+'<input'+name+(f.type === "date" ? ' type="date"' : ' inputmode="decimal" autocomplete="off"')+
      (f.optional ? '' : ' required')+'></label>';
  }

  function open(id, back) {
    const topic = topics[id];
    if (!topic) return;
    document.body.classList.remove("navOpen");
    setScreen('<div class="reader"><button id="simulationBack" type="button" class="backButton">← Back</button><h1 class="pageTitle">'+
      esc(topic.title)+'</h1><section class="readSection"><h2>In plain English</h2><p>'+esc(topic.plain)+'</p></section>'+
      '<form id="simulationForm" class="calcForm">'+topic.fields.map(fieldHTML).join("")+
      '<div class="dataActions"><button type="submit" class="primaryButton">'+(id === "claims" ? "Check next steps" : "Calculate")+
      '</button><button type="button" id="simulationExample" class="secondaryButton">Load worked example</button></div></form>'+
      '<div id="simulationOutput" aria-live="polite"></div>'+
      (topic.steps ? '<section class="readSection"><h2>Transfer steps</h2><ol class="numberedList">'+topic.steps.map(step=>'<li>'+esc(step)+'</li>').join("")+'</ol></section>' : '')+
      '<section class="readSection"><h2>Common mistake</h2><p>'+esc(topic.trap)+'</p></section>'+
      '<section class="readSection"><h2>Source and scope</h2><p>'+esc(topic.source)+'</p>'+
      (topic.links ? '<ul class="bulletList">'+topic.links.map(([name,url])=>'<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a></li>').join("")+'</ul>' : '')+'</section></div>');
    const form = document.getElementById("simulationForm");
    const output = document.getElementById("simulationOutput");
    form.onsubmit = e => {
      e.preventDefault();
      try {
        const result = topic.calculate(Object.fromEntries(new FormData(form)));
        output.innerHTML = '<section class="readSection"><h2>'+ (id === "claims" ? "What to check" : "Result and working") +
          '</h2><dl>'+result.map(([label,value])=>'<dt><strong>'+esc(label)+'</strong></dt><dd style="margin:0 0 0.8em">'+esc(value)+'</dd>').join("")+'</dl></section>';
      } catch (error) {
        output.textContent = error.message;
      }
      output.scrollIntoView({ block: "nearest" });
    };
    form.addEventListener("input", () => output.replaceChildren());
    document.getElementById("simulationExample").onclick = () => {
      topic.fields.forEach(f => { form.elements.namedItem(f.name).value = f.example; });
      form.requestSubmit();
    };
    document.getElementById("simulationBack").onclick = back;
    document.getElementById("simulationBack").focus();
  }

  function bind(root, back) {
    root.querySelectorAll("[data-simulation-topic]").forEach(button => {
      button.onclick = () => {
        const position = document.getElementById("screen").scrollTop;
        open(button.dataset.simulationTopic, () => back(position, button));
      };
    });
  }

  window.SILESIM = { keysFor, buttons, catalog, bind };
})();
