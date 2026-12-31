// Display-referred sRGB preview only. No camera exposure or HDR headroom inference.
export function quality(rgb:Buffer,width:number,height:number){
  const pixels=width*height
  if(!pixels || rgb.length!==pixels*3) throw Error()
  const histogram=new Uint32Array(256)
  const tiles=Array.from({length:9},()=>({high:0,low:0,count:0}))
  let high=0,low=0,color=0
  for(let i=0;i<pixels;i++){
    const r=rgb[3*i],g=rgb[3*i+1],b=rgb[3*i+2]
    const y=Math.round(0.2126*r+0.7152*g+0.0722*b)
    histogram[y]++
    const tile=tiles[Math.floor((i%width)*3/width)+3*Math.floor(Math.floor(i/width)*3/height)]
    tile.count++
    if(y>=252){high++;tile.high++}
    if(y<=3){low++;tile.low++}
    if(Math.max(r,g,b)===255 && Math.min(r,g,b)<245) color++
  }
  function percentile(q:number){
    let seen=0
    for(let i=0;i<256;i++) if((seen+=histogram[i])>=pixels*q) return i
    return 255
  }
  const fraction=(n:number)=>Math.round(n*10000/pixels)/10000
  const p05=percentile(0.05),p50=percentile(0.5),p95=percentile(0.95)
  const review=[]
  if(high/pixels>=0.01) review.push('CHECK_HIGHLIGHT_DETAIL')
  if(low/pixels>=0.01) review.push('CHECK_SHADOW_DETAIL')
  if(color/pixels>=0.01) review.push('CHECK_CHANNEL_SATURATION')
  if(p95-p05<48) review.push('CHECK_LOW_CONTRAST')
  const regions=tiles.flatMap(({count,low,high},i)=>count && Math.max(low,high)>=count*0.05?
    [{column:i%3+1,row:Math.floor(i/3)+1,nearWhite:Math.round(high*100/count),nearBlack:Math.round(low*100/count)}]:[])
  return {space:'SDR_sRGB',p05,p50,p95,nearWhite:fraction(high),nearBlack:fraction(low),saturated:fraction(color),review,regions}
}
export function regression(before:ReturnType<typeof quality>,after:ReturnType<typeof quality>){
  const checks=[]
  // Smaller increases matter when a tonal tail is already compressed and moves further out.
  const worse=(start:number,end:number,shift:number)=>end-start>=0.01 ||
    (end>=0.01 && end-start>=0.005 && shift>=5)
  if(worse(before.nearWhite,after.nearWhite,after.p95-before.p95)) checks.push('MORE_HIGHLIGHT_CLIPPING')
  if(worse(before.nearBlack,after.nearBlack,before.p05-after.p05)) checks.push('MORE_SHADOW_CLIPPING')
  if(after.saturated-before.saturated>=0.01) checks.push('MORE_CHANNEL_CLIPPING')
  if(before.p95-before.p05>=48 && after.p95-after.p05<(before.p95-before.p05)*0.6) checks.push('REDUCED_CONTRAST')
  for(const region of after.regions){
    const old=before.regions.find(v=>v.column===region.column && v.row===region.row)
    if(region.nearWhite-(old?.nearWhite??0)>=5 && !checks.includes('LOCAL_HIGHLIGHT_LOSS')) checks.push('LOCAL_HIGHLIGHT_LOSS')
    if(region.nearBlack-(old?.nearBlack??0)>=5 && !checks.includes('LOCAL_SHADOW_LOSS')) checks.push('LOCAL_SHADOW_LOSS')
  }
  return checks
}
