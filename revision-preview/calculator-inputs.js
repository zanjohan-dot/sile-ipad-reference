/* Group calculator digits for display without rounding or changing the stored input. */
(() => {
  "use strict";
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const grouped = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/;

  function format(value) {
    const original = String(value);
    const plain = original.trim().replace(/,/g, "");
    if (!numeric.test(plain)) return original;
    const [whole, fraction] = plain.split(".");
    const digits = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return fraction === undefined ? digits : digits + "." + fraction;
  }

  function raw(value) {
    const original = String(value);
    return grouped.test(original.trim()) ? original.replace(/,/g, "") : original;
  }

  function caretAfterDigits(value, count) {
    let position = 0;
    while (position < value.length && count > 0) {
      if (value[position] !== ",") count--;
      position++;
    }
    return position;
  }

  function formatField(field) {
    const before = field.value;
    const after = format(before);
    if (before === after) return;
    const start = before.slice(0, field.selectionStart).trimStart().replace(/,/g, "").length;
    const end = before.slice(0, field.selectionEnd).trimStart().replace(/,/g, "").length;
    const direction = field.selectionDirection;
    field.value = after;
    field.setSelectionRange(caretAfterDigits(after, start), caretAfterDigits(after, end), direction);
  }

  document.addEventListener("beforeinput", event => {
    const field = event.target;
    if (!field.matches?.("input[data-calculator-number]") || field.selectionStart !== field.selectionEnd) return;
    const caret = field.selectionStart;
    if (event.inputType === "deleteContentBackward" && field.value[caret - 1] === ",") {
      field.setSelectionRange(caret - 1, caret - 1);
    } else if (event.inputType === "deleteContentForward" && field.value[caret] === ",") {
      field.setSelectionRange(caret + 1, caret + 1);
    }
  }, true);

  for (const type of ["input", "focusout", "compositionend"]) {
    document.addEventListener(type, event => {
      if (!event.isComposing && event.target.matches?.("input[data-calculator-number]")) formatField(event.target);
    }, true);
  }

  window.SILENUMBERS = { format, raw };
})();
