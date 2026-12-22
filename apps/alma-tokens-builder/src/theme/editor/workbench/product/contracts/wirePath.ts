export function wirePath(x:number,y:number,end:number,top:number){
 const mid=(x+end)/2;
 return `M${x} ${y} C${mid} ${y} ${mid} ${top} ${end} ${top}`;
}
