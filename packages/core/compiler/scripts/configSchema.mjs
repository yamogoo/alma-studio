// Generate the interchange schema from the actual editable model, including imported types.
import ts from 'typescript';
import {writeFileSync, readFileSync} from 'node:fs';
import {fileURLToPath, URL} from 'node:url';
import process from 'node:process';
const root = fileURLToPath(new URL('../src/', import.meta.url));
const program = ts.createProgram([`${root}editor/domain.ts`], {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true,
});
const checker = program.getTypeChecker();
const source = program.getSourceFile(`${root}editor/domain.ts`);
const declaration = source.statements.find(n => ts.isInterfaceDeclaration(n) && n.name.text === 'ThemeBuilderConfig');
const definitions = {}, seen = new Map();
function schema(type) {
  const f = type.flags;
  if (f & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return {};
  if (f & ts.TypeFlags.Never) return false;
  if (type.isUnion()) {
    const variants = type.types.filter(t => !(t.flags & ts.TypeFlags.Undefined)).map(schema);
    if (variants.every(v => v && 'const' in v)) return {enum: variants.map(v => v.const)};
    return variants.length === 1 ? variants[0] : {anyOf: variants};
  }
  if (type.isIntersection()) return {allOf: type.types.map(schema)};
  if (f & ts.TypeFlags.StringLiteral) return {const: type.value};
  if (f & ts.TypeFlags.NumberLiteral) return {const: type.value};
  if (f & ts.TypeFlags.BooleanLiteral) return {const: type.intrinsicName === 'true'};
  if (f & ts.TypeFlags.String) return {type: 'string'};
  if (f & ts.TypeFlags.Number) return {type: 'number'};
  if (f & ts.TypeFlags.Boolean) return {type: 'boolean'};
  if (f & ts.TypeFlags.Null) return {type: 'null'};
  if (f & ts.TypeFlags.TemplateLiteral) {
    const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return {type: 'string', pattern: '^' + type.texts.map((text, i) => escape(text) + (i < type.types.length ? (type.types[i].flags & ts.TypeFlags.Number ? '-?[0-9]+(?:\\.[0-9]+)?' : '.*') : '')).join('') + '$'};
  }
  if (checker.isTupleType(type)) {
    const prefixItems = checker.getTypeArguments(type).map(schema);
    return {type: 'array', prefixItems, minItems: prefixItems.length, maxItems: prefixItems.length};
  }
  if (checker.isArrayType(type)) return {type: 'array', items: schema(checker.getTypeArguments(type)[0])};
  if (!(f & ts.TypeFlags.Object)) throw Error(`Unsupported configuration type: ${checker.typeToString(type)}`);
  if (seen.has(type)) return {$ref: `#/$defs/${seen.get(type)}`};
  const id = (recipeOnly ? "recipe" : "model") + seen.size;
  seen.set(type, id);
  const result = {type: 'object', properties: {}, additionalProperties: false};
  definitions[id] = result;
  const required = [];
  for (const prop of checker.getPropertiesOfType(type)) {
    result.properties[prop.name] = schema(checker.getTypeOfSymbolAtLocation(prop, prop.valueDeclaration ?? declaration));
    const description = ts.displayPartsToString(prop.getDocumentationComment(checker));
    if (description) result.properties[prop.name] = {...result.properties[prop.name], description};
    if (!(prop.flags & ts.SymbolFlags.Optional)) required.push(prop.name);
  }
  if (required.length) result.required = required;
  const index = checker.getIndexTypeOfType(type, ts.IndexKind.String);
  if (index) result.additionalProperties = schema(index);
  return {$ref: `#/$defs/${id}`};
}
const recipeOnly = process.argv.includes('--recipe-overrides');
const config = checker.getTypeAtLocation(declaration);
function property(type, key) {
  return checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(type.getProperty(key), declaration));
}
const ref = schema(recipeOnly ? property(property(config, 'components'), 'recipeOverrides') : config);
const result = {$schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Alma Theme Builder editable configuration', description: 'Complete generator inputs and authored relationships. Custom metadata remains opaque where the model declares unknown.', ...ref, $defs: definitions};
const output = `${JSON.stringify(recipeOnly ? {overrides: ref, definitions} : result, null, 2)}\n`, path = recipeOnly ? root + "schemas/recipeOverrides.schema.json" : `${root}schemas/themeBuilderConfig.schema.json`;
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== output) throw Error('Configuration schema is stale. Run node scripts/configSchema.mjs with the same target.');
} else writeFileSync(path, output);
