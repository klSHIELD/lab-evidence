const fs=require('fs'),p=require('path'),root='lab-vendor/node_modules/',dir='public-lab/lib/'
fs.mkdirSync(dir,{recursive:true})
for(const full of ['fflate/umd/index.js','pdfjs-dist/build/pdf.min.mjs','pdfjs-dist/build/pdf.worker.min.mjs','tesseract.js/dist/tesseract.min.js','tesseract.js/dist/worker.min.js','tesseract.js-core/tesseract-core-lstm.wasm.js',...['eng','chi_sim'].map(l=>'@tesseract.js-data/'+l+'/4.0.0_best_int/'+l+'.traineddata.gz')]){
 const dest=p.basename(full).replace('.mjs','.js')
 fs.copyFileSync(root+full,dir+dest)
}
for(const n of ['fflate','pdfjs-dist','tesseract.js','tesseract.js-core','@tesseract.js-data/eng','@tesseract.js-data/chi_sim']){
 const f=fs.readdirSync(root+n).find(k=>/^license/i.test(k))
 if(f)fs.copyFileSync(root+n+'/'+f,dir+n.split('/').pop()+'-LICENSE.txt')
}
