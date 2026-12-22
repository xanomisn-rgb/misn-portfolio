// GLSL for the night: moths, lamp, haze, moon, type, lens.
window.GLSL = (() => {
const head = `#version 300 es
precision highp float; precision highp int;
`;
const noise = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
const quad = head + `
out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}`;

// ---- Moth: a flat photograph hinged along its own body
const mothV = head + `
layout(location=0) in vec2 a;
uniform vec3 uPos,uCam; uniform mat3 uRot; uniform vec4 uShape; // half span, aspect, body half width, texture aspect
uniform vec2 uFlap;  // angle at the root, extra curl toward the tip
uniform vec2 uProj;
out vec2 vUv; out vec3 vP,vN,vT,vB; out float vWing;
void main(){
  float hs=uShape.x, asp=uShape.y, b=uShape.z;
  float ax=abs(a.x), sg=a.x<0.?-1.:1., s=max(ax-b,0.);
  float hind=smoothstep(.1,-.7,a.y);
  float th0=uFlap.x*mix(1.,.86,hind), th=th0+uFlap.y*s, tm=th0+uFlap.y*s*.5;
  vec3 q=vec3(sg*(min(ax,b)+s*cos(tm)), a.y*asp, s*sin(tm));
  float bx=clamp(a.x/b,-1.,1.); float body=1.-smoothstep(b*.6,b*1.5,ax);
  q.z+=body*.045*(1.-bx*bx);
  vec3 n=mix(vec3(-sg*sin(th),0,cos(th)), normalize(vec3(bx*.75,0,1)), body);
  vP=uPos+uRot*(q*hs); vN=uRot*n; vT=uRot*vec3(cos(th),0,sg*sin(th)); vB=uRot*vec3(0,1,0);
  vUv=vec2(a.x*.5+.5,.5-a.y*.5); vWing=1.-body;
  vec3 r=vP-uCam; gl_Position=vec4(r.xy*uProj,0.,-r.z);
}`;
const blurFetch = `
uniform sampler2D uTex; uniform float uBlur,uAsp;
vec4 fetch(vec2 uv){
  if(uBlur<.3) return texture(uTex,uv);
  float r=uBlur*.0095, l=log2(1.+uBlur*1.7), j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.283; vec4 s=vec4(0); float n=0.;
  for(int i=0;i<18;i++){float k=float(i)+.5,rr=sqrt(k/18.)*r,an=k*2.39996+j;
    vec2 o=vec2(cos(an),sin(an)/uAsp)*rr; vec4 c=textureLod(uTex,uv+o,l); s+=vec4(c.rgb*c.a,c.a); n++;}
  s/=n; return vec4(s.rgb/max(s.a,.001),s.a);
}`;
const mothF = head + noise + blurFetch + `
in vec2 vUv; in vec3 vP,vN,vT,vB; in float vWing;
uniform vec3 uCam,uLamp,uLampCol,uMoonDir,uMoonCol,uFill,uFog; uniform float uFade,uDetail,uSoft,uTime,uMute; uniform vec4 uPing[4]; uniform float uEcho;
out vec4 o;
float lum(vec2 uv){return dot(textureLod(uTex,uv,uDetail>.5?.6:2.).rgb,vec3(.3,.55,.15));}
void lightFrom(vec3 L,vec3 V,vec3 N,float side,vec3 col,vec3 alb,float atten,inout vec3 acc){
  float d=dot(N,L), front=max(d*side,0.), back=max(-d*side,0.);
  acc+=alb*col*atten*(front*.92+.08);
  // light through the wing: the pigment stains it, veins stay dark
  vec3 st=pow(alb,vec3(1.5))*1.55;
  acc+=st*col*atten*back*mix(.07,.8+.55*uDetail,vWing);
  vec3 H=normalize(L+V); float sp=pow(max(dot(N*side,H),0.),22.);
  float gl=step(.93,h21(floor(vUv*vec2(620.,620.*uAsp))));
  acc+=col*atten*sp*(.10+gl*1.1*uDetail)*(.25+alb)*front;
}
void main(){
  vec4 t=fetch(vUv); if(t.a<.004) discard;
  vec3 V=normalize(uCam-vP), N=normalize(vN); float side=dot(N,V)<0.?-1.:1.;
  vec3 alb=pow(t.rgb,vec3(2.1));
  if(uBlur<2.){float e=mix(.004,.0021,uDetail);
    float dx=lum(vUv+vec2(e,0))-lum(vUv-vec2(e,0)), dy=lum(vUv-vec2(0,e/uAsp))-lum(vUv+vec2(0,e/uAsp));
    N=normalize(N-side*(vT*dx+vB*dy)*mix(1.1,2.1,uDetail)*(1.-uBlur*.5));}
  if(side<0.) alb=mix(alb,vec3(dot(alb,vec3(.33))),.35)*.8;
  vec3 c=vec3(0);
  vec3 L=uLamp-vP; float d=length(L); L/=d;
  lightFrom(L,V,N,side,uLampCol,alb,1./(mix(.34,1.05,uDetail)+uSoft*d*d),c);
  lightFrom(uMoonDir,V,N,side,uMoonCol,alb,1.,c);
  float rim=pow(1.-abs(dot(N,V)),3.);
  c+=alb*uFill*(.6+.4*N.y)+uFill*rim*.22;
  float fog=1.-exp(min(vP.z+2.5,0.)*.13);
  c=mix(c,uFog,fog*.8);
  c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.5*uMute)*(1.-.55*uMute); // the crowd recedes
  for(int i=0;i<4;i++) if(uPing[i].w>0.){float x=uPing[i].w-length(vP-uPing[i].xyz);
    if(x>0.){float e=(exp(-x*1.15)+1.6*exp(-x*x*9.))*exp(-uPing[i].w*.13)*uEcho; float ed=1.-smoothstep(.35,.98,textureLod(uTex,vUv,3.6).a); float l=lum(vUv);
      c+=vec3(.52,1.,.84)*e*(ed*1.5+l*l*1.5+.05);}}
  float a=t.a*uFade; o=vec4(c*a,a);
}`;
const mothOcc = head + blurFetch + `
in vec2 vUv; in vec3 vP,vN,vT,vB; in float vWing; uniform float uFade; out vec4 o;
void main(){float a=fetch(vUv).a*uFade*mix(1.,.8,vWing);o=vec4(a,0,0,a);}`;

// ---- Type, set by the DOM and lit by the lamp
const typeV = head + `
uniform vec4 uRect; uniform vec2 uView; out vec2 v,vS;
void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);v=q;vec2 p=uRect.xy+q*uRect.zw;vS=vec2(p.x-uView.x*.5,uView.y*.5-p.y)/uView.y;
  gl_Position=vec4(p/uView*vec2(2,-2)+vec2(-1,1),0,1);}`;
const typeF = head + `
in vec2 v,vS; uniform sampler2D uTex; uniform vec2 uLampS; uniform float uL,uM,uA,uBlur,uOcc,uInk; uniform vec3 uLampCol,uTint; out vec4 o;
void main(){
  float a=0.; if(uBlur<.05) a=texture(uTex,v).a;
  else{vec2 px=uBlur*6./vec2(textureSize(uTex,0));for(int i=0;i<16;i++){float k=float(i)+.5,r=sqrt(k/16.),n=k*2.39996;a+=textureLod(uTex,v+vec2(cos(n),sin(n))*r*px*2.,log2(1.+uBlur*2.)).a/16.;}}
  a*=uA; if(uOcc>.5){o=vec4(a*.5,0,0,a*.5);return;}
  float d=length(vS-uLampS);
  float near=exp(-d*d*9.), wide=exp(-d*1.9);
  vec3 c=vec3(.93,.91,.86)*(.20+.16*uM)+uTint*.55;
  c+=uLampCol*uL*(near*1.2+wide*.50);
  c+=vec3(.55,.68,.95)*uM*.20;
  c=mix(c,vec3(.030,.017,.010),uInk);
  o=vec4(c*a,a);
}`;

// ---- Sky: haze that takes the scene's colour, stars and a real moon behind it
const skyF = head + noise + `
in vec2 v; uniform vec2 uView,uLampS; uniform float uT,uL,uM; uniform vec3 uTint,uLampCol,uMoon; uniform vec4 uRing[4]; uniform sampler2D uMoonTex; out vec4 o;
void main(){
  vec2 p=(v-.5)*vec2(uView.x/uView.y,1);
  vec2 q=p*1.5+vec2(uT*.012,uT*-.006); float f=fbm(q+fbm(q*1.7+uT*.02)*1.1), g=fbm(p*3.4-vec2(uT*.02,0.)+f);
  float d=length(p-uLampS);
  vec3 c=uTint*(.10+.34*f*f)*(1.-.35*length(p));
  c+=uTint*uL*(.30*exp(-d*2.4)+.55*exp(-d*d*8.))*(.35+1.25*f*g*1.7);
  c+=uLampCol*uL*.055*exp(-d*2.6)*(.4+f);
  // stars
  float s=0.; for(int i=0;i<2;i++){vec2 u=p*(46.+float(i)*38.)+float(i)*17.; vec2 id=floor(u),r=fract(u)-.5; float h=h21(id);
    vec2 off=(vec2(h21(id+3.),h21(id+7.))-.5)*.7; float tw=.65+.35*sin(uT*(1.+h*3.)+h*40.); s+=step(.925,h)*tw*smoothstep(.12*h,0.,length(r-off))*pow(max(h-.925,0.)/.075,2.5)*1.6;}
  // moon
  vec2 m=(p-uMoon.xy)/uMoon.z; float r2=dot(m,m), r=sqrt(r2);
  c+=uM*vec3(.021,.032,.054)*(.25+1.1*f*g);
  c+=vec3(.75,.85,1.)*s*uM*.75*smoothstep(1.,1.9,r)*(1.-f*.6);
  c+=uM*vec3(.42,.52,.70)*(.10*exp(-max(r-1.,0.)*2.8)+.015*exp(-max(r-1.,0.)*.6))*(.35+1.1*g);
  float disc=smoothstep(1.,1.-.006/uMoon.z,r);
  if(disc>0.){vec3 n=vec3(m,sqrt(max(1.-r2,0.))); vec2 u=vec2(atan(n.x,n.z)/3.14159+.5,.5-asin(clamp(n.y,-1.,1.))/3.14159);
    float e=.0022; vec3 t=texture(uMoonTex,u).rgb; float l=t.g, dx=textureLod(uMoonTex,u+vec2(e,0),0.).g-l, dy=textureLod(uMoonTex,u+vec2(0,e),0.).g-l;
    float sh=clamp(dot(normalize(n+vec3(-dx,dy,0)*2.2),normalize(vec3(-.42,.34,.84)))*1.15+.08,0.,1.2);
    vec3 mc=pow(t,vec3(3.1))*vec3(1.03,1.,.94)*sh*1.35; float cloud=smoothstep(.35,.95,f*1.15+g*.25)*.55;
    c=mix(c,mix(mc,vec3(.07,.09,.13),cloud),disc*uM);}
  for(int i=0;i<4;i++) if(uRing[i].w>0.){float x=uRing[i].z-length(p-uRing[i].xy); float w=x*62./(1.+uRing[i].z*1.5);
    c+=vec3(.30,.75,.62)*uRing[i].w*(exp(-w*w)*.42*(.5+g)+smoothstep(-.02,.05,x)*exp(-max(x,0.)*5.)*.09*(.4+f+g));}
  o=vec4(c,1);
}`;

// ---- The lamp itself
const lampV = head + `
uniform vec2 uC,uS; out vec2 v; void main(){v=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;gl_Position=vec4(uC+v*uS,0,1);}`;
const lampF = head + `
in vec2 v; uniform vec3 uLampCol; uniform float uL,uEmber; out vec4 o;
void main(){float d=length(v); float k=smoothstep(1.,.0,d);
  vec3 c=uLampCol*uL*(.0045/(d*d+.0009)+.05*k*k*k)*k; c+=vec3(1.,.22,.05)*uEmber*.004/(d*d+.0016)*k; o=vec4(c,0);}`;

// ---- Dust and shed scales
const dustV = head + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; // xyz size / rgb alpha
uniform vec3 uCam,uLamp,uLampCol,uMoonCol; uniform vec2 uProj; uniform float uH; out vec4 vc; out float vB;
void main(){vec3 r=a.xyz-uCam; float w=max(-r.z,.2); gl_Position=vec4(r.xy*uProj,0,w); float coc=abs(a.z)*.30;
  float s=(a.w*(1.+coc*1.6))*uH/w; gl_PointSize=clamp(s,1.,60.); vB=clamp(coc,0.,1.);
  float d=length(uLamp-a.xyz); vc=vec4(b.rgb*(uLampCol/(.25+d*d*1.1)+uMoonCol*.10),1.)*b.a/(1.+coc*coc*6.);}`;
const dustF = head + `in vec4 vc; in float vB; out vec4 o;
void main(){float d=length(gl_PointCoord-.5)*2.; float s=mix(exp(-d*d*5.),smoothstep(1.,.75,d)*.55,vB)*step(d,1.); o=vec4(vc.rgb*s,0);}`;

// ---- Shadows of wings through lit haze
const shaftF = head + noise + `
in vec2 v; uniform sampler2D uTex; uniform vec2 uView,uLampS; uniform float uL,uT; out vec4 o;
void main(){
  float asp=uView.x/uView.y; vec2 l=vec2(uLampS.x/asp,uLampS.y)+.5, d=l-v; float len=length(d*vec2(asp,1.));
  float j=h21(gl_FragCoord.xy+fract(uT)*61.), s=0.; const float N=40.;
  float reach=min(1.,.95/max(len,.001)); // shadows fade with distance from what casts them
  for(float i=0.;i<N;i++){float k=(i+j)/N*reach; s+=texture(uTex,v+d*k).r*(1.-k*.55);}
  s*=min(len,.95)/N; vec2 p=(v-.5)*vec2(asp,1);
  float hz=.45+.95*fbm(p*2.3+vec2(uT*.03,-uT*.02)), g=(.26*exp(-len*3.8)+.21*exp(-len*1.6)+.03*exp(-len*.6));
  o=vec4(g*hz*exp(-s*17.)*uL,0,0,1);
}`;
const blurF = head + `
in vec2 v; uniform sampler2D uTex; uniform vec2 uD; out vec4 o;
void main(){o=texture(uTex,v)*.2270+(texture(uTex,v+uD*1.3846)+texture(uTex,v-uD*1.3846))*.3162+(texture(uTex,v+uD*3.2307)+texture(uTex,v-uD*3.2307))*.0703;}`;
const downF = head + `
in vec2 v; uniform sampler2D uTex; uniform float uFirst; out vec4 o;
void main(){vec2 e=.5/vec2(textureSize(uTex,0)); vec3 c=vec3(0);
  for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.; vec3 t=min(texture(uTex,v+q*e*1.5).rgb,vec3(24.)); c+=t*.25/(1.+uFirst*max(t.r,max(t.g,t.b))*.12);}
  if(uFirst>.5){float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.25,1.4,l);} o=vec4(c,1);}`;

// ---- Lens
const lensF = head + noise + `
in vec2 v; uniform sampler2D uTex,uB1,uB2,uB3,uShaft; uniform vec2 uView; uniform vec3 uLampCol,uTint; uniform float uT,uHaze; out vec4 o;
vec3 film(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 p=v-.5; float r2=dot(p,p); vec2 ca=p*r2*.0026;
  vec3 c=vec3(texture(uTex,v+ca).r,texture(uTex,v).g,texture(uTex,v-ca).b);
  c+=texture(uB1,v).rgb*.20+texture(uB2,v).rgb*.20+texture(uB3,v).rgb*.26;
  float s=texture(uShaft,v).r; c+=(uLampCol*.62+uTint*1.5)*s*uHaze;
  c*=1.-r2*1.15; c=film(c); c=pow(c,vec3(1./2.2));
  float g=h21(gl_FragCoord.xy+fract(uT*7.13)*311.)-.5; c+=g*.030*(1.-.5*c.g);
  o=vec4(c,1);
}`;
return {quad,mothV,mothF,mothOcc,typeV,typeF,skyF,lampV,lampF,dustV,dustF,shaftF,blurF,downF,lensF};
})();

// ---- The rooms between the moths
Object.assign(GLSL, (() => {
const head = `#version 300 es
precision highp float; precision highp int;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

// Dust: one eye of the io moth, close enough to see that it is tiled
const wingF = head + `
in vec2 v; uniform sampler2D uTex,uRub; uniform vec2 uView,uLampS,uEye; uniform float uAsp,uL,uM,uA,uZoom,uT; uniform vec3 uLampCol; out vec4 o;
void main(){
  float ar=uView.x/uView.y; vec2 p=(v-.5)*vec2(ar,1); p=uLampS+(p-uLampS)/uZoom;
  const float N=38.; vec2 g=mat2(.966,.259,-.259,.966)*p*N; g+=vec2(sin(g.y*.21)*.7,sin(g.x*.17)*.8);
  vec3 L=normalize(vec3(uLampS-p,.17)); float d=length(uLampS-p); float at=uL/(.17+d*d*5.);
  vec3 c=vec3(0); float hit=0., under=1.;
  for(int k=0;k<5&&hit<.5;k++){
    float row=floor(g.y)-float(k)+1.; float off=.5*mod(row,2.); float col=floor(g.x+off);
    vec2 id=vec2(col,row); float h=h21(id+7.3), h2=h21(id*1.7+2.1);
    vec2 q=vec2(g.x+off-col-.5+(h-.5)*.18, g.y-row); float y=q.y/(2.15+h2*.5); // y 0 at the free tip, 1 at the root
    float teeth=.045*abs(sin(q.x*16.+h*6.)); float w=.60*smoothstep(-.02,.24,y+.05)*(1.-.35*y);
    if(y<teeth||y>1.||abs(q.x)>w) continue;
    vec2 cs=vec2(col+.5-off,row+1.); cs-=vec2(sin(cs.y*.21)*.7,sin(cs.x*.17)*.8); vec2 cp=transpose(mat2(.966,.259,-.259,.966))*cs/N;
    float rub=texture(uRub,cp/vec2(ar,1)+.5).r; if(rub>h*.75+.12) {under*=.8; continue;}
    vec2 uv=uEye+vec2(cp.x,-cp.y/uAsp)*.36; vec3 alb=pow(textureLod(uTex,uv,1.).rgb,vec3(2.))*(.72+.56*h2);
    float loose=smoothstep(0.,h*.75+.12,rub);
    vec3 n=normalize(vec3(q.x*1.5+(h-.5)*(.5+loose*2.)+.20*sin(q.x*58.),-.42+(h2-.5)*(.45+loose*2.),1.));
    float df=max(dot(n,L),0.); vec3 H=normalize(L+vec3(0,0,1)); float sp=pow(max(dot(n,H),0.),34.);
    float ao=smoothstep(1.,.45,y)*.75+.25; float edge=smoothstep(w,w-.14,abs(q.x))*.35+.65;
    c=alb*uLampCol*at*df*ao*edge*1.25+uLampCol*at*sp*(.05+.22*step(.7,h))*(.3+alb)*ao;
    c+=alb*vec3(.5,.68,1.)*uM*.32*ao*edge*(.4+.6*n.z); c+=alb*.014*ao; hit=1.;
  }
  if(hit<.5){ // what is left is clear film
    float ve=smoothstep(.06,.0,abs(fract((p.x*.8+p.y*.35+.05*sin(p.y*9.))*4.2)-.5)*.5); float th=vn(p*7.)*2.+p.x*3.+p.y*2.+d*2.;
    vec3 film=.5+.5*cos(6.283*(th+vec3(0,.33,.67))); vec3 b=mix(vec3(.30,.25,.20),film,.13);
    c=b*uLampCol*at*(.22+.10*vn(g*2.))*(1.-.75*ve)+b*uM*vec3(.10,.14,.22);
  }
  o=vec4(c*uA,uA);
}`;

// Sheet: cloth lit from behind, wings between it and the lamp
const clothF = head + `
in vec2 v; uniform sampler2D uTex; uniform vec2 uView,uLampS; uniform vec3 uLampCol; uniform float uL,uM,uA,uT,uHold; out vec4 o;
float fold(vec2 p){float s=uT*.16; float x=p.x+.05*sin(p.y*2.3+s)+.02*sin(p.y*7.-s*1.7);
  return .5*sin(x*11.+1.4*vn(vec2(x*3.,p.y*.8+s*.3)))+.32*sin(x*23.+p.y*2.2+vn(p*2.)*3.)+.3*vn(vec2(x*9.,p.y*1.3));}
void main(){
  vec2 p=(v-.5)*vec2(uView.x/uView.y,1); float f=fold(p), fx=fold(p+vec2(.004,0))-f; f=f*.5+.5;
  vec2 bend=vec2(fx*.55,0); vec3 tr=texture(uTex,v+bend).rgb;
  float d=length(p-uLampS); vec2 w=gl_FragCoord.xy; float weave=.93+.07*sin(w.x*1.9)*sin(w.y*1.9)+.05*(vn(w*vec2(.6,.05))+vn(w*vec2(.05,.6))-1.);
  float light=.30+.62*exp(-d*1.5)+(1.1+uHold)*exp(-d*d*(26.-uHold*10.));
  vec3 linen=vec3(1.,.88,.70)*(.66+.40*f)*weave*(1.-.35*dot(p,p));
  vec3 c=linen*mix(vec3(1),uLampCol,.55)*light*uL*tr*1.05; c+=linen*vec3(.10,.15,.26)*uM*(.25+.75*tr);
  o=vec4(c*uA,uA);
}`;
const castV = GLSL.mothV.replace('uniform vec2 uProj;', 'uniform vec2 uProj; uniform vec3 uLamp;')
  .replace('vec3 r=vP-uCam;', 'vec3 r=uLamp+(vP-uLamp)*(-uLamp.z)/max(vP.z-uLamp.z,.12)-uCam;');
const castF = GLSL.mothOcc.replace(/void main\(\)\{[^]*$/, `void main(){
  vec4 t=fetch(vUv); float a=t.a*uFade; vec3 st=mix(vec3(.015),pow(t.rgb,vec3(2.2))*.62+.02,vWing); o=vec4(mix(vec3(1),st,a),1);}`);

// Shutter: light laid down along a path
const inkV = `#version 300 es
layout(location=0) in vec3 a; layout(location=1) in vec4 b; out vec4 c; out float e; void main(){c=b;e=a.z;gl_Position=vec4(a.xy,0,1);}`;
const inkF = `#version 300 es
precision highp float; in vec4 c; in float e; out vec4 o; void main(){float k=exp(-e*e*5.);o=vec4(c.rgb*c.a*k,0);}`;
return { wingF, clothF, castV, castF, inkV, inkF };
})());
