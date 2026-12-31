import assert from 'node:assert/strict'

// Fixed 768 × 1024 lab composition. The original center straddles the legs and snow.
export function checkRegions(kind,base,after) {
  assert.equal(base.length,768*1024)
  assert.equal(after.length,base.length)
  function delta(y,size=64) {
    let sum=0
    for (let j=y-size/2;j<y+size/2;j++)
      for (let x=384-size/2;x<384+size/2;x++) sum+=after[j*768+x]-base[j*768+x]
    return sum/(size*size)
  }
  if (kind==='sky') {
    assert.ok(delta(100)<-2 && Math.abs(delta(512))<1 && Math.abs(delta(920))<1)
    return
  }
  const values=[delta(100),delta(448),delta(920),delta(540,8)]
  console.log(kind,'top, coat, bottom, gap',values,'mixed center',delta(512))
  const changed={subject:[1],background:[0,2,3]}[kind]
  values.forEach((v,i)=>assert.ok(changed.includes(i)?v<-2:Math.abs(v)<1))
}
