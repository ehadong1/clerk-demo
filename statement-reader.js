const base=new URL('./vendor/',import.meta.url);
export const FORMATS='.pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.tsv,.txt';
const scriptJobs=new Map();
function script(path){const url=new URL(path,base).href;if(!scriptJobs.has(url))scriptJobs.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{scriptJobs.delete(url);s.remove();reject(Error('문서 읽기 파일을 열지 못했어요. 인터넷 연결 후 다시 시도해 주세요.'));};document.head.append(s);}));return scriptJobs.get(url);}
export const fileHash=async file=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function textHash(text){return fileHash(new Blob([text.trim().replace(/\r\n/g,'\n')]));}
function decode(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return new TextDecoder('euc-kr',{fatal:true}).decode(bytes);}}
async function ocr(image,progress){
 await script('ocr/tesseract.min.js');let worker,timer,cancelled=false;
 try{
  const job=(async()=>{worker=await window.Tesseract.createWorker(['kor','eng'],1,{workerPath:new URL('ocr/worker.min.js',base).href,corePath:new URL('ocr/core/',base).href,langPath:new URL('ocr/lang',base).href,gzip:false,workerBlobURL:false,cacheMethod:'write',logger:m=>progress(m.status==='recognizing text'?'글자 읽는 중 '+Math.round((m.progress||0)*100)+'%':'한국어 글자 읽기를 준비하고 있어요')});if(cancelled){await worker.terminate();throw Error('글자 읽기를 중단했어요.');}const {data}=await worker.recognize(image);return {text:data.text,warnings:data.confidence<70?['사진의 글자가 흐리거나 배치가 복잡해요. 모든 항목을 원본과 확인해 주세요.']:[]};})();
  return await Promise.race([job,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('글자를 읽는 데 시간이 오래 걸려요. 선명한 사진이나 텍스트로 다시 시도해 주세요.')),90000);})]);
 }finally{cancelled=true;clearTimeout(timer);if(worker)await worker.terminate();}
}
async function photo(file,progress){
 const image=await createImageBitmap(file);try{if(image.width*image.height>40000000)throw Error('사진 해상도가 너무 커요. 문서 부분만 잘라 다시 골라주세요.');const scale=Math.min(1,2400/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(image,0,0,canvas.width,canvas.height);return await ocr(canvas,progress);}finally{image.close();}
}
function pdfLines(items){
 const rows=[];for(const item of items){if(!item.str)continue;const y=item.transform[5];let row=rows.find(r=>Math.abs(r.y-y)<3);if(!row){row={y,items:[]};rows.push(row);}row.items.push(item);}
 return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ')).join('\n');
}
async function pdf(file,progress){
 const lib=await import('./vendor/pdf/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('pdf/pdf.worker.min.mjs',base).href;
 const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:new URL('pdf/cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('pdf/standard_fonts/',base).href,wasmUrl:new URL('pdf/wasm/',base).href,isEvalSupported:false,enableXfa:false});let doc;
 try{doc=await task.promise;if(doc.numPages>5)throw Error('PDF는 한 번에 5쪽까지 읽어요. 명세서 한 장씩 나누어 주세요.');const texts=[],warnings=[];let scanned=false;
  for(let i=1;i<=doc.numPages;i++){progress(i+'/'+doc.numPages+'쪽 읽는 중');const page=await doc.getPage(i),content=await page.getTextContent();let text=pdfLines(content.items);if(text.trim().length<30){scanned=true;const natural=page.getViewport({scale:1}),scale=Math.min(2,2400/Math.max(natural.width,natural.height)),view=page.getViewport({scale}),canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise;const result=await ocr(canvas,progress);text=result.text;warnings.push(...result.warnings);}texts.push(text);page.cleanup();}
  if(doc.numPages>1)warnings.push('여러 쪽을 한 명세서로 읽었어요. 서로 다른 거래가 섞였다면 파일을 나눠 주세요.');return {text:texts.join('\n'),method:scanned?'pdf-ocr':'pdf-text',warnings};
 }catch(error){if(error.name==='PasswordException')throw Error('암호가 있는 PDF예요. 암호를 해제한 사본을 골라주세요.');throw error;}finally{await task.destroy();}
}
async function spreadsheet(file,csv=false){
 const bytes=await file.arrayBuffer(),worker=new Worker(new URL('./sheet-reader.worker.js?v=0.7.0',import.meta.url));
 try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{worker.terminate();reject(Error('표를 읽는 시간이 길어 중단했어요. 명세서 한 건씩 나누어 주세요.'));},30000);worker.onmessage=e=>{clearTimeout(timer);if(e.data.error)reject(Error(e.data.error));else resolve({text:e.data.text,method:csv?'text':'spreadsheet',warnings:csv?[]:['엑셀 한 시트를 명세서 한 건으로 읽었어요. 거래처와 합계 범위를 확인해 주세요.']});};worker.onerror=()=>{clearTimeout(timer);reject(Error('표 파일을 읽지 못했어요. PDF나 텍스트로 다시 시도해 주세요.'));};worker.postMessage({bytes,csv},[bytes]);});}finally{worker.terminate();}
}
export async function readStatementFile(file,progress=()=>{}){
 if(!file?.size||file.size>10*1024*1024)throw Error('10MB 이하의 명세서 파일을 골라주세요.');const ext=file.name.split('.').at(-1).toLowerCase();progress('파일을 확인하고 있어요');
 if(['png','jpg','jpeg','webp'].includes(ext)){const r=await photo(file,progress);return {...r,method:'image-ocr'};}
 if(ext==='pdf')return pdf(file,progress);
 if(['xls','xlsx'].includes(ext))return spreadsheet(file);
 if(ext==='csv')return spreadsheet(file,true);
 if(['tsv','txt'].includes(ext))return {text:decode(await file.arrayBuffer()),method:'text',warnings:[]};
 throw Error('이 파일 형식은 아직 읽지 못해요. 사진은 JPG·PNG·WebP, 문서는 PDF·XLSX·XLS·CSV·TXT로 바꾸거나 내용을 붙여넣어 주세요.');
}
