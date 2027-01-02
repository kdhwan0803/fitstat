/* FITSTAT home first screen, part 2: the shaker in WebGL. Its own file, loaded by part 1 (window.fitstatHero) only when the hero is shown.
   Transparent cup, black lid, lime loop, FITSTAT logo, liquid in the colour of the theme with a surface that tilts, sloshes and settles.
   Drag or arrow keys turn it; on touch only sideways, so the page still scrolls up and down. Draws only while the first screen is in view
   and the tab is open. No WebGL, a lost context or slow frames: it steps back to the drawn shaker. Sends and stores nothing. */
(() => { 'use strict';
const H = window.fitstatHero; if (!H || H.S || !H.cv) return;
const hero = H.hero, cv = H.cv, tip = H.tip;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const c0 = H.theme(), col = { liq: hex(c0.liq), foam: hex(c0.foam), logo: hex(c0.logo) }, tgt = { liq: col.liq.slice(), foam: col.foam.slice(), logo: col.logo.slice() };

/* ---------- shaker state and physics ---------- */
const S = H.S = { yaw: -.35, pitch: 0, yawV: 0, pitchV: 0, w: [0, 0], wv: [0, 0], foam: .3, en: 0, drag: false, mode: 'still', frames: 0, fps: 0, t: 0, dpr: 1, reason: '' };
const ROLL = .2, KS = 46, KD = 3.4;
function step(dt) { const py = S.yawV, pp = S.pitchV;
 if (!S.drag) { S.yaw += S.yawV * dt; S.pitch += S.pitchV * dt; const fr = Math.exp(-2.1 * dt); S.yawV *= fr; S.pitchV += (-14 * S.pitch - 5 * S.pitchV) * dt;
  if (!H.calm && performance.now() - H.touch > 2500) S.yawV += (.28 - S.yawV) * Math.min(1, dt * 1.5); }
 S.pitch = Math.max(-1, Math.min(1, S.pitch));
 const ay = (S.yawV - py), ap = (S.pitchV - pp);
 S.wv[0] += ay * .55 + S.yawV * dt * .22; S.wv[1] += ap * .8 + S.pitchV * dt * .9;
 for (let k = 0; k < 2; k++) { S.wv[k] += (-KS * S.w[k] - KD * S.wv[k]) * dt; S.w[k] += S.wv[k] * dt; S.w[k] = Math.max(-.5, Math.min(.5, S.w[k])); }
 S.en = Math.min(1, Math.hypot(S.w[0], S.w[1]) * 2.2 + Math.hypot(S.wv[0], S.wv[1]) * .12);
 S.foam = Math.min(1, S.foam + S.en * dt * 1.6); S.foam = .3 + (S.foam - .3) * Math.exp(-.45 * dt);
 for (const k of ['liq', 'foam', 'logo']) for (let j = 0; j < 3; j++) col[k][j] += (tgt[k][j] - col[k][j]) * Math.min(1, dt * 3.2); }

/* ---------- pointer: drag turns the shaker (touch: sideways only, so the page still scrolls up and down) ---------- */
let px = 0, py0 = 0, pt = 0, pid = null;
cv.addEventListener('pointerdown', e => { if (S.mode !== 'webgl') return; pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (_) {} S.drag = H.drag = true; cv.classList.add('drag'); px = e.clientX; py0 = e.clientY; pt = performance.now(); S.yawV = 0; S.pitchV = 0; H.touch = pt; if (tip) tip.hidden = true; wake(); });
cv.addEventListener('pointermove', e => { if (!S.drag || e.pointerId !== pid) return; const now = performance.now(), dt = Math.max(.008, (now - pt) / 1000), dx = (e.clientX - px) * .011, dy = e.pointerType === 'touch' ? 0 : (e.clientY - py0) * .008;
 S.yaw += dx; S.pitch = Math.max(-1, Math.min(1, S.pitch + dy)); const vy = dx / dt, vp = dy / dt; S.wv[0] += (vy - S.yawV) * .05; S.wv[1] += (vp - S.pitchV) * .09; S.yawV = S.yawV * .5 + vy * .5; S.pitchV = S.pitchV * .5 + vp * .5; px = e.clientX; py0 = e.clientY; pt = now; H.touch = now; });
const up = () => { if (!S.drag) return; S.drag = H.drag = false; cv.classList.remove('drag'); if (performance.now() - pt > 120) { S.yawV = 0; S.pitchV = 0; } S.yawV = Math.max(-14, Math.min(14, S.yawV)); S.pitchV = Math.max(-6, Math.min(6, S.pitchV)); H.touch = performance.now(); H.plan(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
cv.addEventListener('keydown', e => { const k = e.key; if (e.altKey || e.ctrlKey || e.metaKey || S.mode !== 'webgl') return;
 if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); S.yawV += k === 'ArrowLeft' ? -3 : 3; H.touch = performance.now(); wake(); }
 else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); S.pitchV += k === 'ArrowUp' ? -2.2 : 2.2; H.touch = performance.now(); wake(); } });

/* ---------- WebGL ---------- */
let gl = null, raf = 0, last = 0, P = {}, G = {}, slow = 0, tex = null;
const M = { persp(f, a, zn, zf) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / a; o[5] = t; o[10] = (zf + zn) / (zn - zf); o[11] = -1; o[14] = 2 * zf * zn / (zn - zf); return o; },
 mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
 rx(t) { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
 ry(t) { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
 rz(t) { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
 tr(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); } };
/* surface of revolution: profile [[r,y],...] from the bottom centre outwards and up; returns interleaved pos(3) normal(3) uv(2) */
function lathe(pr, seg, ox, oy) { ox = ox || 0; oy = oy || 0; const v = [], ix = [], m = pr.length, y0 = pr[0][1], y1 = pr[m - 1][1];
 for (let i = 0; i < m; i++) { const a = pr[Math.max(0, i - 1)], b = pr[Math.min(m - 1, i + 1)]; let tr = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tr, ty) || 1; const nr = ty / l, ny = -tr / l;
  for (let j = 0; j <= seg; j++) { const an = j / seg * 6.283185307, c = Math.cos(an), s = Math.sin(an); v.push(pr[i][0] * c + ox, pr[i][1] + oy, pr[i][0] * s, nr * c, ny, nr * s, j / seg, (pr[i][1] - y0) / ((y1 - y0) || 1)); } }
 for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1, c = a + 1, d = b + 1; ix.push(a, b, c, c, b, d); } return { v, ix }; }
/* ring standing in the x-y plane */
function torus(R, r, sa, sb, cx, cy, cz) { const v = [], ix = []; for (let i = 0; i <= sa; i++) { const a = i / sa * 6.283185307, ca = Math.cos(a), sn = Math.sin(a); for (let j = 0; j <= sb; j++) { const b = j / sb * 6.283185307, cb = Math.cos(b), sbn = Math.sin(b);
   v.push(cx + (R + r * cb) * ca, cy + (R + r * cb) * sn, cz + r * sbn, cb * ca, cb * sn, sbn, 0, 0); } }
 for (let i = 0; i < sa; i++) for (let j = 0; j < sb; j++) { const a = i * (sb + 1) + j, b = a + sb + 1, c = a + 1, d = b + 1; ix.push(a, b, c, c, b, d); } return { v, ix }; }
function merge(list) { const v = [], ix = []; for (const g of list) { const off = v.length / 8; for (const x of g.v) v.push(x); for (const x of g.ix) ix.push(x + off); } return { v, ix }; }
const CUP = [[0, -1.05], [.3, -1.05], [.37, -1.04], [.405, -1.0], [.415, -.94], [.43, -.6], [.45, -.2], [.47, .2], [.49, .55], [.495, .62]];
const LIQ = [[0, -1.02], [.29, -1.02], [.355, -1.01], [.385, -.975], [.395, -.93], [.41, -.6], [.43, -.2], [.45, .2], [.47, .55], [.473, .6]];
const FILL = .16;
function build() { const mk = g => { const o = { n: g.ix.length, vb: gl.createBuffer(), ib: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.ix), gl.STATIC_DRAW); return o; };
 G.cup = mk(lathe(CUP, 56)); G.liq = mk(lathe(LIQ, 56));
 G.lid = mk(merge([lathe([[.5, .56], [.535, .565], [.545, .6], [.545, .64], [.535, .645], [.535, .68], [.545, .685], [.545, .73], [.535, .735], [.535, .78], [.52, .83], [.47, .87], [.36, .895], [.2, .905], [0, .905]], 56),
  lathe([[.135, .86], [.135, .99], [.12, 1.0], [.135, 1.01], [.14, 1.06], [.12, 1.1], [.07, 1.12], [0, 1.125]], 28, .27, 0),
  lathe([[.05, .86], [.05, .93], [.03, .95], [0, .95]], 16, -.3, 0)]));
 G.loop = mk(torus(.19, .038, 40, 12, -.36, 1.08, 0)); }
const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec2 aT;uniform mat4 uMVP;uniform mat4 uM;uniform mat3 uN;varying vec3 vW;varying vec3 vN;varying vec3 vL;varying vec2 vT;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=uN*aN;vL=aP;vT=aT;gl_Position=uMVP*vec4(aP,1.);}';
const FH = 'precision mediump float;varying vec3 vW;varying vec3 vN;varying vec3 vL;varying vec2 vT;uniform vec3 uEye;const vec3 L1=vec3(.45,.74,.5);const vec3 L2=vec3(-.7,.3,.65);';
const FS_SOLID = FH + 'uniform vec3 uCol;uniform float uShine;uniform float uGloss;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(uEye-vW);float d=max(dot(n,L1),0.)*.8+max(dot(n,L2),0.)*.3;float s=pow(max(dot(n,normalize(L1+v)),0.),uShine)+.5*pow(max(dot(n,normalize(L2+v)),0.),uShine);float f=pow(1.-max(dot(n,v),0.),3.);vec3 c=uCol*(.22+.78*d)+vec3(s)*uGloss+vec3(.5,.6,.55)*f*.28;gl_FragColor=vec4(c,1.);}';
const FS_LIQ = FH + 'uniform vec3 uC;uniform vec3 uPn;uniform vec3 uLiq;uniform vec3 uFoam;uniform float uT;uniform float uEn;uniform float uFoamAmt;'
 + 'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'
 + 'float cells(vec2 p){vec2 i=floor(p);vec2 f=fract(p);float d=1.;for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(hash(i+g),hash(i+g+vec2(17.3,5.1)));d=min(d,length(g+o-f));}}return d;}'
 + 'void main(){float wave=(sin(vW.x*8.+uT*6.)*.014+sin(vW.z*6.5-uT*4.7)*.012+sin((vW.x+vW.z)*13.+uT*9.)*.006)*uEn;float h=dot(uPn,vW-uC)-wave;if(h>0.)discard;vec3 v=normalize(uEye-vW);vec3 c;'
 + 'if(gl_FrontFacing){vec3 n=normalize(vN);float d=max(dot(n,L1),0.)*.75+max(dot(n,L2),0.)*.35;float f=pow(1.-max(dot(n,v),0.),2.);c=uLiq*(.5+.62*d)+uLiq*f*.3;'
 + 'float band=.035+.11*uFoamAmt;float t=smoothstep(-band,-.004,h);float a=atan(vL.z,vL.x);float b=cells(vec2(a*7.,h*34.+uT*.15));float bub=smoothstep(.42,.12,b);c=mix(c,uFoam*(.55+.45*d),t*(.55+.45*bub));c+=pow(max(dot(n,normalize(L1+v)),0.),40.)*.18;}'
 + 'else{vec3 dir=-v;float den=dot(uPn,dir);vec3 p=vW;if(abs(den)>.001){p=uEye+dir*(dot(uPn,uC-uEye)/den);}vec2 q=p.xz*9.;float b=cells(q+vec2(uT*.12,0.));float b2=cells(q*2.3-vec2(0.,uT*.1));float bub=smoothstep(.5,.15,b)*.7+smoothstep(.4,.1,b2)*.5;float rim=smoothstep(.25,.47,length(p.xz-uC.xz));'
 + 'float fo=clamp(uFoamAmt*1.15+rim*.5,0.,1.);float d=max(dot(uPn,L1),0.);vec3 base=uLiq*(.72+.4*d);c=mix(base,uFoam*(.8+.25*d),clamp(fo*(.45+.75*bub),0.,1.));c+=vec3(1.)*smoothstep(.11,.05,b)*.22*fo;}'
 + 'gl_FragColor=vec4(c,1.);}';
const FS_GLASS = FH + 'uniform sampler2D uLogo;uniform vec3 uLogoCol;uniform float uFront;void main(){vec3 n=normalize(vN);if(uFront<.5)n=-n;vec3 v=normalize(uEye-vW);float nv=max(dot(n,v),0.);float f=pow(1.-nv,2.2);'
 + 'float s=pow(max(dot(n,normalize(L1+v)),0.),70.)+.7*pow(max(dot(n,normalize(L2+v)),0.),45.);float streak=smoothstep(.55,.9,dot(n,normalize(vec3(.62,.1,.78))))*.16+smoothstep(.75,.95,dot(n,normalize(vec3(-.8,.05,.6))))*.1;'
 + 'vec3 c=vec3(.86,.93,.9)*(.35+.65*f)+vec3(s+streak);float a=(uFront>.5?.075:.12)+.55*f+s+streak;'
 + 'float lu=.5-(vT.x-.25)/.3;float lv=(vT.y-.37)/.16;if(lu>0.&&lu<1.&&lv>0.&&lv<1.){float la=texture2D(uLogo,vec2(lu,lv)).a*(uFront>.5?1.:.35);c=mix(c,uLogoCol*(.75+.25*nv)+vec3(s)*.3,la);a=max(a,la*.96);}'
 + 'gl_FragColor=vec4(c,clamp(a,0.,1.));}';
function prog(fs) { const mk = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
 const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aN'); gl.bindAttribLocation(p, 2, 'aT'); gl.linkProgram(p);
 if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); const u = {}; const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); } return { p, u }; }
function logoTex() { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.clearRect(0, 0, 1024, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 900 208px Arial, Helvetica, sans-serif';
 x.save(); x.translate(512, 138); x.transform(1, 0, -.08, 1, 0, 0); let w = x.measureText('FITSTAT').width; const k = Math.min(1, 960 / w); x.scale(k, 1); x.fillText('FITSTAT', 0, 0); x.restore();
 const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
function size() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, S.dprCap || 2), w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } S.dpr = d; return r; }
function draw() { const r = size(); if (r.width < 4 || r.height < 4) return; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
 const asp = cv.width / cv.height, fov = .5, dist = Math.max(5.05, 4.1 / Math.min(1, asp * 1.05)), eye = [0, .1, dist];
 const bob = H.calm ? 0 : Math.sin(S.t * .9) * .025;
 const Mm = M.mul(M.tr(0, bob - .02, 0), M.mul(M.rx(S.pitch), M.mul(M.rz(ROLL), M.ry(S.yaw))));
 const MVP = M.mul(M.persp(fov, asp, .5, 30), M.mul(M.tr(-eye[0], -eye[1], -eye[2]), Mm));
 const N3 = new Float32Array([Mm[0], Mm[1], Mm[2], Mm[4], Mm[5], Mm[6], Mm[8], Mm[9], Mm[10]]);
 const C = [Mm[4] * FILL + Mm[12], Mm[5] * FILL + Mm[13], Mm[6] * FILL + Mm[14]]; let pn = [S.w[0], 1, S.w[1]]; const pl = Math.hypot(pn[0], pn[1], pn[2]); pn = pn.map(x => x / pl);
 const use = (pg, g) => { gl.useProgram(pg.p); gl.uniformMatrix4fv(pg.u.uMVP, false, MVP); gl.uniformMatrix4fv(pg.u.uM, false, Mm); gl.uniformMatrix3fv(pg.u.uN, false, N3); gl.uniform3fv(pg.u.uEye, eye);
  gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24); };
 const go2 = g => gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
 gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
 use(P.liq, G.liq); gl.uniform3fv(P.liq.u.uC, C); gl.uniform3fv(P.liq.u.uPn, pn); gl.uniform3fv(P.liq.u.uLiq, col.liq); gl.uniform3fv(P.liq.u.uFoam, col.foam); gl.uniform1f(P.liq.u.uT, S.t % 1000); gl.uniform1f(P.liq.u.uEn, S.en); gl.uniform1f(P.liq.u.uFoamAmt, S.foam); go2(G.liq);
 use(P.solid, G.lid); gl.uniform3f(P.solid.u.uCol, .05, .052, .055); gl.uniform1f(P.solid.u.uShine, 38); gl.uniform1f(P.solid.u.uGloss, .55); go2(G.lid);
 use(P.solid, G.loop); gl.uniform3f(P.solid.u.uCol, .72, .95, .3); gl.uniform1f(P.solid.u.uShine, 24); gl.uniform1f(P.solid.u.uGloss, .35); go2(G.loop);
 gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.CULL_FACE);
 use(P.glass, G.cup); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.glass.u.uLogo, 0); gl.uniform3fv(P.glass.u.uLogoCol, col.logo);
 gl.cullFace(gl.FRONT); gl.uniform1f(P.glass.u.uFront, 0); go2(G.cup); gl.cullFace(gl.BACK); gl.uniform1f(P.glass.u.uFront, 1); go2(G.cup); gl.depthMask(true); }
function frame(now) { raf = 0; if (S.mode !== 'webgl') return; const dt = Math.min(.05, last ? (now - last) / 1000 : .016);
 if (last) { const ft = now - last; S.fps = S.fps ? S.fps * .93 + (1000 / ft) * .07 : 1000 / ft; if (S.frames > 45 && ft < 400) { slow = ft > 45 ? slow + 1 : Math.max(0, slow - .25); if (slow > 70) { if ((S.dprCap || 2) > 1) { S.dprCap = 1; slow = 0; } else return fallback('slow frames'); } } }
 last = now; S.t += dt; step(dt); draw(); S.frames++; if (S.frames === 2) { hero.classList.add('fsh-gl-on'); if (tip && H.touch < 0) tip.hidden = false; }
 const idle = H.calm && !S.drag && Math.abs(S.yawV) < .01 && Math.abs(S.pitchV) < .01 && Math.abs(S.pitch) < .005 && S.en < .004; if (!idle) wake(); }
function wake() { if (S.mode !== 'webgl') return; if (!H.seen || document.hidden) { last = 0; return; } if (!raf) raf = requestAnimationFrame(frame); }
function fallback(why) { S.mode = H.mode = 'still'; S.reason = why || ''; S.drag = H.drag = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } hero.classList.remove('fsh-gl-on'); cv.hidden = true; cv.removeAttribute('tabindex'); if (tip) tip.hidden = true; }
function start() { if (H.calm) return fallback('reduce motion');
 try { gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }) || cv.getContext('experimental-webgl', { alpha: true, antialias: true, premultipliedAlpha: false }); if (!gl) return fallback('no WebGL');
  P.solid = prog(FS_SOLID); P.liq = prog(FS_LIQ); P.glass = prog(FS_GLASS); build(); tex = logoTex(); } catch (e) { gl = null; return fallback('WebGL setup failed: ' + e.message); }
 cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback('WebGL context lost'); });
 cv.hidden = false; cv.tabIndex = 0;
 S.mode = H.mode = 'webgl'; S.wv[0] = 1.1; wake(); }
/* a theme was switched to (by: '' when it changed by itself): the liquid takes the new colour and gets a push */
H.on = (c, by) => { tgt.liq = hex(c.liq); tgt.foam = hex(c.foam); tgt.logo = hex(c.logo); if (!H.calm) { S.wv[0] += 1.5 * (by ? 1 : .6); S.yawV += 2.2; S.foam = Math.min(1, S.foam + .35); } wake(); };
H.wake = wake; H.stop = fallback;
addEventListener('resize', () => { if (S.mode === 'webgl' && !raf) { last = 0; wake(); } });
start();
})();
