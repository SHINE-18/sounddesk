/* Image protection — block right-click and drag on images only.
   Does NOT block text selection, links, DevTools, or F12. 
   Set window.__IMAGE_PROTECTION_DISABLED = true to disable. */
(function () {
  if (window.__IMAGE_PROTECTION_DISABLED) return;
  document.addEventListener('contextmenu', function (e) {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });
  document.addEventListener('dragstart', function (e) {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });
})();

