// Neural Noise: luminous fibres in the brand blues behind the hero and final panels.
// Ported to plain WebGL from the "neural-noise-cursor" React component; it follows the
// pointer inside each panel and shifts between AutiVis blue and sky as the page scrolls.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvases = [...document.querySelectorAll("[data-field]")];
  if (!canvases.length) return;

  const VERT = "attribute vec2 p;varying vec2 vUv;void main(){vUv=.5*(p+1.);gl_Position=vec4(p,0.,1.);}";
  const FRAG = `precision mediump float;
varying vec2 vUv;
uniform float u_time;uniform float u_ratio;uniform vec2 u_pointer;uniform float u_scroll;uniform float u_strength;uniform float u_active;
const vec3 NAVY=vec3(.004,.078,.224);   // #011439
const vec3 DEEP=vec3(.024,.141,.353);   // #06245a
const vec3 BLUE=vec3(.012,.565,.788);   // #0390C9
const vec3 SKY=vec3(.561,.804,.918);    // #8FCDEA
vec2 rot(vec2 uv,float th){return mat2(cos(th),sin(th),-sin(th),cos(th))*uv;}
float neuro(vec2 uv,float t,float p){
  vec2 acc=vec2(0.),res=vec2(0.);float scale=8.;
  for(int j=0;j<15;j++){
    uv=rot(uv,1.);acc=rot(acc,1.);
    vec2 layer=uv*scale+float(j)+acc-t;
    acc+=sin(layer)+2.4*p;
    res+=(.5+.5*cos(layer))/scale;
    scale*=1.2;
  }
  return res.x+res.y;
}
void main(){
  vec2 uv=.5*vUv;uv.x*=u_ratio;
  vec2 pt=vUv-u_pointer;pt.x*=u_ratio;
  float d=clamp(length(pt),0.,1.);float p=.5*pow(1.-d,2.)*u_strength;float near=pow(1.-smoothstep(0.,.32,d),2.);
  float t=.001*u_time;
  float n=neuro(uv,t,p);
  n=1.2*pow(n,3.);n+=pow(n,10.);n=max(0.,n-.5);
  n*=(1.-length(vUv-vec2(.58,.52)));
  n*=mix(1.,.62,smoothstep(.45,.85,vUv.y)*(1.-near*u_active)); // keep the headline zone readable, except under the cursor
  n*=1.+1.1*near*u_active;
  n=clamp(n,0.,1.);
  vec3 tint=mix(BLUE,SKY,.5+.5*sin(3.*u_scroll));
  vec3 base=mix(NAVY,DEEP,smoothstep(.0,1.,vUv.x*.6+vUv.y*.4));
  vec3 c=base+tint*n*.95;
  c=mix(c,SKY,smoothstep(.75,1.,n)*.35);
  gl_FragColor=vec4(min(c,vec3(1.)),1.);
}`;

  function fallback(canvas) {
    const ctx = canvas.getContext("2d");
    const draw = () => {
      const { width: w, height: hh } = canvas.getBoundingClientRect();
      canvas.width = w; canvas.height = hh;
      const g = ctx.createLinearGradient(0, 0, w, hh);
      g.addColorStop(0, "#011439"); g.addColorStop(.6, "#06245a"); g.addColorStop(1, "#0a4f86");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
    };
    draw(); addEventListener("resize", draw);
  }

  canvases.forEach((canvas, idx) => {
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) return fallback(canvas);
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return fallback(canvas);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return fallback(canvas);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(prog, k);
    const u = { time: U("u_time"), ratio: U("u_ratio"), pointer: U("u_pointer"), scroll: U("u_scroll"), strength: U("u_strength"), active: U("u_active") };
    gl.uniform1f(u.strength, 1.6);
    const ptr = { x: .62, y: .45, tx: .62, ty: .45, a: 0, ta: 0 };
    let visible = true;
    const start = performance.now() - idx * 30000;

    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2) * .75; // 15-layer shader: render slightly under-resolution
      const b = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(b.width * dpr));
      canvas.height = Math.max(1, Math.round(b.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(u.ratio, canvas.width / canvas.height);
    };
    let raf = 0;
    const frame = (now) => {
      raf = 0;
      ptr.x += (ptr.tx - ptr.x) * .2;
      ptr.y += (ptr.ty - ptr.y) * .2;
      ptr.a += (ptr.ta - ptr.a) * .1;
      gl.uniform1f(u.time, reduce ? 18000 : now - start);
      gl.uniform1f(u.active, ptr.a);
      gl.uniform2f(u.pointer, ptr.x, ptr.y);
      gl.uniform1f(u.scroll, scrollY / (2 * innerHeight));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const settling = Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) + Math.abs(ptr.ta - ptr.a) > .002;
      if (visible && (!reduce || settling)) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    size();
    addEventListener("resize", () => { size(); kick(); });
    const move = (x, y) => {
      const b = canvas.getBoundingClientRect();
      ptr.tx = (x - b.left) / b.width; ptr.ty = 1 - (y - b.top) / b.height;
      ptr.ta = (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) ? 1 : 0;
      kick();
    };
    addEventListener("pointermove", (e) => move(e.clientX, e.clientY), { passive: true });
    addEventListener("touchmove", (e) => { const t0 = e.targetTouches[0]; if (t0) move(t0.clientX, t0.clientY); }, { passive: true });
    addEventListener("pointerdown", (e) => move(e.clientX, e.clientY), { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { ptr.ta = 0; kick(); });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }).observe(canvas);
    kick(); raf || (raf = requestAnimationFrame(frame));
  });
})();
