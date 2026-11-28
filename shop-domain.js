export const CHANNELS = ['매장 카드','현금','배달앱','계좌이체'];
export const CATEGORIES = ['식자재','포장·소모품','임차료','공과금','인건비','수수료','기타'];
export const uid = () => crypto.randomUUID();
export const money = n => new Intl.NumberFormat('ko-KR').format(n)+'원';
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
export function dateOK(v){return typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v+'T00:00:00Z')) && new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;}
export function dayAdd(d,n){if(!dateOK(d))throw Error('날짜를 확인해 주세요.'); const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);}
const text=(v,name,max=100)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error(name+'을 확인해 주세요.');return v.trim();};
export function amount(v,zero=false){const n=Number(v);if(v===''||v==null||!Number.isSafeInteger(n)||n<(zero?0:1)||n>100000000000)throw Error('금액은 원 단위 정수로 입력해 주세요.');return n;}
const checkDate=d=>{if(!dateOK(d))throw Error('유효한 날짜를 입력해 주세요.');return d;};
const total=a=>a.reduce((s,n)=>s+n,0);
const norm=v=>v.trim().toLowerCase().replace(/\s+/g,' ');
export function fresh(day=today()){
 const before=dayAdd(day,-1);
 return {version:1,profile:{name:'모퉁이 카페',kind:'카페·음식점'},sales:[
  {id:'s-card',date:day,channel:'매장 카드',provider:'매장 단말기',gross:620000,refunds:20000,fees:9000,due:dayAdd(day,2),closed:false},
  {id:'s-cash',date:day,channel:'현금',provider:'매장 현금',gross:85000,refunds:0,fees:0,due:day,closed:true},
  {id:'s-delivery',date:day,channel:'배달앱',provider:'배달 A',gross:240000,refunds:10000,fees:46000,due:dayAdd(day,3),closed:false},
  {id:'s-before',date:before,channel:'매장 카드',provider:'매장 단말기',gross:400000,refunds:0,fees:6000,due:day,closed:true}
 ],receipts:[
  {id:'r-cash',saleId:'s-cash',date:day,amount:85000,reference:'예시-현금-'+day},
  {id:'r-before',saleId:'s-before',date:day,amount:389000,reference:'예시-카드입금-'+day}
 ],expenses:[
  {id:'e-beans',date:day,merchant:'동네 로스터리',category:'식자재',amount:132000,due:dayAdd(day,1),reference:'예시-원두-'+day,note:'원두 6kg · 원본 확인 필요',checked:false},
  {id:'e-milk',date:day,merchant:'신선유업',category:'식자재',amount:44000,due:day,reference:'예시-우유-'+day,note:'우유 매입 · 현금 지급 예시',checked:true},
  {id:'e-rent',date:before,merchant:'가게 임대료',category:'임차료',amount:900000,due:dayAdd(day,3),reference:'예시-임차료-'+day,note:'계약 조건과 청구서 확인',checked:false}
 ],payments:[{id:'p-milk',expenseId:'e-milk',date:day,amount:44000,method:'현금',reference:'예시-우유지급-'+day}],
 documents:[{id:'doc-milk',expenseId:'e-milk',name:'우유_매입_예시증빙.txt',date:day,size:0,mime:'text/plain',sample:true}],
 stock:[
  {id:'st-beans',name:'원두',quantity:2,min:3,unit:'kg',expiry:dayAdd(day,25)},
  {id:'st-milk',name:'우유',quantity:12,min:6,unit:'팩',expiry:dayAdd(day,1)},
  {id:'st-cups',name:'테이크아웃 컵',quantity:180,min:100,unit:'개',expiry:''}
 ],waste:[],tasks:[{id:'task-water',title:'정수기 필터 교체 일정 확인',owner:'사장님',due:dayAdd(day,2),done:false}],
 closings:{},audit:[],savedAt:null};
}
export const netSale=s=>s.gross-s.refunds;
export const expected=s=>netSale(s)-s.fees;
export const received=(state,id)=>total(state.receipts.filter(r=>r.saleId===id).map(r=>r.amount));
export const paid=(state,id)=>total(state.payments.filter(p=>p.expenseId===id).map(p=>p.amount));
export const hasEvidence=(state,id)=>state.documents.some(d=>d.expenseId===id);
export function saleStatus(state,s,day=today()){
 const got=received(state,s.id),want=expected(s);
 if(want===0&&got===0)return '정산 대상 없음';
 if(got===want)return '입금 확인';
 if(got>want||s.closed)return '금액 차이';
 if(got>0)return s.due<day?'일부 입금·기한 경과':'일부 입금';
 return s.due<day?'입금 기한 경과':'입금 대기';
}
export function putSale(state,f,id){
 const x={id:id||uid(),date:checkDate(f.date),channel:f.channel,provider:text(f.provider,'정산처'),gross:amount(f.gross,true),refunds:amount(f.refunds,true),fees:amount(f.fees,true),due:checkDate(f.due),closed:false};
 if(!CHANNELS.includes(x.channel))throw Error('결제 구분을 확인해 주세요.');
 if(x.refunds>x.gross||x.fees>netSale(x))throw Error('취소액과 공제액은 매출 범위 안이어야 합니다.');
 if(x.due<x.date)throw Error('입금 예정일은 매출일 이후로 입력해 주세요.');
 if(x.channel==='현금'&&(x.fees!==0||x.due!==x.date))throw Error('현금 매출은 공제액 0원, 입금일은 매출일로 입력해 주세요.');
 if(state.sales.some(s=>s.id!==id&&s.date===x.date&&s.channel===x.channel&&norm(s.provider)===norm(x.provider)))throw Error('같은 날·결제 구분·정산처가 있습니다. 기존 일별 합계를 수정해 주세요.');
 const old=state.sales.find(s=>s.id===id);
 if(id&&!old)throw Error('매출을 찾을 수 없습니다.');
 if(old&&old.channel!==x.channel)throw Error('기록이 있는 매출의 결제 구분은 바꿀 수 없습니다.');
 if(old&&x.channel!=='현금'&&state.receipts.some(r=>r.saleId===id&&r.date<x.date))throw Error('매출일을 기존 입금일 뒤로 바꿀 수 없습니다.');
 x.closed=old?.closed||x.channel==='현금';
 if(x.channel==='현금'){
   state.receipts=state.receipts.filter(r=>r.saleId!==x.id);
   if(netSale(x)>0)state.receipts.push({id:uid(),saleId:x.id,date:x.date,amount:netSale(x),reference:'현금자동-'+x.id});
 }
 if(old)Object.assign(old,x);else state.sales.unshift(x);
 return x;
}
export function addReceipt(state,saleId,f){
 const s=state.sales.find(x=>x.id===saleId);if(!s)throw Error('매출을 찾을 수 없습니다.');
 if(s.channel==='현금')throw Error('현금은 매출 입력 때 수납 기록이 생성됩니다.');
 const r={id:uid(),saleId,date:checkDate(f.date),amount:amount(f.amount),reference:text(f.reference,'입금 구분번호')};
 if(r.date<s.date)throw Error('입금일은 매출일 이후로 입력해 주세요.');
 if(state.receipts.some(x=>norm(x.reference)===norm(r.reference)))throw Error('같은 입금 구분번호가 이미 있습니다.');
 state.receipts.push(r);s.closed=!!f.final;return r;
}
export function putExpense(state,f,id){
 const x={id:id||uid(),date:checkDate(f.date),merchant:text(f.merchant,'거래처'),category:f.category,amount:amount(f.amount),due:checkDate(f.due),reference:text(f.reference,'증빙·거래 구분번호'),note:String(f.note||'').slice(0,1000),checked:false};
 if(!CATEGORIES.includes(x.category))throw Error('비용 구분을 확인해 주세요.');
 if(x.due<x.date)throw Error('지급 기한은 거래일 이후로 입력해 주세요.');
 if(state.expenses.some(e=>e.id!==id&&norm(e.merchant)===norm(x.merchant)&&norm(e.reference)===norm(x.reference)))throw Error('같은 거래처의 구분번호가 이미 있습니다. 기존 지출을 확인해 주세요.');
 if(state.payments.some(p=>p.expenseId===x.id&&p.date<x.date))throw Error('거래일을 기존 지급일 뒤로 바꿀 수 없습니다.');
 if(paid(state,x.id)>x.amount)throw Error('금액을 이미 지급 기록한 금액보다 줄일 수 없습니다.');
 const old=state.expenses.find(e=>e.id===id);if(id&&!old)throw Error('지출을 찾을 수 없습니다.');
 if(old)Object.assign(old,x);else state.expenses.unshift(x);return x;
}
export function addPayment(state,expenseId,f){
 const e=state.expenses.find(x=>x.id===expenseId);if(!e)throw Error('지출을 찾을 수 없습니다.');
 const p={id:uid(),expenseId,date:checkDate(f.date),amount:amount(f.amount),method:f.method,reference:text(f.reference,'지급 구분번호')};
 if(p.date<e.date)throw Error('지급일은 거래일 이후로 입력해 주세요.');
 if(p.amount>e.amount-paid(state,e.id))throw Error('남은 지급액보다 큽니다.');
 if(!['계좌·카드','현금'].includes(p.method))throw Error('지급 방법을 확인해 주세요.');
 if(state.payments.some(x=>norm(x.reference)===norm(p.reference)))throw Error('같은 지급 구분번호가 이미 있습니다.');
 state.payments.push(p);return p;
}
export function putStock(state,f,id){
 const qty=Number(f.quantity),min=Number(f.min);
 if(f.quantity===''||f.min===''||!Number.isFinite(qty)||!Number.isFinite(min)||qty<0||min<0||qty>1e8||min>1e8)throw Error('수량과 기준은 0 이상의 숫자로 입력해 주세요.');
 if(f.expiry)checkDate(f.expiry);
 const x={id:id||uid(),name:text(f.name,'품목명'),unit:text(f.unit,'단위',15),quantity:qty,min,expiry:f.expiry||''};
 const old=state.stock.find(i=>i.id===id);if(id&&!old)throw Error('품목을 찾을 수 없습니다.');
 if(old)Object.assign(old,x);else state.stock.push(x);return x;
}
export function recordWaste(state,id,f){
 const item=state.stock.find(i=>i.id===id);if(!item)throw Error('품목을 찾을 수 없습니다.');
 const qty=Number(f.quantity);if(!Number.isFinite(qty)||qty<=0||qty>item.quantity)throw Error('폐기량은 현재 수량 안에서 입력해 주세요.');
 const w={id:uid(),stockId:id,name:item.name,unit:item.unit,date:checkDate(f.date),quantity:qty,reason:text(f.reason,'폐기 사유',200)};
 item.quantity=Math.round((item.quantity-qty)*1000)/1000;state.waste.unshift(w);return w;
}
export function addTask(state,f){
 const x={id:uid(),title:text(f.title,'할 일',150),owner:text(f.owner,'담당자',50),due:checkDate(f.due),done:false};
 state.tasks.push(x);return x;
}
export function cashBook(state,date,opening=0,deposit=0){
 const sales=total(state.sales.filter(s=>s.date===date&&s.channel==='현금').map(netSale));
 const out=total(state.payments.filter(p=>p.date===date&&p.method==='현금').map(p=>p.amount));
 return {sales,out,expected:opening+sales-out-deposit};
}
export function daily(state,date){
 const sales=state.sales.filter(s=>s.date===date);
 const due=state.expenses.filter(e=>e.due<=dayAdd(date,6)&&e.amount>paid(state,e.id));
 return {gross:total(sales.map(s=>s.gross)),refunds:total(sales.map(s=>s.refunds)),net:total(sales.map(netSale)),
 receipts:total(state.receipts.filter(r=>r.date===date).map(r=>r.amount)),
 expenses:total(state.expenses.filter(e=>e.date.startsWith(date.slice(0,7))).map(e=>e.amount)),
 upcoming:total(due.map(e=>e.amount-paid(state,e.id))),due,
 missing:state.expenses.filter(e=>e.date<=date&&!hasEvidence(state,e.id)),
 unsettled:state.sales.filter(s=>s.date<=date&&received(state,s.id)!==expected(s)),
 low:state.stock.filter(s=>s.quantity<=s.min),expiring:state.stock.filter(s=>s.expiry&&s.expiry<=dayAdd(date,2)),
 tasks:state.tasks.filter(t=>!t.done&&t.due<=dayAdd(date,2))};
}
export function dayDigest(state,date){
 const closing=state.closings[date]||{};
 return JSON.stringify({sales:state.sales.filter(s=>s.date===date),receipts:state.receipts.filter(r=>r.date===date),
 expenses:state.expenses.filter(e=>e.date===date),payments:state.payments.filter(p=>p.date===date),
 documents:state.documents.filter(d=>d.date===date||state.expenses.some(e=>e.id===d.expenseId&&e.date===date)),
 cash:[closing.opening,closing.deposit,closing.counted],checks:closing.checks,note:closing.note});
}
export function closingStatus(state,date){
 const c=state.closings[date];if(!c?.closedAt)return '마감 전';
 return c.digest===dayDigest(state,date)?'마감 기록 완료':'변경됨·재확인 필요';
}
export function closeDay(state,date,f){
 checkDate(date);const opening=amount(f.opening,true),deposit=amount(f.deposit,true),counted=amount(f.counted,true);
 const checks=[!!f.pos,!!f.receipts,!!f.expenses];if(checks.some(c=>!c))throw Error('마감 확인 항목 3개를 모두 확인해 주세요.');
 const book=cashBook(state,date,opening,deposit);if(book.expected<0)throw Error('예상 시재가 음수입니다. 시작 현금·지급·시재 인출을 확인해 주세요.');
 const note=String(f.note||'').trim().slice(0,1000);
 if(counted!==book.expected&&!note)throw Error('시재 차이 사유를 적어 주세요.');
 const c={opening,deposit,counted,checks,note,closedAt:new Date().toISOString(),snapshot:structuredClone({...daily(state,date),cashExpected:book.expected,difference:counted-book.expected})};
 state.closings[date]=c;c.digest=dayDigest(state,date);return c;
}
export function csvCell(v){const s=String(v??'');return '"'+(/^[\s]*[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export function exportRows(state,month){
 if(!/^\d{4}-\d{2}$/.test(month))throw Error('기간을 확인해 주세요.');
 return [
 ['구분','거래일','거래처·정산처','결제·비용 구분','등록금액','취소액','수수료·공제액','예상정산액','누적입금·지급','기한','증빙상태','기준번호'],
 ...state.sales.filter(s=>s.date.startsWith(month)).map(s=>['매출',s.date,s.provider,s.channel,s.gross,s.refunds,s.fees,expected(s),received(state,s.id),s.due,'',s.id]),
 ...state.expenses.filter(e=>e.date.startsWith(month)).map(e=>['매입·지출',e.date,e.merchant,e.category,e.amount,'','','',paid(state,e.id),e.due,hasEvidence(state,e.id)?'파일 연결':'미연결',e.reference]),
 ...state.receipts.filter(r=>r.date.startsWith(month)).map(r=>['입금기록',r.date,state.sales.find(s=>s.id===r.saleId)?.provider||'','',r.amount,'','','','','','',r.reference]),
 ...state.payments.filter(p=>p.date.startsWith(month)).map(p=>['지급기록',p.date,state.expenses.find(e=>e.id===p.expenseId)?.merchant||'',p.method,p.amount,'','','','','','',p.reference])
 ];
}
export function validateState(s){
 if(s?.version!==1||!s.profile||typeof s.profile.name!=='string'||s.profile.name.length>80)throw Error('지원하는 가게 백업이 아닙니다.');
 const lists=['sales','receipts','expenses','payments','documents','stock','waste','tasks','audit'];
 for(const k of lists)if(!Array.isArray(s[k])||s[k].length>20000)throw Error('백업 목록을 확인해 주세요: '+k);
 for(const k of lists){const ids=new Set();for(const x of s[k]){if(typeof x?.id!=='string'||!/^[\w-]{1,100}$/.test(x.id)||ids.has(x.id))throw Error('중복되거나 잘못된 항목 ID입니다.');ids.add(x.id);}}
 const scratch={...s,sales:[],receipts:[],expenses:[],payments:[],stock:[]};
 for(const x of s.sales){const t=putSale(scratch,x);t.id=x.id;t.closed=!!x.closed;}
 scratch.receipts=[]; // cash receipts are checked below, not regenerated in the restored state
 for(const x of s.expenses){const t=putExpense(scratch,x);t.id=x.id;}
 const refs=new Set();for(const r of s.receipts){checkDate(r.date);amount(r.amount);text(r.reference,'입금 구분번호');const sale=s.sales.find(x=>x.id===r.saleId);if(!sale||r.date<sale.date||refs.has(norm(r.reference)))throw Error('입금 연결·중복을 확인해 주세요.');refs.add(norm(r.reference));}
 for(const x of s.payments)addPayment(scratch,x.expenseId,x);
 for(const x of s.stock)putStock({...s,stock:[]},x);
 for(const d of s.documents)if(!dateOK(d.date)||typeof d.name!=='string'||d.name.length>200||typeof d.mime!=='string'||!Number.isSafeInteger(d.size)||d.size<0||typeof d.sample!=='boolean'||(d.expenseId&&!s.expenses.some(e=>e.id===d.expenseId)))throw Error('증빙 연결을 확인해 주세요.');
 for(const t of s.tasks){checkDate(t.due);text(t.title,'할 일',150);text(t.owner,'담당자',50);if(typeof t.done!=='boolean')throw Error('할 일 상태를 확인해 주세요.');}
 if(!s.closings||Array.isArray(s.closings)||typeof s.closings!=='object')throw Error('마감 자료를 확인해 주세요.');
 for(const [date,c] of Object.entries(s.closings)){checkDate(date);if(!c||typeof c!=='object')throw Error('마감 값 오류');amount(c.opening,true);amount(c.deposit,true);amount(c.counted,true);if(!Array.isArray(c.checks)||c.checks.length!==3||c.checks.some(v=>typeof v!=='boolean')||typeof c.note!=='string'||typeof c.digest!=='string'||Number.isNaN(Date.parse(c.closedAt)))throw Error('마감 자료 오류');}
 for(const w of s.waste)if(!dateOK(w.date)||typeof w.name!=='string'||typeof w.unit!=='string'||typeof w.reason!=='string'||!Number.isFinite(w.quantity)||w.quantity<=0)throw Error('폐기 자료 오류');
 for(const sale of s.sales.filter(x=>x.channel==='현금'))if(received(s,sale.id)!==netSale(sale))throw Error('현금 수납 기록이 현금 매출과 다릅니다.');
 for(const a of s.audit)if(typeof a.text!=='string'||typeof a.at!=='string')throw Error('작업 기록 오류');
 return s;
}

// Owner-facing overview: show recorded facts and keep unrecorded days distinct from zero sales.
export function salesDays(state,date,count=7){
 return Array.from({length:count},(_,i)=>{const d=dayAdd(date,i-count+1),rows=state.sales.filter(s=>s.date===d);return {date:d,recorded:rows.length>0,amount:total(rows.map(netSale))};});
}
export function shopSummary(state,date){
 const m=daily(state,date),attention=[];
 for(const s of m.unsettled){
  const difference=received(state,s.id)-expected(s);
  if(s.closed||difference>0)attention.push({id:'sale-'+s.id,kind:'money',route:'sales',title:s.provider+' 입금이 '+money(Math.abs(difference))+' 달라요',detail:'예상 '+money(expected(s))+' · 기록 '+money(received(state,s.id)),action:'내역 보기'});
  else if(s.due<=date)attention.push({id:'sale-'+s.id,kind:'money',route:'sales',title:s.provider+' 받을 돈을 확인해 주세요',detail:s.date+' 매출 · 아직 '+money(expected(s)-received(state,s.id))+' 남음',action:'내역 보기'});
 }
 for(const e of m.due.filter(e=>e.due<=date))attention.push({id:'expense-'+e.id,kind:'bill',route:'expenses',title:e.merchant+'에 낼 돈이 있어요',detail:e.due+'까지 · '+money(e.amount-paid(state,e.id)),action:'비용 보기'});
 for(const i of m.low)attention.push({id:'low-'+i.id,kind:'stock',route:'stock',title:i.name+' 재고가 적어요',detail:i.quantity+' '+i.unit+' 남음 · 확인 기준 '+i.min+' '+i.unit,action:'재료 보기'});
 for(const i of m.expiring)attention.push({id:'expiry-'+i.id,kind:'stock',route:'stock',title:i.name+' 기한을 확인해 주세요',detail:i.expiry+(i.expiry<date?' · 입력한 날짜가 지났어요':' · 보관 상태도 함께 살펴보세요'),action:'재료 보기'});
 if(m.missing.length)attention.push({id:'receipts',kind:'receipt',route:'documents',title:'영수증 '+m.missing.length+'건을 챙겨 주세요',detail:m.missing.slice(0,2).map(e=>e.merchant).join(' · '),action:'영수증 보기'});
 for(const t of m.tasks)attention.push({id:'task-'+t.id,kind:'task',route:'closing',title:t.title,detail:t.owner+' · '+t.due+'까지',action:'할 일 보기'});
 const month=date.slice(0,7);
 return {...m,attention,trend:salesDays(state,date),monthSales:total(state.sales.filter(s=>s.date.startsWith(month)).map(netSale)),monthPayments:total(state.payments.filter(p=>p.date.startsWith(month)).map(p=>p.amount)),closing:closingStatus(state,date)};
}
export function recordExpense(state,fields,id){
 const old=id?state.expenses.find(e=>e.id===id):null;
 if(id&&!old)throw Error('비용 기록을 찾지 못했어요.');
 const reference=String(fields.reference||old?.reference||'').trim();
 if(!id&&!reference&&!fields.confirmSeparate){
  const similar=state.expenses.find(e=>e.date===fields.date&&norm(e.merchant)===norm(String(fields.merchant||''))&&e.amount===Number(fields.amount));
  if(similar){const error=Error('같은 날, 같은 가게에 같은 금액을 적은 기록이 있어요. 다른 구매가 맞는지 확인란에서 알려주세요.');error.code='SIMILAR_EXPENSE';throw error;}
 }
 const draft={...state,expenses:state.expenses.map(e=>({...e})),payments:state.payments.map(p=>({...p}))};
 const expense=putExpense(draft,{...fields,reference:reference||'가게기록-'+uid(),due:fields.due||fields.date},id);
 if(!id&&fields.paidNow==='paid')addPayment(draft,expense.id,{date:fields.date,amount:expense.amount,method:fields.method||'계좌·카드',reference:'비용지급-'+expense.id});
 state.expenses=draft.expenses;state.payments=draft.payments;return expense;
}
