const privateFields=new Set([
  '$extensions','extensions','uiKit','libraryId','projectId','projectSettings','settings','products','productDS',
  'uiKitBindings','rendererId','consumerScope','recipe','recipes','project','library','productId','providerId',
  'convertedSlots','componentOverrides','iconProvider','iconPack','productPins','projectHistory',
  'componentRecipes','recipeOverrides','renderer','history','snapshots','assetFiles','glyph','glyphId',
])
export function checkPortable(value:unknown,path:string,authored=false){
  if(typeof value==='string'&&/^theme[/.]default[/.](?:control|composed)[/.]/.test(value))
    throw Error('Component dependency at '+path+' · '+value)
  if(typeof value==='string'&&/^\s*(?:(?:url\(\s*['"]?)?(?:https?|assets?|module|file|blob|data):|<svg\b)/i.test(value))
    throw Error('Unavailable external resource at '+path)
  if(!value||typeof value!=='object')return
  if('type' in value&&value.type==='VARIABLE_ALIAS'&&(!('id' in value)||typeof value.id!=='string'))
    throw Error('Invalid variable alias at '+path)
  for(const [key,item] of Object.entries(value)){
    if(privateFields.has(key)&&!(authored&&key==='settings'&&/^definitions\.axes\.\d+\.options\.\d+$/.test(path))||/^theme[/.]default[/.](?:control|composed)[/.]/.test(key))throw Error('Unsupported transfer field '+path+'.'+key)
    checkPortable(item,path+'.'+key,authored)
  }
}
