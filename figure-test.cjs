const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),z=require('node:zlib')
const scope={Blob,fmt:String,fitScenario:()=>({rows:[[2,4,4,0]]})}
vm.runInNewContext(fs.readFileSync('studio-figure.js','utf8'),scope)
async function test(){
 const raw=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
 let bytes=raw
 for(const dpi of [300,600,300]){
  bytes=Buffer.from(await scope.pngResolution(bytes,dpi).arrayBuffer())
  assert.equal(bytes.length,raw.length+21)
  assert.equal(bytes.toString('ascii',37,41),'pHYs')
  assert.equal(bytes.readUInt32BE(41),Math.round(dpi/0.0254))
  assert.equal(bytes.readUInt32BE(45),bytes.readUInt32BE(41))
  assert.equal(bytes.readUInt32BE(50),z.crc32(bytes.subarray(37,50)))
  assert.deepEqual(bytes.subarray(54),raw.subarray(33))
 }
 const tex=scope.studyTableTex({name:'test',start:2,axes:['x_1','y%']})
 assert.ok(tex.includes('x\\_1')&&tex.includes('y\\%')&&tex.includes('2 & 2 & 4 & 4 & 0'))
 console.log('PASS density replacement, CRC32, pixel preservation, TeX escaping')
}
test()
