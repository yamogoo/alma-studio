import { dirname, relative, resolve, sep } from 'node:path'
import ts from 'typescript'

// The workspace token packages expose TypeScript sources. Ship their reachable
// declarations with the compiler so consumers need no source-loader flags.
const config = ts.getParsedCommandLineOfConfigFile(resolve('tsconfig.tokens.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic(issue) { throw Error(ts.flattenDiagnosticMessageText(issue.messageText, '\n')) },
})
const { options, fileNames } = config
const source = ts.createProgram(fileNames, options)
const local = new Set(source.getSourceFiles()
  .filter(file => !file.isDeclarationFile && file.fileName.endsWith('.ts') && file.fileName.startsWith(options.rootDir + sep))
  .map(file => file.fileName))
const program = ts.createProgram([...local], options)
const cache = ts.createModuleResolutionCache(process.cwd(), path => path, options)

function portableImports(context) {
  return file => {
    const visit = (node, parent, owner) => {
      if (ts.isStringLiteral(node) && (parent?.moduleSpecifier === node || ts.isLiteralTypeNode(parent) && parent.literal === node && ts.isImportTypeNode(owner ?? file))) {
        const specifier = node.text
        if (specifier.startsWith('#') || specifier.startsWith('.') || specifier.startsWith('@alma-tokens/')) {
          const target = ts.resolveModuleName(specifier, file.fileName, options, ts.sys, cache).resolvedModule
          if (target && local.has(target.resolvedFileName)) {
            const path = relative(dirname(file.fileName), target.resolvedFileName).split(sep).join('/').replace(/\.ts$/, '.js')
            return ts.factory.createStringLiteral(path.startsWith('.') ? path : './' + path)
          }
        }
      }
      return ts.visitEachChild(node, child => visit(child, node, parent), context)
    }
    return visit(file)
  }
}
const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)]
if (diagnostics.length) {
  throw Error(ts.formatDiagnostics(diagnostics, {...ts.sys, getNewLine:()=>ts.sys.newLine, getCanonicalFileName: path => path}))
}
for (const path of local) {
  const result = program.emit(program.getSourceFile(path), undefined, undefined, true, {afterDeclarations: [portableImports]})
  if (result.emitSkipped || result.diagnostics.length) {
    throw Error('Cannot emit declarations for ' + path + '\n' +
      ts.formatDiagnostics(result.diagnostics, {...ts.sys, getNewLine:()=>ts.sys.newLine, getCanonicalFileName: value => value}))
  }
}
