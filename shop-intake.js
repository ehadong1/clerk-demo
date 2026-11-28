import {uid,dateOK,amount,putSale,addReceipt,addPayment,expected,received,paid} from './shop-domain.js?v=0.6.0-r2';
export const HEADERS={
 pos:['거래번호','매출일','정산처','결제구분','취소전매출','취소액','수수료공제','입금예정일'],
 delivery:['거래번호','매출일','정산처','결제구분','취소전매출','취소액','수수료공제','입금예정일'],
 bank:['거래번호','거래일','내용','입금액','출금액']
};
const string=(v,label)=>{if(typeof v!=='string'||!v.trim()||v.length>200)throw Error(label+'을 확인해 주세요.');return v.trim();};
const number=(v,zero=false)=>amount(String(v??'').replace(/,/g,'').trim(),zero);
const date=(v)=>{const d=String(v||'').trim();if(!dateOK(d))throw Error('날짜는 YYYY-MM-DD로 입력해 주세요.');return d;};
export function parseCSV(input){
 if(typeof input!=='string'||input.length>2*1024*1024)throw Error('2MB 이하의 UTF-8 CSV를 사용해 주세요.');
 const source=input.replace(/^\ufeff/,'');const first=source.split(/\r?\n/,1)[0];
 const delimiter=first.includes('\t')?'\t':',';const rows=[];let row=[],cell='',quoted=false,ended=false;
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(quoted){if(c==='"'){if(source[i+1]==='"'){cell+='"';i++;}else{quoted=false;ended=true;}}else cell+=c;}
  else if(c==='"'){if(cell||ended)throw Error('따옴표 형식을 확인해 주세요.');quoted=true;}
  else if(c===delimiter){row.push(cell);cell='';ended=false;}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&source[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';ended=false;}
  else {if(ended&&!/\s/.test(c))throw Error('닫힌 따옴표 뒤의 문자를 확인해 주세요.');if(!ended)cell+=c;}
 }
 if(quoted)throw Error('닫히지 않은 따옴표가 있어요.');
 row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 if(rows.length<2)throw Error('제목 줄과 내역을 한 줄 이상 넣어주세요.');
 if(rows.length>5001)throw Error('한 번에 5,000줄까지 가져올 수 있어요.');
 const headers=rows.shift().map(v=>v.trim());
 if(new Set(headers).size!==headers.length)throw Error('같은 열 이름이 두 번 있어요.');
 return {headers,rows:rows.map((r,i)=>{if(r.length!==headers.length)throw Error((i+2)+'번째 줄의 열 개수를 확인해 주세요.');return Object.fromEntries(headers.map((h,j)=>[h,r[j]]));})};
}
export function ensureIntake(state){
 if(!state.intake)state.intake={version:1,records:[],batches:[]};
 return state.intake;
}
function normalized(kind,row,coverage){
 const externalId=string(row['거래번호'],'거래번호');
 if(kind==='bank'){
  const n={externalId,date:date(row['거래일']),memo:string(row['내용'],'내용'),income:number(row['입금액']||0,true),outgoing:number(row['출금액']||0,true)};
  if((n.income>0)===(n.outgoing>0))throw Error('입금액과 출금액 중 하나만 0보다 커야 해요.');
  return n;
 }
 const n={externalId,date:date(row['매출일']),provider:string(row['정산처'],'정산처'),channel:string(row['결제구분'],'결제구분'),
  gross:number(row['취소전매출'],true),refunds:number(row['취소액']||0,true),fees:number(row['수수료공제']||0,true),due:date(row['입금예정일']),coverage};
 if(kind==='delivery'&&n.channel!=='배달앱')throw Error('배달 내역은 결제구분을 배달앱으로 입력해 주세요.');
 if(kind==='pos'&&!['store-only','includes-delivery'].includes(coverage))throw Error('POS에 배달 매출이 들어 있는지 먼저 확인해 주세요.');
 if(kind==='pos'&&n.channel==='배달앱'&&coverage==='store-only')throw Error('배달을 제외한 POS 양식에 배달앱 행이 있어요.');
 putSale({sales:[],receipts:[]},n); // validate the complete daily aggregate before staging
 return n;
}
const key=(kind,source,id)=>JSON.stringify([kind,source,id]);
export function stageCSV(state,config){
 if(!HEADERS[config.kind])throw Error('가져올 자료 종류를 확인해 주세요.');
 const source=string(config.source,'자료 표시 이름'),parsed=parseCSV(config.text),required=HEADERS[config.kind];
 if(required.some(h=>!parsed.headers.includes(h)))throw Error('공통 양식의 열 이름을 확인해 주세요: '+required.join(', '));
 const incoming=parsed.rows.map((r,i)=>{try{return normalized(config.kind,r,config.coverage);}catch(e){throw Error((i+2)+'번째 줄: '+e.message);}});
 const keys=new Set();for(const n of incoming){const k=key(config.kind,source,n.externalId);if(keys.has(k))throw Error('파일 안에 같은 거래번호가 두 번 있어요: '+n.externalId);keys.add(k);}
 const intake=state.intake||{version:1,records:[],batches:[]};
 if(intake.records.length+incoming.length>20000)throw Error('검토 기록이 많아요. 백업한 뒤 저장 방식을 점검해 주세요.');
 const records=[],batchId=uid();let duplicate=0,conflicts=0;
 for(const n of incoming){
  const k=key(config.kind,source,n.externalId),signature=JSON.stringify(n);
  const previous=intake.records.filter(r=>r.key===k);
  if(previous.some(r=>r.signature===signature)){duplicate++;continue;}
  const conflict=previous.length>0;
  records.push({id:uid(),batchId,key:k,kind:config.kind,source,origin:config.origin==='sample'?'sample':'file',normalized:n,signature,status:conflict?'conflict':'pending',createdAt:new Date().toISOString(),appliedRef:null,reason:conflict?'같은 거래번호의 내용이 바뀌었어요. 원본과 기존 기록을 먼저 비교해 주세요.':''});
  if(conflict)conflicts++;
 }
 const result={id:batchId,kind:config.kind,source,origin:config.origin==='sample'?'sample':'file',createdAt:new Date().toISOString(),count:records.length,duplicate,conflicts};
 state.intake={version:1,records:[...intake.records,...records],batches:[result,...intake.batches].slice(0,100)};
 return result;
}
function existingLink(state,r){
 if(!r.appliedRef)return false;
 return (state[r.appliedRef.collection]||[]).some(x=>x.id===r.appliedRef.id);
}
export function reviewStatus(state,r){return r.status==='applied'&&!existingLink(state,r)?'반영 기록 확인 필요':({pending:'확인 대기',applied:'반영 완료',excluded:'제외함',conflict:'원본 변경 확인'})[r.status]||'확인 필요';}
export function problem(state,r){
 if(r.status==='conflict')return r.reason;
 if(r.kind==='bank')return '';
 const n=r.normalized;
 if(r.kind==='delivery'&&state.sales.some(s=>s.date===n.date&&s.sourceMeta?.coverage==='includes-delivery'))return '같은 날 POS 매출에 배달이 포함되어 있어요. 매장 매출과 분리한 원본이 필요해요.';
 if(r.kind==='pos'&&n.coverage==='includes-delivery'&&state.sales.some(s=>s.date===n.date&&s.channel==='배달앱'))return '같은 날 배달 매출을 이미 적었어요. 배달이 빠진 POS 합계로 다시 확인해 주세요.';
 if(state.sales.some(s=>s.date===n.date&&s.channel===n.channel&&s.provider.trim().toLowerCase()===n.provider.trim().toLowerCase()))return '같은 날·결제방법·정산처의 매출이 이미 있어요. 새로 더하지 말고 기존 매출과 비교해 주세요.';
 return '';
}
export function suggestions(state,r){
 if(r.kind!=='bank')return [];
 const n=r.normalized;
 if(n.income)return state.sales.filter(s=>s.channel!=='현금'&&s.date<=n.date&&expected(s)-received(state,s.id)===n.income).map(s=>({id:s.id,label:s.provider+' · '+s.date,amount:n.income}));
 return state.expenses.filter(e=>e.date<=n.date&&e.amount-paid(state,e.id)===n.outgoing).map(e=>({id:e.id,label:e.merchant+' · '+e.date,amount:n.outgoing}));
}
export function applyIntake(state,id,selection={}){
 const r=ensureIntake(state).records.find(r=>r.id===id);
 if(!r||r.status!=='pending')throw Error('확인 대기인 내역만 반영할 수 있어요.');
 const issue=problem(state,r);if(issue)throw Error(issue);
 const draft=structuredClone(state),row=draft.intake.records.find(x=>x.id===id),n=row.normalized;let value,collection;
 if(row.kind==='pos'||row.kind==='delivery'){
  value=putSale(draft,n);value.sourceMeta={kind:row.kind,source:row.source,externalId:n.externalId,coverage:n.coverage};
  collection='sales';
 }else{
  if(!selection.targetId)throw Error('어떤 매출·비용의 돈인지 직접 골라주세요. 금액이 같아도 자동으로 반영하지 않아요.');
  if(n.income){value=addReceipt(draft,selection.targetId,{date:n.date,amount:n.income,reference:'가져온입금-'+row.id,final:!!selection.final});collection='receipts';}
  else {value=addPayment(draft,selection.targetId,{date:n.date,amount:n.outgoing,method:'계좌·카드',reference:'가져온지급-'+row.id});collection='payments';}
 }
 row.status='applied';row.appliedAt=new Date().toISOString();row.appliedRef={collection,id:value.id};
 Object.assign(state,draft);return row;
}
export function excludeIntake(state,id,reason){
 const r=ensureIntake(state).records.find(r=>r.id===id);
 if(!r||!['pending','conflict'].includes(r.status))throw Error('아직 반영하지 않은 내역만 제외할 수 있어요.');
 r.status='excluded';r.reason=string(reason,'제외 이유');return r;
}
export function validateIntakeState(state){
 if(!state.intake)return state;
 const i=state.intake;if(i.version!==1||!Array.isArray(i.records)||i.records.length>20000||!Array.isArray(i.batches)||i.batches.length>100)throw Error('가져오기 기록 형식을 확인해 주세요.');
 for(const b of i.batches)if(!b||!HEADERS[b.kind]||typeof b.id!=='string'||typeof b.source!=='string'||!['file','sample'].includes(b.origin)||Number.isNaN(Date.parse(b.createdAt))||['count','duplicate','conflicts'].some(k=>!Number.isSafeInteger(b[k])||b[k]<0||b[k]>20000))throw Error('가져온 이력 오류');
 const ids=new Set();for(const r of i.records){
  if(typeof r.id!=='string'||!/^[\w-]{1,100}$/.test(r.id)||ids.has(r.id)||!HEADERS[r.kind]||typeof r.source!=='string'||!['pending','applied','excluded','conflict'].includes(r.status))throw Error('가져오기 항목 오류');
  ids.add(r.id);const n=r.normalized;
  const raw=r.kind==='bank'?{'거래번호':n.externalId,'거래일':n.date,'내용':n.memo,'입금액':n.income,'출금액':n.outgoing}:{'거래번호':n.externalId,'매출일':n.date,'정산처':n.provider,'결제구분':n.channel,'취소전매출':n.gross,'취소액':n.refunds,'수수료공제':n.fees,'입금예정일':n.due};
  const normalizedAgain=normalized(r.kind,raw,n.coverage);
  if(r.signature!==JSON.stringify(normalizedAgain)||r.key!==key(r.kind,r.source,n.externalId)||typeof r.reason!=='string')throw Error('가져오기 원본 값이 달라요.');
  if(r.status==='applied'&&(!r.appliedRef||!['sales','receipts','payments'].includes(r.appliedRef.collection)||typeof r.appliedRef.id!=='string'))throw Error('반영 참조 오류');
 }
 return state;
}
export function sampleCSV(kind,day){
 const rows=kind==='bank'?[['DEMO-BANK-1',day,'예시 매장 카드 입금',591000,0],['DEMO-BANK-2',day,'예시 원두 대금',0,132000]]:
 [['DEMO-DAILY-1',day,kind==='delivery'?'예시 배달 B':'예시 별도 단말기',kind==='delivery'?'배달앱':'매장 카드',120000,0,3000,day]];
 const q=v=>'"'+String(v).replace(/"/g,'""')+'"';
 return '\ufeff'+[HEADERS[kind],...rows].map(row=>row.map(q).join(',')).join('\r\n');
}
