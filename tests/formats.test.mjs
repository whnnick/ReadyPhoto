import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectSource} from '../dist/range.js'
import {outputName} from '../dist/export.js'
import sharp from 'sharp'

test('non-JPEG inputs require trusted native decoding, never accept renamed JPEGs',async()=>{
  const jpeg=await sharp({create:{width:32,height:32,channels:3,background:'gray'}}).jpeg().toBuffer()
  for(const path of ['a.DNG','a.NEF','a.arw','a.HEIC','a.cr3']){
    assert.notEqual((await inspectSource(jpeg,true,path)).status,'OK')
    assert.notEqual((await inspectSource(jpeg,false,path)).status,'OK')
    assert.equal(outputName(path),'a_Final.jpg')
  }
})

import {parsePreset,presetWire,combinedPreset} from '../dist/preset.js'
import {quality,regression} from '../dist/quality.js'
import {command} from '../dist/edits.js'
test('advanced preset fields are bounded, ordered and bound to the write intent',()=>{
  const values={Shadows2012:12,Texture:4,Dehaze:3,HueAdjustmentBlue:-7,ToneCurvePV2012:[0,0,128,140,255,255]}
  const parsed=parsePreset({...values,MaskGroupBasedCorrections:null})
  assert.deepEqual(parsed.unsupported,['MaskGroupBasedCorrections'])
  const wire=combinedPreset(parsed.settings,parsed.extra)
  assert.equal(wire,presetWire(values))
  const args={operation_id:'a'.repeat(32),photo_id:'1'.repeat(19),expected_revision:'a'.repeat(64),presetWire:wire}
  assert.match(command(args),/^[a-z0-9 -]{1,176}$/)
  assert.notEqual(command(args),command({...args,presetWire:presetWire({...values,Texture:3})}))
  for(const bad of [{ToneCurvePV2012:[0,0,0,255]},{Texture:101},{Exposure2012:6},{CropLeft:0},{Dehaze:NaN},{CameraProfile:'unsafe'}])
    assert.throws(()=>presetWire(bad))
})
test('quality reports local near-white detail and comparative loss without changing pixels',()=>{
  const rgb=Buffer.alloc(9*9*3,128)
  const before=quality(rgb,9,9)
  rgb.fill(255,0,9)
  const after=quality(rgb,9,9)
  assert.deepEqual(after.regions,[{column:1,row:1,nearWhite:33,nearBlack:0}])
  assert.ok(regression(before,after).includes('MORE_HIGHLIGHT_CLIPPING'))
  assert.equal(after.p50,128)
})

import {presetInput} from '../dist/workflow.js'
test('XMP inspection is read-only and parametric boundaries must be valid together',()=>{
  const check=file=>presetInput.safeParse({action:'inspect',file}).success
  assert.ok(check('look.readyphoto.xmp') && check('a.xmp'))
  for(const file of ['../look.readyphoto.xmp','../a.xmp','a.readyphoto.json']) assert.ok(!check(file))
  const split={ParametricShadowSplit:20,ParametricMidtoneSplit:50,ParametricHighlightSplit:80}
  assert.match(presetWire(split),/ParametricShadowSplit 20/)
  assert.throws(()=>presetWire({...split,ParametricHighlightSplit:45}))
  assert.throws(()=>presetWire({ParametricShadowSplit:20}))
  assert.match(presetWire({VignetteAmount:-20,VignetteMidpoint:50,PostCropVignetteStyle:1}),/VignetteAmount -20/)
  for(const bad of [{VignetteAmount:-101},{VignetteMidpoint:101},{PostCropVignetteStyle:3}])
    assert.throws(()=>presetWire(bad))
  assert.deepEqual(parsePreset({CameraModelRestriction:null}).unsupported,['CameraModelRestriction'])
})
test('small local losses are visible even below global clipping threshold',()=>{
  for(const [level,side] of [[255,'HIGHLIGHT'],[0,'SHADOW']]){
    const rgb=Buffer.alloc(90*90*3,125)
    const before=quality(rgb,90,90)
    for(let i=0;i<2;i++) rgb.fill(level,i*270,i*270+90)
    const after=quality(rgb,90,90)
    assert.deepEqual(regression(before,after),['LOCAL_'+side+'_LOSS'])
    assert.deepEqual(regression(after,after),[])
  }
})

test('dark indoor scene flags significant shadow loss below one percentage point',()=>{
  const indoor={...quality(Buffer.alloc(27,84),3,3),p05:14,p95:171,nearBlack:0.0202}
  const darker={...indoor,p05:8,p50:59,p95:133,nearBlack:0.0298}
  assert.deepEqual(regression(indoor,darker),['MORE_SHADOW_CLIPPING'])
  assert.deepEqual(regression(darker,indoor),[])
  assert.deepEqual(regression(indoor,{...indoor,nearBlack:0.0203}),[])
})

test('scene checks distinguish intentional high key, deep shadows and channel saturation',()=>{
  const frame=(r,g,b)=>{
    const rgb=Buffer.alloc(30*30*3)
    for(let i=0;i<rgb.length;i+=3) rgb.set([r,g,b],i)
    return quality(rgb,30,30)
  }
  const snow=frame(238,238,238),night=frame(12,12,12),flower=frame(250,20,32)
  assert.deepEqual(regression(snow,snow),[])
  assert.deepEqual(regression(night,night),[])
  assert.ok(regression(snow,frame(255,255,255)).includes('MORE_HIGHLIGHT_CLIPPING'))
  assert.ok(regression(night,frame(1,1,1)).includes('MORE_SHADOW_CLIPPING'))
  assert.deepEqual(regression(flower,frame(255,20,32)),['MORE_CHANNEL_CLIPPING'])
})

import {comparison,compare} from '../dist/studio.js'
test('portrait and edge checks measure matched neighborhoods without assuming a skin target',async()=>{
  const pixels=Buffer.alloc(9*9*3,120)
  async function frame(){
    return {geometry:'same',width:9,height:9,image:await sharp(pixels,{raw:{width:9,height:9,channels:3}}).png().toBuffer()}
  }
  const original=await frame()
  pixels[0]=200
  const result=await compare([original,await frame()],[{x:0,y:0},{x:1,y:1}],1)
  assert.deepEqual(result[1].patches[0].delta,[20,0,0])
  assert.equal(result[1].patches[0].changedPercent,25)
  assert.equal(result[1].patches[1].changedPercent,0)
  assert.deepEqual(result[1].rgb[0],[200,120,120])
  assert.ok(!comparison.safeParse({revisions:['0'.repeat(64)],points:[{x:0,y:0}],radius:33}).success)
})
test('color fringing and black and white preset controls are bounded',()=>{
  assert.match(presetWire({ConvertToGrayscale:1,DefringePurpleAmount:5}),/ConvertToGrayscale 1/)
  for(const x of [{ConvertToGrayscale:2},{DefringeGreenAmount:21},{DefringePurpleHueLo:55,DefringePurpleHueHi:50}])
    assert.throws(()=>presetWire(x))
})

test('RC2 panel uses explicit white balance pairs, validated framing and known fields',()=>{
  for(const obj of [{Glow:10,GlowRange:40,GlowWarmth:-10},{Temperature:5400,Tint:-12},{IncrementalTemperature:4,IncrementalTint:2},
    {PerspectiveRotate:1.3,PerspectiveScale:105,AutoLateralCA:1},{CropLeft:0.05,CropTop:0.1,CropRight:0.95,CropBottom:0.9}]){
    assert.ok(presetWire(obj))
  }
  for(const obj of [{Temperature:5500},{Temperature:10,Tint:0},{Tint:5,IncrementalTemperature:5},
    {Temperature:5600,Tint:0,IncrementalTemperature:3,IncrementalTint:1},{PerspectiveScale:400},
    {CropLeft:0.5},{CropLeft:0.75,CropTop:0,CropRight:0.4,CropBottom:1},{AutoLateralCA:2},
    {Glow:101},{LensProfileEnable:1},{MaskGroupBasedCorrections:[]}]) assert.throws(()=>presetWire(obj))
})
