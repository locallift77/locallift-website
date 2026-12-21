// The living sky behind the home page: graphite clouds drifting toward a gold light, moving as you scroll.
// Drawn on the visitor's own graphics card (WebGL), at a low resolution so it stays light on phones.
// Also brings in the full-screen chapter titles (.chap). With "reduce motion" on, the sky is drawn once and stays still.
(function () {
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var chaps = [].slice.call(document.querySelectorAll('.chap'));
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function chapters() {
    var vh = innerHeight;
    chaps.forEach(function (c) {
      var r = c.getBoundingClientRect();
      var p = clamp((vh - r.top) / (vh + r.height)); // 0 as it enters at the bottom, 1 as it leaves at the top
      var o = reduce.matches ? 1 : clamp(1 - Math.abs(p - .5) * 2.6);
      c.style.setProperty('--c', p.toFixed(4));
      c.style.setProperty('--o', o.toFixed(4));
    });
  }

  var cv = document.createElement('canvas');
  cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(cv, document.body.firstChild);
  var gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { cv.remove(); root.classList.add('no-sky'); addEventListener('scroll', chapters, { passive: true }); chapters(); return; }

  var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var fs = [
    'precision mediump float;uniform vec2 R;uniform float T,S;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/R;vec2 q=(gl_FragCoord.xy-.5*R)/R.y;',
    ' float s=S;',
    // the light: low on the horizon at the top of the page, rising and opening up as you scroll
    ' vec2 sun=vec2(.18*sin(s*3.1),-.42+s*.55);',
    ' float d=length(q-sun);',
    ' vec3 col=mix(vec3(.012,.011,.009),vec3(.07,.055,.03),smoothstep(.9,-.6,q.y-sun.y));',
    ' col+=vec3(.94,.78,.37)*.55*exp(-d*3.2)+vec3(1.,.93,.78)*.35*exp(-d*14.);',
    // two layers of cloud flowing past, the near one faster: the "flying through" feeling
    ' vec2 c1=q*vec2(1.6,3.)+vec2(T*.012,s*5.);',
    ' vec2 c2=q*vec2(2.6,5.)+vec2(-T*.02,s*9.+3.);',
    ' float f1=fbm(c1),a=smoothstep(.45,.85,f1),b=smoothstep(.5,.9,fbm(c2+f1));',
    ' vec3 lit=mix(vec3(.10,.09,.07),vec3(.95,.8,.45),exp(-d*2.2));',
    ' col=mix(col,lit*.55+vec3(.03),a*.55);col=mix(col,lit*.8+vec3(.02),b*.45);',
    ' col*=1.-.55*smoothstep(.4,1.2,length(q*vec2(.8,1.)));', // dark edges
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');
  function sh(t, src) { var x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; }
  var pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); root.classList.add('no-sky'); addEventListener('scroll', chapters, { passive: true }); chapters(); return; }
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uS = gl.getUniformLocation(pr, 'S');

  var scale = .5, t0 = performance.now(), sCur = 0, running = false;
  function size() {
    var w = Math.max(1, Math.round(innerWidth * scale)), h = Math.max(1, Math.round(innerHeight * scale));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  }
  function target() { var m = root.scrollHeight - innerHeight; return m > 0 ? scrollY / m : 0; }
  function draw(now) {
    size();
    var s = target();
    sCur += (s - sCur) * (reduce.matches ? 1 : .08); // eased, so the sky glides instead of jumping
    gl.uniform2f(uR, cv.width, cv.height);
    gl.uniform1f(uT, reduce.matches ? 0 : (now - t0) / 1000);
    gl.uniform1f(uS, sCur);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  var last = 0;
  function loop(now) {
    if (!running) return;
    chapters();
    if (now - last > 30) { last = now; draw(now); } // about 30 frames a second is plenty for drifting clouds, and kinder to batteries
    requestAnimationFrame(loop);
  }
  function start() {
    if (reduce.matches || document.hidden) { running = false; draw(performance.now()); chapters(); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  addEventListener('scroll', function () { if (!running) { draw(performance.now()); chapters(); } }, { passive: true });
  addEventListener('resize', function () { draw(performance.now()); chapters(); });
  document.addEventListener('visibilitychange', start);
  reduce.addEventListener ? reduce.addEventListener('change', start) : reduce.addListener(start);
  start();
})();
