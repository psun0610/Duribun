import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import * as sass from 'sass'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// Use the same parsers that ship with the pinned Next toolchain. Compile Sass as
// well so a mixin, property interpolation or local variable cannot hide a value.
type Declaration = { prop:string; value:string; parent:{selector?:string}; source:{start:{line:number}} }
type Node = { type:string; value:string; nodes?:Node[] }
const load = createRequire(import.meta.url)
const css: {parse:(source:string)=>{walkDecls:(visit:(d:Declaration)=>void)=>void}} = load('next/dist/compiled/postcss-scss')
const values: (value:string)=>{nodes:Node[]} = load('next/dist/compiled/postcss-value-parser')
const source = (name:string) => readFileSync(join('src', name), 'utf8')
const files = readdirSync('src', {recursive:true, encoding:'utf8'}).map(f=>f.replaceAll('\\','/'))
const styles = files.filter(f=>/\.s?css$/.test(f))
const spacing = /^(?:(?:grid-)?(?:row-|column-)?gap|(?:margin|padding)(?:-(?:block|inline|left|right|top|bottom|start|end)){0,2})$/
const role = /^--(?:space-|gutter$|[\w-]+-(?:gap|padding|inset|clearance|space)$|button-padding-)/
const unit = /(?:\d|\.)[a-z%]/i
const references = (value:string) => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match=>match[1])

function validValue(value:string) {
    const valid = (nodes:Node[], math=false):boolean => nodes.every(n=>{
        if(n.type==='space'||n.type==='comment') return true
        if(n.type==='div') return math && [',','/'].includes(n.value)
        if(n.type==='word') return ['auto','0'].includes(n.value) ||
            (math && !unit.test(n.value) && /^(?:[+\-*/]|-?\d+(?:\.\d+)?)$/.test(n.value))
        if(n.type!=='function'||!n.nodes) return false
        const args=n.nodes.filter(x=>x.type!=='space'&&x.type!=='comment')
        if(n.value==='env')return args.length===1 && /^safe-area-inset-(top|bottom|left|right)$/.test(args[0].value)
        if(n.value==='var')return /^--[\w-]+$/.test(args[0]?.value) &&
            (args.length===1 || (args[1]?.value===',' && args.length>2 && valid(args.slice(2))))
        return ['calc','max','min','clamp',''].includes(n.value) && valid(args,true)
    })
    return valid(values(value).nodes)
}

function inspect(sheets:Record<string,string>) {
    const problems:string[]=[]
    const definitions = new Map<string,string[]>()
    const usages = new Map<string,string[]>()
    const requireRole=(name:string,at:string)=>{
        usages.set(name,[...usages.get(name)??[],at])
    }
    for(const [path,text] of Object.entries(sheets)){
        css.parse(text).walkDecls(d=>{
            const at=path+':'+d.source.start.line+' '+d.prop
            if(d.prop.startsWith('--')){
                if(path==='styles/globals.scss' && d.parent.selector===':root'){
                    definitions.set(d.prop,[...definitions.get(d.prop)??[],d.value])
                }else{
                    usages.set(d.prop,[...usages.get(d.prop)??[],'override '+at])
                }
                return
            }
            if(!spacing.test(d.prop))return
            if(!validValue(d.value))problems.push(at+' '+d.value)
            for(const name of references(d.value))requireRole(name,at)
        })
    }
    const verified=new Set<string>()
    function visit(name:string,from:string,stack:Set<string>){
        if(verified.has(name))return
        if(stack.has(name)){problems.push('cycle '+name);return}
        const defs=definitions.get(name)
        if(!defs){problems.push(from+' unknown '+name);return}
        stack.add(name)
        for(const def of defs){
            if(/^--space-\d+$/.test(name) && def!==Number(name.slice(8))/16+'rem')problems.push('scale '+name)
            for(const ref of references(def))visit(ref,name,stack)
        }
        stack.delete(name)
        verified.add(name)
    }
    for(const name of definitions.keys())if(role.test(name))visit(name,'role',new Set())
    for(const [name,all] of usages){
        const from=all.find(s=>!s.startsWith('override '))
        if(from)visit(name,from,new Set())
    }
    for(const [name,all] of usages)if(verified.has(name)||role.test(name)){
        for(const value of all)if(value.startsWith('override '))problems.push(value)
    }
    return problems
}

// Inspect all object branches, not just style={{...}}. This also catches
// spread variables declared separately from JSX and conditional properties.
function inlineIssues(name:string,body:string) {
    const file=ts.createSourceFile(name,body,ts.ScriptTarget.Latest,true)
    const issues:string[]=[]
    const check=(node:ts.Node,key:string)=>{
        const prop=key.replace(/[A-Z]/g,x=>'-'+x.toLowerCase())
        if(spacing.test(prop)||role.test(prop))issues.push(name+':'+(file.getLineAndCharacterOfPosition(node.getStart(file)).line+1)+' '+key)
    }
    const visit=(node:ts.Node)=>{
        if(ts.isPropertyAssignment(node)||ts.isShorthandPropertyAssignment(node)){
            const key=ts.isComputedPropertyName(node.name)?node.name.expression:node.name
            if(ts.isIdentifier(key)||ts.isStringLiteralLike(key))check(node,key.text)
        }
        if(ts.isBinaryExpression(node) && node.operatorToken.kind===ts.SyntaxKind.EqualsToken){
            const target=node.left
            if(ts.isPropertyAccessExpression(target)&&target.expression.getText(file).endsWith('.style'))check(node,target.name.text)
            if(ts.isElementAccessExpression(target)&&target.expression.getText(file).endsWith('.style')&&ts.isStringLiteralLike(target.argumentExpression))check(node,target.argumentExpression.text)
        }
        if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.name.text==='setProperty'
            &&node.arguments.length&&ts.isStringLiteralLike(node.arguments[0]))check(node,node.arguments[0].text)
        ts.forEachChild(node,visit)
    }
    visit(file)
    return issues
}

describe('공통 간격 규칙',()=>{
    it('축약, 논리 속성, 함수 안의 길이와 대체값도 검사한다',()=>{
        for(const value of ['0 var(--space-4) 7px auto','-.3rem','calc(100cqw - .5ch)','min(1cqi,2%)','calc(7px)','var(--x,9px)','max(0,calc(1dvh + 2rem))'])
            expect(validValue(value),value).toBe(false)
        expect(validValue('0 var(--gutter) max(var(--space-24), env(safe-area-inset-bottom))')).toBe(true)
        for(const key of ['margin-block-start','padding-inline-end','column-gap','grid-row-gap','gap'])
            expect(inspect({'demo.css':'.a{'+key+':clamp(1px,4vw,2em)}'})).not.toEqual([])
    })
    it('누락, 재정의와 순환 토큰은 허용하지 않는다',()=>{
        for(const rule of ['.a{gap:var(--missing)}','.a{--gap:7px;gap:var(--gap)}','.a{--space-8:2rem}',':root{--a:var(--b);--b:var(--a)}.x{margin:var(--a)}'])
            expect(inspect({'styles/globals.scss':rule})).not.toEqual([])
        const demo=sass.compileString('$n:7px; @mixin x($p){#{$p}:calc($n * 2)} .x{@include x(padding-inline)}')
        expect(inspect({'demo.scss':demo.css})).not.toEqual([])
    })
    it('모든 스타일의 실제 선언은 루트 토큰을 사용한다',()=>{
        const sheets=Object.fromEntries(styles.map(name=>[name,name.endsWith('.scss')
            ?sass.compile(join('src',name),{logger:sass.Logger.silent}).css:source(name)]))
        expect(inspect(sheets)).toEqual([])
    },30000)
    it('TSX의 조건별 여백은 인라인 값 대신 모듈 클래스로 표현한다',()=>{
        expect(inlineIssues('x.tsx',"const x = b ? {padding:7} : {marginInlineEnd:'1rem'}; <i style={{...x,columnGap:2}}/>")).toHaveLength(3)
        expect(files.filter(n=>/\.[jt]sx$/.test(n)).flatMap(n=>inlineIssues(n,source(n)))).toEqual([])
    },15000)
})

it('화면 글자 크기와 굵기는 전역 역할 토큰을 사용한다', () => {
    const root = readFileSync('src/styles/globals.scss', 'utf8') + readFileSync('src/styles/_motion.scss', 'utf8')
    const errors: string[] = []
    for (const path of styles.filter(file => file.endsWith('.scss'))) {
        const body = readFileSync(join('src', path), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
        for (const [, key, value] of body.matchAll(/\b(font-size|font-weight)\s*:\s*([^;}]+)/g)) {
            if (!/^(?:inherit|initial|unset|var\(--(?:weight|type)-[\w-]+\))$/.test(value.trim()))
                errors.push(path + ' ' + key + ' ' + value)
        }
        for (const [, key] of body.matchAll(/var\((--(?:weight|type|leading|tracking|feedback|motion|ease)-[\w-]+)\)/g))
            if (!root.includes(key + ':')) errors.push(path + ' ' + key)
    }
    expect(errors).toEqual([])
})

it('UI motion uses shared timings and custom easing curves', () => {
    const violations:string[]=[]
    const localTime=/(?:\b(?:animation|transition)(?:-(?:duration|delay))?\s*:[^;{}]*?|\b(?:animation|transition)(?:Duration|Delay)\s*:\s*['"])[.\d]+m?s\b/
    for (const file of files.filter(f=>/\.(s?css|tsx?)$/.test(f) && !f.includes('.test.'))) {
        if(file==='styles/_motion.scss' || file==='styles/variables.scss')continue
        const code=source(file).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'')
        if(localTime.test(code) || /cubic-bezier\(|\bduration:\s*\d+[1-9]|\bduration:\s*[1-9]/.test(code)) violations.push(file)
    }
    expect(violations).toEqual([])
})
