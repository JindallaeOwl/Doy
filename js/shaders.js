import * as T from 'three';
import { worldTex, clayTex, lutTex } from './textures.js';
export const G = { // 모든 재질이 공유하는 유니폼
  uRes: { value: new T.Vector2(720, 405) }, uBase: { value: new T.Vector2(480, 270) }, // uRes는 3D 화면, uBase는 총과 숫자의 도트 크기
  uTime: { value: 0 }, uFlick: { value: 1 },
  uLP: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, -99, 0, 1)) }, uLC: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector3()) },
  uWorld: { value: worldTex() }, uClay: { value: clayTex() }
};
const LIGHT = `uniform vec4 uLP[6];uniform vec3 uLC[6];
vec3 dyn(vec3 p,vec3 n){vec3 c=vec3(0);for(int i=0;i<6;i++){if(uLC[i].x<=0.)continue;vec3 d=uLP[i].xyz-p;float l=length(d),a=max(0.,1.-l/uLP[i].w);c+=uLC[i]*a*a*(.3+.7*max(0.,dot(n,d/max(l,.01))));}return c;}
vec3 band(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-4;return c*(floor(m*9.+.5)/9./m);}
vec3 fog(vec3 c,float d){return mix(c,vec3(.018,.01,.009),1.-exp(-d*d*.0011-d*.01));}`;
const HASH = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`;
const SNAP = `uniform vec2 uBase;vec4 snap(vec4 c,float g){vec2 r=uBase*.5/g;c.xy=floor(c.xy/c.w*r+.5)/r*c.w;return c;}`;
export const worldMat = new T.ShaderMaterial({
  uniforms: { ...G, uPit: { value: new T.Vector3() }, uAvg: { value: G.uWorld.value.userData.avg }, uSoft: { value: 0 } }, glslVersion: T.GLSL3, vertexShader: `${SNAP}${HASH}
in vec3 aBake,aFl;in vec3 aUV;uniform float uFlick,uTime;out vec3 vL,vP,vN,vUV;flat out float vA;
void main(){vec3 p=position;if(aUV.z==12.||aUV.z==14.){p.y+=.022*sin(uTime*1.3+p.x*1.7+p.z*.9)+.016*sin(uTime*2.1-p.z*2.3);}if(aUV.z==4.||aUV.z==7.||aUV.z>14.5){float s=sin(uTime*1.7+p.x*1.3+p.z*1.1+p.y*2.);p+=.035*s;}
vL=aBake+aFl*uFlick;vP=p;vN=normal;vUV=aUV;vec4 c=projectionMatrix*viewMatrix*vec4(p,1);gl_Position=snap(c,1.);}`,
  fragmentShader: `precision highp float;precision highp sampler2DArray;uniform sampler2DArray uWorld;uniform float uTime,uFlick,uSoft;uniform vec3 uPit,uAvg[${G.uWorld.value.userData.avg.length}];in vec3 vL,vP,vN,vUV;out vec4 o;${LIGHT}
void main(){vec3 u=vUV;float k=floor(uTime*9.)/9.;bool acid=abs(u.z-14.)<.1,liq=acid||abs(u.z-12.)<.1;if(liq){u.xy+=vec2(sin(k*.7+vP.z*1.3),cos(k*.6+vP.x*1.1))*.022+vec2(0.,k*.012);}
vec3 t=texture(uWorld,u,-.75).rgb;float far=smoothstep(3.,14.,distance(vP,cameraPosition));if(abs(u.z-13.)>.1){vec3 av=uAvg[int(u.z+.5)];t=mix(t,av,.45*far);if(uSoft>.5&&!liq){t=mix(t,vec3(dot(t,vec3(.35,.45,.2))),.22+.16*far)*(.92-.22*far);}} // 멀수록 무늬를 평균색으로 눌러 적의 윤곽이 묻히지 않게 한다
vec3 l=vL+dyn(vP,normalize(vN));if(liq){vec3 v=normalize(cameraPosition-vP);l*=.8+1.1*pow(1.-max(v.y,0.),3.);}if(acid)l=max(l,vec3(.5,.55,.4))*(.92+.08*sin(k*2.+vP.x+vP.z));if(abs(u.z-13.)<.1&&t.r>t.b*2.2&&t.r>.3)l=vec3(.95)*(.8+.2*uFlick);if(vP.y<uPit.y-.08&&all(greaterThan(vP.xz,uPit.xz-.09))&&all(lessThan(vP.xz,uPit.xz+3.09)))t*=exp((vP.y-uPit.y)*.95);o=vec4(fog(t*band(l)*1.45,distance(vP,cameraPosition)),1);}`
});
const CLAYV = `${SNAP}${HASH}in vec4 aCol;in float aMat;
#ifdef BATCH
in float aId;uniform highp sampler2D uData;flat out int vId;flat out vec3 bAmb,bKey;flat out vec4 bPar;flat out float bSeed;
#else
uniform float uSeed,uWob,uGrid;
#endif
out vec3 vO,vC,vW;out vec3 vN;flat out float vM;out float vAO;
#ifdef BONES
in vec3 aIA,aIF,aIK;uniform float uFlick;out vec3 vIA,vIK;
#endif
void main(){
#ifdef BATCH
int id=int(aId+.5);vId=id;vec4 d3=texelFetch(uData,ivec2(3,id),0),d4=texelFetch(uData,ivec2(4,id),0);bPar=texelFetch(uData,ivec2(5,id),0);bAmb=d3.xyz;bKey=d4.xyz;bSeed=d3.w;float uSeed=d3.w,uWob=d4.w,uGrid=bPar.x;
#endif
vec3 p=position;vec3 q=floor(p*90.+.5);vec3 j=vec3(h3(q+uSeed),h3(q.yzx+uSeed*1.7+3.),h3(q.zxy+uSeed*2.3+7.))-.5;
p+=j*uWob;
#ifdef BATCH
mat4 mm=transpose(mat4(texelFetch(uData,ivec2(0,id),0),texelFetch(uData,ivec2(1,id),0),texelFetch(uData,ivec2(2,id),0),vec4(0,0,0,1)));
#else
mat4 mm=modelMatrix;
#endif
#ifdef BONES
mm=mm*instanceMatrix;vIA=aIA+aIF*uFlick;vIK=aIK;
#endif
vec4 w=mm*vec4(p,1);vO=position;vC=aCol.rgb;vAO=aCol.a;vM=aMat;vW=w.xyz;vN=mat3(mm)*normal;gl_Position=snap(projectionMatrix*viewMatrix*w,uGrid);}`;
const CLAYF = `precision highp float;precision highp sampler2DArray;uniform sampler2DArray uClay;uniform vec2 uRes;
#ifdef BATCH
uniform highp sampler2D uData;flat in int vId;flat in vec3 bAmb,bKey;flat in vec4 bPar;flat in float bSeed;
#define uAmb bAmb
#define uKey bKey
#define uSeed bSeed
#define uDens bPar.y
#define uBlood bPar.z
#define uBurn bPar.w
#define HOLE(i) texelFetch(uData,ivec2(7+i,vId),0)
#else
#ifndef BONES
uniform vec3 uAmb,uKey;
#endif
uniform vec4 uHole[10];uniform int uNH;uniform float uBlood,uSeed,uDens,uBurn,uLive;
#define HOLE(i) uHole[i]
#endif
in vec3 vO,vC,vW,vN;flat in float vM;in float vAO;out vec4 o;${LIGHT}${HASH}
#ifdef BONES
in vec3 vIA,vIK;
#define uAmb vIA
#define uKey vIK
#endif
void main(){vec3 s=(floor(vO*uDens)+.5)/uDens;float rim=9.;
#ifdef BATCH
vec4 d6=texelFetch(uData,ivec2(6,vId),0);int uNH=int(d6.x+.5);float uLive=d6.y;
#endif
for(int i=0;i<uNH;i++){vec4 hq=HOLE(i);float d=distance(s,hq.xyz)+(h3(floor(vO*uDens))-.5)*.022-hq.w;rim=min(rim,d);}
if(rim<0.)discard;
vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
vec3 fn=abs(normalize(cross(dFdx(vO),dFdy(vO))));vec2 uv=fn.x>fn.y&&fn.x>fn.z?vO.zy:fn.y>fn.z?vO.xz:vO.xy;
float m=vM;vec3 tint=vC;if(!gl_FrontFacing||rim<.026){m=3.;tint=vec3(rim<.012&&gl_FrontFacing?1.25:.7);}
float lod=max(0.,log2(uDens*distance(vW,cameraPosition)*1.5/uRes.y)),dq=uDens/exp2(floor(lod+.5));vec3 t=textureLod(uClay,vec3(uv*uDens/64.,m),lod).rgb*tint;
if(m!=4.){float b=h3(floor(vO*dq*.34)+3.)*.55+h3(floor(vO*dq)+9.)*.45;if(b<uBlood)t=mix(t,vec3(.34,.03,.025),.8);}
if(m==4.){o=vec4(vC*(.85+.3*h3(vec3(uSeed))),1);return;}
float em=0.;if(uBurn>0.){float b=h3(floor(vO*uDens*.3)+5.)*.6+h3(floor(vO*uDens)+2.)*.4,k=uBurn-b;if(k>0.){t=mix(t,vec3(.045,.036,.032),.92);em=smoothstep(.09,.0,k)*step(.55,h3(floor(vO*uDens)+floor(uSeed)));}}
float hl=dot(n,normalize(uKey+vec3(0,.35,0)))*.5+.5;vec3 l=(uAmb*1.15+.07)*(.3+1.0*hl*hl)+dyn(vW,n);
vec3 v=normalize(cameraPosition-vW);float wet=(m==3.||m==5.)?pow(max(0.,dot(reflect(-v,n),normalize(uKey+vec3(0,.6,0)))),7.)*.7:0.;
float D=distance(vW,cameraPosition);vec3 c=(t*1.85+wet)*band(l)*mix(.22,1.,vAO)+em*vec3(1.1,.34,.06);
if(uLive>0.){ // 살아 있는 적: 멀수록 창백해지고 가장자리에 빛이 돌며, 안개에 덜 묻힌다
float far=smoothstep(3.,14.,D);c=mix(c,vec3(dot(c,vec3(.4,.45,.15)))*vec3(1.12,1.08,.92),uLive*.3*far)*(1.+uLive*.4*far);
float e=1.-abs(dot(n,v));c+=uLive*step(.5,e)*e*(.07+.27*far)*vec3(.82,.86,.68);D*=1.-.55*uLive;}
o=vec4(fog(c,D),1);}`;
export function clayMat(o = {}) {
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3, side: T.DoubleSide, vertexShader: CLAYV, fragmentShader: CLAYF,
    uniforms: { ...G, uAmb: { value: new T.Vector3(.4, .35, .3) }, uKey: { value: new T.Vector3(0, 1, 0) }, uSeed: { value: 1 }, uWob: { value: o.wob ?? .004 }, uGrid: { value: o.grid ?? 1.6 }, uDens: { value: o.dens ?? 56 }, uBlood: { value: o.blood ?? 0 }, uBurn: { value: 0 }, uLive: { value: 0 }, uNH: { value: 0 }, uHole: { value: Array.from({ length: 10 }, () => new T.Vector4()) } }
  });
}
export const boneMat = clayMat({ wob: 0, blood: .07 }); boneMat.defines = { BONES: 1 };
export const batchMat = clayMat(); batchMat.defines = { BATCH: 1 }; batchMat.uniforms = { ...G, uData: { value: null } };
export const flameMat = new T.ShaderMaterial({ // 불꽃: 초당 12장으로 끊기는 로우폴리 불길. 끝으로 갈수록 구멍이 난다
  uniforms: G, glslVersion: T.GLSL3, side: T.DoubleSide, vertexShader: `${SNAP}${HASH}in vec4 aCol;in float aS;out vec3 vC,vW,vO;flat out float vS;void main(){vec3 p=position,q=floor(p*40.);p.xz+=(vec2(h3(q+aS),h3(q.zxy+aS+3.))-.5)*.16*(.3+p.y);vec4 w=instanceMatrix*vec4(p,1);vC=aCol.rgb;vO=position;vS=aS;vW=w.xyz;gl_Position=snap(projectionMatrix*viewMatrix*w,1.);}`,
  fragmentShader: `precision highp float;in vec3 vC,vW,vO;flat in float vS;out vec4 o;${LIGHT}${HASH}void main(){float h=h3(floor(vW*34.)+floor(vS));if(h<vO.y*.75-.12)discard;vec3 c=mix(vC,vC*vec3(1.2,.62,.35),step(.6,h));o=vec4(fog(c,distance(vW,cameraPosition)),1);}`
});
export const nailMat = new T.ShaderMaterial({
  uniforms: G, glslVersion: T.GLSL3, vertexShader: `${SNAP}in vec3 aL;out vec3 vL,vW,vN,vO;void main(){vec4 w=instanceMatrix*vec4(position,1);vO=position;vL=aL;vW=w.xyz;vN=mat3(instanceMatrix)*normal;gl_Position=snap(projectionMatrix*viewMatrix*w,1.);}`,
  fragmentShader: `precision highp float;in vec3 vL,vW,vN,vO;out vec4 o;${LIGHT}${HASH}void main(){vec3 n=normalize(vN);float h=h3(floor(vO*160.)+2.);vec3 t=mix(vec3(.62,.6,.57),vec3(.4,.2,.1),step(.72,h));if(vO.y<-.02)t=vec3(.3,.04,.03);vec3 l=(vL*1.3+.12)*(.55+.45*n.y)+dyn(vW,n);o=vec4(fog(t*band(l)*1.6,distance(vW,cameraPosition)),1);}`
});
export const dropMat = new T.ShaderMaterial({
  uniforms: G, glslVersion: T.GLSL3, vertexShader: `${SNAP}in vec3 aC;out vec3 vC,vW;void main(){vec4 w=instanceMatrix*vec4(position,1);vC=aC;vW=w.xyz;gl_Position=snap(projectionMatrix*viewMatrix*w,1.);}`,
  fragmentShader: `precision highp float;in vec3 vC,vW;out vec4 o;${LIGHT}void main(){o=vec4(fog(vC,distance(vW,cameraPosition)),1);}`
});
// 핏자국: 픽셀 격자에 맞춘 절차적 얼룩. type 0 튐, 1 흘러내림, 2 웅덩이
export const decalMat = new T.ShaderMaterial({
  uniforms: G, glslVersion: T.GLSL3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: `${SNAP}
in vec4 aP,aA,aB;in vec3 aN,aL;in float aT;uniform float uTime;out vec3 vW,vL;out vec2 vQ;flat out vec4 vB,vA;flat out float vAge,vS;flat out vec3 vNn;
void main(){vec3 n=aN,t=abs(n.y)>.5?vec3(1,0,0):vec3(n.z,0,-n.x),b=abs(n.y)>.5?vec3(0,0,1):vec3(0,1,0);float age=uTime-aA.y,r=aP.w;
if(aA.x>1.5)r*=min(1.,.25+age*.12);vec2 q=position.xy*2.;if(aA.x==1.&&q.y<0.)q.y*=1.+min(age*.35,2.6);
vec3 w=aP.xyz+(t*q.x+b*q.y)*r+n*.008;vQ=q*r;vS=r;vB=aB;vA=aA;vAge=age;vW=w;vL=aL;vNn=n;vec4 c=projectionMatrix*viewMatrix*vec4(w,1);gl_Position=snap(c,1.);}`,
  fragmentShader: `precision highp float;in vec3 vW,vL;in vec2 vQ;flat in vec4 vB,vA;flat in float vAge,vS;flat in vec3 vNn;out vec4 o;${LIGHT}${HASH}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float s=vA.z*91.;return mix(mix(h3(vec3(i,s)),h3(vec3(i+vec2(1,0),s)),f.x),mix(h3(vec3(i+vec2(0,1),s)),h3(vec3(i+vec2(1,1),s)),f.x),f.y);}
void main(){vec2 a=abs(vNn.y)>.5?vW.xz:vec2(abs(vNn.z)>.5?vW.x:vW.z,vW.y);if(a.x<vB.x||a.x>vB.y||a.y<vB.z||a.y>vB.w)discard;
vec2 q=(floor(vQ*40.)+.5)/40.;float r=length(q)/vS,k;
float ang=atan(q.y,q.x);k=.42+.6*(n2(vec2(ang*3.2+9.,2.))-.5)+.7*(n2(q*16.)-.5)-r;
if(vA.x<.5)k=max(k,(.96-r)*step(.8,h3(vec3(floor(q*20.),vA.z*7.)))*.4);
if(vA.x==1.&&q.y<0.){float cx=floor(q.x*22.);float l=h3(vec3(cx,vA.z*50.,1.));l=l>.55?l*l:0.;float w=step(abs(q.x)/vS,.55);k=max(k,w*(l*min(vAge*.35,2.6)*vS+.35*vS+q.y));}
if(vA.x>1.5)k=.72+.55*(n2(q*5.)-.5)+.15*(n2(q*17.)-.5)-r;
if(k<=0.)discard;if(vA.x>2.5){if(h3(vec3(floor(q*30.),vA.z*9.))>k*4.)discard;o=vec4(fog(vec3(.03,.024,.022)*(min(band(vL+dyn(vW,vNn)),vec3(1.))+.3)+vec3(.9,.22,.03)*step(.86,h3(vec3(floor(q*40.),2.)))*max(0.,1.-vAge/9.),distance(vW,cameraPosition)),1);return;}float dry=clamp(vAge/50.,0.,1.);vec3 c=mix(k>.2+.25*n2(q*9.)?vec3(.17,.008,.01):vec3(.27,.014,.014),vec3(.1,.014,.012),dry);
vec3 l=vL+dyn(vW,vNn);if(vA.x>1.5||dry<.4){vec3 v=normalize(cameraPosition-vW);c+=.35*(1.-dry)*pow(max(0.,1.-abs(dot(v,vNn))),3.)*n2(q*14.);}
o=vec4(fog(c*(min(band(l),vec3(1.1))*1.5+.04),distance(vW,cameraPosition)),1);}`
});
// 손과 총 스프라이트: 3D 화면과 같은 저해상도 버퍼에 그려 같은 팔레트를 거친다
export const gunMat = new T.ShaderMaterial({
  uniforms: { ...G, uMap: { value: null }, uOff: { value: new T.Vector2() }, uSize: { value: new T.Vector2(340, 210) }, uLit: { value: new T.Vector3(1, 1, 1) }, uGore: { value: 0 }, uFull: { value: 0 } },
  glslVersion: T.GLSL3, depthTest: false, depthWrite: false, transparent: true, vertexShader: `uniform vec2 uBase,uOff,uSize;out vec2 vU;void main(){vU=uv;vec2 p=vec2(uv.x*uSize.x+floor(uBase.x*.5-uSize.x*.5),uv.y*uSize.y)+floor(uOff+.5);gl_Position=vec4(p/uBase*2.-1.,0,1);}`,
  fragmentShader: `precision highp float;uniform sampler2D uMap;uniform vec3 uLit;uniform float uGore,uFull;in vec2 vU;out vec4 o;${HASH}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(h3(vec3(i,1)),h3(vec3(i+vec2(1,0),1)),f.x),mix(h3(vec3(i+vec2(0,1),1)),h3(vec3(i+vec2(1,1),1)),f.x),f.y);}
void main(){vec4 t=texture(uMap,vU);if(t.a<.5)discard;vec2 p=floor(vU*vec2(340,210));float hot=step(.8,t.r)*step(.5,t.g)*uFull;float n=n2(p/17.)*.55+n2(p/6.)*.3+h3(vec3(p,2))*.15;
vec3 c=t.rgb;if(n<uGore*.62&&hot<.5)c=mix(vec3(.32,.012,.015),vec3(.6,.05,.04),step(.35,dot(t.rgb,vec3(.33)))*.8);o=vec4(hot>.5?t.rgb:c*uLit,1);}`
});
export const postMat = new T.ShaderMaterial({
  uniforms: { ...G, uSrc: { value: null }, uGun: { value: null }, uLut: { value: lutTex() }, uHurt: { value: 0 }, uDead: { value: 0 }, uFrame: { value: 0 }, uFade: { value: 0 }, uHeal: { value: 0 } }, glslVersion: T.GLSL3, depthTest: false,
  vertexShader: `out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy*2.,0,1);}`,
  fragmentShader: `precision highp float;precision highp sampler3D;uniform sampler2D uSrc,uGun;uniform sampler3D uLut;uniform vec2 uRes,uBase;uniform float uHurt,uDead,uFrame,uTime,uFade,uHeal;in vec2 vU;out vec4 o;${HASH}
float bay(ivec2 p){int x=p.x&3,y=p.y&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[y*4+x])+.5)/16.-.5;}
void main(){vec4 gn=texture(uGun,vU);bool gu=gn.a>.5;vec2 px=floor(vU*(gu?uBase:uRes));vec3 c=gu?gn.rgb:texture(uSrc,vU).rgb;vec2 d=vU-.5;
c=pow(max(c,0.),vec3(.8));float mx=max(c.r,max(c.g,c.b));if(mx>.62)c*=(.62+.36*(1.-exp(-(mx-.62)/.36)))/mx;c*=1.-dot(d,d)*.75;
float g=dot(c,vec3(.4,.5,.1));c=mix(c,vec3(g*1.25+.12,g*.16,g*.12),clamp(uHurt*(.35+dot(d,d)*2.2),0.,.9));c=mix(c,vec3(g*.9+.06,g*.06,g*.05),uDead);
float n=h3(vec3(px,3.))-.5; // 점무늬는 제자리에 둔다. 매번 옮기면 가만히 있어도 온 화면이 자글거려 눈이 아프다
c+=bay(ivec2(px))*.085+n*(.012+.02*g);c=mix(c,c*1.55+vec3(.1,.085,.03),uHeal);c*=1.-uFade;o=vec4(texture(uLut,clamp(c,0.,1.)*(31./32.)+.5/32.).rgb,1);}`
});
