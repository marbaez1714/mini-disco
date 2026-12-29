// Entry point: the base bodies (src/skin2/app.js), one continuous mesh on a skeleton, posed by dragging. The classic app
// (src/classic.js: the older clothed figure) is kept behind ?classic=1. Both are bundled; only one runs.
if (/[?&]classic=1(&|$)/.test(location.search)) import('./classic.js');
else import('./skin2/app.js');
