// GLSL for Interference. World space: y runs -1..1 up the viewport, x runs -aspect..aspect.
const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += a*vnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 7.3; a *= .5; } return s; }

// Reflectance of a thin film: one optical path, three wavelengths.
vec3 film(float h){ return .5 + .5*cos(6.28318*(h*vec3(1., 1.22, 1.46) + vec3(.02, .06, .16))); }
vec3 hue(vec3 c, float a){
  vec3 y = vec3(dot(c,vec3(.299,.587,.114)), dot(c,vec3(.596,-.274,-.322)), dot(c,vec3(.211,-.523,.312)));
  float s = sin(a), k = cos(a); y.yz = mat2(k,s,-s,k)*y.yz;
  return max(vec3(dot(y,vec3(1.,.956,.621)), dot(y,vec3(1.,-.272,-.647)), dot(y,vec3(1.,-1.106,1.703))), 0.);
}
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }

// The order in which a surface lets go, 0 first and 1 last.
float hold(vec2 uv, float ratio){
  vec2 p = uv*vec2(ratio, 1.);
  mat2 r = mat2(.8,.6,-.6,.8);
  float n = fbm(p*5.)*.74 + vnoise(r*p*58.)*.10 + vnoise(r*r*p*131.)*.09 + hash(floor(r*p*430.))*.11;
  return .03 + .95*smoothstep(.22, .78, n);
}

uniform sampler2D uFlow;   // xy: air velocity, z: abrasion
uniform vec2 uHalf;        // half extent of the viewport in world units
uniform vec2 uLamp;
uniform float uOpen;       // radius of the opening the light makes in a surface
vec4 air(vec2 w){ return texture(uFlow, w/uHalf*.5 + .5); }
float loosen(vec2 w, float p){
  float g = uOpen > .001 ? smoothstep(uOpen, uOpen*.25, distance(w, uLamp))*.93 : 0.;
  return max(p, max(g, smoothstep(.06, .85, air(w).z)*.85));
}
`;

const FULL_VS = COMMON + `
out vec2 vW;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1.; vW = p*uHalf; gl_Position = vec4(p,0,1); }`;

const FLOW_FS = COMMON + `
in vec2 vW; out vec4 o;
uniform vec4 uStroke;      // xy: position, zw: velocity
uniform float uDt, uRub;
void main(){
  vec2 v = air(vW).xy;
  vec4 c = air(vW - v*uDt*.8);
  float d = distance(vW, uStroke.xy);
  float s = exp(-d*d/.030);
  c.xy = c.xy*exp(-uDt*1.1) + uStroke.zw*s*.34;
  c.z = air(vW - v*uDt*.12).z*exp(-uDt*.62) + s*uRub;
  o = vec4(clamp(c.xy, -4., 4.), clamp(c.z, 0., 1.15), 1.);
}`;

const FIELD_FS = COMMON + `
in vec2 vW; out vec4 o;
uniform vec3 uDeep, uGlow;
uniform vec2 uHeart;
uniform float uTime, uTravel;
void main(){
  vec4 a = air(vW);
  vec2 p = vW - a.xy*.10;
  float d = distance(p, uLamp), e = distance(vW*vec2(.8,1.), uHeart*vec2(.8,1.));
  float lamp = exp(-d*d*.85), pool = exp(-e*e*.95);
  vec3 c = mix(uDeep, uGlow, clamp(pool*.78 + lamp*.42, 0., 1.));
  c *= 1. - .42*smoothstep(.7, 2.1, length(vW/vec2(max(uHalf.x,.8),1.)*1.12));

  // The film: a slow skin of varying thickness, seen only where light rakes it.
  vec2 q = p*.62 + vec2(uTime*.012, -uTravel*.55);
  vec2 w = vec2(fbm(q*1.3 + uTime*.016), fbm(q*1.3 + 9.1 - uTime*.013));
  float t = fbm(q*vec2(.8,1.5) + w*1.7);
  float h = .7 + t*5.6 + d*.55 + length(a.xy)*.10;
  vec3 f = film(h);
  float rake = smoothstep(.36, .66, t)*(.20 + .95*lamp);
  c = mix(c, c*(.52 + 1.12*f), rake*.46);
  c += uGlow*pow(f, vec3(3.))*rake*.10;

  o = vec4(c, 1.);
}`;

// The field is soft, so it is drawn small and enlarged here, with grain and the point of light at full size.
const LIFT_FS = COMMON + `
in vec2 vW; out vec4 o;
uniform sampler2D uField;
uniform vec3 uGlow;
uniform float uTime;
void main(){
  vec3 c = texture(uField, vW/uHalf*.5 + .5).rgb;
  float d = distance(vW, uLamp);
  c += mix(uGlow, vec3(1), .7)*(exp(-d*d*900.)*.75 + exp(-d*24.)*.16);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(uTime)*61.) - .5)*.022, 1.);
}`;

const QUAD_VS = COMMON + `
uniform vec4 uPlace;       // xy: centre, zw: half size
uniform float uTurn, uGrow;
out vec2 vUv, vW;
void main(){
  vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.;
  vec2 l = q*uPlace.zw*uGrow;
  float c = cos(uTurn), s = sin(uTurn);
  vW = uPlace.xy + mat2(c,s,-s,c)*l;
  vUv = vec2(q.x, -q.y)*uGrow*.5 + .5;
  gl_Position = vec4(vW/uHalf, 0, 1);
}`;

const TYPE_FS = COMMON + `
in vec2 vUv, vW; out vec4 o;
uniform sampler2D uTex;
uniform vec3 uInk, uGlow;
uniform float uTime, uFade, uSoft, uFilm;
void main(){
  float a = texture(uTex, vUv, uSoft).a*uFade;
  if(a < .003){ o = vec4(0.); return; }
  float d = distance(vW, uLamp), lit = exp(-d*d*1.1);
  vec3 f = film(1.1 + d*.8 + vnoise(vW*1.1 + uTime*.03)*1.1);
  vec3 c = mix(uGlow*1.12 + .10, uInk, .55 + .45*lit);
  c = mix(uInk, mix(c, c*(.40 + .95*f), lit*.42), uFilm);
  o = vec4(min(c, 1.)*a, a);
}`;

const SHADOW_FS = COMMON + `
in vec2 vUv, vW; out vec4 o;
uniform sampler2D uMap;
uniform vec2 uCast;
uniform float uFade, uTight;
float al(vec2 uv, float l){
  vec2 e = smoothstep(vec2(.0,.012), vec2(.03,.055), uv)*smoothstep(vec2(1.02), vec2(.98), uv);
  return textureLod(uMap, vec2(uv.x, .5 + clamp(uv.y,.01,.99)*.5), l).r*e.x*e.y;
}
void main(){
  vec2 uv = vUv + uCast; float s = 0.;
  for(int i=0;i<8;i++){ float r = sqrt((float(i)+.5)/8.)*uTight, t = float(i)*2.39996; s += al(uv + r*vec2(cos(t), sin(t)), 4.); }
  o = vec4(0., 0., 0., s/8.*uFade);
}`;

const BODY = `
uniform sampler2D uPhoto, uMap;
uniform vec4 uPlace;
uniform vec2 uTilt;
uniform float uTurn, uP, uRatio, uFade;
vec2 top(vec2 uv){ return vec2(uv.x, clamp(uv.y,.003,.997)*.5); }
vec2 low(vec2 uv){ return top(uv) + vec2(0.,.5); }
// Photograph, relit: tilt the surface to the lamp and the reflected wavelength moves.
vec3 relight(vec3 ph, vec3 n3, vec3 q, vec2 w){
  vec2 n = (n3.xy*2. - 1.)*vec2(1.,-1.);
  float c = cos(uTurn), s = sin(uTurn); n = mat2(c,s,-s,c)*n;
  vec3 N = normalize(vec3(n, sqrt(max(1. - dot(n,n), .04))));
  vec2 to = uLamp - w; float d2 = dot(to,to);
  vec3 L = normalize(vec3(to, .62)), H = normalize(L + vec3(0,0,1));
  float att = 1./(1. + d2*1.25), df = max(dot(N,L), 0.), nh = max(dot(N,H), 0.);
  vec3 c0 = pow(ph, vec3(.80));
  float shift = q.g*clamp((.80 - nh)*2.2 + dot(uTilt, vec2(.45,.3)), -.75, 1.25);
  c0 = hue(c0, shift);
  vec3 col = c0*(.40 + 1.35*att*(.30 + .95*df));
  col += (c0*1.5 + .10)*(pow(nh, 46.)*.62 + pow(nh, 9.)*.14)*att*q.r;
  float g = luma(ph);
  col *= 1. - q.b*.55*smoothstep(.25, .8, g);
  col += film(1.2 + n3.z*2. + nh*2.6 + g*1.3 + uTilt.x)*q.b*att*(.10 + g*.75)*.5;
  col = mix(col, col/(1. + luma(col)*.95), q.b);
  return col;
}
`;

const BODY_FS = COMMON + BODY + `
in vec2 vUv, vW; out vec4 o;
void main(){
  float h = texture(uMap, top(vUv), 2.).b;
  vec2 uv = vUv + uTilt*vec2(-1.,1.)*(h - .35)*.022;
  if(any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) discard;
  vec3 q = texture(uMap, low(uv)).rgb;
  if(q.r < .004) discard;
  float p = loosen(vW, uP), a = uFade;
  if(p > .005) a *= smoothstep(p - .035, p + .035, hold(vUv, uRatio));
  if(a < .004) discard;
  vec3 c = relight(texture(uPhoto, uv).rgb, texture(uMap, top(uv)).rgb, q, vW);
  o = vec4(c, q.r)*a;
}`;

// The crowd: one instanced sprite per insect, coloured by the body it belongs to until it is close enough to be itself.
const CROWD_VS = COMMON + `
layout(location=0) in vec4 aPlace;   // x, y, half size, turn: in the parent's frame
layout(location=1) in vec4 aTint;    // colour, species
uniform vec4 uCam;                   // centre, scale, roll
uniform vec2 uGoal;                  // where the chosen one is on screen
uniform float uP, uPart, uTime, uChosen, uHide, uShade, uFade;
out vec3 vUvk; out vec2 vW; out vec3 vTint; out float vTurn, vA;
void main(){
  float id = float(gl_InstanceID), r = hash(vec2(id*.37, 4.1)), me = step(abs(id - uChosen), .5);
  float cs = cos(uCam.w), sn = sin(uCam.w);
  vec2 p = mat2(cs,sn,-sn,cs)*(aPlace.xy - uCam.xy)*uCam.z;
  float size = aPlace.z*uCam.z, turn = aPlace.w + uCam.w;
  float show = smoothstep(r*.55, r*.55 + .30, loosen(p, uP));
  vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.;
  gl_Position = vec4(3.,3.,0.,1.); vUvk = vec3(0.); vW = p; vTint = vec3(0.); vTurn = 0.; vA = 0.;
  if(show < .01) return;
  if(me < .5){
    p = uGoal + (p - uGoal)*(1. + uPart*uPart*(5. + r*5.));
    vec2 l = p - uLamp; float d = length(l) + 1e-4;
    p += l/d*exp(-d*d/.06)*min(.10, .02 + size*.7);          // they make way for the light
    p += air(p).xy*(.02 + min(size, .1)*.5);
    float t = uTime*(.5 + r) + r*40.;
    p += vec2(sin(t), cos(t*.83))*size*.10; turn += sin(t*.6)*.22;
  }
  if(any(greaterThan(abs(p), uHalf + size*1.45))) return;
  size *= mix(.25, 1., show);
  float c = cos(turn), s = sin(turn);
  vec2 off = uShade*vec2(clamp(p - uLamp, -1., 1.)*.16 + vec2(0.,-.10))*size;
  vW = p + mat2(c,s,-s,c)*q*size + off;
  vUvk = vec3(q.x*.5 + .5, .5 - q.y*.5, aTint.w);
  vTint = aTint.rgb*(.82 + r*.36); vTurn = turn;
  vA = uFade*show*(1. - me*uHide);
  gl_Position = vec4(vW/uHalf, 0., 1.);
}`;
const CROWD_FS = COMMON + `
precision highp sampler2DArray;
in vec3 vUvk; in vec2 vW; in vec3 vTint; in float vTurn, vA; out vec4 o;
uniform sampler2DArray uCrowd;       // rgb premultiplied on black, alpha beside it
uniform float uOwn, uShade, uDim;
void main(){
  if(uShade > .5){ float s = texture(uCrowd, vUvk, 2.5).a; o = vec4(0.,0.,0., s*vA*.42); return; }
  vec4 t = texture(uCrowd, vUvk, -.6);
  if(t.a < .01) discard;
  vec2 to = uLamp - vW; float d2 = dot(to, to), l = pow(luma(t.rgb), .75);
  float face = dot(vec2(cos(vTurn), sin(vTurn)), to/sqrt(d2 + .02));
  vec3 own = pow(t.rgb, vec3(.80))*1.12;
  vec3 c = mix(vTint*(.30*t.a + 1.75*l), own, uOwn);
  c = hue(c, face*.50*exp(-d2*.6));                           // the angle to the light decides the wavelength
  c *= (.44 + .80*exp(-d2*1.15))*uDim;
  c += (c*1.3 + .05*t.a)*pow(max(face, 0.), 6.)*l*exp(-d2*2.)*.55*uDim;
  c = c/(1. + max(luma(c) - .55, 0.)*.8);
  o = vec4(c, t.a)*vA;
}`;
