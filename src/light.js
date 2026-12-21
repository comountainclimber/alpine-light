import * as T from 'three';
import { noiseMap } from './terrain.js';

export const u = {
  splash: { value: new T.Vector4(0, 0, 0, -5) },
  night: { value: 0 },
  phase: { value: 0.3 },
  clock: { value: 0 },
  sun: { value: new T.Vector3() },
  grain: { value: noiseMap() },
  mirror: { value: null },
  resolution: { value: new T.Vector2() },
  widthScale: { value: 1 },
  sunSize: { value: 0.041 },
};
const common = `
uniform float night,phase,clock,widthScale,sunSize;
uniform sampler2D grain,mirror;
uniform vec3 sun;
uniform vec4 splash;
uniform vec2 resolution;
float sat(float f){return clamp(f,0.,1.);}

float tex(vec2 p){return texture(grain,(p+.5)/512.).r;}
float fbm(vec2 p){
  return .5*tex(p)+.25*tex(p*2.1+3.4)+.14*tex(p*4.4)+.073*tex(p*9.3)+.037*tex(p*19.);
}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float dusk(){return smoothstep(.32,1.,phase);}
vec3 blend(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,dusk()),c,night);}
float daylight(){return mix(1.-smoothstep(.64,.94,phase),.68+.32*phase,night);}
vec3 lightDir(){
  return normalize(vec3(mix(.93,-.5,night*phase),mix(.6-.70*phase,.30+.55*phase,night),-.21-.33*phase));
}
vec3 skyHaze(){
  return blend(vec3(1.,.67,.48),vec3(.95,.40,.37),mix(vec3(.35,.48,.68),vec3(.24,.44,.59),phase));
}
vec3 glow(){
  return blend(vec3(1.,.57,.20),vec3(1.,.26,.09),vec3(.29,.60,1.));
}
vec3 finish(vec3 c){
  return c+(hash(gl_FragCoord.xy)-.5)*.019;
}
`;

const vertex = `
attribute vec3 info;
varying vec3 vPos, vNormal, vInfo;
void main(){
  mat4 model=modelMatrix;
  #ifdef USE_INSTANCING
    model=modelMatrix*instanceMatrix;
  #endif
  vec4 wp=model*vec4(position,1.);
  vPos=wp.xyz;
  vNormal=mat3(model)*normal;
  vInfo=info;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
export function shader(code, opts = {}, vert = vertex) {
  return new T.ShaderMaterial({
    uniforms: u,
    vertexShader: vert,
    fragmentShader:
      common +
      `
    varying vec3 vPos, vNormal, vInfo;
    void main(){
      vec3 ray=normalize(vPos-cameraPosition);
      vec3 pos=vPos;

      float delta=length(ray-sun);
      ` +
      code +
      '\n}',
    ...opts,
  });
}

export function atmosphere(scene) {
  const sky = shader(
    `
    vec2 uv=ray.xy/(-ray.z);
    float y=max(0.,ray.y);

    vec3 high=blend(vec3(.185,.265,.536),vec3(.105,.105,.28),vec3(.011,.021,.085));
    vec3 mid=blend(vec3(.94,.51,.54),vec3(.55,.235,.44),vec3(.068,.135,.305));
    float early=(1.-night)*(1.-smoothstep(0.,.32,phase));
    high=mix(high,vec3(.16,.41,.73),early);
    mid=mix(mid,vec3(.84,.68,.71),early);
    vec3 color=mix(skyHaze()+early*vec3(0.,.09,.03),mid,smoothstep(.04,.285,y));
    color=mix(color,high,smoothstep(.173,.532,y));
    float beam=1.-smoothstep(.025,.71,delta);
    color+=glow()*(.095*beam+.11*exp(-4.*delta));
    color+=vec3(.035,.064,.045)*beam*(1.-night);
    // Long, wind-sheared cirrus. The second field picks out their sunlit edges.
    vec2 p=vec2(ray.x*5.4/(.42+y)+clock*.008,6.5/(.15+y));
    p.y+=fbm(p*vec2(.35,.52))*1.25;
    float f=fbm(p);
    float wisps=smoothstep(.485,.69,f)*smoothstep(.025,.16,y);
    float hot=sat((f-fbm(p+vec2(.015,-.24)))*5.+.31);
    vec3 cloudTint=blend(vec3(1.,.63,.53),vec3(.83,.28,.40),vec3(.16,.21,.38));
    vec3 clouds=mix(mid*.74,cloudTint+vec3(.14,.095,.045)*beam,hot+.18);
    clouds=mix(clouds,glow()+vec3(.21,.23,.23),.53*beam);
    color=mix(color,clouds,wisps*(.62-.33*night));
    if(night>0.){
      float dots=0.;
      for(int i=0;i<2;i++){
        float scale=(i==0?112.:235.);
        vec2 grid=uv*scale;
        vec2 id=floor(grid);
        float n=hash(id);
        float br=hash(id+203.);
        vec2 offset=fract(grid)-.22-.56*vec2(hash(id+65.),hash(id+60.));
        float radius=length(offset)/scale;
        float px=max(.00054,.61/resolution.y);
        if(n>.955){
          float a=(1.-smoothstep(px*.1,px*2.2,radius))*(.24+.76*br);
          dots+=(a+pow(br,20.)*.66*exp(-radius*590.)*(1.-smoothstep(.12,.235,radius*scale)))*(.78+.22*sin(clock*1.2+br*534.));
        }
      }
      color+=night*dots*smoothstep(.04,.24,y)*(1.-.75*wisps);
    }
    float edge=max(0.,delta-sunSize);
    float halo=exp(-edge*7.)*.25+exp(-edge*33.)*.37+exp(-edge*155.)*.26;
    color+=glow()*halo*mix(1.-dusk()*.29,.48,night);
    color+=vec3(.80,.83,.56)*exp(-edge*46.)*.25*(1.-night);
    gl_FragColor=vec4(finish(color),1.);
  `,
    { side: T.BackSide, depthWrite: false },
  );
  const vault = new T.Mesh(new T.SphereGeometry(1340, 40, 28), sky);
  vault.renderOrder = -3;
  scene.add(vault);
  const disc = shader(`
    vec3 n=normalize(vNormal);
    vec2 p=n.xy*3.4;
    float sea=smoothstep(.48,.62,fbm(p+3.6)+.12*(tex(p*9.)-.5));
    float rim=pow(1.-max(0.,dot(n,-sun)),3.);
    vec3 moon=vec3(.945,.975,1.)-vec3(.19,.15,.115)*(sea+.64*rim+.22*tex(p*12.));
    vec3 solar=mix(vec3(1.,1.,.99),vec3(1.,.89,.54),dusk());
    gl_FragColor=vec4(finish(mix(solar,moon,night)),1.);
  `);
  const orb = new T.Mesh(new T.SphereGeometry(1, 80, 56), disc);
  scene.add(orb);
  return orb;
}

export function mountainRock() {
  return shader(
    `
    if(pos.y<0.)discard;
    float tier=vInfo.x;
    float scale=tier<.5?2.67:tier<1.5?1.66:1.;
    vec3 p=(pos-vec3(0.,8.,0.))/scale+vec3(0.,8.,0.);
    float height=p.y;
    float ao=vInfo.y;
    // Each planar face catches the light as a unit.
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    float rough=.77;
    float green=smoothstep(.13,.69,n.y)*(1.-smoothstep(34.,66.,height));
    float snow=smoothstep(.665,.784,(height-42.)*.012+.72*n.y-.15*(ao-.68));
    vec3 key=lightDir();
    float direct=max(dot(key,n),0.);
    float slope=key.y/length(key.xz);
    float visible=smoothstep(-.082,.113,slope-vInfo.z);
    visible=mix(visible,1.,.55);
    direct=smoothstep(.03,.83,direct);
    float horizon=phase*phase*118.-8.;
    float sun=mix(visible*smoothstep(horizon-12.,horizon+9.,height+.061*p.x),.45+.55*ao,night);
    float bounce=clamp(.46+.48*n.y+.23*n.x+.37*ao,.19,1.2);
    vec3 rock=blend(vec3(.203,.18,.274),vec3(.192,.135,.256),vec3(.074,.121,.225));
    vec3 turf=blend(vec3(.10,.136,.12),vec3(.138,.103,.19),vec3(.034,.082,.138));
    vec3 ice=blend(vec3(.46,.428,.601),vec3(.494,.367,.615),vec3(.214,.33,.51));
    vec3 cliff=mix(rock,turf,green);
    vec3 base=mix(cliff*rough,ice,snow)*bounce*(.5+.53*ao);
    vec3 light=blend(vec3(1.,.49,.256),vec3(1.,.255,.112),vec3(.30,.53,.92));
    vec3 sunlight=mix(light*rough,mix(vec3(.74,.48,.29),vec3(.35,.45,.6),night),snow);
    vec3 color=base+sunlight*sun*pow(direct,.83)*mix(.83,.40,green);
    float mist=exp(-height*.032);
    float fog=.048+(2.-tier)*.268+.62*mist;
    float air=exp(-delta*5.1);
    vec3 haze=blend(vec3(.92,.502,.445),vec3(.746,.26,.36),vec3(.188,.286,.508));
    color=mix(color,haze,sat(fog)*mix(1.,.78,night));
    color+=air*glow()*(.44+.4*mist)*mix(1.,.39,night);
    color+=glow()*.39*exp(-max(0.,delta-sunSize)*16.)*(1.-night)*(1.-smoothstep(.82,1.,phase));
    gl_FragColor=vec4(finish(color),1.);
  `,
    { side: T.DoubleSide },
  );
}

export function lake() {
  const surface = shader(`
    vec2 screen=gl_FragCoord.xy/resolution;
    vec2 point=vec2(screen.x,1.-screen.y);
    float near=1.-smoothstep(16.,149.,-pos.z);
    float t=clock*.53;
    vec2 p=pos.xz*vec2(1.5,4.4);
    float ripple=tex(p+vec2(t*.73,t))-.5;
    float wave=ripple*.48+(tex(p*vec2(.4,.65)-vec2(t,t*.67))-.5)*.82+(tex(p*vec2(.13,.21)+t*.32)-.5)*.54;
    float chop=tex(p*vec2(1.66,2.13)+wave-t*.98)-.5;
    float dy=(wave*.046+chop*.022)*(.44+near*.82);
    vec2 deflect=vec2(.08*wave*(.1+near*.25),dy);
    float rings=0.;
    for(int i=0;i<2;i++){
      float age=splash.w-(i==0?0.:1.34);
      if(age>0.&&age<2.2){
        float d=length(pos.xz-vec2(splash[i],splash.z));
        float k=d-age*1.75;
        float waveFront=exp(-abs(k+.17)*3.5)*(1.-smoothstep(.24,2.2,age));
        deflect.y+=.061*waveFront*sin(k*18.);
        rings+=waveFront*smoothstep(.28,.97,cos(k*18.));
      }
    }
    vec3 reflected=texture2D(mirror,point+deflect).rgb;
    float facing=sat(-ray.y*2.4);
    vec3 water=blend(vec3(.088,.093,.20),vec3(.105,.073,.177),vec3(.018,.045,.114));
    vec3 color=mix(reflected*vec3(.95,.886,.92),water,facing*.68+.07);
    vec3 r=reflect(ray,vec3(0.,1.,0.));
    float dx=abs(r.x-sun.x+wave*.121+chop*.056);
    float trail=exp(-dx*23.)*exp(-abs(r.y-sun.y)*4.);
    color+=glow()*trail*(.19+wave*.27)*daylight();
    float glitter=smoothstep(.05,.32,wave+chop*.59);
    color+=mix(vec3(1.7,1.31,.62),vec3(.59,.85,1.),night)*smoothstep(.12,.49,trail)*glitter*1.24*daylight();
    color+=rings*vec3(.77,.52,.27);
    color+=(.02*wave+.023*chop)*near;
    gl_FragColor=vec4(finish(color),1.);
  `);
  const mesh = new T.Mesh(new T.PlaneGeometry(640, 300), surface);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = -150;
  return mesh;
}
