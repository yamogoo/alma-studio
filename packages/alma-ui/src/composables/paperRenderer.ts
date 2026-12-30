import { ShaderMount, getShaderColorFromString, meshGradientFragmentShader, ShaderFitOptions,
  type MeshGradientUniforms } from '@paper-design/shaders'
import type { MeshParameters } from '@alma-tokens/tokens/materials'

export function mountMesh(host: HTMLElement, params: MeshParameters, motion: boolean, frame: number) {
  function uniforms(p: MeshParameters) {
    return {
      u_colors: p.colors.map(c => getShaderColorFromString(c)), u_colorsCount: p.colors.length,
      u_distortion:p.distortion, u_swirl:p.swirl, u_grainMixer:p.grainMixer, u_grainOverlay:p.grainOverlay,
      u_fit:ShaderFitOptions.contain, u_scale:p.scale, u_rotation:0,
      u_originX:.5, u_originY:.5, u_offsetX:0, u_offsetY:0, u_worldWidth:0, u_worldHeight:0,
    } satisfies MeshGradientUniforms
  }
  const surface = new ShaderMount(host,meshGradientFragmentShader,uniforms(params),{},
    motion ? params.speed : 0,frame,Math.max(1, window.devicePixelRatio),1920*1080)
  let lastFrame=frame
  return {
    update(next:MeshParameters, animate:boolean, nextFrame:number) {
      surface.setUniforms(uniforms(next))
      surface.setSpeed(animate ? next.speed : 0)
      if(nextFrame!==lastFrame)surface.setFrame(nextFrame)
      lastFrame=nextFrame
    },
    destroy:()=>surface.dispose(),
  }
}
