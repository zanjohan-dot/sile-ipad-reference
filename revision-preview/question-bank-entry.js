/* This deferred entry point runs after the existing app binds the sidebar. */
(() => {
  "use strict";
  const button = document.getElementById("practiceBtn");
  if (!button || !window.SILEFIND?.openQuestionBank) return;
  button.onclick = () => {
    document.body.classList.remove("focusMode", "navOpen");
    window.SILEFIND.openQuestionBank();
  };
})();
