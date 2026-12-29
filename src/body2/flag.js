// Is body2 on? It is the default since 2026-12-16. The old body is still there for comparison: add ?body=1 to the
// app's address, or set BODY=1 for node (tests). Read once, at load: the rig and the wardrobe are built from it.
export const B2 = (() => {
  try { if (typeof location !== 'undefined' && /[?&]body=1(&|$)/.test(location.search)) return false; } catch { /* no location */ }
  try { return !(typeof process !== 'undefined' && process.env?.BODY === '1'); } catch { return true; }
})();
