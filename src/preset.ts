import {z} from 'zod'
import {colors} from './edits.js'

const basic:Record<string,string>={Exposure2012:'exposure',Contrast2012:'contrast',Highlights2012:'highlights',
  Shadows2012:'shadows',Whites2012:'whites',Blacks2012:'blacks'}
const ranges=new Map<string,number[]>()
function allow(min:number,max:number,names:string){
  for(const key of names.split(' ')) ranges.set(key,[min,max])
}
allow(-100,100,'Contrast2012 Highlights2012 Shadows2012 Whites2012 Blacks2012 Texture Clarity2012 Dehaze Vibrance Saturation ParametricShadows ParametricDarks ParametricLights ParametricHighlights SplitToningBalance ColorGradeShadowLum ColorGradeMidtoneLum ColorGradeHighlightLum ColorGradeGlobalLum PostCropVignetteAmount PostCropVignetteRoundness ShadowTint RedHue RedSaturation GreenHue GreenSaturation BlueHue BlueSaturation')
allow(0,100,'SharpenDetail SharpenEdgeMasking LuminanceSmoothing LuminanceNoiseReductionDetail LuminanceNoiseReductionContrast ColorNoiseReduction ColorNoiseReductionDetail ColorNoiseReductionSmoothness GrainAmount GrainSize GrainFrequency PostCropVignetteMidpoint PostCropVignetteFeather PostCropVignetteHighlightContrast SplitToningShadowSaturation SplitToningHighlightSaturation ColorGradeMidtoneSat ColorGradeGlobalSat ColorGradeBlending')
allow(0,360,'SplitToningShadowHue SplitToningHighlightHue ColorGradeMidtoneHue ColorGradeGlobalHue')
allow(2000,50000,'Temperature')
allow(-150,150,'Tint')
allow(-100,100,'IncrementalTemperature IncrementalTint LensManualDistortionAmount PerspectiveHorizontal PerspectiveVertical PerspectiveAspect PerspectiveX PerspectiveY')
allow(-10,10,'PerspectiveRotate')
allow(50,150,'PerspectiveScale')
allow(0,1,'AutoLateralCA CropLeft CropRight CropTop CropBottom')
allow(-45,45,'CropAngle')
allow(0,100,'Glow GlowRange GlowSpread GlowDirectionalSoftness')
allow(-100,100,'GlowWarmth')
allow(0,180,'GlowDirection')
allow(1,2,'GlowStyle')
allow(0,100,'CurveRefineSaturation')
allow(0,150,'Sharpness')
allow(0,1,'ConvertToGrayscale')
allow(0,20,'DefringePurpleAmount DefringeGreenAmount')
allow(0,100,'DefringePurpleHueLo DefringePurpleHueHi DefringeGreenHueLo DefringeGreenHueHi')
allow(1,99,'ParametricShadowSplit ParametricMidtoneSplit ParametricHighlightSplit')
allow(-100,100,'VignetteAmount')
allow(0,100,'VignetteMidpoint')
allow(0,2,'PostCropVignetteStyle')
allow(0.5,3,'SharpenRadius')
allow(-5,5,'Exposure2012')
for(const name of colors){
  for(const field of ['Hue','Saturation','Luminance','GrayMixer']){
    const prefix=field==='GrayMixer'?field:field+'Adjustment'
    ranges.set(prefix+name[0].toUpperCase()+name.slice(1),[-100,100])
  }
}
const points=z.array(z.number().int().min(0).max(255)).min(4).max(64).refine(p=>
  p.length%2===0 && p.every((x,i)=>i<2||i%2===1||x>p[i-2]))
export function panelKey(key:string){return ranges.has(key)}
export function parsePreset(input:unknown){
  const values=z.record(z.string(),z.unknown()).parse(input)
  const settings:Record<string,number>={},extra:Record<string,number|number[]>={},unsupported:string[]=[]
  for(const [key,value] of Object.entries(values)){
    if(/^ToneCurvePV2012(Red|Green|Blue)?$/.test(key)){
      extra[key]=points.parse(value)
      continue
    }
    const limits=ranges.get(key)
    if(!limits){unsupported.push(key);continue}
    const scale=key.startsWith('Crop')?10000:key==='Exposure2012'?100:['SharpenRadius','PerspectiveRotate'].includes(key)?10:1
    if(typeof value!=='number'||!Number.isFinite(value)||value<limits[0]||value>limits[1]||Math.round(value*scale)/scale!==value) throw Error()
    if(basic[key]) settings[basic[key]]=value
    else extra[key]=value
  }
  for(const color of ['Green','Purple']){
    const lo=extra['Defringe'+color+'HueLo'],hi=extra['Defringe'+color+'HueHi']
    if((lo!==undefined || hi!==undefined) && !(lo<hi)) throw Error()
  }
  const {Temperature:k,Tint:t,IncrementalTemperature:i,IncrementalTint:j,CropLeft:l,CropTop:u,CropRight:r,CropBottom:bott}=extra
  if((k===undefined)!==(t===undefined)||(i===undefined)!==(j===undefined)||(k!==undefined&&i!==undefined)) throw Error()
  if([l,u,r,bott].some(x=>x!==undefined) && !(Number(r)-Number(l)>=0.05 && Number(bott)-Number(u)>=0.05)) throw Error()
  const {ParametricShadowSplit:a,ParametricMidtoneSplit:b,ParametricHighlightSplit:c}=extra
  if([a,b,c].some(x=>x!==undefined) && !(a<b && b<c)) throw Error()
  return {settings,extra,unsupported}
}

// Only encode known SDK values. The plug-in independently validates each entry.
export function presetWire(input:unknown){
  const {settings,extra,unsupported}=parsePreset(input)
  if(unsupported.length) throw Error()
  const fields={...extra}
  for(const [field,key] of Object.entries(basic)) if(key in settings) fields[field]=settings[key]
  const text=Object.keys(fields).sort().map(key=>key+' '+[fields[key]].flat().join(' ')).join('\n')
  if(!text || text.length>8192) throw Error()
  return text
}
export function combinedPreset(settings:Record<string,number>,extra:Record<string,number|number[]>){
  const values={...extra}
  for(const [field,key] of Object.entries(basic)) if(key in settings) values[field]=settings[key]
  return presetWire(values)
}
