// WebGL2: сначала тёмные тела (только глубина и силуэт), затем символы, затем свечение.
import { drawAtlas, COLS, ROWS } from './glyphs.js';
import { GLYPH_BYTES } from './builder.js';
import { CAM, MOON } from './camera.js';
import { MAX } from './particles.js';
import { visible } from './cull.js';

const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;
const COMMON = nb => `#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D uB; uniform int uBase; uniform vec4 uFx; uniform vec3 uC; uniform vec2 uZ; uniform float uT; uniform vec4 uCloth; uniform vec3 uHero; uniform float uMir; uniform highp int uMode;
#define DEEP (uMode==1)
const vec3 R=${v3(CAM.right)},U=${v3(CAM.up)},D=${v3(CAM.dir)},M=normalize(${v3(MOON)});
mat4 bone(int b){ b+=uBase; return mat4(texelFetch(uB,ivec2(0,b),0),texelFetch(uB,ivec2(1,b),0),texelFetch(uB,ivec2(2,b),0),texelFetch(uB,ivec2(3,b),0)); }
vec3 place(vec3 p,int b,int skirt){
  vec3 w=b==0?p:(bone(b)*vec4(p,1.)).xyz;
  if(b==skirt&&uFx.z>.5){ float k=clamp(-p.y/.82,0.,1.); float a=atan(p.z,p.x);
    w.xz+=uCloth.xy*k*k; w.xz+=normalize(w.xz-uHero.xz+1e-4)*k*k*(.035*sin(a*4.+uT*3.)+uCloth.z*.07*sin(a*2.+uCloth.w)); w.y+=length(uCloth.xy)*k*k*.25; }
  w.y*=uMir; return w; }
vec4 proj(vec3 w,float bias){ vec3 q=w-uC; return vec4(dot(q,R)*uZ.x,dot(q,U)*uZ.y,(dot(q,D)-bias)/60.,1.); }
`;
const GLYPH_VS = (nb, skirt) => COMMON(nb) + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aL; layout(location=4) in vec2 aM;
uniform vec3 uHeroLit; uniform vec4 uSword; uniform sampler2D uR; uniform vec4 uPulse; uniform vec4 uTint;
out vec2 vUV; out vec3 vC; flat out float vH;
float caustic(vec2 p){ float a=sin(p.x*1.1+sin(p.y*.9+uT*.8)*1.6)+sin(p.y*1.3+sin(p.x*.8-uT*.9)*1.5); return pow(1.-abs(a)*.5,5.); }
float hash(float x){ return fract(sin(x*91.7)*4375.5); }
void main(){
  int b=int(aN.w+.5), row=int(aM.x+.5); float rnd=aM.y/255.;
  mat4 BM=mat4(1.); vec3 n=aN.xyz/127.; if(b>0) { BM=bone(b); n=normalize(mat3(BM)*n+1e-5); }
  n.y*=uMir; vH=0.;
  vec3 w=place(aP,b,${skirt}); float size=aL.w*.5, glow=aC.a;
  if(row==4||row==10) w.x+=sin(uT*1.3+w.x*.8+w.z*.6)*.04;
  float fade=1.;
  if(row==14){
    if(aP.y<0.){ float c=uT*1.6+rnd*7.3, id=floor(c)+rnd*517.; fade=fract(c); w=vec3(hash(id)*36.,.03,hash(id+3.3)*36.); size*=.35+fade; }
    else { w.y=mod(aP.y-uT*13.,10.); w.x+=w.y*.16; }
    w.xz=mod(w.xz-uC.xz,36.)-18.+uC.xz;
  }
  if(row==15){ w.x=mod(w.x+uT*.35*(.5+rnd)+32.,64.)-32.; w.y+=.15*sin(uT*.5+rnd*20.); }
  if(DEEP){
    if(row==17){ float h=aN.x/127.*7.; w.x+=sin(uT*.9+w.x*.4+w.z*.5-h*.7)*h*.11; w.z+=cos(uT*.7+w.x*.6-h*.6)*h*.08; }
    if(row==20&&aN.y<0.){ w.y=mod(aP.y+uT*(.6+rnd*.8),13.); w.x+=sin(uT*2.+rnd*40.)*.12; }
    if(row==19&&aP.y<0.){ float h=-aP.y; w.x+=sin(uT*1.8-h*3.+aP.x*5.)*h*.16; w.z+=cos(uT*1.5-h*2.6+aP.z*5.)*h*.16; }
  }
  gl_Position=vec4(2.,2.,2.,1.); vUV=vec2(0.); vC=vec3(0.);
  if(uFx.y>0.){ if(rnd<uFx.y*1.05) return; w.y+=uFx.y*rnd*.9; }
  if(b>0 && glow<.8 && dot(n,D)>.12) return;
  float sc=b>0?length(BM[0].xyz):1.; if(sc<.02) return;
  vec3 lit=aL.rgb*3.;
  if(b>0) lit=uHeroLit*(.55+.45*max(0.,-dot(n,R)*.3-n.z*.7))+vec3(.27,.29,.36)+vec3(.58,.62,.78)*max(0.,dot(n,M));
  vec3 s=uSword.xyz-w; lit+=DEEP?vec3(1.,.82,.5)*uSword.w*(b>0&&b<12?.3:1.)/(1.+dot(s,s)*.55):uMode==2?vec3(.95,.8,.66)*uSword.w/(1.+dot(s,s)*.2):vec3(1.,.42,.22)*uSword.w/(1.+dot(s,s)*2.2);
  float ring=0.;
  if(DEEP){
    if(b>0&&b<12) lit*=.72; // сам водолаз не должен быть ярче своего фонаря
    lit*=vec3(.75,1.,1.08); lit+=caustic(w.xz+w.y*.4)*vec3(.22,.6,.62)*(.25+.75*max(0.,n.y));
    float d=distance(w,uPulse.xyz)-uPulse.w; ring=exp(-d*d*2.2)*max(0.,1.-uPulse.w/17.)*2.4*step(.01,uPulse.w); lit+=vec3(.2,1.,.85)*ring;
  }
  vec3 col=mix(aC.rgb,uTint.rgb*(.25+1.1*dot(aC.rgb,vec3(.34))),uTint.w);
  if((row==0||row==4)&&b==0){ vec2 q=w.xz-uHero.xz, sd=normalize(-M.xz); float t=DEEP?.1:clamp(dot(q,sd),0.,1.7);
    float d=length(q-sd*t); if(d<.34-.06*t){ row=9; col=DEEP?vec3(.1,.34,.46):vec3(.62,.3,.32); lit*=.75; } }
  float lum=dot(lit,vec3(.34)), sh=0.;
  if(row==0) sh=.7*sin(uT*.9+w.x*1.7+w.z*2.3+rnd*4.);
  if(row==2) sh=1.2*sin(uT*2.+rnd*30.);
  float i=clamp(floor(lum*6.5+glow*3.+(rnd-.5)*2.6+sh),0.,7.);
  if(row==14){ i=aP.y<0.?5.+floor(fade*2.99):floor(rnd*4.99); }
  if(row==15) i=floor(rnd*7.99);
  if(row==27) i=floor(fract(rnd*7.13+uT*1.3)*7.99);
  if(row==18||row==25||row==26) i=floor(rnd*7.99);
  if(row==7||row==8||row==13||row==9) i=floor(fract(rnd*7.13+(row==8?uT:0.))*8.);
  vC=mix(col*lit,col*1.25,glow);
  vC=mix(vC,vec3(1.,.95,.9)*1.1,uFx.x);
  if(row==2) vC*=.88+.12*sin(uT*3.1+floor(w.x*.5)*5.);
  if(row==12){ // вода берёт цвет из отражённой сцены: один символ — один цвет
    vec4 c=proj(w,0.); float wv=sin(uT*1.7+w.x*2.3+sin(w.z*4.+uT*1.3));
    vec3 q=textureLod(uR,c.xy*.5+.5+vec2(wv*.006,wv*.002),0.).rgb*4.4; q=q/(1.+.35*q);
    vC=q+col*(.3+.22*wv)+lit*.05; i=clamp(floor(dot(q,vec3(.5))*7.+1.5+wv*1.4),0.,7.);
  }
  if(row==14) vC=col*(aP.y<0.?1.-fade:.75);
  if(row==15) vC=col*(.6+.4*sin(uT*.4+rnd*40.));
  if(row==16){ vH=1.; size*=13.; vC=col*(.93+.07*sin(uT*5.+rnd*40.)); }
  if(DEEP){ float f=smoothstep(8.,30.,length(w.xz-uHero.xz)); vC=mix(vC,vC*.3+vec3(0.,.035,.07),f*(row==16||row==24?0.:.8)); vC+=vec3(.05,.3,.26)*ring; }
  else if(uMode==0&&row<14&&w.z<-13.) vC=mix(vC,vec3(.15,.135,.165),.6*smoothstep(-13.,-48.,w.z));
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);
  gl_Position=proj(w,row==16?1.2:b>0?.09:.16+size*.5); gl_Position.xy+=(k-.5)*size*sc*uZ;
  if(row==16){ vUV=k*2.-1.; return; }
  if(row==24){ // столб света от поверхности
    vH=2.; float sway=sin(uT*.25+rnd*30.); vC=col*(.55+.45*sin(uT*.6+rnd*50.));
    gl_Position=proj(w,8.); gl_Position.xy+=vec2((k.x-.5)*size*5.+(k.y)*(3.2+sway*.5),k.y*13.)*uZ; vUV=vec2(k.x*2.-1.,k.y); return; }
  vUV=(vec2(i,float(row))+vec2(k.x,1.-k.y))/vec2(${COLS}.,${ROWS}.);
}`;
const GLYPH_FS = `#version 300 es
precision mediump float; in vec2 vUV; in vec3 vC; flat in float vH; uniform sampler2D uA; out vec4 o;
void main(){ if(vH>1.5){ float x=1.-abs(vUV.x); o=vec4(vC*x*x*smoothstep(0.,.35,vUV.y)*(1.-vUV.y*.6),0.); return; }
  if(vH>.5){ float r=max(0.,1.-length(vUV)); o=vec4(vC*r*r,0.); return; } float a=texture(uA,vUV,-.7).a; if(a<.04) discard; o=vec4(vC*a,a); }`;
const SOLID_VS = (nb, skirt) => COMMON(nb) + `layout(location=0) in vec4 aP; out float h; out float z;
void main(){ vec3 w=place(aP.xyz,int(aP.w+.5),${skirt}); h=max(0.,w.z<-13.?0.:w.y); z=w.z; gl_Position=proj(w,0.); }`;
const SOLID_FS = `#version 300 es
precision mediump float; in float h; in float z; uniform highp int uMode; out vec4 o;
void main(){ o=uMode==1?vec4(.004,.02,.036,1.):vec4(vec3(.016,.018,.028)*(1.+h*.12)+(uMode==0?vec3(.075,.066,.082)*smoothstep(-12.,-48.,z):vec3(0.)),1.); }`;
const QUAD_VS = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(v*2.-1.,0.,1.); }`;
const BLUR_FS = `#version 300 es
precision mediump float; in vec2 v; uniform sampler2D uS; uniform vec2 uD; uniform float uK; out vec4 o;
void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)*.1); c+=max(texture(uS,v+uD*float(i)).rgb-uK,0.)*g; w+=g; } o=vec4(c/w,1.); }`;
const FINAL_FS = `#version 300 es
precision mediump float; in vec2 v; uniform sampler2D uS,uG; uniform float uE; out vec4 o;
void main(){ vec3 c=texture(uS,v).rgb+texture(uG,v).rgb*1.5; vec2 q=v-.5; c*=(1.-dot(q,q)*.95)*uE; o=vec4(c,1.); }`;

export class Renderer {
  constructor(canvas, world, boneCount, { skirt = -1, mode = 0, models = {} } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    Object.assign(this, { canvas, gl, nb: boneCount, quality: 1, mirrorEvery: 1, tick: 0, mode, models: {} });
    this.pGlyph = this.program(GLYPH_VS(boneCount, skirt), GLYPH_FS);
    this.pSolid = this.program(SOLID_VS(boneCount, skirt), SOLID_FS);
    this.pBlur = this.program(QUAD_VS, BLUR_FS);
    this.pFinal = this.program(QUAD_VS, FINAL_FS);
    this.setWorld(world);
    for (const k in models) this.models[k] = this.upload(models[k]);
    [this.vPart, this.bPart] = this.glyphArray(MAX * GLYPH_BYTES, gl.DYNAMIC_DRAW);
    this.vEmpty = gl.createVertexArray();
    this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    this.boneData = new Float32Array(16 * boneCount);
    this.boneTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, boneCount);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
    return { p, u };
  }
  glyphArray(data, usage) {
    const gl = this.gl, v = gl.createVertexArray(), b = gl.createBuffer();
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    this.point(0); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    return [v, b];
  }
  point(first) { // с какого символа набора читать
    const gl = this.gl;
    [[3, gl.FLOAT, false, 0], [4, gl.BYTE, false, 12], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20], [2, gl.UNSIGNED_BYTE, false, 24]].forEach(([n, t, norm, off], i) => gl.vertexAttribPointer(i, n, t, norm, GLYPH_BYTES, first * GLYPH_BYTES + off));
  }
  // Карта: только куски, попавшие в кадр. На рифе всё колышется, там рисуем целиком.
  ground(f, zx, zy, mirror) {
    const gl = this.gl, w = this.world, limit = mirror ? w.mirrorCount : w.count; gl.bindVertexArray(w.vg);
    if (this.mode === 1) { gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, limit); this.drawn = limit; return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, w.bg); let sum = 0;
    for (const r of visible(w.cells, f.center, zx, zy, mirror, limit)) { const n = Math.min(r.count, limit - r.from); this.point(r.from); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); sum += n; }
    this.drawn = sum;
  }
  // Набор символов и тел в памяти видеокарты: карта или модель существа.
  upload(pack) {
    const gl = this.gl, [vg, bg] = this.glyphArray(pack.glyphs, gl.STATIC_DRAW), vs = gl.createVertexArray(), bs = gl.createBuffer();
    gl.bindVertexArray(vs); gl.bindBuffer(gl.ARRAY_BUFFER, bs); gl.bufferData(gl.ARRAY_BUFFER, pack.solids, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    return { vg, bg, vs, bs, count: pack.count, mirrorCount: pack.mirrorCount, cells: pack.cells, solids: pack.solids.length / 4 };
  }
  setWorld(pack, mode = this.mode) {
    const gl = this.gl, w = this.world;
    if (w) { gl.deleteVertexArray(w.vg); gl.deleteVertexArray(w.vs); gl.deleteBuffer(w.bg); gl.deleteBuffer(w.bs); }
    this.world = this.upload(pack); this.mode = mode; this.count = pack.count; this.fresh = true;
  }
  target(w, h, depth) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb = null;
    if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { tex, fb, rb, w, h };
  }
  release() { // освобождает буферы кадра, когда мир не на экране
    const gl = this.gl;
    for (const k of ['scene', 'g1', 'g2', 'mir', 'm1', 'm2']) { const t = this[k]; if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.rb); this[k] = null; } }
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality, w = Math.max(2, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width === w && this.canvas.height === h && this.scene) return;
    const gl = this.gl;
    this.release();
    this.canvas.width = w; this.canvas.height = h; this.fresh = true;
    this.scene = this.target(w, h, true);
    this.g1 = this.target(Math.ceil(w / 4), Math.ceil(h / 4)); this.g2 = this.target(this.g1.w, this.g1.h);
    this.mir = this.target(Math.ceil(w / 3), Math.ceil(h / 3), true); this.m1 = this.target(this.g1.w, this.g1.h); this.m2 = this.target(this.g1.w, this.g1.h);
  }
  pass(prog, src, dst, set) {
    const gl = this.gl; gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst ? dst.w : this.canvas.width, dst ? dst.h : this.canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(prog.u.uS, 0); set?.(prog.u);
    gl.bindVertexArray(this.vEmpty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // f: {center, span, time, bones, hero, heroLit, sword, cloth, particles, particleCount}
  draw(f) {
    this.resize();
    const gl = this.gl, { width: w, height: h } = this.canvas, m = Math.min(w, h), zx = 2 * m / (f.span * w), zy = 2 * m / (f.span * h);
    // Кости всех существ лежат в одной текстуре, у каждого свой отступ.
    let row = 0; const put = b => { b.forEach((m, i) => m && this.boneData.set(m, (row + i) * 16)); row += b.length; };
    if (f.bones) put(f.bones);
    const actors = (f.actors ?? []).filter(a => row + a.bones.length <= this.nb && (a.base = row, put(a.bones), true));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    if (row) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, row, gl.RGBA, gl.FLOAT, this.boneData, 0);
    gl.activeTexture(gl.TEXTURE0);
    if (f.particleCount) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bPart); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.particles, 0, f.particleCount * GLYPH_BYTES); }
    const common = u => { gl.uniform1i(u.uB, 2); gl.uniform1i(u.uMode, this.mode); gl.uniform1i(u.uBase, 0); gl.uniform4f(u.uFx, 0, 0, 0, 0); gl.uniform3fv(u.uC, f.center); gl.uniform2f(u.uZ, zx, zy); gl.uniform1f(u.uT, f.time); gl.uniform4fv(u.uCloth, f.cloth); gl.uniform3fv(u.uHero, f.hero); gl.uniform1f(u.uMir, mirror ? -1 : 1); };
    let mirror = false;
    const world = dst => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h);
    gl.depthMask(true); gl.clearColor(...(this.mode === 1 ? [0.003, 0.02, 0.038] : this.mode === 2 ? [0.008, 0.008, 0.014] : mirror ? [0.02, 0.026, 0.045] : [0.014, 0.016, 0.025]), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(this.pSolid.p); common(this.pSolid.u); gl.bindVertexArray(this.world.vs); gl.drawArrays(gl.TRIANGLES, 0, this.world.solids);
    for (const a of actors) if (!(a.fade > 0.25)) { const m = this.models[a.model], q = this.pSolid.u; gl.uniform1i(q.uBase, a.base); gl.uniform4f(q.uFx, 0, 0, a.hero ? 1 : 0, 0); gl.bindVertexArray(m.vs); gl.drawArrays(gl.TRIANGLES, 0, m.solids); }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = this.pGlyph.u; gl.useProgram(this.pGlyph.p); common(u);
    gl.uniform3fv(u.uHeroLit, f.heroLit); gl.uniform4fv(u.uSword, f.sword); if (f.pulse) gl.uniform4fv(u.uPulse, f.pulse);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.m2.tex); gl.uniform1i(u.uR, 1);
    gl.uniform4f(u.uTint, 0, 0, 0, 0);
    this.ground(f, zx, zy, mirror);
    for (const a of actors) {
      const m = this.models[a.model];
      gl.uniform1i(u.uBase, a.base); gl.uniform4f(u.uFx, a.flash ?? 0, a.fade ?? 0, a.hero ? 1 : 0, 0); gl.uniform4fv(u.uTint, a.tint ?? [0, 0, 0, 0]); gl.uniform3fv(u.uHeroLit, a.lit);
      gl.bindVertexArray(m.vg); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.count);
    }
    gl.uniform1i(u.uBase, 0); gl.uniform4f(u.uFx, 0, 0, 0, 0); gl.uniform4f(u.uTint, 0, 0, 0, 0);
    if (f.particleCount) {
      gl.bindVertexArray(this.vPart);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.particleCount);
    }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    };
    // Отражение: тот же мир, перевёрнутый под землю, в уменьшенный буфер и слегка размытый.
    if (this.mode === 0 && (this.fresh || this.tick++ % this.mirrorEvery === 0)) { this.fresh = false; // слабому телефону хватает отражения раз в несколько кадров
    mirror = true; world(this.mir); mirror = false;
    this.pass(this.pBlur, this.mir, this.m1, q => { gl.uniform2f(q.uD, 0.45 / this.m1.w, 0); gl.uniform1f(q.uK, 0); });
    this.pass(this.pBlur, this.m1, this.m2, q => { gl.uniform2f(q.uD, 0, 0.9 / this.m1.h); gl.uniform1f(q.uK, 0); });
    }
    world(this.scene);
    this.pass(this.pBlur, this.scene, this.g1, q => { gl.uniform2f(q.uD, 1.2 / this.g1.w, 0); gl.uniform1f(q.uK, 0.3); });
    this.pass(this.pBlur, this.g1, this.g2, q => { gl.uniform2f(q.uD, 0, 1.2 / this.g1.h); gl.uniform1f(q.uK, 0); });
    this.pass(this.pFinal, this.scene, null, q => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.g2.tex); gl.uniform1i(q.uG, 1); gl.uniform1f(q.uE, 1.1 + Math.max(0, f.span - 6) * 0.05); }); // издалека символы мелкие, поэтому сцена ярче
  }
}
