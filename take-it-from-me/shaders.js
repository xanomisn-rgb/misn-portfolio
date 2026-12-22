const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
const SH = {
quadV:`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`,

/* Plain weave, drawn once per window size: r = height of the thread, g = its shade, b = slow mottling, a = which way it runs (top bit) and a random number per thread. */
weaveF:`#version 300 es
precision highp float;uniform vec2 uRes;uniform float uDpr,uPitch;out vec4 o;${NOISE}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 q=p+vec2(vn(vec2(p.y*.018,3.))-.5,vn(vec2(p.x*.018,9.))-.5)*7.;
 vec2 c=q/uPitch,id=floor(c),f=fract(c)-.5;
 float over=mod(id.x+id.y,2.);
 float slub=.75+.5*vn(over>.5?vec2(id.x*3.1,p.y*.03):vec2(id.y*2.7+50.,p.x*.03));
 vec2 g=over>.5?f:f.yx;
 float across=cos(3.14159*clamp(g.x/slub*1.02,-.5,.5)),along=cos(3.14159*g.y);
 float th=over>.5?h11(id.x*1.7+3.):h11(id.y*1.3+91.),r=over>.5?h11(id.x*3.7):h11(id.y*5.1);
 o=vec4(across*(.62+.38*along),th,fbm(p*.0045+2.),(floor(r*126.)+128.*over)/255.);}`,

/* The dyed cloth. New dye creeps along the threads from uO; letters are where the dye was kept out. */
clothF:`#version 300 es
precision highp float;
uniform vec2 uRes,uO;uniform float uDpr,uP,uSel,uH,uJ;uniform vec3 uA,uB;
uniform sampler2D uM0,uM1,uSh,uW;out vec4 o;${NOISE}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr,st=uRes/uDpr;
 vec4 w=texelFetch(uW,ivec2(gl_FragCoord.xy),0);
 float hgt=w.r,th=w.g,mott=w.b,over=step(127.5,w.a*255.),r=mod(w.a*255.,128.)/126.;
 vec3 raw=vec3(.925,.875,.775)*(.93+.1*th);
 float edge=uH-uSel+over*(r-.5)*5.+(mott-.5)*4.,isSel=step(edge,p.y);
 float inside=1.,rim=0.,wet=0.;
 if(uP<9e4){
  float wick=over>.5?(vn(vec2(th*97.,p.y*.012))-.5):(vn(vec2(th*97.+140.,p.x*.012))-.5);
  float d=length(p-uO)+wick*120.+(fbm(p*.007)-.5)*190.,on=step(1.,uP);
  inside=smoothstep(uP+2.,uP-2.,d);rim=inside*exp(-max(uP-d,0.)/34.)*on;wet=(1.-inside)*smoothstep(uP+70.,uP,d)*on;}
 vec2 off=(over>.5?vec2(0,r-.5):vec2(r-.5,0))*uJ,uv=(p+off)/st;uv.y=1.-uv.y;
 float m0=smoothstep(.34,.62,texture(uM0,uv).r),m1=smoothstep(.34,.62,texture(uM1,uv).r),sh=.83+.26*th+.34*(mott-.5);
 vec3 keep=raw*.985;
 vec3 cA=mix(uA*sh,mix(keep,keep*uA*1.6,.07),m0),cB=mix(uB*sh,mix(keep,keep*uB*1.6,.07),m1);
 cB=mix(cB,cB*uB*1.1,rim*.5);cA*=1.-.16*wet;
 vec3 col=mix(cA,cB,inside);
 float bleed=smoothstep(9.,0.,p.y-edge)*(.25+.5*th);
 col=mix(col,mix(raw,raw*mix(uA,uB,inside)*1.9,bleed*.6),isSel);
 col*=.70+.42*hgt;
 vec2 e=(p-vec2(st.x*.34,uH*.22))/st;col*=1.09-.34*dot(e,e)*(1.-isSel);
 vec4 s=texture(uSh,vec2(p.x,st.y-p.y)/st);
 float k=1.-isSel*.55;
 col*=1.-.68*s.r*k;col*=1.-.66*s.g*k;
 o=vec4(col,1);}`,

handV:`#version 300 es
in vec2 a;uniform vec4 uM;uniform vec2 uT,uRes;out vec2 v;
void main(){v=a;vec2 p=uM.xy*(a.x-.5)+uM.zw*(a.y-.5)+uT;gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`,
handF:`#version 300 es
precision highp float;uniform sampler2D uI,uSh;uniform vec2 uPx;uniform vec3 uDye;uniform float uLift;in vec2 v;out vec4 o;
void main(){vec4 c=texture(uI,v);if(c.a<.004)discard;vec3 k=c.rgb/max(c.a,.001);
 vec4 s=texture(uSh,gl_FragCoord.xy/uPx);
 float a1=textureLod(uI,v,4.).a;
 k=pow(k,vec3(.94));k=mix(k,k*uDye*2.6+uDye*.05,(1.-a1)*.55);k+=uDye*.035;
 k*=1.-.72*smoothstep(.08,.9,s.b);k*=1.+uLift*.08;
 o=vec4(k*c.a,c.a);}`,
handShF:`#version 300 es
precision highp float;uniform sampler2D uI;uniform float uLod;in vec2 v;out vec4 o;
void main(){vec2 q=(v-.5)*1.24+.5;float a=0.;
 if(q.x>-.1&&q.x<1.1&&q.y>-.1&&q.y<1.1){vec2 e=smoothstep(vec2(0),vec2(.02),q)*smoothstep(vec2(1),vec2(.98),q);a=textureLod(uI,clamp(q,0.,1.),uLod).a*e.x*e.y;}
 o=vec4(0,a*.82,0,0);}`,

/* Cord. x runs across it (-1..1 is the body, beyond that stray fibre), s along it in cord radii. */
cordV:`#version 300 es
in vec2 p;in vec2 n;in vec3 k;in vec4 c;uniform vec2 uRes,uOff;uniform float uR,uW;out vec2 v;out vec2 vn_;out vec4 vc;out float vz;
void main(){float sd=k.x;vec2 q=p+n*sd*uR*uW+uOff*(.55+1.1*max(k.z,0.));v=vec2(sd*uW,k.y);vn_=n;vc=c;vz=k.z;gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0,1);}`,
cordF:`#version 300 es
precision highp float;in vec2 v;in vec2 vn_;in vec4 vc;in float vz;uniform float uR,uDpr;uniform sampler2D uSh;uniform vec2 uPx;out vec4 o;${NOISE}
void main(){
 float x=v.x,s=v.y,ax=abs(x),aa=1.1/(uR*uDpr);
 float cx=clamp(x,-1.,1.);
 float ph=s/1.72-asin(cx*.96)*.42;
 float b=floor(ph),w=fract(ph)*2.-1.,hp=sqrt(max(0.,1.-w*w));
 float lim=.8+.2*hp;
 float body=smoothstep(lim+aa,lim-aa,ax);
 float fz=vn(vec2(s*2.6+x*1.8,x*3.2+4.))*vn(vec2(s*7.+3.*x,9.));
 float fuzz=smoothstep(.36,.5,fz)*smoothstep(1.42,.95,ax)*.42;
 float al=max(body,fuzz);if(al<.01)discard;
 vec2 t=vec2(-vn_.y,vn_.x);
 vec2 g=normalize(vec2(.62,-1.));
 vec3 nn=vec3(cx*1.02-w*g.x*.5,w*.62,sqrt(max(0.,1.-cx*cx))*.95+.16);
 nn=normalize(nn);
 vec3 N=vec3(vn_*nn.x+t*nn.y,nn.z);
 vec3 Ld=normalize(vec3(-.46,-.62,.62));
 float df=max(dot(N,Ld),0.),fib=.86+.28*vn(vec2(s*1.1+cx*2.4+b*3.7,(w*1.6+cx*.5)*6.+b*11.));
 float sp=pow(max(dot(reflect(-Ld,N),vec3(0,0,1)),0.),12.)*.10;
 vec3 c=vc.rgb*(.36+.86*df)*fib*mix(.46,1.,smoothstep(0.,.62,hp))+sp;
 c=mix(vc.rgb*.72,c,body);
 vec4 sh=texture(uSh,gl_FragCoord.xy/uPx);
 float zz=clamp(vz*.8+.1,0.,1.);
 c*=1.-.6*smoothstep(.04,.34,sh.b-zz)*step(0.,vz);
 c*=mix(1.,.74,step(vz,-.02));
 o=vec4(c*al,al);}`,
cordShF:`#version 300 es
precision highp float;in vec2 v;in vec2 vn_;in vec4 vc;in float vz;uniform float uMode,uW;out vec4 o;
void main(){float x=v.x/uW;float g=exp(-x*x*5.5)*smoothstep(1.,.72,abs(x));
 if(uMode<.5)o=vec4(g*.95,0,0,0);else o=vec4(0,0,vz<0.?0.:g*clamp(vz*.8+.1,0.,1.),0);}`,

warpV:`#version 300 es
in vec4 a;uniform vec2 uRes;out vec2 v;void main(){v=a.zw;gl_Position=vec4(a.x/uRes.x*2.-1.,1.-a.y/uRes.y*2.,0,1);}`,
warpF:`#version 300 es
precision highp float;uniform sampler2D uI;in vec2 v;out vec4 o;void main(){o=vec4(texture(uI,v).r,0,0,1);}`
};
