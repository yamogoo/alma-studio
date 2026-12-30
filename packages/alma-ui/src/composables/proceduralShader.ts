import {algorithmIds,procedureSchema,type Procedure} from '@alma-tokens/tokens/procedural'
import type {Light} from './lighting'

const fields=[...new Set(algorithmIds.flatMap(id=>Object.keys(procedureSchema(id))))]
const fragment=`#version 300 es
precision highp float;
out vec4 pixel;
uniform vec2 resolution,bounds, pointerPos;
uniform float clock, params[${fields.length}], quality, corner;
uniform int kind, countColors, gradientKind, lightCount;
uniform float lightKind[8];
uniform vec4 palette[8], source[8], tint[8], channels[8];
${fields.map((k,i)=>'#define p_'+k+' params['+i+']').join('\n')}
const float PI=3.14159265;
float random(vec2 v){return fract(sin(dot(v,vec2(14.19,73.57))+p_seed)*41731.16);}
float noise(vec2 v){
 vec2 i=floor(v),u=fract(v);u=u*u*(3.-2.*u);
 return mix(mix(random(i),random(i+vec2(1,0)),u.x),mix(random(i+vec2(0,1)),random(i+1.),u.x),u.y);
}
float clouds(vec2 v){
 float a=.5,s=0.;
 for(int i=0;i<8;i++){
   s+=noise(v)*a;a*=.5;v=mat2(1.6,1.2,-1.2,1.6)*v+1.7;
   if(float(i+1)>=min(p_detail,quality))break;
 }
 return s;
}
vec4 ramp(float u){
 float s=clamp(u,0.,1.)*float(countColors-1);
 int i=int(s);
 return mix(palette[i],palette[min(countColors-1,i+1)],fract(s));
}
float sdf(vec2 z){
 vec2 d=abs(z)-bounds*.5+corner;
 return length(max(d,0.))+min(max(d.x,d.y),0.)-corner;
}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 uv.y=1.-uv.y;
 vec2 z=(uv-.5)*bounds;
 float t=clock*2.*PI;
 float a=radians(p_angle);
 vec2 v=(uv-.5)/max(.1,p_scale);
 v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
 float f=clouds(v*3.+vec2(sin(t),cos(t)));
 float k=.5;
 vec4 col=palette[0];
 if(kind==0){
   vec2 q=v+.5-vec2(p_originX,p_originY);
   k=gradientKind==1?length(q)*1.5:gradientKind==2?atan(q.y,q.x)/(2.*PI)+.5:q.y+.5;
   k+=p_warp*(f-.5)+p_flow*.2*sin(t+k*4.);
   col=ramp((mix(k,smoothstep(0.,1.,k),p_softness)-.5)*p_contrast+.5);
 }else if(kind==1||kind==2){
   float sum=0.;col=vec4(0.);
   float total=kind==1?p_count:p_points;
   for(int i=0;i<32;i++){
     if(float(i)>=total)break;
     float angle=float(i)*2.4+p_seed*.35;
     vec2 center=.34*vec2(cos(angle+t*p_drift),sin(angle*1.7+t*p_drift));
     float d=length(v-center+vec2(f-.5)*p_warp*.5);
     float weight=exp(-d*d*(18.-12.*p_softness)/(p_spread+p_size+.12));
     col+=palette[i%countColors]*weight;sum+=weight;
   }
   col/=max(.0001,sum);
   if(kind==1)col=mix(col,palette[countColors-1],p_blend*exp(-distance(uv,pointerPos)*6./(.1+p_pointerSize)));
   else col.rgb=(col.rgb-.5)*p_contrast+.5;
 }else if(kind==3){
   float folds=(v.x+.26*f+.09*sin(v.y*5.+t))*p_folds*PI;
   float shine=pow(abs(cos(folds+radians(p_lightAngle))),mix(16.,2.,p_softness));
   col=mix(ramp(.38+.34*sin(folds)),palette[countColors-1],shine*p_sheen);
 }else if(kind==4){
   float d=clouds(v*4.+p_distortion*f+sin(t*(1.1-p_viscosity)));
   k=sin(11.*d+4.*v.x+sin(t))*p_contrast;
   col=ramp(.5+.5*mix(k,tanh(k*4.),p_polish));
 }else if(kind==5){
   float u=(v.x+v.y*p_tilt*.25)*p_count;
   float b=fract(u),lens=sin(b*PI);
   col=ramp(.5+v.y+(b-.5)*p_depth+.12*sin(floor(u)*p_stagger+t));
   col.rgb+=pow(lens,8.-7.*p_softness)*p_sheen*.22+p_spotlight*.5*exp(-5.*distance(uv,pointerPos));
 }else if(kind==6){
   vec2 q=v*(1.+4.*p_density)+vec2(cos(radians(p_direction)),sin(radians(p_direction)))*t*.2;
   float field=clouds(q+vec2(cos(f*9.+t),sin(f*9.+t))*p_curl+p_stir*f);
   col=ramp(smoothstep(.45-p_diffusion*.35,.5+p_diffusion*.4,field+p_spread-.5));
 }else if(kind==7){
   k=v.x*p_bands+f*p_folds+sin(t)*p_shift;
   col=ramp(.5+.5*sin(k));
   col.rgb+=.27*p_sheen*pow(abs(cos(k)),8.)+p_sparkle*step(.97,random(floor(z)))*f;
 }else if(kind==8){
   float heat=exp(-length(uv-pointerPos)/max(.01,p_radius));
   k=((f+.4*p_trail*heat)*(.7+p_spread)-.5)*p_contrast+.5;
   col=ramp(mix(k,floor(k*p_levels)/p_levels,p_contours));
   col.rgb+=p_lines*.4*smoothstep(.9,1.,fract(k*p_levels));
 }else{
   vec2 dz=vec2(1,0);
   float dist=abs(sdf(z));
   vec2 normal=normalize(vec2(sdf(z+dz)-sdf(z-dz),sdf(z+dz.yx)-sdf(z-dz.yx))+vec2(.00001));
   float bevel=exp(-dist/(p_bevelWidth*(.3+p_bevelSoftness)));
   float edge=exp(-dist/(.4+3.*p_edgeSoftness));
   float highlight=pow(max(0.,dot(normal,vec2(-.6,-.8))),1.+20.*p_specularSharpness);
   float shine=p_ambientReflection*.07+bevel*p_specularIntensity*highlight+edge*p_edgeHighlight;
   col=vec4(mix(col.rgb,palette[1].rgb,clamp(shine,0.,1.)),clamp(1.-p_transmission+shine,0.,1.));
   for(int i=0;i<8;i++){
     if(i>=lightCount||p_lighting==0.)break;
     vec2 delta=source[i].xy-z;
     float d=length(delta);
     if(lightKind[i]==1.)d=max(0.,d-source[i].z*.24);
     if(lightKind[i]==2.){
       delta=normalize(source[i].xy+vec2(.001));
       d=max(0.,dot(source[i].xy-z,delta));
     }
     float fall=pow(max(0.,1.-d/max(source[i].z,1.)),p_falloff*channels[i].w);
     float face=max(0.,dot(normal,normalize(delta+vec2(.001))));
     float scatter=p_scattering*channels[i].x*exp(-d/p_scatteringRadius)*(1.-p_absorption*.8);
     float reflectance=p_reflectivity*channels[i].y*pow(face,1.+5.*(1.-p_roughness))*bevel;
     float rim=exp(-dist/(1.+p_thickness*p_spread))*p_edgeReflectivity*channels[i].z;
     float light=min(p_maxIntensity,source[i].w*fall*(scatter+(rim+reflectance)*(.35+face))*(1.+p_refraction*.4));
     col.rgb+=light*tint[i].rgb;col.a+=light*.6;
   }
 }
 col.rgb=col.rgb*p_intensity+(random(floor(z))-.5)*p_grain*.3;
 col.a*=p_opacity*(1.-p_fade*length(uv-.5));
 pixel=clamp(col,0.,1.);
}`
export function program(gl:WebGL2RenderingContext){
 const handle=gl.createProgram()!
 function compile(type:number,source:string){
   const shader=gl.createShader(type)!
   gl.shaderSource(shader,source);gl.compileShader(shader)
   const error=gl.getShaderInfoLog(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(error??'Material shader')
   gl.attachShader(handle,shader);gl.deleteShader(shader)
 }
 compile(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
 compile(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(handle)
 if(!gl.getProgramParameter(handle,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(handle)??'Link failure')
 gl.useProgram(handle)
 const loc=new Map<string,WebGLUniformLocation|null>()
 function u(name:string){
   if(!loc.has(name))loc.set(name,gl.getUniformLocation(handle,name))
   return loc.get(name)!
 }
 const parser=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!
 const palette=new Map<string,number[]>()
 function color(value:string){
   if(!palette.has(value)){
     if(palette.size>128)palette.clear()
     parser.clearRect(0,0,1,1);parser.fillStyle=value;parser.fillRect(0,0,1,1)
     palette.set(value,Array.from(parser.getImageData(0,0,1,1).data,v=>v/255))
   }
   return palette.get(value)!
 }
 return {
  dispose:()=>gl.deleteProgram(handle),
  draw(p:Procedure,rect:DOMRect,radius:number,phase:number,pointer:number[],lights:Light[],detail:number,w:number,h:number){
   gl.viewport(0,0,w,h)
   gl.uniform2f(u('resolution'),w,h)
   gl.uniform2f(u('bounds'),rect.width,rect.height)
   gl.uniform2f(u('pointerPos'),pointer[0],pointer[1])
   gl.uniform1f(u('clock'),phase);gl.uniform1f(u('quality'),detail)
   gl.uniform1f(u('corner'),radius)
   gl.uniform1i(u('kind'),algorithmIds.indexOf(p.algorithm))
   gl.uniform1i(u('gradientKind'),['linear','radial','conic'].indexOf(p.gradient))
   gl.uniform1i(u('countColors'),p.colors.length)
   gl.uniform4fv(u('palette[0]'),p.colors.flatMap(color))
   gl.uniform1fv(u('params[0]'),fields.map(k=>p.values[k]??(k==='scale'?1:0)))
   gl.uniform1i(u('lightCount'),lights.length)
   if(lights.length){
     gl.uniform1fv(u('lightKind[0]'),lights.map(l=>l.type==='area'?1:l.type==='directional'?2:0))
     gl.uniform4fv(u('source[0]'),lights.flatMap(l=>[l.x-rect.left-rect.width/2,l.y-rect.top-rect.height/2,l.radius,l.intensity]))
     gl.uniform4fv(u('tint[0]'),lights.flatMap(l=>color(l.color)))
     gl.uniform4fv(u('channels[0]'),lights.flatMap(l=>[+(l.channels?.scattering!==false),+(l.channels?.reflection!==false),+(l.channels?.edgeReflection!==false),l.falloff]))
   }
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
}
