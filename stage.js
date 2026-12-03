/* The picture. One canvas shows one moment of the film; the other look runs in step behind it, so switching never stops the movement.
   Stage.play(name)  -> promise, resolves on the last frame      Stage.still(name) -> show a resting picture
   Stage.burn(look)  -> liquid switch to the other look: a bud at the button from the first frame, then a 1.4 s reveal
   Stage.flash(p)    -> white (day) or black (night)              Stage.nudge(name) -> buffer this shot first, keep the rest warm */
window.Stage = (() => {
  'use strict';
  const cvs = document.getElementById('stage'), root = document.documentElement;
  const BASE = 'media/film/';
  const coarse = matchMedia('(pointer:coarse)').matches, saver = navigator.connection && navigator.connection.saveData;
  const small = saver || (coarse && Math.min(screen.width, screen.height) < 820) || innerWidth * (devicePixelRatio || 1) < 1100;
  const SIZE = small ? '720' : '1080';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
  const BACK = false;             // only the visible look decodes (two 1080p60 decodes made laptops stutter); the other look joins for the switch
  const MAX_POOL = small ? 7 : 8; // shots kept: the gallery holds all five door films, exit, reveal and the current shot
  const LEAD = .25;               // s: mid-move the other look is parked this far ahead, then released as the front reaches it
  const BUD = 250, BUD_R = small ? .07 : .06;   // the bud at the switch button grows over 250 ms to this radius (screen heights)
  const GATE = 900;               // ms: the reveal waits for the other look to stand on this moment, never longer than this
  const LIQUID = 1400;            // ms: the reveal itself, once it starts (reduced motion: a 320 ms crossfade)
  const looks = ['day', 'night'], other = l => (l === 'day' ? 'night' : 'day');
  const url = (name, look) => `${BASE}${name}-${look}-${SIZE}.mp4`;
  let look = root.dataset.look === 'night' ? 'night' : 'day';

  /* ---------- clips: a small pool, two looks per shot ---------- */
  const pool = new Map();                       // name -> {day:video, night:video, used}
  let tick = 0;
  function make(name, l, eager, later) {
    const v = document.createElement('video');
    v.muted = v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.disablePictureInPicture = true;
    v.preload = eager ? 'auto' : 'metadata'; v._url = url(name, l); v._look = l; v._dirty = true;
    for (const e of ['seeked', 'loadeddata']) v.addEventListener(e, () => { v._dirty = true; v._keep = false; wake(); });
    if (RVFC) { const f = () => { v._dirty = true; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); }
    if (later) { loadQ.push(v); loadSoon(0); } else feed(v);   // (after this task, so the whole batch is queued and sorted first)
    return v;
  }
  /* Films that are only being kept warm start loading one at a time. Each new <video> brings up a hardware decoder for its first picture,
     and fourteen at once (every door in both looks, on arriving in the gallery) stalled the GPU process, and with it the whole page, for
     0.4-0.7 s, and one or two starting during a film made it stutter for 50-180 ms (measured on an integrated-graphics laptop). The film
     being played, hovered or switched loads at once (feed); the queue waits while a film plays or the look switches, and takes the
     current look first. */
  const loadQ = []; let loading = null, loadTm = 0;
  function feed(v) {             // start loading this film now
    if (v._fed) return; v._fed = true;
    const i = loadQ.indexOf(v); if (i >= 0) loadQ.splice(i, 1);
    v.src = v._url;
  }
  function loadSoon(ms) { if (!loadTm) loadTm = setTimeout(() => { loadTm = 0; loadNext(); }, ms); }
  function loadNext() {
    if (loading || !loadQ.length) return;
    if (burnState || (now.kind === 'video' && !now.frozen && !paused)) { loadSoon(250); return; }
    let i = loadQ.findIndex(v => v._look === look); if (i < 0) i = 0;
    const v = loadQ.splice(i, 1)[0]; loading = v; feed(v);
    let t = 0; const next = () => { if (loading !== v) return; loading = null; clearTimeout(t); loadSoon(100); };
    v.addEventListener('loadeddata', next, { once: true }); v.addEventListener('error', next, { once: true }); t = setTimeout(next, 500);
  }
  function clip(name, eager = true, later = false) {   // later: only keeping it warm, so it may wait its turn to load
    let c = pool.get(name);
    const want = l => BACK || l === look || !!burnState;   // while the look switches, every warm shot loads in both looks
    if (!c) { c = {}; for (const l of looks) c[l] = make(name, l, eager && want(l), later); pool.set(name, c); }
    else for (const l of looks) if (c[l].error) { const o = c[l]; o.removeAttribute('src'); try { o.load(); } catch (e) {} c[l] = make(name, l, eager && want(l), later); }   // a failed load (network, a file replaced mid-read) never recovers: start a fresh one
    if (!later) for (const l of looks) feed(c[l]);
    if (eager) { for (const l of looks) if (want(l) && c[l].preload !== 'auto') c[l].preload = 'auto'; }   // buffering carries on from the attribute; load() would drop the buffer
    c.used = ++tick; trim(); return c;
  }
  function trim() {
    const keep = new Set([now.name, ...warm]);
    const old = [...pool].filter(([n]) => !keep.has(n)).sort((a, b) => a[1].used - b[1].used);
    while (pool.size > MAX_POOL && old.length) {
      const [n, c] = old.shift();
      for (const l of looks) { const v = c[l]; if (v._fed) { v.pause(); v.removeAttribute('src'); v.load(); } else { const i = loadQ.indexOf(v); if (i >= 0) loadQ.splice(i, 1); } }
      pool.delete(n);
    }
  }
  let warm = [];
  function prepare(...names) { warm = names; for (const n of names) clip(n, true, true); }
  /* hover, touch or focus on what starts this shot: buffer it first (the rest stay warm), and wake it. A paused film left idle is put to
     sleep by the browser and then takes 140-320 ms to start (measured in the gallery after 20 s); a seek, even to where it stands, wakes it
     and the click then starts it in 6-15 ms. A film on screen keeps its picture through that seek. */
  function nudge(name) {
    warm = [name, ...warm.filter(n => n !== name)]; const c = clip(name), shown = now.kind === 'video' && now.name === name;
    if (shown && !now.frozen) return;
    for (const l of looks) if (l === look || (burnState && !shown)) rouse(c[l], shown);
  }
  function rouse(v, keep) {      // wake a paused film with a seek: to its start, or (keep) where it stands, holding its picture meanwhile
    if (!v.paused || v.seeking || v.readyState < 1) return;
    v._keep = !!keep; try { v.currentTime = keep ? v.currentTime : 0; } catch (e) { v._keep = false; }
  }
  /* after a look switch the next shots wake in the new look one at a time, 150 ms apart, and only while no film moves (a film on screen
     finishes first), so their decoders never start together with the liquid or with a playing film */
  let wakeId = 0;
  function wakeNext() {
    const id = ++wakeId, done = new Set();
    const step = () => {
      if (id !== wakeId || burnState) return;
      if (now.kind === 'video' && !now.frozen && !paused) { setTimeout(step, 300); return; }
      const n = warm.find(x => x !== now.name && !done.has(x)); if (!n) return;
      done.add(n); const c = pool.get(n); if (c) rouse(c[look]);
      setTimeout(step, 150);
    };
    setTimeout(step, 150);
  }

  /* ---------- stills ---------- */
  /* Uploading an <img> to WebGL decodes the 1080p picture again on the main thread, every time: 60-90 ms on an integrated-graphics
     laptop (measured), which stalled the first frames of the liquid switch at rest. So each still also gets an ImageBitmap, decoded off
     the main thread from the file (one at a time, when the page is idle and no film plays), and the upload uses it: 10-25 ms, the same pixels.
     bm: -1 until a one-time check shows a flipped bitmap lands in the texture exactly as the <img> does, then 1 (0: <img> only).
     Only the most recently wanted stills keep a bitmap (about 8 MB each); the rest upload from the <img> as before. */
  const imgs = new Map(), BMO = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'default' }, BMCAP = small ? 4 : 6;
  let bm = -1, bmTick = 0, bmBusy = false; const bmQ = [], bms = new Set();
  function image(name, l) {
    const k = name + '-' + l; let im = imgs.get(k);
    if (!im) { im = new Image(); im.decoding = 'async'; im.onload = () => { im._ok = true; wake(); bitmap(im); }; im.src = `${BASE}${k}.webp`; imgs.set(k, im); }
    im._used = ++bmTick; if (im._ok) bitmap(im);
    return im;
  }
  function bitmap(im) {           // queue this still for a bitmap (no-op when it has one, is queued, or bitmaps are off)
    if (bm <= 0 || im._bm || im._bmq || im._bmNo) return;
    im._bmq = true; bmQ.push(im); bmNext();
  }
  function bmNext() {
    if (bmBusy || !bmQ.length || bm <= 0) return;
    bmBusy = true;
    const go = () => {
      if (now.kind === 'video' && !now.frozen && !paused) { setTimeout(go, 300); return; }   // never while a film plays (stills are wanted at rest)
      bmQ.sort((a, b) => b._used - a._used); const im = bmQ.shift();
      let lo = Infinity; for (const x of bms) lo = Math.min(lo, x._used);
      if (bms.size >= BMCAP && im._used < lo) { im._bmq = false; bmBusy = false; return bmNext(); }   // older than every kept bitmap: it would be dropped at once
      const end = (b, net) => {
        im._bmq = false; bmBusy = false;
        if (b) { if (im._bm) b.close(); else { im._bm = b; bms.add(im); bmTrim(); } }
        else if (net) bm = 0; else im._bmNo = true;   // the file could not be fetched (a page that may not fetch): stills stay on the <img> path
        bmNext();
      };
      fetch(im.src).then(r => (r.ok ? r.blob() : Promise.reject(0)), () => Promise.reject(1)).then(x => createImageBitmap(x, BMO)).then(b => end(b), e => end(null, e === 1));
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 50);
  }
  function bmTrim() {
    while (bms.size > BMCAP) { let o = null; for (const x of bms) if (!o || x._used < o._used) o = x; bms.delete(o); const b = o._bm; o._bm = null; b.close(); }
  }

  /* ---------- what is on screen ---------- */
  const now = { name: null, kind: 'none', frozen: true };
  const view = { x: .5, y: .5, z: 1, tx: .5, ty: .5, tz: 1, from: null, t0: 0, dur: 0, out: false };
  let burnState = null, flashP = 0, drift = 0, driftT0 = 0, hold = null;

  /* ---------- WebGL ---------- */
  const gl = cvs.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  const g2 = gl ? null : cvs.getContext('2d');
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;uniform sampler2D A,B,H;uniform float P,Q,T,asp,hm,fl,zm,sp,fd,px,Z,bk,sh;uniform vec2 cov,ctr,O,ta,tb,th,dp;uniform vec3 fa,fb;
const vec3 K=vec3(.008,.009,.013);   // the liquid's own glossy black
// clarity for the Chapter 3 buildings (sh 0..1): a luma-only unsharp mask over a ring of eight taps one source texel out
// (one screen pixel out where the picture is shown smaller than its source), so edges, windows and rails read crisp.
// Tiny differences (grain, sky banding) are left alone and the push is capped, so there are no halos and no colour fringes.
vec3 sm(sampler2D s,vec2 t,vec2 d){vec3 c=texture2D(s,t).rgb;if(sh<=0.)return c;
  vec2 r=max(d,dp)*1.15,q=r*.7071;
  vec3 b=texture2D(s,t+vec2(r.x,0.)).rgb+texture2D(s,t-vec2(r.x,0.)).rgb+texture2D(s,t+vec2(0.,r.y)).rgb+texture2D(s,t-vec2(0.,r.y)).rgb
        +texture2D(s,t+q).rgb+texture2D(s,t-q).rgb+texture2D(s,t+vec2(q.x,-q.y)).rgb+texture2D(s,t+vec2(-q.x,q.y)).rgb;
  float e=dot(c-b*.125,vec3(.299,.587,.114));e=sign(e)*max(abs(e)-.004,0.);
  return clamp(c+sh*clamp(e*1.6,-.12,.12),0.,1.);}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// value noise with its gradient: (value, d/dx, d/dy)
vec3 nd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),k=a-b-c+h(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*vec2(b-a+k*u.y,c-a+k*u.x));}
// one layer of tendrils: thin lines along the n=.5 contour of noise sampled on p=u*f(D), f=K*D^.3, which squeezes the noise sideways,
// so the lines run outward from the button and fork. b = distance inside the body edge, k = reach past it, w0 = half width at the root.
// returns (signed distance in screen heights, + inside; direction toward the centre line; local half width)
// lines that run across the flow instead of outward fade out, so no loose arcs float ahead of the edge
vec4 vein(vec2 p,float f,float D,vec2 u,vec2 wg,float b,float k,float w0){vec3 g=nd(p);vec2 d=(f/D)*(g.yz-.7*dot(g.yz,u)*u)+(g.y+g.z)*wg;float l=length(d)+1e-4,r=w0*sqrt(1.-clamp(-b/max(k,1e-4),0.,1.))*smoothstep(.75,.35,abs(dot(d,u))/l)-px;
  return vec4(min(r-abs(g.x-.5)/l,k+b),-sign(g.x-.5)*d/l,r);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
vec3 pa(vec2 t){vec3 a=sm(A,t,ta);if(hm>0.)a=mix(a,sm(H,t,th),hm);return mix(a,fa,fl);}
vec3 pb(vec2 t){return mix(mix(K,sm(B,t,tb),bk),fb,fl);}   // until the other look has its first picture, the liquid shows its own black
void main(){
  vec2 uv=(v-.5)*cov/zm+ctr;
  if(P<=0.){gl_FragColor=vec4(pa(uv),1.);return;}
  if(fd>.5){gl_FragColor=vec4(mix(pa(uv),pb(uv),P*P*(3.-2.*P)),1.);return;}
  // liquid: Midnight lives inside it. sp=1 spreads out of the button, sp=0 pulls back into it
  vec2 q=(v-O)*vec2(asp,1.),Lx=normalize(vec2(-.45,.55));
  float D=max(length(q),1e-3),Dm=length(max(O,1.-O)*vec2(asp,1.));vec2 u=q/D;
  float s=sp>.5?1.-pow(1.-P,1.6):1.-pow(P,1.1);      // spread: bursts out, then settles; retract: starts at once, speeds up into the button
  float R=mix(-.13,Dm+.19,s),sd=R-D,sb=sd,rb=.01,tw=0.;vec2 gn=-u;  // sd: distance to the liquid edge in screen heights, + inside; sb: body only; tw: nearest tendril's half width
  // the bud: a bead of the liquid at the button from the first frame after the click, before the reveal clock P runs.
  // spread: the liquid grows out of it. retract: a black drop the liquid drains back into; it goes with the last of the liquid
  float bq=sp>.5?Q:Q*smoothstep(-.13,.25,R),bd=-1.;bool nb=bq>0.&&D<bq+.07;
  if(nb)bd=bq-D+.008*(n(u*1.3+vec2(Z,T*.7))-.5)*smoothstep(0.,.03,bq);
  float g=smoothstep(0.,.25,s)*smoothstep(.03,.2,D)*(1.2-.2*sp);           // tendril length: grows in at the start, none right at the button
  if(sd>-.15-.33*g&&sd<.2){                            // only pixels near the front pay for noise
    vec3 W=nd(q*1.7+vec2(Z,T*.15));float w=W.x,L=.24*g*(.55+.8*w);      // lobes of the body; w also bends the tendrils and sets their reach
    sd+=.26*(w*.65-.325);
    if(sd>-L-.1)sd+=.091*(n(q*4.3+vec2(T*.2,Z))-.5);  // finer lobes (skipped far ahead, where only a faint shadow remains)
    sb=sd;
    if(sd>-L-.015&&sd<.03){                            // tendrils only where they can reach
      float f=12.*pow(D,.3);
      vec2 p=u*f+(w-.5)*.9+vec2(Z*.37,T*.12),wg=1.53*W.yz;
      vec4 t1=vein(p,f,D,u,wg,sd,L,.005);
      vec4 t2=vein(p*2.17+vec2(5.2,1.3),2.17*f,D,u,2.17*wg,sd,.1*g*smoothstep(.06,.004,-t1.x),.0032);   // finer branches off the main tendrils
      vec4 t=t1.x>t2.x?t1:t2;tw=t.w;
      if(t.x>sd){gn=t.yz;rb=max(t.w,1e-4);}
      sd=smax(sd,smax(t1.x,t2.x,.006),.02);            // tendrils grow out of the body with a soft web at the root
    }
  }
  if(nb&&sp>.5){if(bd>sd){gn=-u;rb=.01;}sd=smax(sd,bd,.012);sb=max(sb,bd);}   // spread: the body and the bud are one liquid
  bool drop=nb&&sp<.5;
  if(!drop&&sd>.06){gl_FragColor=vec4(sp>.5?pb(uv):pa(uv),1.);return;}                     // behind the film: Midnight only, one texture read
  if(!drop&&sd<-.08&&tw<=0.){gl_FragColor=vec4(sp>.5?pa(uv):pb(uv),1.);return;}          // well clear of the liquid: Daylight only
  // surface across the front: a rounded bead (0..rb), a flat top, then a slope where the liquid thins into a clear film
  float m=smoothstep(-px,px,sd),x=clamp(sd/rb,0.,1.),k=(sd-.03)/.007;
  vec3 N=vec3(-gn*(1.-x),sqrt(max(1.-(1.-x)*(1.-x),0.))),LK=normalize(vec3(Lx*.6,1.));
  float film=m*(1.-smoothstep(.016,.052,sd));
  float rz=(N.z-.78)/.06,ring=exp(-rz*rz)*(.45+.55*max(-dot(gn,Lx),0.));  // a ring light: one thin highlight along every edge, brighter facing the light
  float key=pow(max(dot(N,LK),0.),60.);
  float inner=exp(-k*k)*(.35+.65*max(dot(gn,Lx),0.))*step(rb,sd)*.22;        // a fainter line where the liquid thins out behind the band
  vec3 spec=vec3(.03,.04,.065)*(1.-N.z)+vec3(.88,.92,1.)*(ring*.6+key*.45+inner);
  vec2 o2=gn*(.016*film*(1.-film))*cov/(zm*vec2(asp,1.));            // slight lensing through the film
  vec3 a=pa(uv+o2*(1.-sp)),b=pb(uv+o2*sp);
  float shw=(1.-m)*(exp(min(sb,0.)/.014)*(.6-.4*dot(u,Lx))*.4+exp(min(sd,0.)/.0025)*smoothstep(.001,.003,tw)*.3);   // soft contact shadow of the body, tight one of the tendrils that exist
  vec3 c=mix(mix(b,a,sp)*(1.-shw),mix(a,b,sp),m);
  vec3 o=mix(c,K,film)+spec*m;
  if(drop){                                            // retract: the drop sits on the picture, lit like the band (a dome, ring light, key glint, contact shadow)
    float mb=smoothstep(-px,px,bd),xb=clamp(bd/max(bq*.6,.002),0.,1.);
    vec3 Nb=vec3(u*(1.-xb),sqrt(max(1.-(1.-xb)*(1.-xb),0.)));
    float zb=(Nb.z-.78)/.06,rg=exp(-zb*zb)*(.45+.55*max(dot(u,Lx),0.)),kb=pow(max(dot(Nb,LK),0.),60.);
    o=mix(o*(1.-(1.-mb)*exp(min(bd,0.)/.012)*(.6-.4*dot(u,Lx))*.4),K+vec3(.03,.04,.065)*(1.-Nb.z)+vec3(.88,.92,1.)*(rg*.6+kb*.45),mb);
  }
  gl_FragColor=vec4(o,1.);
}`;
  let pr, U = {}, tA, tB, tH;
  function tex() {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([190, 200, 210])); t._src = null; t._w = t._h = 1; return t;
  }
  function setup() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['A', 'B', 'H', 'P', 'Q', 'T', 'asp', 'hm', 'fl', 'cov', 'ctr', 'O', 'fa', 'fb', 'zm', 'sp', 'fd', 'px', 'Z', 'bk', 'sh', 'ta', 'tb', 'th', 'dp']) U[k] = gl.getUniformLocation(pr, k);
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.H, 2); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    tA = tex(); tB = tex(); tH = tex();
  }
  function bmCheck() {            // once: does a bitmap made with imageOrientation 'flipY' land in a texture as the <img> path (UNPACK_FLIP_Y_WEBGL) does?
    if (!gl || !window.createImageBitmap || !window.fetch) { bm = 0; return; }
    const c = document.createElement('canvas'); c.width = 1; c.height = 2; const x = c.getContext('2d');
    if (!x) { bm = 0; return; }
    x.fillStyle = '#f00'; x.fillRect(0, 0, 1, 1); x.fillStyle = '#00f'; x.fillRect(0, 1, 1, 1);
    const row0 = s => {           // texture row 0 of this source, uploaded as the stills are (a scratch texture on unit 3 and a scratch framebuffer)
      const t = gl.createTexture(), f = gl.createFramebuffer(), p = new Uint8Array(4);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; if (ok) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteTexture(t); gl.activeTexture(gl.TEXTURE0);
      return ok ? p : null;
    };
    createImageBitmap(c, BMO).then(b => {
      let a = null, d = null; try { if (!gl.isContextLost()) { a = row0(c); d = row0(b); } } catch (e) {} b.close();
      bm = a && d && a[2] > 200 && a[0] < 50 && d[2] > 200 && d[0] < 50 ? 1 : 0;   // both put the bottom row (blue) in texture row 0
      if (bm > 0) for (const im of imgs.values()) if (im._ok) bitmap(im);           // stills that loaded before the check
    }, () => { bm = 0; });
  }
  if (gl) {
    setup(); bmCheck();
    cvs.addEventListener('webglcontextlost', e => e.preventDefault());
    cvs.addEventListener('webglcontextrestored', () => { setup(); wake(); });
  }
  function upload(unit, t, s) {
    if (!s) return false;
    const vid = s instanceof HTMLVideoElement;
    if (t._src === s && !(vid && (s._dirty || (!RVFC && !s.paused)))) return true;
    gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (!vid) s._used = ++bmTick;
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, (!vid && s._bm) || s); } catch (e) { return false; }   // a still: its bitmap when it has one (same pixels, no decode here)
    t._src = s; t._w = (vid ? s.videoWidth : s.naturalWidth) || 1; t._h = (vid ? s.videoHeight : s.naturalHeight) || 1; if (vid) s._dirty = false; return true;
  }
  const front = () => (burnState ? burnState.from : look), back = () => (burnState ? burnState.to : other(look));
  function standIn(l) {           // a still that shows exactly this moment: the start picture, or the resting picture at the end
    const c = pool.get(now.name), f = c && c[front()];
    if (now.frozen && now.over && now.end) return ready(image(now.end, l));
    return now.poster && !now.over && !(f && f.currentTime > .3) ? ready(image(now.poster, l)) : null;
  }
  function source(l) {
    if (now.kind === 'still') return ready(image(now.name, l));
    if (now.kind !== 'video') return null;
    const v = pool.get(now.name)?.[l];
    if (v && v.readyState >= 2 && !v.seeking) return v;
    if (v && v._keep) return null;                            // nudge() woke it where it stands: the picture does not change
    if (hold && !hold.seen && l === front()) return null;   // the held picture is this same moment: keep it, then blend once into the film's own frame
    return standIn(l);                                        // null keeps the last picture up
  }
  function backPic() {            // during a switch: the other look's picture of this very moment, or null (the liquid keeps its last picture, or its black)
    const l = burnState.to;
    if (now.kind !== 'video') return source(l);
    const c = both(now.name), v = c && c[l], a = c && c[burnState.from];
    const rest = now.frozen || paused;
    if (v && (rest || !v.paused) && v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - a.currentTime) < (rest ? 1.5 / 60 : .1)) return v;   // a moving film never shows a frame meet() parked ahead
    return rest ? standIn(l) : null;   // a moving film never borrows its start picture: that moment has passed
  }
  const ready = im => (im._ok ? im : null);

  /* ---------- framing: the film is 16:9; phones and tall windows follow a point of interest ---------- */
  let aim = [.5, .5];
  function framing(t) {
    let x = view.tx, y = view.ty, z = view.tz;
    if (view.from) { const k = Math.min(1, (t - view.t0) / view.dur), e = view.out ? 1 - Math.pow(1 - k, 3) : k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; x = view.from[0] + (view.tx - view.from[0]) * e; y = view.from[1] + (view.ty - view.from[1]) * e; z = view.from[2] + (view.tz - view.from[2]) * e; if (k >= 1) view.from = null; }
    if (drift && !reduce) { const d = Math.min(1, (t - driftT0) / 2600), ease = d * d * (3 - 2 * d); z *= 1 + drift * ease * (.5 - .5 * Math.cos((t - driftT0) / 9000 * Math.PI)); }
    const ca = cvs.width / cvs.height, va = 16 / 9;
    const cov = ca > va ? [1, va / ca] : [ca / va, 1];
    const hx = cov[0] / z / 2, hy = cov[1] / z / 2;
    x = Math.min(1 - hx, Math.max(hx, x)); y = Math.min(1 - hy, Math.max(hy, y));
    return { cov, x, y, z };
  }
  let last = null;
  function toScreen(px, py) {
    // coordinates inside the cinematic frame (the box that holds the canvas, the hotspots and the words), so tap targets sit on the footage
    const f = last || framing(performance.now()), c = cvs.getBoundingClientRect(), b = (cvs.parentElement || document.documentElement).getBoundingClientRect();
    const r = { left: c.left - b.left, top: c.top - b.top, width: c.width, height: c.height };
    return { x: r.left + ((px - f.x) * f.z / f.cov[0] + .5) * r.width, y: r.top + ((py - f.y) * f.z / f.cov[1] + .5) * r.height, w: r.width * f.z / f.cov[0], h: r.height * f.z / f.cov[1] };
  }
  function look_at(x, y, z = 1, ms = 1300, out = false) {   // out: ease-out, so a click moves the camera in its first frame
    const f = framing(performance.now());
    view.from = ms && !reduce ? [f.x, f.y, f.z] : null; view.t0 = performance.now(); view.dur = ms || 1; view.out = !!out; view.tx = x; view.ty = y; view.tz = z; drift = 0; wake();
    return new Promise(r => setTimeout(r, reduce ? 0 : ms));
  }
  function settle(ms = 280) {     // a film starts: let the resting drift go without a jump in zoom
    if (!drift) return; const t = performance.now(), f = framing(t);
    drift = 0; view.from = [f.x, f.y, f.z]; view.t0 = t; view.dur = ms; view.out = false; wake();
  }

  /* ---------- clarity: the Chapter 3 buildings at rest (the towers picture, or a film that ended on it) are drawn crisp ----------
     The shader's unsharp mask eases in over CRISP_MS as the picture comes to rest and out as the next film starts, and the canvas
     renders at up to 2x so the browser does not soften the picture again by scaling the canvas up. Framing, zoom and drift are unchanged. */
  const CRISP = new Set([]), CRISP_MS = 450, crisp = { from: 0, to: 0, t0: 0 };   // off: the Chapter 3 films and stills are graded sharp at the source (no double sharpening, no canvas resize at rest)
  const crispWant = () => ((now.kind === 'still' && CRISP.has(now.name)) || (now.kind === 'video' && now.frozen && now.over && CRISP.has(now.end)) ? 1 : 0);
  function crispAt(t) { const k = reduce ? 1 : Math.max(0, (t - crisp.t0) / CRISP_MS); return k >= 1 ? crisp.to : crisp.from + (crisp.to - crisp.from) * k * k * (3 - 2 * k); }

  /* ---------- draw loop ---------- */
  let raf = 0, bc = null; const onframe = new Set();   // bc: no WebGL, the other look's last picture during a switch
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    const cw = crispWant(); if (cw !== crisp.to) { crisp.from = crispAt(t); crisp.to = cw; crisp.t0 = t; }
    const sh = gl ? crispAt(t) : 0;
    const dpr = Math.min(devicePixelRatio || 1, crisp.to && gl ? 2 : small ? 1.5 : 1.75), W = Math.max(2, Math.round((cvs.clientWidth || innerWidth) * dpr)), H = Math.max(2, Math.round((cvs.clientHeight || innerHeight) * dpr));   // the canvas fills the frame between the bars
    if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; if (gl) gl.viewport(0, 0, W, H); }
    const b = burnState;
    let P = 0, Q = 0, la = look, lb = other(look);
    if (b) { la = b.from; lb = b.to; }
    sync();
    const f = last = framing(t), sa = source(la), sb = b ? backPic() : null;
    if (b) {
      const moving = now.kind === 'video' && !now.frozen && !paused, el = Math.max(1000 / 60, t - b.t0);   // time since the click; the first frame already counts one frame, so the bud shows at once
      if (!b.t1 && ((sb && (!moving || inStep())) || el > GATE)) b.t1 = t;   // the reveal starts once the other look stands on this moment
      P = b.t1 ? Math.min(1, (t - b.t1) / b.ms) : 0;
      if (!reduce) { const k = Math.min(1, el / BUD); Q = Math.max(0, BUD_R * (1 - Math.pow(1 - k, 3)) - .003); }
    }
    let hm = 0;
    if (hold) { hm = 1 - Math.min(1, Math.max(0, (t - hold.t0) / hold.ms)); if (!sa) hm = 1; else if (!hold.seen) { hold.seen = true; hold.t0 = t; hm = 1; } if (hm <= 0) hold = null; }
    if (gl) {
      if (sa) upload(gl.TEXTURE0, tA, sa);
      if (sb && upload(gl.TEXTURE1, tB, sb) && !b.bk) b.bk = t;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tH);
      gl.uniform1f(U.P, b ? Math.max(.0001, P) : 0); gl.uniform1f(U.Q, Q); gl.uniform1f(U.bk, b && b.bk ? Math.min(1, (t - b.bk) / 120) : 0);
      gl.uniform1f(U.T, b ? Math.max(0, t - b.t0) / 1000 : 0); gl.uniform1f(U.asp, W / H); gl.uniform1f(U.hm, hm); gl.uniform1f(U.zm, f.z);
      gl.uniform1f(U.sp, b && b.to === 'night' ? 1 : 0); gl.uniform1f(U.fd, reduce ? 1 : 0); gl.uniform1f(U.px, 1 / H); gl.uniform1f(U.Z, b ? b.z : 0);
      gl.uniform2f(U.cov, f.cov[0], f.cov[1]); gl.uniform2f(U.ctr, f.x, 1 - f.y); gl.uniform2f(U.O, b ? b.o[0] : .9, b ? b.o[1] : .95);
      gl.uniform1f(U.sh, sh); gl.uniform2f(U.dp, f.cov[0] / (f.z * W), f.cov[1] / (f.z * H));   // clarity, and one screen pixel in picture units
      gl.uniform2f(U.ta, 1 / tA._w, 1 / tA._h); gl.uniform2f(U.tb, 1 / tB._w, 1 / tB._h); gl.uniform2f(U.th, 1 / tH._w, 1 / tH._h);
      const fa = la === 'day' ? 1 : 0, fb = lb === 'day' ? 1 : 0; gl.uniform3f(U.fa, fa, fa, fa); gl.uniform3f(U.fb, fb, fb, fb); gl.uniform1f(U.fl, flashP);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (g2) {
      const dw = W * f.z / f.cov[0], dh = H * f.z / f.cov[1], dx = W / 2 - f.x * dw, dy = H / 2 - f.y * dh;
      if (sa) g2.drawImage(sa, dx, dy, dw, dh);
      let pb = null;                // the other look: this moment, or (out of step for a moment) its last picture, as tB keeps it with WebGL
      if (b) {
        if (sb && (!bc || bc._src !== sb || sb instanceof HTMLVideoElement)) {
          const w = sb.videoWidth || sb.naturalWidth || W, h = sb.videoHeight || sb.naturalHeight || H;
          if (!bc) bc = document.createElement('canvas');
          if (bc.width !== w || bc.height !== h) { bc.width = w; bc.height = h; }
          try { bc.getContext('2d').drawImage(sb, 0, 0, w, h); bc._ok = true; bc._src = sb; } catch (e) { bc._ok = false; }
        }
        pb = sb || (bc && bc._ok ? bc : null);
      }
      if (b && reduce) { if (pb) { g2.globalAlpha = ease(P); g2.drawImage(pb, dx, dy, dw, dh); g2.globalAlpha = 1; } }
      else if (b) {                 // no WebGL: a black bud at the button, then a wobbling disc of Midnight with a dark glossy rim, spreading out of the button or pulling back into it
        const toN = b.to === 'night', k = toN ? 1 - Math.pow(1 - P, 1.6) : 1 - Math.pow(P, 1.1), inner = toN ? pb : sa;
        const ox = b.o[0] * W, oy = (1 - b.o[1]) * H, r0 = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) * 1.15 * k, ts = t / 1000;
        if (!toN) { if (pb) g2.drawImage(pb, dx, dy, dw, dh); else if (P > 0) { g2.fillStyle = '#020305'; g2.fillRect(0, 0, W, H); } }   // retract: Daylight round the disc (its black until it has a picture, as with WebGL)
        if (r0 > 1) {
          g2.beginPath();
          for (let i = 0; i <= 96; i++) { const a = i / 96 * 2 * Math.PI, r = r0 * (1 + .06 * Math.sin(a * 5 + ts * 2) + .03 * Math.sin(a * 13 - ts * 3)); if (i) g2.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); else g2.moveTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); }
          g2.closePath(); g2.save(); g2.clip(); if (inner) g2.drawImage(inner, dx, dy, dw, dh); else { g2.fillStyle = '#020305'; g2.fillRect(0, 0, W, H); } g2.restore();
          g2.lineWidth = Math.max(3, H * .014); g2.strokeStyle = 'rgba(4,5,8,.92)'; g2.stroke();
          g2.lineWidth = Math.max(1, H * .0016); g2.strokeStyle = 'rgba(215,228,255,.5)'; g2.stroke();
        }
        const br = Q * H * (toN ? Math.max(0, 1 - k * 4) : Math.min(1, k * 3));   // the bud melts into the spread, or drains with the last of the retract
        if (br > 1) { g2.beginPath(); g2.arc(ox, oy, br, 0, 2 * Math.PI); g2.fillStyle = 'rgba(4,5,8,.96)'; g2.fill(); g2.lineWidth = Math.max(1, H * .0016); g2.strokeStyle = 'rgba(215,228,255,.5)'; g2.stroke(); }
      }
      if (flashP > 0) { g2.globalAlpha = flashP; g2.fillStyle = look === 'day' ? '#fff' : '#000'; g2.fillRect(0, 0, W, H); g2.globalAlpha = 1; }
    }
    if (b) {
      if (!b.mid && P > .45) { b.mid = true; b.onmid && b.onmid(b.to); }   // words and colours swap with the reveal, not with the bud
      if (P >= 1) {
        const c = now.kind === 'video' && !now.frozen && !paused && both(now.name);   // a moving film: the new front carries on from the frame on screen, not from where meet() parked it or a stall left it
        if (c) { const n = c[b.to], o = c[b.from]; if (meeting || n.paused || n.seeking || Math.abs(n.currentTime - o.currentTime) > 2 / 60) try { n.currentTime = o.currentTime; } catch (e) {} }
        burnState = null; look = b.to;
        if (gl && b.bk) { [tA, tB] = [tB, tA]; hold = null; }   // the screen showed only the new look, which a dissolve still running never covered: tA now holds that picture
        if (now.kind === 'video') { settleLook(); clip(now.name); }
        for (const n of warm) clip(n, true, true);                        // the new look's next shots keep buffering
        if (!BACK) for (const [n, c] of pool) if (n !== now.name && c[b.from].preload === 'auto') c[b.from].preload = 'metadata';   // the old look of the other shots stops loading
        wakeNext();
        b.done();
      }
    }
    for (const fn of onframe) fn(t);
    if ((now.kind === 'video' && !now.frozen) || view.from || burnState || hold || drift || onframe.size || (gl && sh !== crisp.to)) wake();
  }
  const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function keepHold(ms = 110) {   // keep the current picture up until the next one has a frame, then blend over ms
    if (!gl || !tA._src) return;
    [tA, tH] = [tH, tA]; tA._src = null; hold = { t0: performance.now(), ms, seen: false };
  }

  /* ---------- play ---------- */
  let job = null, paused = false;   // paused: the film holds on this frame (the tour's Pause); any new play, still or first clears it
  let meeting = false, remet = 0;   // meeting: meet() is bringing the other look to this moment (sync() keeps out of its way)
  function both(name) { return pool.get(name); }
  function inStep() {             // mid-move: the other look plays on the same frame as the front (within two frames)
    const c = both(now.name); if (!c) return true; const a = c[burnState.from], b = c[burnState.to];
    return !meeting && b.readyState >= 2 && !b.seeking && !b.paused && Math.abs(b.currentTime - a.currentTime) < 2 / 60;
  }
  function sync() {               // the look behind stays within a frame of the look in front, without seeking while it plays
    if (now.kind !== 'video' || now.frozen || paused || meeting) return;
    const c = both(now.name); if (!c) return;
    const a = c[front()], b = c[back()];
    if (!b || b.readyState < 2 || (b.paused && !burnState) || a.paused) return;
    const d = b.currentTime - a.currentTime;
    if (burnState) {              // during a switch: park it again when far out, otherwise lean on the rate so the two stay within about a frame
      if (b.seeking) return;
      if (b.ended) return;          // it ran out a frame early: the front ends next, and done()/align() stand both on the end (meet() would restart it)
      if (Math.abs(d) > .1 || b.paused) { const t = performance.now(); if (t - remet > 400) { remet = t; meet(burnState.to); } return; }
      b.playbackRate = Math.abs(d) < .5 / 60 ? 1 : Math.min(1.3, Math.max(.7, 1 - d * 8));
      return;
    }
    if (Math.abs(d) > .30 && !b.seeking) { try { b.currentTime = a.currentTime + .03; } catch (e) {} }
    else if (!b.paused) b.playbackRate = Math.abs(d) < .012 ? 1 : Math.min(1.12, Math.max(.88, 1 - d * 2.5));
  }
  function settleLook() {
    const c = both(now.name); if (!c) return; c[look].playbackRate = 1;
    if (now.frozen) return; const n = c[look]; if (n.paused && !n.ended && !paused) n.play().catch(() => {}); if (!BACK) c[other(look)].pause();
  }
  function align() {              // at rest both looks stand on the same frame
    if (now.kind !== 'video' || !now.frozen) return; const c = both(now.name); if (!c) return; const a = c[front()], b = c[back()];
    if ((BACK || burnState) && b.readyState >= 1 && Math.abs(b.currentTime - a.currentTime) > .04) try { b.currentTime = Math.min(a.currentTime, (b.duration || 1e9) - .02); } catch (e) {}
  }
  function play(name, opt = {}) {            // resolves true on the last frame, false when the film could not play (the caller shows the resting picture)
    const id = (job = {}); paused = false;
    if (reduce) return Promise.resolve(false);
    const c = clip(name);
    if (now.name !== name || now.kind !== 'video') keepHold();
    if (now.kind === 'video' && now.name && now.name !== name) { const o = both(now.name); if (o) for (const l of looks) o[l].pause(); }
    Object.assign(now, { name, kind: 'video', frozen: false, over: false, poster: opt.poster || null, end: opt.end || null }); settle(); flashP = opt.fadeFlash ? 1 : 0;
    if (opt.end) for (const l of looks) image(opt.end, l);
    for (const l of looks) { try { if (c[l].readyState >= 1 && c[l].currentTime > .001) c[l].currentTime = 0; } catch (e) {} c[l].playbackRate = 1; }
    wake();
    return new Promise(res => {
      let lt = -1, prev = performance.now(), stall = prev, over = false;
      const done = r => {
        if (over) return; over = true; onframe.delete(chk); if (root.dataset.wait) delete root.dataset.wait;
        const mine = job === id; if (mine) { now.frozen = true; now.over = r; for (const l of looks) c[l].pause(); align(); }
        wake(); res(r && mine);
      };
      id.done = done;
      for (const l of looks) c[l].addEventListener('ended', () => { if (job === id && c[l] === c[front()]) done(true); }, { once: true });   // works even when frames are throttled
      const start = v => { if (v.ended) return done(true); v.play().catch(() => { if (over || job !== id || !v.paused) return; if (v.readyState >= 1 && v.duration) { try { v.currentTime = Math.max(0, v.duration - .03); } catch (e) {} } }); };
      start(c[look]); if (BACK || burnState) c[other(look)].play().catch(() => {});
      const chk = t => {
        if (job !== id) return done(false);
        if (paused) { prev = stall = t; if (root.dataset.wait) delete root.dataset.wait; return; }   // held by pause(): no stall cue, restarts or give-up
        if (t - prev > 900) stall = t; prev = t;                    // the tab was hidden
        const a = c[front()];
        if (opt.flash && a.duration) flashP = Math.min(1, Math.max(0, (a.currentTime - (a.duration - opt.flash)) / opt.flash)) ** 1.6;
        else if (opt.fadeFlash) flashP = a.readyState >= 2 ? Math.max(0, 1 - a.currentTime / opt.fadeFlash) : 1;
        if (a.ended || (a.duration && a.currentTime >= a.duration - .02 && !a.seeking)) return done(true);
        if (a.currentTime !== lt) { lt = a.currentTime; stall = t; if (root.dataset.wait) delete root.dataset.wait; } else if (t - stall > 1500 && a.paused && !a.seeking) start(a);
        if (t - stall > 700 && !root.dataset.wait) root.dataset.wait = '1';   // waiting for data: style.css shows a small spinner by Skip
        if (t - stall > 6000 || (a.error && t - stall > 300)) return done(false);   // give up (at once when the load failed): the caller shows the resting picture
      };
      onframe.add(chk); wake();
    });
  }
  function until(v, s, ms = 8000) { return v.readyState >= s ? Promise.resolve() : new Promise(r => { const f = () => { if (v.readyState >= s) { clearInterval(i); r(); } }; const i = setInterval(f, 50); setTimeout(() => { clearInterval(i); r(); }, ms); }); }
  function skip() {
    if (paused) resume();
    const c = now.kind === 'video' && !now.frozen && both(now.name); if (!c) return;
    const fv = c[front()];
    if (!fv.duration || root.dataset.wait) { job && job.done && job.done(false); return; }   // nothing to seek in, or stuck waiting for data: straight to the resting picture
    if (fv.seeking || fv.currentTime >= fv.duration - .1) return;                            // repeated taps: one seek
    for (const l of looks) { const v = c[l]; if (v.duration && (BACK || burnState || l === look)) try { v.currentTime = Math.max(0, v.duration - .03); } catch (e) {} }
  }
  function still(name, opt = {}) {
    job = {}; paused = false; keepHold(now.kind === 'video' && now.end === name ? 110 : 300);   // a new scene dissolves over 300 ms
    const o = now.kind === 'video' && both(now.name); if (o) for (const l of looks) o[l].pause();
    Object.assign(now, { name, kind: 'still', frozen: true, over: true, end: null, poster: null }); for (const l of looks) image(name, l); flashP = 0;
    if (opt.drift) { drift = opt.drift; driftT0 = performance.now(); } wake();
  }
  function rest(amount = .02) { drift = amount; driftT0 = performance.now(); wake(); }
  async function first(name, poster) {        // the opening frame, paused
    job = {}; paused = false;
    const o = now.kind === 'video' && now.name && now.name !== name && both(now.name); if (o) for (const l of looks) o[l].pause();   // the film that was on screen stops decoding, as in still() and play()
    const c = clip(name); if (now.name !== name || now.over) keepHold(300);
    Object.assign(now, { name, kind: 'video', frozen: true, over: false, poster, end: null }); for (const l of looks) image(poster, l);
    for (const l of looks) { c[l].pause(); try { if (c[l].currentTime > .001) c[l].currentTime = 0; } catch (e) {} } flashP = 0; wake();
  }

  /* ---------- the look switch ---------- */
  const seekTo = (v, s, ms) => new Promise(r => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, ms); try { v.currentTime = s; } catch (e) { r(); } });
  const reach = (a, T, stop) => new Promise(r => { const f = () => { if (stop() || a.paused || a.currentTime >= T) return r(); setTimeout(f, Math.max(1, Math.min(16, (T - a.currentTime) * 1000 / (a.playbackRate || 1) - 1))); }; f(); });
  async function meet(to) {      // in the background, bring the other look to this very moment (the bud shows meanwhile)
    const st = burnState, c = now.kind === 'video' ? both(now.name) : null; if (!c || !st || meeting) return;
    meeting = true;
    const name = now.name, a = c[st.from], b = c[to], gone = () => burnState !== st || now.name !== name, still = () => now.frozen || paused;
    try {
      if (b.preload !== 'auto') b.preload = 'auto';
      if (b.readyState < 1) await until(b, 1, 1500);
      if (b.readyState < 1 || gone()) return;
      for (let k = 0; k < 4 && !gone(); k++) {
        if (still()) {                                               // at rest or paused: stand it on the same frame
          b.pause();
          if (b.readyState < 2 || Math.abs(b.currentTime - a.currentTime) > .5 / 60) await seekTo(b, Math.min(a.currentTime, (b.duration || 1e9) - .02), 1500);
          if (still() || gone()) return;
          continue;                                                  // it started moving again meanwhile: park it
        }
        if (!b.paused && b.readyState >= 2 && !b.seeking && Math.abs(b.currentTime - a.currentTime) < 2 / 60) return;   // already in step
        const T = Math.min(a.currentTime + LEAD * (k + 1), (b.duration || 1e9) - .05);
        if (T < a.currentTime + 2 / 60) break;                     // too near the end to park: sync() takes it from here
        b.pause(); await seekTo(b, T, 900);
        if (gone()) return;
        if (still()) continue;
        if (a.currentTime < T - 1.5 / 60) {                        // parked ahead: release it as the front gets there
          await reach(a, T - 1.5 / 60, () => gone() || still());
          if (gone()) return;
          if (still()) continue;
          b.play().catch(() => {}); return;
        }
      }
      if (!gone() && !still() && !b.ended) b.play().catch(() => {});   // play() on an ended film would start it again from frame 0
    } finally { meeting = false; wake(); }
  }
  function burn(to, o, onmid) {   // the bud shows from the next frame; the reveal waits (at most GATE) for the other look to stand on this moment
    if (burnState || to === look) return Promise.resolve();
    if (gl) tB._src = null; if (bc) { bc._ok = false; bc._src = null; }
    return new Promise(done => {
      burnState = { from: look, to, o, t0: performance.now(), t1: 0, bk: 0, ms: reduce ? 320 : LIQUID, z: Math.random() * 40, mid: false, onmid, done };
      if (now.kind === 'video' && now.name) clip(now.name);   // this shot loads in both looks while it runs. The next shots load and wake in the new look once the switch is done (wakeNext):
      // waking them all at the click started up to seven decoders together with the liquid and the other look of this shot (measured: 50-170 ms stalls)
      const st = burnState, was = now.name;
      meet(to).then(() => (burnState === st && now.name !== was ? meet(to) : null)).catch(() => {});
      wake();
    });
  }
  function pause() {              // hold the playing film on this frame; false when nothing is playing (the caller holds its own timer)
    if (paused || now.kind !== 'video' || now.frozen || reduce) return false;
    const c = both(now.name); if (!c) return false;
    paused = true; for (const l of looks) c[l].pause(); if (burnState) meet(burnState.to); wake(); return true;   // mid-switch, the other look stands on the same frame
  }
  function resume() {
    if (!paused) return; paused = false;
    const c = now.kind === 'video' && !now.frozen && both(now.name);
    if (c) { const v = c[front()]; if (!v.ended) v.play().catch(() => {}); if (burnState && !meeting && !c[back()].ended) c[back()].play().catch(() => {}); }
    wake();
  }
  function pan(dx) { const f = framing(performance.now()); view.from = null; view.tx = f.x - dx * f.cov[0] / f.z; view.ty = f.y; wake(); }
  function flash(p) { flashP = p; wake(); }
  addEventListener('resize', wake); visualViewport && visualViewport.addEventListener('resize', wake);
  if (window.ResizeObserver) new ResizeObserver(() => wake()).observe(cvs);   // the frame changes size with the window; redraw at once
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return; wake();
    if (now.kind === 'video' && !now.frozen && !paused) { const c = both(now.name); if (c) { const v = c[look]; if (v.ended || (v.duration && v.currentTime >= v.duration - .05)) { job && job.done && job.done(true); return; } v.play().catch(() => {}); if ((BACK || burnState) && !meeting && !c[other(look)].ended) c[other(look)].play().catch(() => {}); } }
  });
  return { play, still, first, rest, burn, flash, skip, pause, resume, get paused() { return paused; }, pan, prepare, nudge, toScreen, lookAt: look_at, onframe, wake, image, get look() { return look; }, get burning() { return !!burnState; }, get now() { return now; }, get small() { return small; }, reduce,
    _debug: () => ({ look, now: { ...now }, size: SIZE, flashP, crisp: { ...crisp, sh: gl ? crispAt(performance.now()) : 0 }, burn: !!burnState, reveal: !!(burnState && burnState.t1), meeting, b: burnState && { t0: burnState.t0, t1: burnState.t1, bk: burnState.bk, ms: burnState.ms, to: burnState.to }, warm: [...warm], pool: [...pool].map(([n, c]) => [n, ...looks.map(l => `${l}:${c[l].readyState}@${c[l].currentTime.toFixed(2)}${c[l].paused ? 'p' : ''}${c[l].preload === 'auto' ? '' : 'm'}`)]) }) };
})();
