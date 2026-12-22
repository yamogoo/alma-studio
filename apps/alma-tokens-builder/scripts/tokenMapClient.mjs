import { selectRecipeStyles } from '@alma-tokens/tokens/recipe-styles'
import { defaults, entryAt, styleRefs } from './tokenMapGraph.mjs'

const el = id => document.getElementById(id)
const main = el('main')
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const all = (list,fn) => list.map(fn).join('')
const uniq = list => [...new Set(list)]
const fmt = n => n.toLocaleString('ru')
const json = data => '<pre>'+esc(JSON.stringify(data,null,2))+'</pre>'
const details = (label,body) => '<details><summary>'+esc(label)+'</summary>'+body+'</details>'
const pill = s => '<span class="pill">'+esc(s)+'</span>'
const button = (key,id,title,cls='jump') => '<button class="'+cls+'" data-'+key+'="'+esc(id)+'">'+title+'</button>'
const jump = id => button('token',id,'<code>'+esc(id)+'</code>')
const toRecipe = id => button('recipe',id,esc(id)+' ↗')
const options = (list,selected) => all(list,x=>'<option '+(selected===x?'selected':'')+'>'+esc(x)+'</option>')
const sub = (id,className='link') => button('token',id,'<code>'+esc(id)+'</code><br>'+value(id),className)
const axesRu = {appearance:'Оформление',density:'Плотность',platform:'Платформа',viewport:'Экран'}
let data,ctx,ids,entries,reverse,cache,request=0,chosen,view='overview',recipeId='Button'
let selection={}, needle='',family='',layer='',limit=50,trail=[]
const target = 'theme/default/models/surface/intent/accent/treatment/solid/prominence/high/state/default/background'

async function load(index) {
  const seq = ++request
  main.textContent = 'Загрузка данных…'
  el('download').disabled = true
  el('axes').replaceChildren()
  const bytes = Uint8Array.from(atob(profiles[index].payload), c=>c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const result = await new Response(stream).json()
  if (seq!==request) return
  data=result
  ctx=defaults(data)
  ids=Object.keys(data.nodes).sort()
  chosen=Object.hasOwn(data.nodes,chosen)?chosen:ids.find(id=>id===target||id.endsWith('-surface-accent-solid-high-default-bg'))??ids[0]
  selection={}
  trail=[]
  needle=layer=family=''
  limit=50
  el('axes').innerHTML=all(Object.entries(data.axes),([key,axis])=>
    '<label>'+esc(axesRu[key]??key)+'<select data-axis="'+key+'">'+options(axis.contexts,ctx[key])+'</select></label>')
  el('download').disabled=false
  indexGraph()
  render()
}

function indexGraph() {
  entries=new Map()
  reverse=new Map(ids.map(id=>[id,[]]))
  cache=new Map()
  for (const id of ids) {
    const entry=entryAt(data.nodes[id],ctx)
    entries.set(id,entry)
    for (const ref of entry.refs) reverse.get(ref).push(id)
  }
}

function resolved(id) {
  if (cache.has(id)) return cache.get(id)
  function resolve(v) {
    if (Array.isArray(v)) return v.map(resolve)
    if (!v || typeof v!=='object') return v
    if (v.alias) return (v.property??[]).reduce((x,k)=>x[k],resolved(v.alias))
    return Object.fromEntries(Object.entries(v).map(([k,a])=>[k,resolve(a)]))
  }
  const raw=entries.get(id).value
  const result=data.id==='vue'?raw.replace(/var\(\s*(--[\w-]+)\s*\)/g,(_,ref)=>resolved(ref)):resolve(raw)
  cache.set(id,result)
  return result
}

function value(id) {
  const v=resolved(id)
  let text=v
  if (v?.unit) text=v.value+v.unit
  else if (v?.colorSpace) text=v.colorSpace+'('+v.components.join(' ')+' / '+(v.alpha??1)+')'
  else if (typeof v==='object') text=JSON.stringify(v)
  const swatch=typeof text==='string' && /^(oklch|rgb|rgba|hsl)\([0-9 .,/%+-]+\)$|^#[\da-f]+$/i.test(text)
  return '<strong class="value"><code>'+(swatch?'<i class="swatch" style="background:'+esc(text)+'"></i>':'')+esc(text)+'</code></strong>'
}

function overview() {
  const stats=data.stats, css=data.id==='vue'
  const groups=new Map()
  let count=0
  for (const id of ids) {
    const key=data.nodes[id].family
    if (!groups.has(key)) groups.set(key,{n:0,targets:new Map()})
    const group=groups.get(key)
    group.n++
    for (const ref of entries.get(id).refs) {
      const name=data.nodes[ref].family
      group.targets.set(name,(group.targets.get(name)??0)+1)
      count++
    }
  }
  const first=ids.find(id=>id===target||id.endsWith('-surface-accent-solid-high-default-bg'))??ids[0]
  const height=ids.find(id=>id==='component/default/archetypes/control/size/md/height'||id.endsWith('-control-md-height'))
  const metric=(number,label)=>'<div><b>'+fmt(number)+'</b><small>'+label+'</small></div>'
  const groupBtn=(key,n)=>button('family',key,esc(key)+' <small>'+fmt(n)+'</small>','')
  main.innerHTML='<section><h1>Зависимости токенов</h1><p>'+
    (css?'Автономный профиль packages/tokens/css/alma.css. Значения рассчитаны для одной области CSS. Мобильное правило действует при ширине меньше 840 px.':
    'Core '+data.core+' · Конфигурация '+data.schema+' · Foundation '+esc(data.profile.id)+' v'+data.profile.version+' · '+esc(data.title))+
    '</p><div class="metrics">'+metric(stats.tokens,'токенов')+metric(count,'связей сейчас')+metric(stats.pairs,'разных пар во всех режимах')+
    metric(stats.contexts,'проверенных комбинаций')+(css?'':metric(stats.recipes,'рецептов'))+'</div>'+
    '<div class="row"><b>Проследить цепочку</b>'+button('token',first,'Фон Accent ↗','')+(height?button('token',height,'Высота Control md ↗',''):'')+(css?'':toRecipe('Button')+toRecipe('Input'))+'</div></section>'+
    '<section><h2>Какие семейства связаны</h2><p class="note">Слева указано число токенов в семействе. Стрелка ведёт от потребителя к источнику. Справа указано число прямых связей в выбранном контексте. Каждая пара учтена один раз.</p>'+
    all([...groups].sort((a,b)=>b[1].n-a[1].n),([key,g])=>'<div class="flow">'+groupBtn(key,g.n)+'<span>→</span><div class="row">'+
      (all([...g.targets].sort((a,b)=>b[1]-a[1]),([name,n])=>groupBtn(name,n))||'<small>Собственные значения</small>')+'</div></div>')+'</section>'+
    '<section><h2>Границы проверки</h2><p>Все токены этого источника проверены на циклы и отсутствующие ссылки в каждой комбинации осей. Смена источника заменяет весь граф. Совпадение CSS-имён между профилями не гарантирует совпадения значений.</p>'+
    (css?'<p>Здесь показаны объявления и ссылки var() из автономного файла. Локальные переменные компонентов, переопределения платформы и динамический код Vue в этот профиль не входят. Для рецептов выберите один из источников Builder.</p>':
    '<p>Web повторяет конфигурацию buildSystem. Во втором варианте включены все зарегистрированные компоненты с их штатной политикой. Отдельно доступны системные пресеты. Включены производные contrast. Личные проекты, дополнительные продуктовые пространства и отдельный генератор MD3 сюда не входят.</p>'+
    '<p>Связи соответствуют ссылкам реестра, включая opacity и поля составных значений. Вычисленные литералы завершают цепочку. Генерация палитры из ключевого цвета не является алиасом. Связи рецептов и градиентов учитываются отдельно.</p>'+
    '<p>Предупреждений источника — '+stats.warnings+'. Ошибок — '+stats.errors+'. Неполных рецептов — '+stats.partial.length+'.</p>'+
    details('Диагностика Builder ('+data.diagnostics.length+')',all(data.diagnostics,d=>'<p><code>'+esc(d.severity+' · '+d.id)+'</code><br>'+esc(d.message)+'</p>')))+
    '</section>'
}

function listTokens() {
  const words=needle.trim().toLowerCase().split(/\s+/)
  const hits=ids.filter(id=>{
    const n=data.nodes[id]
    if ((family && n.family!==family)||(layer&&n.layer!==layer)) return false
    const text=[id,n.publicPath,n.css,n.owner,n.sourcePath,n.category,n.type].join(' ').toLowerCase()
    return words.every(word=>text.includes(word))
  })
  el('hits').innerHTML='<div class="note">Найдено '+fmt(hits.length)+' из '+fmt(ids.length)+'</div>'+
    all(hits.slice(0,limit),id=>button('token',id,'<code>'+esc(id)+'</code>',id===chosen?'current':''))+
    (hits.length>limit?button('more','yes','Ещё 50',''):'')
}

function tokens() {
  const filter=(key,title,selected)=>'<select aria-label="'+title+'" id="'+key+'"><option value="">'+title+'</option>'+
    options(uniq(ids.map(id=>data.nodes[id][key])).sort(),selected)+'</select>'
  main.innerHTML='<div class="layout"><aside><input type="search" id="search" placeholder="ID, CSS, владелец…" aria-label="Поиск токенов" value="'+esc(needle)+'">'+
    filter('family','Все семейства',family)+filter('layer','Все слои',layer)+button('clear','yes','Сбросить фильтры')+'<div id="hits"></div></aside><article id="detail"></article></div>'
  listTokens()
  detail()
}

function tree(id) {
  const refs=entries.get(id).refs
  if (!refs.length) return ''
  return '<div class="tree">'+all(refs,ref=>'<div class="branch"><button data-token="'+esc(ref)+'">'+
    pill(data.nodes[ref].family)+' <code>'+esc(ref)+'</code><br>'+value(ref)+'</button>'+tree(ref)+'</div>')+'</div>'
}

function detail() {
  const node=data.nodes[chosen], current=entries.get(chosen)
  const direct=reverse.get(chosen), impact=new Set(direct)
  for (const id of impact) for (const user of reverse.get(id)) impact.add(user)
  const recipes=[],inventory=[]
  for (const r of data.recipes) {
    const refs=new Set()
    styleRefs([r.styles,data.overrides[ctx.appearance]?.[r.id]],id=>refs.add(id))
    const affected=[...refs].filter(id=>impact.has(id))
    if (refs.has(chosen)||affected.length) recipes.push(toRecipe(r.id)+(refs.has(chosen)?' напрямую':' через '+affected.length+' ссылок'))
    if (Object.values(r.tokenRefs).flat().includes(chosen)) inventory.push(toRecipe(r.id))
  }
  const gradients=Object.entries(data.gradients).filter(([,refs])=>refs.some(id=>id===chosen||impact.has(id))).map(([key])=>key)
  const indirect=[...impact].filter(id=>!direct.includes(id))
  const {cases,cssCases,base,...meta}=node
  const rows=cssCases?Object.entries(cssCases):Object.entries(cases??{}).flatMap(([axis,values])=>Object.entries(values).map(([k,v])=>[axis+' / '+k,v]))
  el('detail').innerHTML=(trail.length?button('back','yes','← К предыдущему токену'):'')+
    '<div class="row">'+pill(node.family)+pill(node.layer)+(node.type?pill(node.type):'')+'</div>'+
    '<h1 class="path" style="margin-top:12px">'+esc(chosen)+'</h1>'+
    (node.publicPath?'<code>'+esc(node.publicPath)+'<br>'+esc(node.css)+'</code>':'')+
    '<div class="block"><small>'+(node.cssCases?'После подстановки var()':'Итоговое значение')+'</small><br>'+value(chosen)+'</div>'+
    '<h2>Откуда берётся значение</h2>'+(tree(chosen)||'<p>Собственное значение без ссылок в этом контексте.</p>')+
    '<h3>Что зависит от токена</h3><p class="note">Прямых потребителей — '+direct.length+'. Всего зависимых токенов — '+impact.size+'.</p>'+
    (recipes.length?'<p>Рецепты во всех вариантах · '+recipes.join(' · ')+'</p>':'')+
    (inventory.length?details('Входит в каталог tokenRefs, включая доступные варианты',inventory.join(' ')):'')+
    (gradients.length?'<p>Градиенты · '+esc(gradients.join(', '))+'</p>':'')+
    all(direct.slice(0,6),id=>sub(id))+(direct.length>6?details('Другие прямые связи ('+(direct.length-6)+')',all(direct.slice(6),id=>sub(id))):'')+
    (indirect.length?details('Косвенные связи ('+indirect.length+')',all(indirect,id=>sub(id))):'')+
    (rows.length?details('Зависимости по режимам','<table>'+all(rows,([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+(all(v.refs,jump)||json(v.value))+'</td></tr>')+'</table>'):'')+
    details('Выражение и источник',json({current,metadata:meta}))
}

function expression(v) {
  if (!v||typeof v!=='object') return '<code>'+esc(v)+'</code>'
  if (v.token) return jump(v.token)+' '+value(v.token)
  if (v.input) return pill('input · '+v.input)
  return esc(v.op)+'('+v.args.map(expression).join(', ')+')'
}

function recipes() {
  if (!data.recipes.length) {
    main.innerHTML='<h2>Vue · автономный CSS</h2><p>Этот источник содержит объявления переменных. Чтобы увидеть рецепты, выберите конфигурацию Builder.</p>'+button('recipe','Button','Открыть Button в Web','')
    return
  }
  const r=data.recipes.find(r=>r.id===recipeId)??data.recipes[0]
  recipeId=r.id
  const s=r.styles
  const inputs={size:s.size,...s.variants,state:s.states}
  const selected={...s.defaults,...selection}
  if (inputs.density) selected.density=ctx.density
  const patches=data.overrides[ctx.appearance]?.[r.id]??[]
  const styles=selectRecipeStyles({...s,compoundVariants:[...s.compoundVariants,...patches]},selected)
  const controls=all(Object.entries(inputs).filter(([key])=>key!=='density'),([key,choices])=>
    '<label>'+esc(key)+'<select data-choice="'+esc(key)+'">'+options(Object.keys(choices),selected[key])+'</select></label>')
  const clauses=[...s.compoundVariants,...patches].filter(rule=>Object.entries(rule.when).every(([key,v])=>selected[key]===v))
  const refs=new Set()
  styleRefs(styles,id=>refs.add(id))
  const count=refs.size
  for (const id of refs) for (const target of entries.get(id).refs) refs.add(target)
  const {contract,tokenRefs,styles:unused,...info}=r
  main.innerHTML='<div class="layout"><aside class="side"><h2>Рецепты · '+data.recipes.length+'</h2>'+
    all(data.recipes,item=>button('recipe',item.id,esc(item.id),item.id===r.id?'current':''))+'</aside><article>'+
    '<h1>'+esc(r.id)+'</h1><div class="row">'+pill(contract?.category??'recipe')+
    pill(contract?.enabled?contract.materialization:'без отдельных алиасов')+(s.partial?pill('partial'):'')+'</div>'+
    '<h3>Слоты</h3><p><code>'+esc(r.slots.join(' · '))+'</code></p>'+
    '<h3>Приоритет состояний от низкого к высокому</h3><p><code>'+esc(s.statePriority.join(' → '))+'</code></p>'+
    '<div class="block"><div class="row">'+controls+'</div>'+button('reset','yes','Вернуть настройки рецепта')+'</div>'+
    '<h2>Свойства выбранного варианта</h2><p class="note">Прямых токенов — '+count+'. Вместе с зависимостями — '+refs.size+'. Формулы показаны с операндами. Плотность задаётся в верхней панели. Локальные оси рецепта выбираются отдельно.</p>'+
    all(Object.entries(styles),([slot,props])=>'<h3>'+esc(slot)+'</h3><div class="scroll"><table>'+
      all(Object.entries(props),([prop,v])=>'<tr><td style="width:28%"><code>'+esc(prop)+'</code></td><td>'+expression(v)+'</td></tr>')+'</table></div>')+
    details('Сработавшие составные правила ('+clauses.length+')',json(clauses))+
    details('Геометрия, внешность, поведение и ARIA',json(info))+
    details('Все доступные ссылки tokenRefs',all(Object.entries(tokenRefs),([k,list])=>'<h3>'+esc(k)+' · '+list.length+'</h3>'+all(list,id=>sub(id))))+
    details('Контракт и исходные правила',json({contract,styles:s,patches}))+'</article></div>'
}

function render() {
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
  if (view==='overview') overview()
  if (view==='tokens') tokens()
  if (view==='recipes') recipes()
  if (view==='guide') main.replaceChildren(el('guide').content.cloneNode(true))
}

function openProfile() {
  load(+el('profile').value).catch(err=>{main.textContent='Не удалось загрузить профиль. '+err.message;console.error(err)})
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if (!b || el('download').disabled) return
  const d=b.dataset
  if (b.id==='download') {
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
    link.download='alma-'+data.id+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    return
  }
  if (d.view) view=d.view
  if (d.recipe) {
    if (recipeId!==d.recipe) selection={}
    recipeId=d.recipe
    view='recipes'
    if (!data.recipes.length) {el('profile').value='0';openProfile();return}
  }
  if (d.reset) selection={}
  if (d.family) {
    family=d.family
    needle=layer=''
    limit=50
    chosen=ids.find(id=>data.nodes[id].family===family)
    trail=[]
    view='tokens'
  }
  if (d.clear) {layer=family=needle='';limit=50}
  if (d.more) {limit+=50;listTokens();return}
  if (d.token || d.back) {
    if (d.token && d.token!==chosen) trail.push(chosen)
    chosen=d.token??trail.pop()
    if (view==='tokens') {
      detail()
      document.querySelectorAll('#hits button').forEach(b=>b.classList.toggle('current',b.dataset.token===chosen))
      el('detail').scrollIntoView({block:'start'})
      return
    }
    layer=family=needle=''
    view='tokens'
  }
  render()
  window.scrollTo(0,0)
})

document.addEventListener('change',e=>{
  const {id,value,dataset:d}=e.target
  if (id==='profile') return openProfile()
  if (d.axis) {ctx[d.axis]=value; indexGraph()}
  else if (d.choice) selection[d.choice]=value
  else if (id==='family'||id==='layer') {
    if (id==='family') family=value
    else layer=value
    limit=50
    listTokens()
    return
  } else return
  render()
  document.querySelector('[data-choice="'+d.choice+'"]')?.focus({preventScroll:true})
})
document.addEventListener('input',e=>{
  if (e.target.id==='search') {needle=e.target.value;limit=50;listTokens()}
})
el('profile').innerHTML=all(profiles,(p,i)=>'<option value="'+i+'">'+esc(p.title)+' · '+fmt(p.stats.tokens)+'</option>')
openProfile()
