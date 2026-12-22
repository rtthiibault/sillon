// One transparent WebGL surface is moved between record changes. The fluid
// is an implicit film around the disc, with smooth unions for the drops.
const vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=vec2(pos.x,1.-pos.y);
 gl_Position=vec4(pos*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform float time, power, impulse, px;
uniform vec2 finger;
uniform vec4 crop;
uniform vec3 tint;
uniform sampler2D silk;
float merge(float a,float b,float k){
 float z=max(k-abs(a-b),0.);
 return min(a,b)-z*z/(4.*k);
}
float bead(vec2 p,float a,float r,float s){
 return length(p-vec2(cos(a),sin(a))*r)-s;
}
float film(vec2 p,float radius){
 float a=atan(p.y,p.x);
 float wave=sin(a*4.+time*1.6)*.023+sin(a*7.-time*2.1)*.012+cos(3.*a+time)*.025;
 float pulse=sin(a*19.-time*5.)*power*.014;
 float rim=1.093+wave*(1.+power*.7)+pulse;
 float d=radius-rim;
 d=merge(d,bead(p,-2.62+.23*sin(time*.8),1.16+.065*cos(time*1.6),.077),.096);
 d=merge(d,bead(p,2.52+.22*cos(time*.7),1.17+.08*sin(time*1.8),.062),.09);
 d=merge(d,bead(p,-.77+.24*cos(time*.92),1.156+.09*sin(time*1.15),.049),.087);
 d=merge(d,bead(p,-2.39+.22*sin(time*.8),1.24+.029*cos(time*1.3),.028),.07);
 float reach=1.-smoothstep(1.13,1.49,length(finger));
 d=merge(d,length(p-finger)-.12*reach+.16*(1.-reach),.15);
 d+=.04*impulse*sin(18.*length(p-finger)-time*10.);
 return max(d,.968-radius);
}
vec3 environment(vec2 p){
 vec2 at=crop.xy+p*crop.zw;
 vec4 light=texture(silk,clamp(at,vec2(.002),vec2(.998)));
 vec3 base=mix(vec3(.045,.025,.11),tint,.21+.16*cos(p.y*4.+p.x*3.));
 return base+light.rgb*light.a*.76;
}
void main(){
 vec2 p=(uv-.5)*2.68;
 float radius=length(p);
 if(radius<.96||radius>1.34)discard;
 float d=film(p,radius);
 if(d>px)discard;
 vec2 grad=vec2(dFdx(d),-dFdy(d))/px;
 float rim=clamp(1.+d/.085,0.,1.);
 vec3 n=normalize(vec3(grad*(rim*rim+.095),.39));
 vec2 bend=n.xy*(.07+.21*rim);
 vec3 c=vec3(environment(p-bend*1.12).r,environment(p-bend).g,environment(p-bend*.86).b);
 vec3 eye=reflect(vec3(0.,0.,-1.),n);
 float stripe=.5+.5*cos(eye.x*5.-eye.y*3.+p.y*2.+time*.35);
 vec3 sky=mix(vec3(.31,.59,1.),tint,.5+.5*sin(p.x*3.+time*.7));
 float fresnel=pow(1.-n.z,2.);
 c+=sky*(.52*fresnel+.30*pow(stripe,7.));
 c+=vec3(.87,.96,1.)*pow(max(0.,dot(eye,normalize(vec3(-.55,-.77,.3)))),10.)*1.35;
 c+=vec3(1.,.88,.96)*pow(max(0.,dot(eye,normalize(vec3(.31,.9,.42)))),15.)*.95;
 c+=mix(vec3(.24,.57,.97),vec3(1.),stripe)*(.32+.45*stripe)*smoothstep(-.013,0.,d);
 c+=vec3(1.,.94,1.)*pow(stripe,35.)*.32;
 float alpha=(1.-smoothstep(-px,px,d))*(.71+.28*rim);
 outColor=vec4(c,alpha);
}`;
export function liquidRing() {
  const canvas = document.createElement("canvas");
  canvas.className = "liquidRing";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [src, kind] of [
    [vertex, gl.VERTEX_SHADER],
    [fragment, gl.FRAGMENT_SHADER],
  ]) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = Object.fromEntries(
    ["time", "power", "finger", "impulse", "crop", "tint", "px"].map((key) => [
      key,
      gl.getUniformLocation(program, key),
    ]),
  );
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const silk = document.getElementById("silk");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false,
    last = -100,
    frame = 0,
    start = 0,
    power = 0,
    pulse = 0,
    bounds,
    ready = false;
  let finger = [2, 2],
    target = [2, 2];
  function measure() {
    if (!canvas.isConnected) return;
    const r = canvas.parentElement.getBoundingClientRect();
    const bg = silk.getBoundingClientRect();
    bounds = {
      x: r.left + r.width / 2 + scrollX,
      y: r.top + r.height / 2 + scrollY,
      r: r.width / 2,
    };
    const size = Math.min(
      820,
      Math.ceil(r.width * 1.34 * Math.min(devicePixelRatio, 1.6)),
    );
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform1f(uniforms.px, 2.68 / size);
    gl.uniform4f(
      uniforms.crop,
      (r.left + r.width / 2 - bg.left) / bg.width,
      (r.top + r.height / 2 - bg.top) / bg.height,
      r.width / 2 / bg.width,
      r.height / 2 / bg.height,
    );
    const rgb = getComputedStyle(document.body)
      .getPropertyValue("--pink")
      .trim()
      .match(/[0-9a-f]{2}/gi);
    gl.uniform3fv(
      uniforms.tint,
      rgb.slice(0, 3).map((v) => parseInt(v, 16) / 255),
    );
    wake();
  }
  function paint(now) {
    frame = 0;
    if (!visible || !ready || document.hidden || !canvas.isConnected) return;
    const still = motion.matches;
    if (!still) wake();
    if (!still && now - last < (pulse > 0.03 || !audio.paused ? 30 : 55))
      return;
    const dt = Math.min(0.09, (now - last) / 1000);
    last = now;
    start += dt;
    const bank = trackList()[track]?.[3];
    const index = audio.currentTime / (audio.duration || 30);
    const strength = audio.paused
      ? 0
      : bank
        ? bank[Math.floor(index * bank.length)] / 100
        : 0.54 + 0.34 * Math.sin(start * 9);
    power += ((strength || 0) - power) * 0.36;
    pulse *= 0.87;
    finger = finger.map((v, i) => v + (target[i] - v) * 0.39);
    gl.uniform1f(uniforms.time, still ? 0 : start);
    gl.uniform1f(uniforms.power, still ? 0 : power);
    gl.uniform1f(uniforms.impulse, still ? 0 : pulse);
    gl.uniform2fv(uniforms.finger, still ? [2, 2] : finger);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  const view = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  view.observe(canvas);
  function attach() {
    const target = document.querySelector(".platter");
    if (!target) return;
    target.prepend(canvas);
    target.classList.add("fluid");
    measure();
  }
  function follow(e) {
    if (!visible || !bounds || motion.matches) return;
    const x = (e.pageX - bounds.x) / bounds.r,
      y = (e.pageY - bounds.y) / bounds.r;
    const r = Math.hypot(x, y);
    if (r > 1.5 || r < 0.6) {
      target = [x * 2, y * 2];
      return;
    }
    const scale = Math.min(1.24, Math.max(1.04, r)) / r;
    target = [x * scale, y * scale];
  }
  addEventListener("pointermove", follow, { passive: true });
  addEventListener(
    "pointerdown",
    (e) => {
      follow(e);
      pulse = 1;
    },
    { passive: true },
  );
  addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") target = [2, 2];
  });
  addEventListener("resize", measure);
  document.addEventListener("visibilitychange", wake);
  motion.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", () =>
    canvas.parentElement?.classList.remove("fluid"),
  );
  new MutationObserver(attach).observe(document.querySelector("main"), {
    childList: true,
  });
  function upload() {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, silk);
    ready = true;
    attach();
  }
  if (silk.complete && silk.naturalWidth) upload();
  else silk.addEventListener("load", upload, { once: true });
}
