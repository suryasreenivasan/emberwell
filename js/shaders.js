// All GPU code. The light shader is the single-precision twin of traceRay in kerr.js.
export const full = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265359
#define TAU 6.28318530718
`;
// Camera constants. For a chosen screen point: the light ray's angular momentum (lambda) and Carter constant (eta), per unit energy.
const camera = `
uniform float uA,uM,uRc,uC,uS,uAlpha,uOmega,uW,uSig,uDel,uRp,uR; uniform vec2 uTan,uJit;
vec3 look(vec2 p){ return vec3(-1.,-p.y,p.x)/sqrt(1.+dot(p,p)); }
float lambda(vec2 p){ float n=-p.x/sqrt(1.+dot(p,p)); return uW*n/(uAlpha+uOmega*uW*n); }`;
// One light ray, followed back from the camera with fourth-order Runge-Kutta. The step shrinks near the hole and for fast-turning rays.
const trace = `
struct Ray{ float u,v; vec3 n,m; float f; };
float a2,p2,p3,p4,k0,lam,gA;
Ray rhs(Ray y){ Ray d; d.u=y.v; d.v=y.u*(p2+y.u*(1.5*p3+2.*y.u*p4)); d.n=y.m; float z=y.n.z; d.m=-(k0+2.*a2*z*z)*y.n; d.m.z+=a2*z;
  float w=y.u*y.u; d.f=-gA*((1.+(a2-gA*lam)*w)/(1.-2.*uM*y.u+a2*w)-1.); return d; }
Ray add(Ray y,Ray d,float h){ return Ray(y.u+h*d.u,y.v+h*d.v,y.n+h*d.n,y.m+h*d.m,y.f+h*d.f); }
Ray begin(vec2 p){ vec3 d=look(p); a2=uA*uA; gA=uA; float E=uAlpha-uOmega*uW*d.z; lam=-uW*d.z/E; float kt=sqrt(uSig)*d.y/E; float eta=kt*kt-a2*uC*uC+lam*lam*uC*uC/(uS*uS);
  float K=eta+(lam-uA)*(lam-uA); p2=a2-lam*lam-eta; p3=2.*uM*K; p4=-a2*eta; k0=eta+lam*lam;
  return Ray(1./uRc,-sqrt(uSig*uDel)*d.x/E/(uRc*uRc),vec3(uS,0,uC),vec3(kt*uC,-lam/uS,-kt*uS),0.); }
float stepSize(Ray y){ float D=max(1.-2.*uM*y.u+a2*y.u*y.u,1e-4); return uStep/(sqrt(abs(k0)+a2+1.)*(1.+.06*uM/D)); }
float her(float a,float da,float b,float db,float t){ float s=1.-t; return s*s*((1.+2.*t)*a+t*da)+t*t*((3.-2.*t)*b-s*db); }
float herd(float a,float da,float b,float db,float t){ float s=1.-t; return 6.*t*s*(b-a)+s*(1.-3.*t)*da+t*(3.*t-2.)*db; }
// hit[i] = radius, azimuth, dr/dz, dphi/dz where the ray crosses the plane of the disk for the i-th time
int fly(vec2 p,out vec4 hit[3],out vec3 dir){ hit[0]=hit[1]=hit[2]=vec4(0); dir=vec3(0); Ray y=begin(p); int n=0; Ray k1=rhs(y);
  for(int i=0;i<260;i++){ float h=stepSize(y); Ray k2=rhs(add(y,k1,h*.5)),k3=rhs(add(y,k2,h*.5)),k4=rhs(add(y,k3,h)); Ray z=y; z=add(z,k1,h/6.); z=add(z,k2,h/3.); z=add(z,k3,h/3.); z=add(z,k4,h/6.); Ray e=rhs(z);
    if(y.n.z*z.n.z<0.&&n<3){ float f=y.n.z/(y.n.z-z.n.z); for(int j=0;j<3;j++) f-=her(y.n.z,h*k1.n.z,z.n.z,h*e.n.z,f)/herd(y.n.z,h*k1.n.z,z.n.z,h*e.n.z,f);
      float u=her(y.u,h*k1.u,z.u,h*e.u,f),v=mix(k1.u,e.u,f); v=herd(y.u,h*k1.u,z.u,h*e.u,f)/h;
      vec2 q=vec2(her(y.n.x,h*k1.n.x,z.n.x,h*e.n.x,f),her(y.n.y,h*k1.n.y,z.n.y,h*e.n.y,f)); float ph=her(y.f,h*k1.f,z.f,h*e.f,f); float zv=herd(y.n.z,h*k1.n.z,z.n.z,h*e.n.z,f)/h;
      if(u>1e-4&&u<1./uRp){ float w=u*u, df=-lam-gA*((1.+(a2-gA*lam)*w)/(1.-2.*uM*u+a2*w)-1.); hit[n]=vec4(1./u,atan(q.y,q.x)+ph,-v/(u*u)/zv,df/zv); } n++; }
    if(z.u<=0.){ float f=y.u/(y.u-z.u); for(int j=0;j<2;j++) f-=her(y.u,h*k1.u,z.u,h*e.u,f)/herd(y.u,h*k1.u,z.u,h*e.u,f);
      vec3 q=vec3(her(y.n.x,h*k1.n.x,z.n.x,h*e.n.x,f),her(y.n.y,h*k1.n.y,z.n.y,h*e.n.y,f),her(y.n.z,h*k1.n.z,z.n.z,h*e.n.z,f)); float ph=her(y.f,h*k1.f,z.f,h*e.f,f),c=cos(ph),s=sin(ph); dir=vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z); return i; }
    if(z.u>.992/uRp) return i; y=z; k1=e; }
  return 260; }`;
export const lightMap = head + `uniform float uStep;` + camera + trace + `
in vec2 uv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform vec2 uSize;
void main(){ vec2 p=((gl_FragCoord.xy+uJit)/uSize*2.-1.)*uTan; vec4 h[3]; vec3 d; int n=fly(p,h,d); o0=vec4(h[0].xyz,h[2].x); o1=vec4(h[1].xyz,h[2].y); o2=vec4(d,h[2].x>0.?h[2].z:float(n)*1e-9); }`;
// The same rays on a grid wrapped round the shadow edge. Used to turn the light map inside out.
const grid = `uniform sampler2D tEdge; uniform float uCx,uMax; uniform ivec2 uGrid; uniform int uOrder;
vec2 gridPoint(ivec2 g){ float t=TAU*float(g.x)/float(uGrid.x),e=texelFetch(tEdge,ivec2((g.x%uGrid.x)*256/uGrid.x,0),0).x,s=float(g.y)/float(uGrid.y-1),r;
  if(uOrder==0){ float k=.3; r=s<k?e*(.02+.98*s/k):e+(uMax-e)*pow((s-k)/(1.-k),1.4); } else { float q=s*2.4-.8,w=6.; r=e*(1.+(q<0.?-.45*(exp(-q/.8*w)-1.):3.2*(exp(q/1.6*w)-1.))/(exp(w)-1.)); }
  return vec2(uCx+r*cos(t),r*sin(t)); }`;
export const gridMap = head + `uniform float uStep;` + camera + trace + grid + `out vec4 o; void main(){ vec4 h[3]; vec3 d; fly(gridPoint(ivec2(gl_FragCoord.xy)),h,d); o=h[uOrder]; }`;
// Inverse map: drawn in (azimuth, radius) space, storing the screen point where light from that place in the disk arrives.
export const inverseV = head + camera + grid + `uniform sampler2D tGrid; flat out float ok; out vec4 A; out vec2 B;
void main(){ int q=gl_VertexID/6,v=gl_VertexID%6,copy=q/(uGrid.x*(uGrid.y-1)); q%=uGrid.x*(uGrid.y-1); ivec2 c=ivec2(q%uGrid.x,q/uGrid.x),o=v==0?ivec2(0):v==1||v==3?ivec2(1,0):v==2||v==5?ivec2(0,1):ivec2(1,1);
  vec4 h[4]; float bad=0.,f0=0.; for(int i=0;i<4;i++){ h[i]=texelFetch(tGrid,ivec2((c.x+(i&1))%uGrid.x,c.y+(i>>1)),0); if(h[i].x<=0.) bad=1.; if(i==0) f0=h[0].y-TAU*floor(h[0].y/TAU); float d=h[i].y-f0; h[i].y=f0+d-TAU*floor(d/TAU+.5); if(abs(h[i].y-f0)>1.2) bad=1.; } float lo=min(min(h[0].x,h[1].x),min(h[2].x,h[3].x)),hi=max(max(h[0].x,h[1].x),max(h[2].x,h[3].x)); if(lo<4.&&hi>1.6*lo) bad=1.;
  if(lo>uR) bad=1.;
  vec4 g=h[o.x+2*o.y]; vec2 p=gridPoint(c+o); float s=copy==0?0.:f0>PI?-1.:1.; A=vec4(p,g.zw); B=vec2(g.x,1); ok=1.-bad;
  gl_Position=bad>0.?vec4(2,2,2,1):vec4((g.y/TAU+s)*2.-1.,sqrt(max(g.x-uRp,0.)/(uR-uRp))*2.-1.,0,1); }`;
export const inverseF = head + `in vec4 A; in vec2 B; uniform vec2 uInv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 x=dFdx(A.xy)*uInv.x,y=dFdy(A.xy)*uInv.y; o0=vec4(A.xy,abs(x.x*y.y-x.y*y.x),1); o1=vec4(clamp(A.zw,-3e4,3e4),0,1); }`;

// ---- light given off by the gas ----
const matter = `
uniform sampler2D tDisk,tBB,tNoise; uniform float uTime,uTemp,uEase,uPeakY,uDoppler,uGravity,uT0,uTurb; uniform float uFlat,uSpin;
float hash(uint n){ n^=n>>16; n*=0x7feb352du; n^=n>>15; n*=0x846ca68bu; n^=n>>16; return float(n>>8)/16777216.; }
float vR(float r){ return sqrt(max(r-uRp,0.)/(uR-uRp)); }
vec4 disk(float r,float row){ float x=vR(r)*1023.; int i=int(min(x,1022.)); return mix(texelFetch(tDisk,ivec2(i,row),0),texelFetch(tDisk,ivec2(i+1,row),0),clamp(x-float(i),0.,1.)); }
// exact frequency ratio, split in two: Doppler shift from the gas moving through local space, and the climb out of the hole's gravity
vec2 shifts(float r,float ut,float ur,float uz,float up,float lam,float drdz,float side){
  float a2=uA*uA,D=r*r-2.*r+a2,g=r*r+a2,A=g*g-a2*D,al=r*sqrt(D/A),om=2.*uA*r/A,w=sqrt(A)/r, L=uFlat>.5?0.:lam*om;
  float ga=al*ut; vec3 gv=vec3(r/sqrt(D)*ur,-r*uz,w*(up-om*ut)); float nf=clamp(uFlat>.5?lam/r:lam*al/(w*(1.-L)),-1.,1.),q=-drdz/(uFlat>.5?r:sqrt(D)),nt=side*sqrt((1.-nf*nf)/(1.+q*q));
  return vec2(1./(ga-dot(gv,vec3(q*nt,nt,nf))),al/(1.-L)); }
// blackbody light stays blackbody light when shifted: only its temperature is multiplied. So one lookup gives colour and brightness together.
vec3 glow(float T,vec2 g){ float x=clamp(log(T*uTemp*mix(1.,g.x,uDoppler)*mix(1.,g.y,uGravity)/300.)/6.50229,0.,1.)*511.; int i=int(min(x,510.)); vec4 b=mix(texelFetch(tBB,ivec2(i,0),0),texelFetch(tBB,ivec2(i+1,0),0),x-float(i)); return b.rgb*exp(max(uEase*(b.a-uPeakY),-60.)); }
float outer(float r){ return smoothstep(uR/1.15,uR/1.15*.72,r); }
vec2 noiseAt(float lr,float ph,float zone,float seed){ return vec2(ph/TAU*2.+hash(uint(seed*4.+zone*77.+9.)),lr*1.35+hash(uint(seed*4.+zone*131.+5.))); }
float lump(vec4 n){ float x=.55*n.r+.3*n.g+.15*n.b; return exp(uTurb*(x-.5))*mix(1.,.35+1.3*n.a,min(uTurb*.15,1.)); }`;
export const gas = head + camera + matter + `
in vec2 uv; out vec4 o; uniform sampler2D m0,m1,m2,tStars; uniform float uGas,uOpaque,uRings,uIsco,uPh; uniform vec2 uSize;
float texture_(float r,float ph,vec2 gr,vec2 gf,float t){ float lr=log(r),P=TAU*(pow(r,1.5)+uA),l=max(log2(1.2*P/uT0)+.5,.5),z=floor(l),f=l-z,s=0.; f=clamp(f,0.,1.); float W=1./(pow(r,1.5)+uA);
  for(int i=0;i<2;i++){ float zz=max(z-1.+float(i),0.),w0=i==0?1.-f:f,T=uT0*exp2(zz); if(w0<.01) continue; for(int k=0;k<3;k++){ float q=t/T+float(k)/3.,c=floor(q),x=q-c,w=w0*(1.-cos(TAU*x))/3.; float sh=-1.5*pow(r,1.5)*W*W*x*T;   // shear built up since this gas appeared
      vec2 dx=vec2((gf.x-sh*gr.x)/TAU*2.,gr.x*1.35),dy=vec2((gf.y-sh*gr.y)/TAU*2.,gr.y*1.35); s+=w*lump(textureGrad(tNoise,noiseAt(lr,ph-W*x*T,zz,c*3.+float(k)),dx,dy)); } } return s; }
void crossing(vec3 h,float side,float lam,inout vec3 col,inout float left){ float r=h.x; vec2 gr=vec2(dFdx(r),dFdy(r))/max(r,1.),gf=vec2(dFdx(h.y),dFdy(h.y)); gf-=TAU*floor(gf/TAU+.5); float fw=length(gr)*r;
  if(r<=uRp*1.0005||r>uR) return; vec4 d=disk(r,0.),v=disk(r,1.); float t=uTime,ph=h.y+uSpin,rr=r; if(r<uIsco){ ph-=d.y; t-=d.z; rr=uIsco; }
  vec2 g=shifts(r,v.x,v.y,0.,v.z,lam,h.z,side); float n=texture_(rr,ph,gr,gf,t),env=outer(r)*v.w; float al=(1.-exp(-uOpaque*env*(.35+.65*n)));
  col+=left*glow(d.x,g)*env*n*uGas; left*=1.-al;
  if(uRings>0.&&fw<.25*r){ vec3 c=vec3(0); float px=max(fw,1e-4)*1.3; c+=vec3(.04,.75,1.)*smoothstep(px,0.,abs(r-uIsco)); c+=vec3(1.,.12,.6)*smoothstep(px,0.,abs(r-2.)); c+=vec3(1.,.72,.04)*smoothstep(px,0.,abs(r-uPh)); col+=c*uRings*(.3+.7*left); } }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(m0,i,0),b=texelFetch(m1,i,0),c=texelFetch(m2,i,0); float lam=lambda(((gl_FragCoord.xy+uJit)/uSize*2.-1.)*uTan); vec3 col=vec3(0); float left=1.;
  crossing(a.xyz,-1.,lam,col,left); crossing(b.xyz,1.,lam,col,left); crossing(vec3(a.w,b.w,c.w),-1.,lam,col,left); o=vec4(col+left*texelFetch(tStars,i,0).rgb,left); }`;

// ---- 5.2 million particles. Nothing is stored per particle: its number picks its geodesic, azimuth and start time. ----
export const dustV = head + camera + matter + `
uniform sampler2D tOrbit,tRow,tInv,tDir,m0; uniform int uPer,uOrder; uniform float uFall,uDust,uOpaque,uPix,uSizePx; flat out vec3 col; /*probe-out*/
void main(){ gl_Position=vec4(2,2,2,1); gl_PointSize=1.; col=vec3(0); /*probe-zero*/ int row=gl_VertexID/uPer,k=gl_VertexID%uPer; vec4 A=texelFetch(tRow,ivec2(0,row),0),B=texelFetch(tRow,ivec2(1,row),0); bool plunge=B.w>.5;
  float j=hash(uint(gl_VertexID)),fk=float(k),q=uTime/A.z+(plunge?(fk+j)/float(uPer):float(k%3)/3.),c=floor(q),x=q-c,age=x*A.z,slack=127.*A.w-A.z,s0=plunge?0.:slack*fract(fk*.754877666+hash(uint(row)+7u));
  float ph0=TAU*fract((fk+hash(uint(gl_VertexID)*3u+1u))/float(uPer)*(plunge?float((uPer*5)/8|1):1.)+hash(uint(row)*31u+uint(int(c)+4096)*7919u)),t=min((s0+age)/A.w,126.999); int i=int(t); float f=t-float(i);
  vec4 X=texelFetch(tOrbit,ivec2(i,row),0),Y=texelFetch(tOrbit,ivec2(i+1,row),0); float dz=(Y.y-X.y)/A.w; X=mix(X,Y,f); float r=X.x,z=X.y,ph=ph0+X.z+A.y*age; if(r>uR*.999||r<uRp*1.003) return;
  float w=plunge?smoothstep(0.,.08,x)*smoothstep(1.,.93,x):1.-cos(TAU*x); if(w<.004) return;
  // where on the screen does its light arrive? look up the plane point first, then shift for its height above the plane along the bent ray
  ph-=uSpin; vec2 uvp=vec2(ph/TAU,vR(r)); vec4 S=texture(tInv,uvp); if(S.a<.999) return; vec2 d=texture(tDir,uvp).xy*z; float lim=min(1.,.25*r/max(length(vec2(d.x,d.y*r)),1e-6)); d*=lim;
  float r2=max(r-d.x,uRp*1.002); S=texture(tInv,vec2((ph-d.y)/TAU,vR(r2))); if(S.a<.999) return; vec2 p=S.xy/uTan; if(abs(p.x)>1.01||abs(p.y)>1.01) return;
  float a2=uA*uA,s2=1.-z*z,g=r*r+a2,Sg=r*r+a2*z*z,D=r*r-2.*r+a2,ut=(B.x*(g*g-a2*D*s2)-2.*uA*r*B.y)/(Sg*D),up=(2.*uA*r*B.x+(Sg-2.*r)*B.y/s2)/(Sg*D);
  float drdz=texture(tDir,vec2((ph-d.y)/TAU,vR(r2))).x,lam=lambda(S.xy); vec2 sh=shifts(r,ut,X.w*ut,dz*ut,up,lam,drdz,uOrder==0?-1.:1.);
  /*probe*/ float r0=plunge?uIsco():A.x; float n=lump(textureLod(tNoise,noiseAt(log(r0),ph0,-B.w,c*3.+float(k%3)),0.));
  float v=vR(r),dv=1./(2.*max(v,.01)*(uR-uRp)),share=plunge?A.z*abs(X.w)/(uFall*float(uPer)):1./(B.z*float(uPer)),env=outer(r)*disk(r,1.).w;
  vec3 e=glow(disk(r,0.).x,sh)*env*n*w*uDust*min(S.z*dv*share/uPix,40.);
  if(uOrder==1){ vec2 m=(p*.5+.5)*uSize; float rf=texelFetch(m0,ivec2(m),0).x; if(rf>uRp&&rf<uR) e*=exp(-uOpaque*outer(rf)*disk(rf,1.).w); }
  if(max(e.r,max(e.g,e.b))<uCut()) return; gl_PointSize=uSizePx; col=e/(uSizePx*uSizePx); gl_Position=vec4(p-uJit*uShift(),0,1); }`
  .replace('uIsco()', 'uIsco').replace('uCut()', 'uCut').replace('uShift()', 'uShift').replace('uniform int uPer', 'uniform float uIsco,uCut; uniform vec2 uShift,uSize; uniform int uPer');
export const dustF = head + `flat in vec3 col; out vec4 o; void main(){ o=vec4(col,0); }`;

// ---- noise for the gas, and the sky ----
const perlin = `
float h2(ivec2 p,int s){ uint n=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*2246822519u; n=(n^(n>>13))*1274126177u; n^=n>>16; n*=0x85ebca6bu; n^=n>>13; return float(n>>8)/16777216.; }
float grad(ivec2 i,vec2 f,int s){ float a=TAU*h2(i,s); return dot(f,vec2(cos(a),sin(a))); }
float pn(vec2 p,int per,int s){ ivec2 i=ivec2(floor(p)); vec2 f=p-floor(p),u=f*f*f*(f*(f*6.-15.)+10.); 
  #define G(X,Y) grad(ivec2((i.x+X)%per,(i.y+Y)%per),f-vec2(X,Y),s)
  return mix(mix(G(0,0),G(1,0),u.x),mix(G(0,1),G(1,1),u.x),u.y); }`;
export const noise = head + perlin + `in vec2 uv; out vec4 o;
void main(){ float a=0.,b=0.,c=0.,w=.5; vec2 q=uv+.03*vec2(pn(uv*4.,4,91),pn(uv*4.,4,92)); for(int k=0;k<7;k++){ int p=3<<k; a+=w*pn(q*float(p),p,k); w*=.6; } w=.5; for(int k=0;k<6;k++){ int p=5<<k; float r=1.-abs(pn(q*float(p),p,k+20))*2.6; b+=w*r*r; w*=.55; } for(int k=0;k<3;k++){ int p=48<<k; c+=pn(uv*float(p),p,k+40)*.6; }
  o=vec4(.5+a*.95,clamp(b*.95-.12,0.,1.),.5+c,.5+1.3*pn(uv*2.,2,60)+.5*pn(uv*5.,5,61)); }`;
const sphere = `
float h3(ivec3 p,int s){ return h2(ivec2(p.x+p.z*1471,p.y-p.z*911),s); }
float n3(vec3 p,int s){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ ivec3 c=ivec3(k&1,(k>>1)&1,k>>2); vec3 w=mix(1.-f,f,vec3(c)); r+=w.x*w.y*w.z*h3(i+c,s); } return r; }
float fbm(vec3 p,int s,int m){ float a=0.,w=.5; for(int k=0;k<m;k++){ a+=w*n3(p,s+k); p=p*2.03+7.1; w*=.52; } return a; }`;
// the Milky Way, painted once by formula onto a map of the whole sky: a = how many faint stars live there
export const milky = head + perlin + sphere + `in vec2 uv; out vec4 o; void main(){ float t=uv.y*PI,f=uv.x*TAU; vec3 d=vec3(sin(t)*cos(f),sin(t)*sin(f),cos(t));
  vec3 gp=normalize(vec3(.42,-.62,.66)),gc=normalize(cross(gp,vec3(.3,.8,.2))); float lat=dot(d,gp)+.035*(fbm(d*2.6+3.,71,4)-.5),band=exp(-lat*lat*26.),core=exp(-3.6*(1.-dot(d,gc)));
  float cl=fbm(d*4.+4.,3,6),fine=fbm(d*21.,31,5),du=fbm(d*vec3(5.5,5.5,6.)+20.+.6*fbm(d*9.,51,3),11,8); float lane=smoothstep(.40,.62,du+.2*exp(-lat*lat*190.)-.05)*exp(-lat*lat*30.);
  float mw=band*(.2+1.5*core)*(.15+2.6*cl*cl)*(.55+.9*fine)*(1.-.93*lane); o=vec4(mw*mix(vec3(.62,.74,1.),vec3(1.,.79,.55),clamp(core*1.1+lane*.6,0.,1.))*.036+vec3(.5,.6,1.)*.0006,clamp(.1+band*(.5+.5*core)*(1.-.85*lane),0.,1.)); }`;
export const stars = head + `in vec2 uv; out vec4 o; uniform sampler2D m2,tBB,tMilky; uniform float uSpin,uSky; uniform vec2 uPixA; ` + perlin + sphere + `
vec3 bb(float T){ return texelFetch(tBB,ivec2(clamp(log(T/300.)/6.50229,0.,1.)*511.,0),0).rgb; }
// cube-face cells: every cell can hold one star. A star is a point, so it is drawn with a fixed size on the screen and its light is multiplied by the lens magnification.
vec2 face(vec3 d,out int f){ vec3 a=abs(d); if(a.x>=a.y&&a.x>=a.z){ f=d.x>0.?0:1; return d.yz/d.x; } if(a.y>=a.z){ f=d.y>0.?2:3; return d.xz/d.y; } f=d.z>0.?4:5; return d.xy/d.z; }
vec3 unface(vec2 q,int f){ return normalize(f==0?vec3(1,q):f==1?-vec3(1,q):f==2?vec3(q.x,1,q.y):f==3?-vec3(q.x,1,q.y):f==4?vec3(q,1):-vec3(q,1)); }
void main(){ vec4 D=texelFetch(m2,ivec2(gl_FragCoord.xy),0); vec3 d0=D.xyz; float cs=cos(uSpin),sn=sin(uSpin); vec3 d=vec3(d0.x*cs-d0.y*sn,d0.x*sn+d0.y*cs,d0.z),dx=dFdx(d),dy=dFdy(d); if(dot(d0,d0)<.5){ o=vec4(0); return; } bool wild=max(dot(dx,dx),dot(dy,dy))>.002;
  vec3 e1=normalize(cross(d,abs(d.z)<.9?vec3(0,0,1):vec3(1,0,0))),e2=cross(d,e1); mat2 J=mat2(dot(dx,e1),dot(dx,e2),dot(dy,e1),dot(dy,e2)); float det=abs(determinant(J)),mag=min(uPixA.x/max(det,1e-14),25.);
  float sp=length(vec2(length(dx),length(dy))); vec4 mw=textureLod(tMilky,vec2(atan(d.y,d.x)/TAU+1.,acos(clamp(d.z,-1.,1.))/PI),clamp(log2(sp*1024./TAU+1e-5),0.,9.)); vec3 col=mw.rgb;
  if(det<4e-3&&det>1e-12&&!wild){ mat2 I=inverse(J); int f; for(int L=0;L<3;L++){ float N=L==0?14.:L==1?46.:130.; vec2 q=face(d,f)*N; ivec2 b=ivec2(floor(q-.5)); for(int k=0;k<4;k++){ ivec2 c=b+ivec2(k&1,k>>1); ivec3 id=ivec3(c,f*7+L*50); vec2 s=(vec2(c)+.1+.8*vec2(h3(id,1),h3(id,2)))/N; if(max(abs(s.x),abs(s.y))>1.) continue;
      if(h3(id,3)>(L==2?mw.a:.4+.5*mw.a)) continue; vec3 v=unface(s,f)-d; vec2 p=I*vec2(dot(v,e1),dot(v,e2)); float r2=dot(p,p); if(r2>30.) continue;
      float u=h3(id,4),lum=(L==0?.5:L==1?.055:.012)*pow(max(u,.004),-1.05),psf=exp(-r2*1.5)*.48+.0045/(1.+r2*.6)*smoothstep(30.,12.,r2); float ty=h3(id,5); float T=ty<.55?mix(3300.,6200.,ty/.55):mix(6200.,17000.,pow((ty-.55)/.45,2.2)); col+=bb(T)*lum*psf*mag*uPixA.y; } } }
  o=vec4(min(col*uSky,vec3(400.)),1); }`;

// ---- picture finishing ----
export const down = head + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform float uFirst; uniform vec2 uPart; void main(){ vec2 p=1./vec2(textureSize(t,0)); vec3 s=vec3(0); float w=0.; for(int i=0;i<9;i++){ vec2 k=vec2(i%3-1,i/3-1); vec3 c=min(texture(t,min(uv*uPart+k*p*1.2,uPart-p*.5)).rgb,vec3(3e3)); float q=(k.x==0.?2.:1.)*(k.y==0.?2.:1.); if(uFirst>.5) q/=1.+.25*max(c.r,max(c.g,c.b)); s+=c*q; w+=q; } o=vec4(s/w,1); }`;
export const up = head + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform float uK; void main(){ vec2 p=1./vec2(textureSize(t,0)); vec3 s=vec3(0); for(int i=0;i<9;i++){ vec2 k=vec2(i%3-1,i/3-1); s+=texture(t,uv+k*p).rgb*(k.x==0.?2.:1.)*(k.y==0.?2.:1.); } o=vec4(s/16.*uK,1); }`;
export const average = head + `in vec2 uv; out vec4 o; uniform sampler2D t,tOld; uniform float uN; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec3 c=min(texelFetch(t,i,0).rgb,vec3(2e3)); o=vec4(uN<1.5?c:mix(texelFetch(tOld,i,0).rgb,c,1./uN),1); }`;
export const finish = head + `in vec2 uv; out vec4 o; uniform sampler2D t,tBloom; uniform float uExp,uBloom; uniform vec2 uPart;
vec3 film(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
void main(){ vec3 c=mix(texture(t,uv*uPart).rgb,texture(tBloom,uv).rgb,uBloom)*uExp; c=film(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); o=vec4(c+(n-.5)/255.,1); }`;
export const lineV = head + `in vec4 p; out float a; void main(){ a=p.z; gl_Position=vec4(p.xy,0,1); }`;
export const lineF = head + `in float a; out vec4 o; uniform vec3 uCol; void main(){ o=vec4(uCol*a,0); }`;
