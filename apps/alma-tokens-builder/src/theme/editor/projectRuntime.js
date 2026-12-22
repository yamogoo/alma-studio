// Standalone browser adapter. No Vue, Builder, timers or DOM reads during import.
const controllers = new WeakMap()
export function mountProject(root, model, onFrame = () => {}) {
  controllers.get(root)?.dispose()
  const win = root.ownerDocument.defaultView
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)')
  const forced = win.matchMedia('(forced-colors: active)')
  const system = win.matchMedia('(prefers-color-scheme: dark)')
  const abort = new AbortController()
  const options = {signal: abort.signal}
  const policy = model.transition
  const palettes = model.palettes
  const names = Object.keys(palettes)
  const supports = win.CSS.supports('color','color-mix(in oklab, black, white)') && !!win.CSS.registerProperty && !!win.CSSScopeRule
  const saved = new Map()
  function write(key,value) {
    if(!saved.has(key)) saved.set(key,root.style.getPropertyValue(key))
    root.style.setProperty(key,value)
  }
  const paletteEnabled=root.hasAttribute('data-alma-palette')
  const syncPalette=()=>root.toggleAttribute('data-alma-palette',supports&&!forced.matches)
  syncPalette()
  const previous = root.getAttribute('data-alma-project')
  root.setAttribute('data-alma-project','')
  if(model.minimum != null)write('--project-min',model.minimum+'px')
  let current = names.includes(root.dataset.theme) ? root.dataset.theme : names.includes(model.initialTheme)?model.initialTheme:names[0]
  let progress=1, elapsed=1, frame=0, clock, start=palettes[current], end=start
  const keys=Object.keys(start)
  function paint(value) {
    progress=value
    write('--project-theme',value*100+'%')
    write('--project-pair',value<.5?'0%':'100%')
    onFrame(value)
  }
  function safePair(a,b,key) {
    const base=key.slice(0,key.lastIndexOf('-')+1)
    const luminance=color=>{
      if(!color?.startsWith('rgb('))return NaN
      const parts=color.match(/[.\d]+/g).map(Number)
      if(parts.length>3&&parts[3]<1)return NaN
      return parts.slice(0,3).reduce((sum,v,i)=>{
        const c=v/255
        return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
      },0)
    }
    const bg=[a,b].map(p=>luminance(p[base+'background']))
    const fg=[a,b].map(p=>luminance(p[base+'foreground']))
    const contrast=(high,low)=>(Math.min(...high)+.05)/(Math.max(...low)+.05)
    return Math.max(contrast(bg,fg),contrast(fg,bg))>=4.5
  }
  function pair(from,to) {
    start=from
    end=to
    for(const key of keys) {
      const channel=key.endsWith('border')?'Borders':key.endsWith('foreground')?'Text & Icons':'Background'
      // Opposite polarities switch together. The ring is never interpolated.
      const discrete=!policy.channels.includes(channel)||(channel!=='Borders'&&!safePair(from,to,key))
      const value=supports && !forced.matches ?
        'color-mix(in '+policy.space+', '+from[key]+', '+to[key]+' var(--project-'+(discrete?'pair':'theme')+'))' : to[key]
      write('--project-'+key,value)
    }
  }
  function pause(){
    win.cancelAnimationFrame(frame)
    clock?.cancel()
    clock=undefined
  }
  function finish(){
    pause()
    pair(end,end)
    paint(1)
  }
  function play(){
    pause()
    if((!policy.local&&root.parentElement?.closest('[data-alma-project]'))||!supports||policy.mode!=='Blend'||!policy.duration||reduced.matches||forced.matches||progress>=1){finish();return}
    clock=root.animate([],{duration:policy.duration,easing:policy.easing,fill:'both'})
    clock.currentTime=elapsed*policy.duration
    const tick=()=>{
      if(!clock)return
      elapsed=Number(clock.currentTime)/policy.duration
      paint(clock.effect.getComputedTiming().progress??1)
      if(clock.playState==='finished')finish()
      else frame=win.requestAnimationFrame(tick)
    }
    frame=win.requestAnimationFrame(tick)
  }
  function seek(from,to,value){
    if(!Object.hasOwn(palettes,from)||!Object.hasOwn(palettes,to))return
    pause()
    current=to
    root.dataset.theme=to
    pair(palettes[from],palettes[to])
    elapsed=value
    if(policy.easing!=='linear'&&policy.duration>0&&value>0&&value<1){
      const probe=new win.KeyframeEffect(root,[],{duration:1,easing:policy.easing,fill:'both'})
      const animation=new win.Animation(probe)
      let lo=0,hi=1
      for(let n=0;n<15;n++){
        elapsed=(lo+hi)/2
        animation.currentTime=elapsed
        if(probe.getComputedTiming().progress<value)lo=elapsed
        else hi=elapsed
      }
      animation.cancel()
    }
    paint(Math.min(1,Math.max(0,value)))
    if(reduced.matches||forced.matches||policy.mode==='Instant'||!policy.duration||!supports)finish()
  }
  function switchTheme(to,instant=false){
    if(current===to||!Object.hasOwn(palettes,to))return
    const colors=win.getComputedStyle(root)
    const snapshot=progress===1?end:Object.fromEntries(keys.map(key=>[key,colors.getPropertyValue('--project-'+key)]))
    current=to
    root.dataset.theme=to
    pair(snapshot,palettes[to])
    elapsed=0
    paint(0)
    if(instant)finish()
    else play()
  }
  pair(start,end)
  paint(1)
  const observer=new win.MutationObserver(()=>switchTheme(root.dataset.theme))
  observer.observe(root,{attributes:true,attributeFilter:['data-theme']})
  for(const media of [reduced,forced])media.addEventListener('change',()=>{syncPalette();if(media.matches)finish() },options)
  const modality=event=>{
    if(event.target.closest('[data-alma-project]')!==root)return
    const hover=model.hover.includes(event.pointerType)
    if(root.hasAttribute('data-alma-hover')!==hover)root.toggleAttribute('data-alma-hover',hover)
  }
  for(const event of ['pointerover','pointerdown','pointermove'])root.addEventListener(event,modality,options)
  const clear=()=>root.removeAttribute('data-alma-hover')
  win.addEventListener('blur',clear,options)
  root.addEventListener('pointercancel',clear,options)
  if(!root.dataset.theme)root.dataset.theme=current
  if(model.followSystem)system.addEventListener('change',()=>switchTheme(system.matches?'dark':'light',!policy.system),options)
  const controller={seek,play,pause,switchTheme,get progress(){return progress},dispose(){
    if(controllers.get(root)!==controller)return
    pause();observer.disconnect();abort.abort()
    clear()
    root.toggleAttribute('data-alma-palette',paletteEnabled)
    if(previous===null)root.removeAttribute('data-alma-project')
    else root.setAttribute('data-alma-project',previous)
    for(const [key,value] of saved)root.style.setProperty(key,value)
    controllers.delete(root)
  }}
  win.addEventListener('pagehide',event=>{if(!event.persisted)controller.dispose()},options)
  controllers.set(root,controller)
  return controller
}
