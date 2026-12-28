// Draws the scene off-screen, then adds soft contact shadows from the depth buffer, tone mapping and a light vignette.
import * as THREE from 'three';
export class Finish {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { img: { value: this.rt.texture }, dep: { value: this.rt.depthTexture }, inv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, on: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D img,dep; uniform mat4 inv,proj; uniform vec2 res; uniform float on;
      vec3 at(vec2 q){ vec4 p=inv*vec4(vec3(q,texture2D(dep,q).x)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 c=texture2D(img,u).rgb;
        if(on>.5){ vec3 p=at(u); vec2 e=1./res; vec3 r=at(u+vec2(e.x,0.)),l=at(u-vec2(e.x,0.)),t=at(u+vec2(0.,e.y)),b=at(u-vec2(0.,e.y));
          vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b, n=normalize(cross(dx,dy));
          float spin=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), occ=0.;
          for(int i=0;i<20;i++){ float k=(float(i)+.5)/20., a=spin+float(i)*2.39996; float rad=.20*k; vec2 q=u+vec2(cos(a)*proj[0][0],sin(a)*proj[1][1])*rad*.5/-p.z; vec3 d=at(q)-p; float m=length(d)+1e-4; occ+=max(0.,dot(d,n)/m-.12)*smoothstep(.28,.05,m); }
          c*=1.-clamp(occ/20.*1.9,0.,.75); }
        vec2 v=u-.5; c*=1.-.32*dot(v,v); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        { vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.2126,.7152,.0722)); g=max(vec3(0.),mix(vec3(l),g,1.28)); g=pow(g,vec3(1.22))*1.12; gl_FragColor.rgb=g; }
        #include <colorspace_fragment>
      }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  size(w, h, pr) { this.rt.setSize(Math.round(w * pr), Math.round(h * pr)); this.mat.uniforms.res.value.set(w * pr, h * pr); }
  render(scene, over, camera) {
    const r = this.r, u = this.mat.uniforms; u.inv.value.copy(camera.projectionMatrixInverse); u.proj.value.copy(camera.projectionMatrix);
    r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, camera); r.setRenderTarget(null); r.render(this.scene, this.cam); r.autoClear = false; r.render(over, camera); r.autoClear = true;
  }
}
