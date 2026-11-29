// Runs file parsing in a terminable worker. The original bytes never leave this device.
importScripts('./vendor/sheets/xlsx.full.min.js');
self.onmessage=event=>{try{
 const {bytes,csv}=event.data;let input=bytes;
 if(csv){try{input=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{input=new TextDecoder('euc-kr',{fatal:true}).decode(bytes);}}
 const wb=XLSX.read(input,{type:csv?'string':'array',raw:!!csv,cellFormula:false,cellHTML:false,sheetRows:1001});
 if(wb.SheetNames.length!==1)throw Error('명세서가 있는 시트 하나만 새 엑셀 파일로 저장해 주세요. 여러 거래를 하나로 합치지 않아요.');
 const sheet=wb.Sheets[wb.SheetNames[0]],range=XLSX.utils.decode_range(sheet['!fullref']||sheet['!ref']||'A1');
 if(range.e.r>=1000||range.e.c>=100)throw Error('한 번에 1,000행·100열 안의 명세서 한 건만 읽을 수 있어요. 파일을 나누어 주세요.');
 self.postMessage({text:XLSX.utils.sheet_to_csv(sheet,{FS:'\t',blankrows:false})});
 }catch(error){self.postMessage({error:error.message||'엑셀 파일을 읽지 못했어요. PDF나 텍스트로 다시 시도해 주세요.'});}
};
