import * as T from "./vendor/three.module.js";
// Angular Schwarzschild null geodesics, u = Rs/r. Cluster samples on
// both sides of the critical impact parameter to resolve winding rays.
function paths() {
  const n = 3072,
    m = 640,
    h = 12 / (m - 1),
    data = new Float32Array(n * m * 2);
  const force = (u) => u * (1.5 * u - 1);
  for (let i = 0; i < n; i++) {
    const q = (i - 768) / (i < 768 ? 768 : 2303);
    const b =
      1.5 * Math.sqrt(3) + (q < 0 ? -1.5 * Math.sqrt(3) * q * q : 256 * q ** 4);
    let u = 0,
      v = 1 / Math.max(b, 1e-5),
      angle = 0;
    for (let j = 0; j < m; j++) {
      data[2 * (j * n + i)] = Math.min(1.01, u);
      if (u >= 1 || u < 0) continue;
      const a = force(u),
        v2 = v + (h * a) / 2,
        a2 = force(u + (h * v) / 2);
      const v3 = v + (h * a2) / 2,
        a3 = force(u + (h * v2) / 2);
      const v4 = v + h * a3,
        a4 = force(u + h * v3);
      u += (h * (v + 2 * v2 + 2 * v3 + v4)) / 6;
      v += (h * (a + 2 * a2 + 2 * a3 + a4)) / 6;
      angle += h;
      if (u < 0) angle -= u / v;
    }
    for (let j = 0; j < m; j++) data[2 * (j * n + i) + 1] = angle - Math.PI;
  }
  const tex = new T.DataTexture(data, n, m, T.RGFormat, T.FloatType);
  tex.needsUpdate = true;
  return tex;
}
const vertexShader = `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fragmentShader = `
varying vec2 uv0;
uniform sampler2D lut;
uniform mat3 basis;
uniform vec3 eye;
uniform float sceneScale,aspect,fov,t,lens,temp,density,bright,stars,spin,showDisk,showSky,rot,field;
float hash(vec2 p){
vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){
float a=0.,s=.5;
for(int i=0;i<6;i++){a+=s*noise(p);p=mat2(1.61,1.23,-1.23,1.61)*p+17.;s*=.51;}return a;}
// Filter the star footprint in direction space before the HDR pass.
vec3 sky(vec3 d){
 vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
 float n=fb(p*4.),cloud=fb(p*12.+n*3.);
 float belt=exp(-9.*abs(d.y-.53*d.x+.32+.5*(n-.5)));
 float dust=fb(p*32.+cloud*5.);
 vec3 col=vec3(.00042,.00072,.0016)+mix(vec3(.018,.052,.135),vec3(.16,.072,.054),smoothstep(.35,.8,n))*pow(cloud,3.)*(.14+2.8*belt)*smoothstep(.17,.66,dust);
 // Preserve the orientation of the lensed pixel footprint, including shear.
 vec2 dx=dFdx(p),dy=dFdy(p);
 for(int i=0;i<3;i++){
   float scale=49.+float(i)*79.;
   vec2 g=p*scale+vec2(13.37,27.8),id=floor(g);
   float h=hash(id),lum=hash(id+6.);
   vec2 delta=fract(g)-.16-.68*vec2(hash(id+7.),hash(id-4.));
   float sigma=scale*(.00025+.00034*pow(lum,8.));
   mat2 cov=mat2(sigma*sigma)+.10*scale*scale*(outerProduct(dx,dx)+outerProduct(dy,dy));
   float r=max(0.,dot(delta,inverse(cov)*delta));
   float k=(exp(-.5*r)+.012*exp(-.08*r)*pow(lum,12.))*sigma*sigma/sqrt(max(1.e-12,determinant(cov)));
   col+=mix(vec3(.42,.65,1.),vec3(1.,.72,.44),hash(id+19.))*step(1.-stars*(.067+.14*belt),h)*k*(.085+pow(lum,7.)*4.);
 }
 vec2 z=fract(p*.61+vec2(.77,.31))-.5;z.y=(z.y+.44*z.x)*2.7;
 float l=length(z);col+=vec3(.45,.51,.82)*exp(-l*65.)*(.5+.3*sin(atan(z.y,z.x)*2.+l*170.)+cloud);
 return col;
}
const float PI=3.14159265,bc=2.59807621;
vec2 path(float b,float phi){
 float x=b<bc?768.-768.*sqrt(max(0.,1.-b/bc)):768.+2303.*sqrt(sqrt((b-bc)/256.));
 vec2 p=clamp(vec2(x,phi*53.25),vec2(0),vec2(3071,639));
 ivec2 i=ivec2(min(p,vec2(3070,638)));vec2 f=p-vec2(i);
 return mix(mix(texelFetch(lut,i,0).rg,texelFetch(lut,i+ivec2(1,0),0).rg,f.x),mix(texelFetch(lut,i+ivec2(0,1),0).rg,texelFetch(lut,i+1,0).rg,f.x),f.y);
}
// Angular offset from infinity to a static observer. Substitute
// u = (1-x²)/dist to regularize the tangential endpoint.
float offset(float dist,float b){
 float sum=0.,k=b/dist;
 for(int i=0;i<8;i++){
   float x=(float(i)+.5)*.125,y=1.-x*x;
   sum+=x*inversesqrt(max(.000001,1.-k*k*y*y*(1.-y/dist)));
 }
 return sum*k*.25;
}
float eddies(float angle,float r,float clock){
 float a=angle-clock*2./(pow(r,1.5)+.45*spin)+2.2*log(r);
 vec2 v=vec2(cos(a),sin(a));
 float curl=fb(v*(2.+r*.6)+vec2(r*.91,-r*1.14));
 vec2 q=vec2(4.8*r+2.4*curl,4.*v.y+2.*v.x+curl*2.);
 return .55*curl+.7*fb(q)+.11*noise(q*11.+curl)+.07*noise(q*24.);
}
// Local circular flow and photon angular momentum. Transfer bolometric
// intensity with g^4, with a separate display palette for temperature.
vec4 disk(float r,vec3 pos,float L,float thickness){
 float inner=3.65-1.65*spin;
 if(r<inner*.91||r>16.||thickness<=0.)return vec4(0);
 float angle=atan(pos.z,pos.x);
 float cycle=mod(rot,24.);
 float plasma=mix(eddies(angle,r,cycle),eddies(angle,r,mod(cycle+12.,24.)),.5+.5*cos(cycle*PI/12.));
 vec2 flow=vec2(cos(angle),sin(angle));
 float shear=fb(flow*9.+vec2(2.*r,plasma*4.)+sin(rot*.19));
 float filaments=noise(vec2(36.*r+plasma*3.+shear*4.,pos.z*7.+plasma*5.));
 float power=exp(5.15*(plasma-.754)+1.42*(shear-.5)+.54*(filaments-.5));
 float beta=min(.73,inversesqrt(2.*(r-1.)));
 float lapse=sqrt(1.-1./r);
 float mu=clamp(L*lapse/r,-1.,1.);
 float g=lapse*sqrt(1.-beta*beta)/((1.-beta*mu)*sqrt(max(.18,1.-1./length(eye))));
 float heat=temp*pow(inner/r,.83)*g;
 vec3 c=mix(vec3(1.,.034,.003),vec3(1.,.335,.045),smoothstep(.16,.64,heat));
 c=mix(c,vec3(1.,.86,.64),smoothstep(.59,1.23,heat));
 float edge=smoothstep(.91,1.08,r/inner)*(1.-smoothstep(8.,16.,r));
 float opacity=1.-exp(-density*edge*(.36+power)*thickness);
 return vec4(c*power*bright*pow(heat,4.)*5.4,opacity);
}
void main(){
 vec2 p=(uv0*2.-1.)*vec2(aspect,1.)*fov;
 vec3 ray=normalize(basis*vec3(p,-1)),o=normalize(eye);
 float dist=max(1.001,length(eye)),ct=clamp(dot(-o,ray),-1.,1.),theta=acos(ct);
 vec3 side=normalize(ray+ct*o+vec3(1e-8));
 float flatB=dist*sin(theta),b=flatB*inversesqrt(1.-1./dist);
 float shift=offset(dist,b),turn=path(b,0.).y;
 // Correct quadrature error against the tabulated incoming trajectory.
 // du/dphi follows from the conserved null-ray impact parameter.
 if(dist>1.51 && b>.01 && b<255. && abs(ct)>.035){
   float error=1./dist-path(b,shift).x;
   shift+=clamp(error*b/abs(ct),-.035,.035);
 }
 float shadow=dist>1.5?step(b,bc)*step(0.,ct):max(step(0.,ct),step(bc,b));
 float escapeAngle=ct>0.?shift-turn:PI-shift;
 vec3 dir=-o*cos(mix(theta,escapeAngle,lens))+side*sin(mix(theta,escapeAngle,lens));
 vec3 col=sky(dir)*(1.-shadow*showDisk)*showSky;
 float L=dot(cross(vec3(0,1,0),o),side)*b;
 float delta=abs(b-bc),width=max(.003,.54*length(vec2(dFdx(b),dFdy(b))));
 // Integrate the line across a pixel, retaining a narrow core at export size.
 float core=sqrt(width*width+.000026);
 float ring=exp(-pow(delta/core,2.))*.014/core;
 float front=step(0.,ct*(dist-1.5));
 float approach=clamp(L/bc,-1.,1.);
 vec3 rim=mix(vec3(1.,.38,.105),vec3(1.,.86,.62),.5+.5*approach);
 col+=front*showDisk*bright*rim*(3.6*ring+.13*exp(-delta*27.))*(1.+.55*approach);
 float depth=shadow>.5?dist:1.e5;
 float phi=mod(atan(-o.y,side.y)+PI,PI);
 float grazing=1.-smoothstep(.022,.122,abs(o.y));
 for(int i=2;i>=0;i--){
   float angle=phi+float(i)*PI;
   float uFlat=sin(theta+angle)/max(.0001,flatB);
   float pathAngle=ct>0.?shift+angle:shift-angle;
   float uGR=path(b,pathAngle).x;
   // Once a ray has escaped, a negative extrapolation must not wrap
   // back onto an artificial image when lens strength is increased.
   if(lens>=1. && (uGR<=0.||uGR>=1.||pathAngle>12.))continue;
   float u=mix(uFlat,uGR,lens);
   if(u<=0.||u>=1.|| (ct<0.&&angle>shift)|| (i>0&&(b<bc||ct<0.)))continue;
   float opacity=i==0?1.:min(1.,lens);
   opacity*=1.-grazing*(1.-smoothstep(1.22,1.57,angle));
   float incidence=abs(side.y*cos(angle)-o.y*sin(angle))*b*u*sqrt(1.-u);
   vec4 c=disk(1./u,o*cos(angle)+side*sin(angle),L,opacity*clamp(.88/max(.08,incidence),1.1,2.6));
   if(c.a*showDisk>.35)depth=min(depth,length(o*dist-(o*cos(angle)+side*sin(angle))/u));
   col=mix(col,c.rgb,c.a*showDisk);
 }
 // Integrate a Gaussian vertical profile through the foreground at grazing incidence.
 if(grazing>0.&&ct>0.&&flatB<17.&&abs(ray.y)<.45){
   // Use projected depth to distribute samples, then retrieve the bent
   // radius for each angle. Integrate from the inner end towards the eye.
   float span=min(dist*ct,16.);
   float inner=3.65-1.65*spin;
   for(int j=0;j<20;j++){
     float z=(float(j)+.5)*span/20.;
     float a=max(0.,atan(flatB,z)-theta);
     vec3 point=o*cos(a)+side*sin(a);
     float h=point.y/.016;
     if(abs(h)<3.4){
       float u=mix(inversesqrt(z*z+flatB*flatB),path(b,shift+a).x,lens);
       float r=1./max(u,.0001);
       if(r<inner*.85||r>16.)continue;
       // Band-limit the optically thin atmosphere to the depth step.
       float s=rot*2./(pow(r,1.5)+.45*spin);
       vec2 flow=mat2(cos(s),-sin(s),sin(s),cos(s))*point.xz;
       float vapor=noise(flow*3.+vec2(h*1.2,r*.71));
       float edge=smoothstep(.85,1.22,r/inner)*(1.-smoothstep(7.,16.,r));
       float tau=.017*density*edge*exp(-.5*h*h)*grazing*span*(.32+vapor);
       float shiftG=sqrt(1.-1.5/r)/(1.-clamp(L/r,-1.,1.)*inversesqrt(2.*r));
       float heat=temp*shiftG*pow(inner/r,.83);
       vec3 emission=mix(vec3(1.,.06,.009),vec3(1.,.75,.4),smoothstep(.22,1.13,heat));
       col=mix(col,emission*bright*pow(heat,4.)*7.,(1.-exp(-tau))*showDisk);
     }
   }
 }
 if(ct>0.){
 if(field>.0){float s=abs(fract(b/(.22+side.y*side.y)+t*.35)-.5);col+=vec3(.11,.38,.66)*exp(-s*58.)*smoothstep(2.6,3.,b)*(1.-smoothstep(4.,9.,b));}
}
gl_FragDepth=depth<400. ? clamp(1.00005-.020001/max(.021,depth*sceneScale),0.,1.) : 1.;gl_FragColor=vec4(col,1.-shadow*smoothstep(.0,.22,bc-b)*(1.-smoothstep(.0,.12,col.r)));}`;
export function space(renderer, scene) {
  const quad = new T.PlaneGeometry(2, 2),
    uniforms = { lut: { value: paths() } };
  for (let k of "basis eye sceneScale aspect fov t lens temp density bright stars spin showDisk showSky rot field".split(
    " ",
  ))
    uniforms[k] = { value: 0 };
  let bg = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: true,
      depthWrite: true,
      depthFunc: T.AlwaysDepth,
    }),
  );
  bg.frustumCulled = false;
  bg.renderOrder = -100;
  scene.add(bg);
  const rt = new T.WebGLRenderTarget(2, 2, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  });
  let post = new T.Scene(),
    u = {
      src: { value: rt.texture },
      bloom: { value: 1 },
      exposure: { value: 1 },
    };
  let screen = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      vertexShader,
      uniforms: u,
      fragmentShader: `
varying vec2 uv0;uniform sampler2D src;uniform float bloom,exposure;
void main(){
 vec2 p=uv0;
 vec4 raw=textureLod(src,p,0.);
 vec3 c=raw.rgb,halo=vec3(0);
 for(int i=1;i<8;i++){
   float l=float(i);
   vec2 d=exp2(l)*.46/vec2(textureSize(src,0));
   vec3 g=.25*(textureLod(src,p+d,l).rgb+textureLod(src,p-d,l).rgb+
      textureLod(src,p+vec2(d.x,-d.y),l).rgb+textureLod(src,p+vec2(-d.x,d.y),l).rgb);
   halo+=g/(1.+.42*g)*(.096-.008*l);
 }
 c+=halo*vec3(1.,.69,.43)*bloom*raw.a;
 c*=exposure;
 // Soft shoulder with a warm highlight rolloff and cool shadow split.
 c*=mix(vec3(.88,.98,1.13),vec3(1.08,.94,.85),smoothstep(.002,.12,c.r));
 c=clamp(c*(1.95*c+.032)/(c*(1.96*c+.91)+.14),0.,1.);
float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
gl_FragColor=vec4(pow(c,vec3(.4545))*(1.-.65*dot(p-.5,p-.5))+.019*(grain-.5),1.);}`,
    }),
  );
  screen.frustumCulled = false;
  post.add(screen);
  return (cam, params) => {
    for (let k in params) if (uniforms[k]) uniforms[k].value = params[k];
    u.bloom.value = params.bloom;
    u.exposure.value = params.exposure;
    rt.setSize(renderer.domElement.width, renderer.domElement.height);
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(post, cam);
  };
}
