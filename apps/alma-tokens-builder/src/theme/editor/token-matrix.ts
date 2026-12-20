import {semanticAxes} from '../semantic-path';
import type {ComponentToken} from './token-architecture';
export interface MatrixNode<T>{id:string;label:string;children:MatrixNode<T>[];token?:T;alias?:T}
export interface MatrixLine<T>{node:MatrixNode<T>;depth:number;branch:boolean}
export function flattenMatrix<T>(roots:readonly MatrixNode<T>[],expanded:ReadonlySet<string>):MatrixLine<T>[] {
 const rows:MatrixLine<T>[]=[];const visit=(nodes:readonly MatrixNode<T>[],depth:number)=>{for(const node of nodes){rows.push({node,depth,branch:node.children.length>0});if(node.children.length&&expanded.has(node.id))visit(node.children,depth+1)}};visit(roots,0);return rows;
}
export function matrixBranchIds<T>(nodes:readonly MatrixNode<T>[]):string[]{return nodes.flatMap(node=>node.children.length?[node.id,...matrixBranchIds(node.children)]:[])}
export function declaredMatrixAxes(paths:readonly string[],exclude:readonly string[]=[]):Record<string,string[]>{
 const values=new Map<string,Set<string>>();for(const path of paths)for(const [axis,value]of Object.entries(semanticAxes(path))){if(exclude.includes(axis))continue;const set=values.get(axis)??new Set<string>();set.add(value);values.set(axis,set)}return Object.fromEntries([...values].map(([axis,set])=>[axis,[...set]]));
}
export function matchesMatrixSlice(path:string,slice:Readonly<Record<string,string>>){const axes=semanticAxes(path);return Object.entries(slice).every(([axis,value])=>!value||value==='all'||value==='__unqualified'&&!(axis in axes)||axes[axis]===value)}
export interface GeometryMatrixRow {id:string;property:string;cells:Record<string,ComponentToken>;conflicts:string[]}
/** Geometry identities are taken from generated records. No token path is manufactured for an empty cell. */
export function geometryMatrix(tokens:readonly ComponentToken[],owner:string,slice:Readonly<Record<string,string>>={}){const rows=new Map<string,GeometryMatrixRow>(),sizes=new Set<string>(),prefix=`component/default/archetypes/${owner}/`;
 for(const token of tokens){if(!token.id.startsWith(prefix)||!matchesMatrixSlice(token.id,slice))continue;const size=semanticAxes(token.id).size??'value',property=token.id.slice(prefix.length).replace(/^size\/[^/]+\//,'').replace(/\/size\/[^/]+$/,'');sizes.add(size);const row=rows.get(property)??{id:owner+'/'+property,property,cells:{},conflicts:[]};if(row.cells[size])row.conflicts.push(token.id);else row.cells[size]=token;rows.set(property,row)}
 const order=['none','xs','sm','md','lg','xl','value'];return {sizes:[...sizes].sort((a,b)=>order.indexOf(a)-order.indexOf(b)),rows:[...rows.values()]};
}
