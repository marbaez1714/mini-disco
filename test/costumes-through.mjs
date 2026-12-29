// BODY=Male|Female|Heavy node test/costumes-through.mjs [skirt+shoes,...] [--sum]
// Finds leg skin outside the skirt where the skirt should cover it, in all poses. ray: cm2 (180 cm man) beyond the cloth seen from the bone, hidden or not;
// eye: the most of it that shows from any of 74 sides, up to 4 cm in front of the cloth.
import { Body, LOOK } from '../src/skin2/body.js'; import { Poser } from '../src/skin2/pose.js'; import { library } from '../src/skin2/retarget.js';
const b = new Body(), lib = library(new Poser(b)), CM = 96.57 / 180, PX = 0.25, quiet = process.argv.includes('--sum');
const sub = (p, q) => [p[0]-q[0],p[1]-q[1],p[2]-q[2]], dot = (p, q) => p[0]*q[0]+p[1]*q[1]+p[2]*q[2], cr = (p, q) => [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]];
const dirs = [[0,1,0],[0,-1,0]]; for (const up of [-45,-10,10,45]) for (let a = 0; a < 360; a += 20) { const u = up*Math.PI/180, r = a*Math.PI/180; dirs.push([Math.sin(r)*Math.cos(u), Math.sin(u), Math.cos(r)*Math.cos(u)]); }
function eye(P, idx, kind) { let worst = [0]; for (const D of dirs) {
  let U = cr(Math.abs(D[1]) > 0.9 ? [1,0,0] : [0,1,0], D); const l = Math.hypot(...U); U = U.map((x) => x/l); const V = cr(D, U), n = P.length/3, u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n);
  let u0=1e9,v0=1e9,u1=-1e9,v1=-1e9; for (let t = 0; t < idx.length; t++) { if (!kind[(t/3)|0]) continue; const i = idx[t], p = [P[i*3],P[i*3+1],P[i*3+2]]; const a = dot(p,U)/PX, c = dot(p,V)/PX; u0=Math.min(u0,a);u1=Math.max(u1,a);v0=Math.min(v0,c);v1=Math.max(v1,c); }
  for (let i = 0; i < n; i++) { const p = [P[i*3],P[i*3+1],P[i*3+2]]; u[i]=dot(p,U)/PX-u0; v[i]=dot(p,V)/PX-v0; w[i]=dot(p,D); }
  const W=Math.ceil(u1-u0)+2,H=Math.ceil(v1-v0)+2,Z=new Float32Array(W*H).fill(-1e9),S=new Float32Array(W*H).fill(-1e9),F=new Uint8Array(W*H);
  for (let t = 0; t < idx.length; t += 3) { const a=idx[t],c=idx[t+1],e=idx[t+2],area=(u[c]-u[a])*(v[e]-v[a])-(v[c]-v[a])*(u[e]-u[a]); if (Math.abs(area)<1e-6) continue; const k3=kind[t/3];
    for (let y=Math.max(0,Math.ceil(Math.min(v[a],v[c],v[e])));y<=Math.min(H-1,Math.max(v[a],v[c],v[e]));y++) for (let x=Math.max(0,Math.ceil(Math.min(u[a],u[c],u[e])));x<=Math.min(W-1,Math.max(u[a],u[c],u[e]));x++) {
      const s=((x-u[a])*(v[e]-v[a])-(y-v[a])*(u[e]-u[a]))/area,r=((u[c]-u[a])*(y-v[a])-(v[c]-v[a])*(x-u[a]))/area; if (s<0||r<0||s+r>1) continue; const d=w[a]+s*(w[c]-w[a])+r*(w[e]-w[a]),k=y*W+x; if (k3===2&&area>0&&d>S[k]) S[k]=d; if (d>Z[k]) {Z[k]=d;F[k]=area>0&&k3===1?1:0;} } }
  let c=0; for (let k=0;k<F.length;k++) if (F[k]&&Z[k]-S[k]<4*CM) c++; const cm2=c*(PX/CM)**2; if (cm2>worst[0]) worst=[cm2,D.map((x)=>+x.toFixed(1)).join()]; } return worst; }
for (const set of (process.argv[2] ?? 'skirt').split(',')) { b.wear(set.split('+')); const d = b.worn, G = d.drape, outer = new Set([...G.grid.flat(), ...G.rim]), kind = [], T = [], L = [];
  for (let t = 0; t < d.idx.length; t += 3) { const v = [...d.idx.slice(t, t+3)], th = (x) => /thigh|pelvis/.test(b.names[d.main[x]]); const k = v.every((x) => outer.has(x)) ? 2 : !d.parts[t/3] && v.filter(th).length > 1 && v.every((x) => d.pos[x*3+1] < b.data.head.pelvis.y - 5*CM) ? 1 : 0; kind.push(k); if (k === 2) T.push(v); if (k === 1) L.push(v); }
  const K = []; for (let i = 0; i < 10; i++) for (let j = 0; i + j < 10; j++) { K.push([(i+1/3)/10,(j+1/3)/10]); if (i + j < 9) K.push([(i+2/3)/10,(j+2/3)/10]); }
  const out = []; let sR = 0, sE = 0, nP = 0;
  for (const p of [{ id: 'standing', pose: lib.stand }, ...lib.list]) { b.set(p.pose); const P = b.skin(d), at = (v) => [P[v*3],P[v*3+1],P[v*3+2]], J = {}; for (const s of 'lr') J[s] = [b.at('thigh_'+s), b.at('calf_'+s)].map((v) => [v.x,v.y,v.z]); const Q = T.map((f) => { const [a,e,g] = f.map(at), u = sub(e,a), w = sub(g,a); return [a,u,w,cr(u,w)]; }); let area = 0, most = 0;
    for (const v of L) { const [q0,q1,q2] = v.map(at), e1 = sub(q1,q0), e2 = sub(q2,q0), A2 = Math.hypot(...cr(e1,e2))/2/CM/CM/K.length, [A,B] = J[d.pos[v[0]*3]+d.pos[v[1]*3]+d.pos[v[2]*3] > 0 ? 'l' : 'r'], ab = sub(B,A);
      for (const [x1,x2] of K) { const q = [0,1,2].map((c) => q0[c]+x1*e1[c]+x2*e2[c]), t = Math.min(1,dot(sub(q,A),ab)/dot(ab,ab)); if (t < 0.05) continue; const m = A.map((x,i) => x+ab[i]*t), r = sub(q,m), len = Math.hypot(...r); let hit = 0;
        for (const [a,u,w,N] of Q) { const rn = dot(r,N); if (rn <= 1e-9) continue; const s = sub(m,a), h = -dot(s,N)/rn; if (h < 0.3 || h > 1) continue; const c = cr(r,s), x = dot(w,c)/rn, y = -dot(u,c)/rn; if (x >= 0 && y >= 0 && x+y <= 1) hit = Math.max(hit,(1-h)*len/CM); }
        if (hit > 0.05) { area += A2; most = Math.max(most,hit); } } }
    const [e, from] = eye(P, d.idx, kind); if (area > 0.2 || e > 0.2) { out.push([area+e, `${p.id} ray ${area.toFixed(1)} (${most.toFixed(1)}cm) eye ${e.toFixed(1)}${e > 0.2 ? ' from ' + from : ''}`]); nP++; } sR += area; sE += e; }
  console.log(`${LOOK} ${set}: ${nP} poses, ray ${sR.toFixed(0)} cm2, eye ${sE.toFixed(0)} cm2` + (quiet ? '' : '\n   ' + out.sort((x, y) => y[0]-x[0]).map((x) => x[1]).join('\n   '))); }
