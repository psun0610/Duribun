import type { FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

const LANDSCAPE: [string,string,string[] | null,number][] = [
    ['landcover','#c5dc9d',['wood','grass','farmland','meadow','scrub'],0],
    ['landuse','#e8e7cc',['residential','commercial','retail','industrial'],10],
    ['landuse','#cee2a5',['park','recreation_ground','grass','cemetery','garden','village_green'],9],
    ['park','#bcdc9c',null,9],
    ['landcover','#f8dd9f',['sand','beach'],9],
    ['landcover','#a4c887',['wood'],8],
    ['water','#80ced8',null,0],
]

const STREETS = ['minor','service','tertiary','residential','unclassified']
const ROADS = ['trunk','primary','secondary','motorway']
const LINES: [string,string,string[] | null,number,number][] = [
    ['waterway','#78caca',null,9,3.3],
    ['water','#64bbc3',null,9,1.4],
    ['building','#e0c398',null,14,.7],
    ['transportation','#d3c29f',STREETS,11,6.8],
    ['transportation','#fffaf0',STREETS,11,5],
    ['transportation','#fdf8d9',['path','track'],12,2.4],
    ['transportation','#d7b884',ROADS,8,11],
    ['transportation','#ffe29c',ROADS,8,8.4],
    ['transportation','#a9a89a',['rail','transit'],11,1.6],
    ['boundary','#a7b79e',null,0,.8],
]

const byClass = (values:string[] | null): {filter?: FilterSpecification} =>
    values ? {filter:['in',['get','class'],['literal',values]]} : {}

export const mapStyle = (origin: string): StyleSpecification => {
    const layers: LayerSpecification[] = [{id:'paper', type:'background', paint:{'background-color':'#f5eed3'}}]
    LANDSCAPE.forEach(([layer,color,classes,minzoom],i) => {
        const source = {source:'land', 'source-layer':layer, ...byClass(classes)}
        layers.push({id:'fill'+i,type:'fill',...source,minzoom,paint:{'fill-color':color}})
        if (layer==='water' || layer==='park' || layer==='landcover' && color!=='#f8dd9f') {
            layers.push({id:'pattern'+i,type:'fill',...source,minzoom:layer==='water'?5:12,
                paint:{'fill-pattern':layer==='water'?'water':'park'}})
        }
    })
    layers.push({id:'roof-shadow',type:'fill',source:'land','source-layer':'building',minzoom:13,
        paint:{'fill-color':'#a38867','fill-translate':[1.2,2.6],'fill-opacity':.26}},
    {id:'roof',type:'fill',source:'land','source-layer':'building',minzoom:13,
        paint:{'fill-color':['match',['%',['to-number',['id'],1],7],0,'#edb797',1,'#f6d5a8',
            2,'#dfc4a6',3,'#edca97',4,'#f4e3ca','#ebd6ba']}})
    LINES.forEach(([layer,color,classes,minzoom,width],i) => {
        const size = (zoom:number) => Math.max(.5,Math.min(35,2**((zoom-15)*.64)*width))
        const style:LayerSpecification = {
            id:'line'+i,type:'line',source:'land','source-layer':layer,minzoom,...byClass(classes),
            layout:{'line-cap':'round','line-join':'round'},
            paint:{'line-color':color,'line-width':['interpolate',['linear'],['zoom'],5,.6,11,size(11),
                14,size(14),16,size(16),18,size(18)]},
        }
        if (layer==='boundary') {
            style.filter=['all',['<=',['to-number',['get','admin_level'],9],6],['!=',['get','maritime'],1]]
            style.paint = {...style.paint, 'line-dasharray':[4,3]}
        }
        layers.push(style)
    })
    return {version:8,sources:{land:{type:'vector',tiles:[origin+'/api/tiles/{z}/{x}/{y}'],
        minzoom:4,maxzoom:14,bounds:[119,29,137,42]}},layers}
}

export const drawPattern = (ctx: CanvasRenderingContext2D, name:string) => {
    if (name==='water') {
        ctx.strokeStyle='#e6ffffaa'
        ctx.lineWidth=2.5
        ctx.lineCap='round'
        for (const [x,y] of [[10,19],[83,54],[26,97]]) {
            ctx.beginPath()
            ctx.moveTo(x,y)
            ctx.quadraticCurveTo(x+6,y+6,x+12,y)
            ctx.quadraticCurveTo(x+18,y+6,x+24,y)
            ctx.stroke()
        }
    } else {
        for (const [x,y] of [[20,30],[92,60],[42,108],[71,26]]) {
            ctx.fillStyle='#5d8057'
            ctx.fillRect(x-1,y-10,3,14)
            ctx.beginPath()
            ctx.ellipse(x,y-10,8,11,0,0,7)
            ctx.fillStyle='#679766'
            ctx.fill()
            ctx.beginPath()
            ctx.ellipse(x-2,y-13,6,8,0,0,7)
            ctx.fillStyle='#8fbf72'
            ctx.fill()
        }
    }
    return ctx.getImageData(0,0,128,128)
}
