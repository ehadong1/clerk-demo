import {uid,dateOK,amount,putExpense,paid} from './shop-domain.js?v=0.9.0';
import {stageCSV,applyIntake,ensureIntake} from './shop-intake.js?v=0.9.0';
const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/\(주\)|주식회사|[\s·.,()㈜-]/g,'');
const txt=(v,max=200)=>typeof v==='string'&&v.length<=max;
export function readStatement(text){
 if(typeof text!=='string'||!text.trim()||text.length>60000)throw Error('명세서 내용은 60,000자 안에서 넣어주세요.');
 const lines=text.normalize('NFKC').replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
 const datePattern=/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/;
 const asDate=s=>{const m=String(s||'').match(datePattern);if(!m)return '';const d=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');return dateOK(d)?d:'';};
 const after=pattern=>{for(let i=0;i<lines.length;i++){const m=lines[i].match(pattern);if(m){const v=lines[i].slice(m.index+m[0].length).replace(/^[\s:：=|,]+/,'').trim();if(v)return v;const next=lines[i+1];if(next&&!/^(공급받는자|사업자|대표|주소|품목)/.test(next))return next;}}return '';};
 let merchant=after(/^(?:공급자\s*(?:상호)?|공급업체|판매자|거래처|상호)\s*[:：=|\t]/);
 if(!merchant){const start=lines.findIndex(l=>/^공급자\s*$/.test(l)),end=lines.findIndex((l,i)=>i>start&&/^공급받는/.test(l));if(start>=0)merchant=lines.slice(start+1,end<0?start+7:end).map(l=>l.match(/^상호\s*[:：=|]?\s*(.+)/)?.[1]).find(Boolean)||'';}
 const date=asDate(after(/(?:거래일(?:자)?|작성일(?:자)?|발행일|납품일|거래일시|^일자)\s*[:：=|]?/));
 const due=asDate(after(/(?:지급기한|지급예정일|입금기한|결제기한)\s*[:：=|]?/));
 const reference=after(/(?:거래명세서번호|명세서번호|명세번호|전표번호|문서번호)\s*[:：=|]?/).split(/\s{2,}|\t/)[0].slice(0,100);
 const moneyOf=s=>{const m=s.match(/-?\d[\d,]*(?:\.\d+)?\s*(?:원|KRW)?/g);if(!m?.length)return null;if(m.at(-1).includes('.'))return null;const value=Number(m.at(-1).replace(/[^\d.-]/g,''));return Number.isSafeInteger(value)&&value>=0?value:null;};
 const amounts=[];let supply=null,tax=null;
 for(const line of lines){
  if(/(?:전미수|전월|누계|잔액|입금액|기지급|전잔액)/.test(line))continue;
  if(/^(?:공급가액|공급가)\s*[:：=|\t ]/.test(line))supply=moneyOf(line.replace(/^공급가(?:액)?/,''));
  if(/^(?:부가세|세액)\s*[:：=|\t ]/.test(line))tax=moneyOf(line.replace(/^(?:부가세|세액)/,''));
  const m=line.match(/^(청구금액|합계금액|총합계|총금액|총액|이번거래금액|거래금액|합계)\s*[:：=|\t ]/);
  if(m){const value=moneyOf(line.slice(m[0].length));if(value!==null)amounts.push({label:m[1],value});}
 }
 const distinct=[...new Set(amounts.map(x=>x.value))];let total=distinct.length===1?distinct[0]:null;const warnings=[];
 if(distinct.length>1)warnings.push('서로 다른 합계가 읽혔어요. 이번 명세서의 청구금액을 원본과 확인해 주세요.');
 if(total===null&&!distinct.length&&supply!==null&&tax!==null){total=supply+tax;warnings.push('공급가액과 세액을 더한 후보예요. 실제 청구금액을 확인해 주세요.');}
 if(total!==null&&supply!==null&&tax!==null&&supply+tax!==total)warnings.push('공급가액+세액과 청구금액이 달라요. 할인·면세·다른 공제 여부를 확인해 주세요.');
 if(!merchant)warnings.push('공급자 상호를 읽지 못했어요. 받는 가게와 구분해 입력해 주세요.');
 if(!date)warnings.push('거래일을 읽지 못했어요. 원본의 거래일을 골라주세요.');
 if(!due)warnings.push('지급기한을 읽지 못했어요. 거래처와 약속한 날짜를 골라주세요.');
 if(!(total>0))warnings.push('0원보다 큰 청구금액을 확인해 주세요. 반품·마이너스 명세서는 별도 정리가 필요해요.');
 if(!reference)warnings.push('명세서 번호가 없어요. 같은 거래처·날짜·금액의 기존 비용을 확인해 주세요.');
 const itemLines=[];let inItems=false;
 for(const line of lines){if(/품목|품명/.test(line)&&/수량|단가|금액/.test(line)){inItems=true;continue;}if(inItems){if(/^(공급가|부가세|세액|합계|총|청구|지급|계좌|비고)/.test(line)){inItems=false;continue;}if(/\d/.test(line))itemLines.push(line.slice(0,250));}}
 return {merchant:merchant.slice(0,100),date,due,reference,total,supply,tax,items:itemLines.slice(0,100),warnings,candidates:amounts};
}
export function ensurePurchases(state){return state.purchases||(state.purchases={version:1,drafts:[]});}
export function stageStatement(state,{text,hash,documentId='',name='붙여넣은 명세서',method='text',warnings=[]}){
 if(!/^[a-f0-9]{64}$/.test(hash))throw Error('원본 식별값을 확인해 주세요.');
 const current=state.purchases||{version:1,drafts:[]};const old=current.drafts.find(d=>d.hash===hash);if(old)return {draft:old,duplicate:true};
 if(current.drafts.length>=200||current.drafts.reduce((n,d)=>n+d.rawText.length,0)+text.length>2000000)throw Error('명세서 보관량이 많아요. 자료를 백업하고 저장 방식을 점검해 주세요.');
 if(documentId&&!state.documents.some(d=>d.id===documentId))throw Error('명세서 원본 연결을 확인해 주세요.');
 const extracted=readStatement(text);extracted.warnings.push(...warnings.slice(0,10).map(x=>String(x).slice(0,300)));
 const draft={id:uid(),hash,documentId,name:String(name).slice(0,200),method,rawText:text,extracted,status:'pending',createdAt:new Date().toISOString(),expenseId:'',reviewed:null};
 state.purchases={version:1,drafts:[draft,...current.drafts]};return {draft,duplicate:false};
}
export function expenseCandidates(state,fields){
 return state.expenses.filter(e=>norm(e.merchant)===norm(fields.merchant)&&((fields.reference&&norm(e.reference)===norm(fields.reference))||(e.date===fields.date&&e.amount===Number(fields.total))));
}
export function paymentCandidates(state,fields,expenseId=''){
 const expense=state.expenses.find(e=>e.id===expenseId),remaining=expense?expense.amount-paid(state,expenseId):Number(fields.total);
 return (state.intake?.records||[]).filter(r=>r.kind==='bank'&&r.status==='pending'&&r.normalized.outgoing>0&&r.normalized.date>=fields.date&&r.normalized.outgoing<=remaining).map(r=>({id:r.id,date:r.normalized.date,amount:r.normalized.outgoing,memo:r.normalized.memo,source:r.source,exact:r.normalized.outgoing===remaining,named:norm(r.normalized.memo).includes(norm(fields.merchant))&&!!norm(fields.merchant)})).sort((a,b)=>Number(b.exact&&b.named)-Number(a.exact&&a.named)||Number(b.exact)-Number(a.exact)||a.date.localeCompare(b.date));
}
export function applyStatement(state,id,fields){
 const old=ensurePurchases(state).drafts.find(d=>d.id===id);if(!old||old.status!=='pending')throw Error('확인 대기 명세서만 반영할 수 있어요.');
 if(!fields.confirm)throw Error('원본과 금액을 확인해 주세요.');
 const draft=structuredClone(state),row=draft.purchases.drafts.find(d=>d.id===id);
 const total=amount(fields.total),date=fields.date,due=fields.due,merchant=String(fields.merchant||'').trim(),reference=String(fields.reference||'').trim();
 if(!dateOK(date)||!dateOK(due)||!merchant||merchant.length>100)throw Error('거래처·거래일·지급기한을 확인해 주세요.');
 const possible=expenseCandidates(draft,{merchant,date,total,reference});let expense;
 if(fields.expenseId){expense=draft.expenses.find(e=>e.id===fields.expenseId);if(!expense||norm(expense.merchant)!==norm(merchant)||expense.amount!==total||expense.date!==date)throw Error('선택한 기존 비용의 거래처·날짜·금액과 다릅니다. 기존 비용부터 확인해 주세요.');if(reference&&norm(expense.reference)!==norm(reference)&&!fields.referenceMismatch)throw Error('기존 비용과 명세서 번호가 달라요. 같은 거래인지 확인해 주세요.');}
 else{
  if(reference&&possible.some(e=>norm(e.reference)===norm(reference)))throw Error('같은 명세서 번호의 비용이 있어요. 기존 비용에 연결해 주세요.');
  if(possible.length&&!fields.separate)throw Error('비슷한 비용이 있어요. 기존 비용을 선택하거나 별도 구매인지 확인해 주세요.');
  expense=putExpense(draft,{merchant,date,due,amount:total,category:fields.category||'식자재',reference:reference||'명세서-'+row.id,note:'명세서 확인: '+row.name});
 }
 if(row.documentId){const doc=draft.documents.find(d=>d.id===row.documentId);if(!doc)throw Error('원본 연결이 없어 반영할 수 없어요.');if(doc.expenseId&&doc.expenseId!==expense.id)throw Error('명세서가 다른 비용에 연결됐어요.');doc.expenseId=expense.id;}
 if(fields.paymentId)applyIntake(draft,fields.paymentId,{targetId:expense.id});
 // applyIntake clones/replaces collections, so reacquire rows before changing reviewed state.
 const finalRow=draft.purchases.drafts.find(d=>d.id===id);draft.expenses.find(e=>e.id===expense.id).checked=!!row.documentId;
 finalRow.status='applied';finalRow.expenseId=expense.id;finalRow.reviewed={merchant,date,due,total,reference,at:new Date().toISOString(),paymentId:fields.paymentId||''};
 Object.assign(state,draft);return finalRow;
}
export function stagePurchaseBank(state,text,source){return stageCSV(state,{kind:'bank',source,text,origin:'file'});}
export function validatePurchases(state){
 if(!state.purchases)return state;const p=state.purchases;if(p.version!==1||!Array.isArray(p.drafts)||p.drafts.length>200)throw Error('명세서 목록 형식을 확인해 주세요.');
 const ids=new Set(),hashes=new Set();let size=0;
 for(const d of p.drafts){
  if(!d||!txt(d.id,100)||!/^[\w-]+$/.test(d.id)||ids.has(d.id)||!txt(d.hash,64)||!/^[a-f0-9]{64}$/.test(d.hash)||hashes.has(d.hash)||!txt(d.rawText,60000)||!txt(d.name)||!txt(d.method,30)||!['pending','applied','excluded'].includes(d.status)||!txt(d.documentId,100)||!txt(d.expenseId,100)||Number.isNaN(Date.parse(d.createdAt)))throw Error('명세서 기록을 확인해 주세요.');
  ids.add(d.id);hashes.add(d.hash);size+=d.rawText.length;
  if(d.documentId&&!state.documents.some(x=>x.id===d.documentId))throw Error('명세서 원본 연결을 확인해 주세요.');
  const e=d.extracted;if(!e||!txt(e.merchant)||!txt(e.date,10)||!txt(e.due,10)||!txt(e.reference)||!(e.total===null||Number.isSafeInteger(e.total)&&e.total>=0)||!Array.isArray(e.items)||e.items.length>100||e.items.some(x=>!txt(x,250))||!Array.isArray(e.warnings)||e.warnings.length>30||e.warnings.some(x=>!txt(x,300)))throw Error('읽어낸 명세서 형식 오류');
  if(d.status==='applied'&&(!d.reviewed||!dateOK(d.reviewed.date)||!dateOK(d.reviewed.due)||!Number.isSafeInteger(d.reviewed.total)||d.reviewed.total<=0||!txt(d.reviewed.merchant)||!txt(d.reviewed.reference)||!txt(d.reviewed.paymentId,100)||!d.expenseId))throw Error('명세서 확인 기록 오류');
 }
 if(size>2000000)throw Error('명세서 용량 한도 초과');return state;
}
export function purchaseSample(day){return '거래명세서\n공급자 상호: 새벽식자재\n거래일: '+day+'\n명세서번호: DEMO-'+day+'\n품목명 수량 단가 금액\n우유 10 3,000 30,000\n생크림 5 6,000 30,000\n공급가액: 60,000\n부가세: 6,000\n합계금액: 66,000원\n지급기한: '+day;}
export function purchaseBankSample(day){return '거래번호,거래일,내용,입금액,출금액\nPURCHASE-DEMO-'+day+','+day+',새벽식자재,0,66000';}
