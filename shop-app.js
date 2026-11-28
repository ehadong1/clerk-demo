import {CHANNELS,CATEGORIES,uid,money,today,dateOK,dayAdd,fresh,netSale,expected,received,paid,hasEvidence,saleStatus,putSale,addReceipt,putExpense,addPayment,putStock,recordWaste,addTask,cashBook,daily,dayDigest as dayDigestForRestore,closingStatus,closeDay,exportRows,csvCell,validateState} from './shop-domain.js';
const KEY='clerk-shop-v1', $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,loadError=false;
try {const raw=localStorage.getItem(KEY);state=raw?validateState(JSON.parse(raw)):fresh();}catch {state=fresh();loadError=true;}
let date=today(),route=location.hash.slice(1)||'dashboard',saveError=false,dialogReturn=null,stale=false;
const pages={dashboard:'오늘 가게',sales:'매출과 입금',expenses:'지출과 지급',stock:'식자재 체크',closing:'마감과 할 일',documents:'증빙과 세무사 자료',assistant:'사장님 도우미',tutorial:'사용 가이드',settings:'가게 설정·연결'};
if(!pages[route])route='dashboard';
const icon={dashboard:'▦',sales:'₩',expenses:'↗',stock:'▤',closing:'✓',documents:'▱',assistant:'◇',tutorial:'?',settings:'⚙'};
const month=()=>date.slice(0,7);
const short=d=>d.slice(5).replace('-','/');
const sum=a=>a.reduce((n,v)=>n+v,0);
const pill=(s,tone='')=>'<span class="pill '+tone+'">'+esc(s)+'</span>';
const button=(label,act,cls='')=>'<button type="button" class="button '+cls+'" data-action="'+act+'">'+label+'</button>';
const empty=message=>'<div class="empty">'+message+'</div>';
function save(){
 if(loadError||stale)throw Error('기존 자료를 보호하기 위해 새로고침하거나 백업을 복원해 주세요.');
 state.savedAt=new Date().toISOString();
 try{localStorage.setItem(KEY,JSON.stringify(state));saveError=false;}catch{saveError=true;toast('브라우저에 저장하지 못했습니다. 백업을 내려받아 보관해 주세요.');}
}
function log(text){state.audit.unshift({id:uid(),text,at:new Date().toISOString()});state.audit=state.audit.slice(0,1000);save();}
function toast(message){const e=document.createElement('div');e.className='toast';e.textContent=message;$('#toasts').append(e);setTimeout(()=>e.remove(),5000);}
function go(r){route=pages[r]?r:'dashboard';location.hash=route;render();window.scrollTo(0,0);}
window.addEventListener('hashchange',()=>{const r=location.hash.slice(1);if(pages[r]&&r!==route){route=r;render();}});
function head(title,description,actions=''){return '<div class="page-head"><div><p class="eyebrow">CLERK FOR YOUR SHOP</p><h1>'+title+'</h1><p>'+description+'</p></div><div class="actions">'+actions+'</div></div>';}
function metric(label,value,caption,r){return '<button class="metric" data-nav="'+r+'"><span>'+label+'</span><strong>'+value+'</strong><small>'+caption+'</small></button>';}
function panel(title,body,action=''){return '<section class="panel"><div class="panel-head"><h2>'+title+'</h2>'+action+'</div>'+body+'</section>';}
function table(headers,rows){return '<div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function render(){
 $('#app').innerHTML='<aside class="sidebar"><a href="#dashboard" class="brand"><span>c</span>clerk<small>가게비서</small></a><div class="store"><strong>'+esc(state.profile.name)+'</strong><small>카페·음식점을 위한 하루 장부</small></div><nav aria-label="주요 메뉴">'+Object.entries(pages).map(([id,label])=>'<button data-nav="'+id+'" class="'+(route===id?'active':'')+'"'+(route===id?' aria-current="page"':'')+'><i aria-hidden="true">'+icon[id]+'</i>'+label+'</button>').join('')+'</nav><div class="sidebar-foot">정산은 꼼꼼하게,<br>사장님의 하루는 가볍게.</div></aside><div class="shell"><header class="topbar"><span>'+esc(pages[route])+'</span><div class="top-controls">'+pill('예시·직접 입력 / 기기 저장')+'<label class="date-control">기준일 <input type="date" id="view-date" value="'+date+'"></label></div></header><main id="main">'+(saveError?'<div class="notice error">변경사항을 저장하지 못했습니다. 설정에서 백업을 보관해 주세요.</div>':'')+(loadError?'<div class="notice error">기존 가게 데이터 형식을 읽지 못했습니다. 원본 저장값은 덮어쓰지 않았습니다. 설정에서 원본을 내려받거나 검증된 백업을 복원해 주세요. '+button('원본 저장값 받기','raw-backup')+'</div>':'')+views[route]()+'</main><footer>체험판 · 각 브라우저에 별도 저장 · POS·배달앱·은행·Gmail 자동 연결 및 실제 송금 없음</footer></div>';
 if(route==='closing')cashPreview();
}
function dashboard(){
 const m=daily(state,date),issues=m.unsettled.filter(s=>saleStatus(state,s,date).includes('차이')||s.due<=date);
 const items=[['입금 확인이 필요한 정산',issues.length,'sales'],['증빙이 없는 지출',m.missing.length,'documents'],['기준 이하 재고',m.low.length,'stock'],['2일 안에 확인할 할 일',m.tasks.length,'closing']];
 const cash=state.closings[date];
 return head('오늘 장사, 돈의 흐름부터','팔린 금액과 들어온 돈을 따로 보고, 놓친 일을 챙기세요.',button('매출 입력','sale-new','primary')+button('지출 입력','expense-new'))+
 '<div class="stats">'+metric('오늘 순매출',money(m.net),'매출 '+money(m.gross)+' − 취소 '+money(m.refunds),'sales')+metric('오늘 실제 입금 기록',money(m.receipts),'이전 매출 정산·현금 수납 포함','sales')+metric('7일 내 지급할 돈',money(m.upcoming),'기준일 포함 7일 + 이전 미지급','expenses')+metric('마감 기록',closingStatus(state,date),cash?'현금·체크리스트 기록 기준':'마감 때 현금 시재를 확인하세요','closing')+'</div>'+
 '<div class="owner-callout"><div><span class="eyebrow">오늘의 가게 브리핑 · 규칙 기반</span><h2>'+esc(issues.length?'입금 확인 '+issues.length+'건부터 살펴보세요':m.low.length?'부족한 식자재 '+m.low.length+'개를 확인하세요':'오늘의 매출과 지출을 기록해 보세요')+'</h2><p>입금 예정액은 수수료를 뺀 계산값입니다. 가게의 통장 잔액이나 순이익을 뜻하지 않습니다.</p></div><button class="button primary" data-nav="assistant">가게 현황 물어보기</button></div>'+
 '<div class="dashboard-columns">'+panel('먼저 확인할 일','<div class="attention-list">'+items.map(([label,n,r])=>'<button data-nav="'+r+'"><span>'+label+'</span><strong>'+n+'건</strong></button>').join('')+'</div>')+
 panel('기록에서 결과까지','<ol class="flow-list"><li><b>장사 기록</b> 결제 수단별 일 매출·취소액 입력</li><li><b>입금 확인</b> 예상 정산액과 실제 입금 비교</li><li><b>마감 준비</b> 지출·증빙·현금 차이 확인</li></ol><button class="text-button" data-nav="tutorial">예시로 사용법 따라 하기</button>')+'</div>'+
 panel('지급 예정·미지급',m.due.length?table(['거래처','기한','남은 금액','확인'],m.due.slice(0,4).map(e=>[esc(e.merchant),esc(e.due)+(e.due<date?' '+pill('기한 경과','warn'):''),money(e.amount-paid(state,e.id)),button('지급 기록','pay:'+e.id)])):empty('7일 이내에 지급할 기록이 없습니다.'),'<button class="text-button" data-nav="expenses">지출 전체</button>')+
 '<p class="muted">재고는 직접 갱신하며 인건비·임차료 등 모든 비용이 자동 수집되지 않습니다. 현재 기록만으로 순이익이나 신고세액을 계산하지 않습니다.</p>';
}
function sales(){
 const rows=state.sales.filter(s=>s.date.startsWith(month())).sort((a,b)=>b.date.localeCompare(a.date));
 const gross=sum(rows.map(netSale)),fees=sum(rows.map(s=>s.fees));
 return head('매출과 입금','정산처별 하루 합계를 한 번 입력하고, 실제 입금은 나누어 기록할 수 있어요.',button('매출 입력','sale-new','primary'))+
 '<div class="stats three">'+metric(month()+' 순매출',money(gross),'총 매출에서 취소액 차감','sales')+metric('등록 공제액',money(fees),'직접 확인한 수수료·배달비 등','sales')+metric('예상 정산액',money(gross-fees),'실제 입금 완료와 구분','sales')+'</div>'+
 '<div class="notice">POS 합계와 배달 매출을 중복 입력하지 마세요. 한 결제 구분·정산처·날짜당 1건입니다. 공제액은 실제 정산서로 확인해 입력합니다.</div>'+
 panel('일별 정산 목록',rows.length?table(['매출일·정산처','순매출 / 공제','예상 입금 / 누적 입금','예정일·상태','기록'],rows.map(s=>[
 '<strong>'+esc(s.provider)+'</strong><small>'+s.date+' · '+esc(s.channel)+'</small>',
 money(netSale(s))+'<small>공제 '+money(s.fees)+'</small>',money(expected(s))+'<small>기록 '+money(received(state,s.id))+'</small>',
 s.due+'<small>'+pill(saleStatus(state,s,date),saleStatus(state,s,date).includes('차이')?'danger':'')+'</small>',
 button('수정','sale-edit:'+s.id)+(s.channel==='현금'?'':button('입금 기록','receipt:'+s.id))])):empty('선택한 월의 매출이 없습니다.'))+
 panel('입금 기록 원장',state.receipts.length?table(['입금일','정산처','금액','구분번호','정정'],state.receipts.filter(r=>r.date.startsWith(month())).map(r=>[
 r.date,esc(state.sales.find(s=>s.id===r.saleId)?.provider||''),money(r.amount),esc(r.reference),r.reference.startsWith('현금자동-')||r.id==='r-cash'?'매출 수정으로 정정':button('기록 취소','receipt-remove:'+r.id)])):empty('입금 기록이 없습니다.'))+
 '<p class="muted">‘입금 기록’은 통장 내역을 보고 직접 남기는 기록입니다. 은행 확인이나 실제 이체가 실행되는 버튼이 아닙니다.</p>';
}
function expenses(){
 const list=state.expenses.filter(e=>e.date.startsWith(month())).sort((a,b)=>a.due.localeCompare(b.due));
 return head('지출과 지급','매입한 날과 돈을 지급한 날을 나누어 관리하세요.',button('지출 입력','expense-new','primary'))+
 '<div class="notice">지급 완료 기록과 증빙 확인은 서로 다릅니다. 증빙이 없거나 미확인인 지급 건도 따로 확인해 주세요.</div>'+
 panel('식자재·고정비 목록',list.length?table(['거래처·구분','지출 금액 / 지급','기한','증빙·확인','기록'],list.map(e=>[
 '<strong>'+esc(e.merchant)+'</strong><small>'+e.date+' · '+esc(e.category)+'</small>',money(e.amount)+'<small>지급 '+money(paid(state,e.id))+'</small>',
 e.due+'<small>'+pill(paid(state,e.id)===e.amount?'지급 기록 완료':e.due<date?'미지급·기한 경과':'지급 예정',e.due<date&&paid(state,e.id)<e.amount?'warn':'')+'</small>',
 pill(hasEvidence(state,e.id)?'증빙 연결':'증빙 없음',hasEvidence(state,e.id)?'':'warn')+'<small>'+pill(e.checked?'사장님 확인 기록':'미확인')+'</small>',
 button('수정','expense-edit:'+e.id)+(paid(state,e.id)<e.amount?button('지급 기록','pay:'+e.id):'')+button('증빙','upload:'+e.id)+button('내용 확인','expense-check:'+e.id)
 ])):empty('이 달에 등록한 지출이 없습니다.'))+
 panel('지급 기록',table(['지급일','거래처','금액·방법','구분번호','정정'],state.payments.filter(p=>p.date.startsWith(month())).map(p=>[p.date,esc(state.expenses.find(e=>e.id===p.expenseId)?.merchant||''),money(p.amount)+'<small>'+p.method+'</small>',esc(p.reference),button('기록 취소','payment-remove:'+p.id)])));
}
function stock(){
 return head('식자재 체크','현재 수량과 가게가 정한 기준·확인 날짜를 직접 관리하세요.',button('품목 추가','stock-new','primary'))+
 '<div class="notice">판매량으로 재고를 자동 차감하지 않습니다. 유통기한·소비기한은 제품 표시를 확인해 입력하고 보관 상태도 직접 판단해 주세요.</div>'+
 '<div class="stock-grid">'+state.stock.map(i=>'<section class="panel stock-card"><div class="panel-head"><h2>'+esc(i.name)+'</h2>'+pill(i.quantity<=i.min?'재고 확인':'기록됨',i.quantity<=i.min?'warn':'')+'</div><strong class="stock-qty">'+i.quantity+' <small>'+esc(i.unit)+'</small></strong><p>확인 기준 '+i.min+' '+esc(i.unit)+'<br>기한 '+(i.expiry?esc(i.expiry)+(i.expiry<=dayAdd(date,2)?' · 곧 확인 필요':''):'미입력')+'</p><div class="actions">'+button('수량·기한 수정','stock-edit:'+i.id)+button('폐기 기록','waste:'+i.id)+'</div></section>').join('')+'</div>'+
 panel('폐기 기록',state.waste.length?table(['기록일','품목','폐기량','사유'],state.waste.slice(0,30).map(w=>[w.date,esc(w.name),w.quantity+' '+esc(w.unit),esc(w.reason)])):empty('아직 폐기 기록이 없습니다.'))+
 '<p class="muted">폐기는 수량에만 반영합니다. 매입 비용을 이중으로 더하지 않으며 메뉴별 원가나 재고자산을 자동 계산하지 않습니다.</p>';
}
function closing(){
 const c=state.closings[date]||{},cash=cashBook(state,date,c.opening||0,c.deposit||0);
 const tasks=state.tasks.slice().sort((a,b)=>a.due.localeCompare(b.due));
 return head('마감과 할 일','문 닫기 전, POS 합계·입금·증빙·현금을 확인하세요.',button('할 일 추가','task-new'))+
 '<div class="dashboard-columns">'+panel(date+' 마감',pill(closingStatus(state,date))+'<form id="closing-form">'+
 '<div class="form-grid">'+field('시작 현금 (원)','opening','number',c.opening??50000,'min="0" step="1" required')+
 field('통장 입금·시재 인출 (원)','deposit','number',c.deposit??0,'min="0" step="1" required')+
 field('실제 센 현금 (원)','counted','number',c.counted??'','min="0" step="1" required')+'</div>'+
 '<div id="cash-preview" class="cash-preview">시작 현금 + 현금 순매출 '+money(cash.sales)+' − 현금 지급 '+money(cash.out)+' − 시재 인출로 예상 시재를 계산합니다.</div>'+
 '<div class="checklist">'+[['pos','POS 마감 합계와 입력한 매출을 비교했어요'],['receipts','입금 예정·금액 차이·기한 경과를 살펴봤어요'],['expenses','지출과 누락 증빙, 지급 예정 내역을 확인했어요']].map(([name,label],i)=>'<label><input type="checkbox" name="'+name+'" '+(c.checks?.[i]?'checked':'')+'> '+label+'</label>').join('')+'</div>'+
 field('마감 메모 · 시재 차이가 있으면 사유 필수','note','textarea',c.note||'')+
 '<button class="button primary" type="submit">마감 기록 저장</button><p class="muted">저장 후 매출·입금·지출·증빙이 바뀌면 재확인 필요로 표시합니다. 회계 기간을 잠그거나 결산을 확정하지 않습니다.</p></form>')+
 panel('가게 할 일',tasks.length?'<div class="task-list">'+tasks.map(t=>'<label class="task-row"><input type="checkbox" data-task="'+t.id+'" '+(t.done?'checked':'')+'><span><strong>'+esc(t.title)+'</strong><small>'+esc(t.owner)+' · '+t.due+(t.due<date&&!t.done?' · 기한 경과':'')+'</small></span></label>').join('')+'</div>':empty('아직 할 일이 없습니다.'))+'</div>';
}
function documents(){
 const docs=state.documents.filter(d=>d.date.startsWith(month()));
 return head('증빙과 세무사 자료','원본을 지출에 연결하고, 월간 자료를 묶어 검토받으세요.',button('증빙 올리기','upload:','primary')+button('월간 CSV 받기','export-csv'))+
 '<div class="notice">CSV는 세무사 검토용 보조 목록입니다. 매출·지출·입금·지급 행을 구분하며 합쳐 더하면 중복됩니다. 신고서·전표 파일이 아니며 원본 파일은 백업 꾸러미에 포함해 보관하세요.</div>'+
 panel('연결한 원본',docs.length?table(['파일','연결한 지출','날짜·크기','열기'],docs.map(d=>[esc(d.name)+(d.sample?' '+pill('가상 예시'):''),esc(state.expenses.find(e=>e.id===d.expenseId)?.merchant||'미연결'),d.date+'<small>'+Math.round(d.size/1024)+' KB</small>',button(d.sample?'예시 보기':'파일 받기','document:'+d.id)])):empty('이번 달 증빙이 없습니다.'))+
 panel('증빙을 챙길 지출',daily(state,date).missing.length?'<div class="attention-list">'+daily(state,date).missing.map(e=>'<button data-action="upload:'+e.id+'"><span>'+esc(e.merchant)+' · '+money(e.amount)+'</span><strong>원본 연결</strong></button>').join('')+'</div>':empty('기준일까지의 등록 지출에 파일이 연결되어 있습니다. 내용의 적격성은 직접 확인해 주세요.'))+
 panel('원본 포함 백업', '<p>현재 브라우저의 기록과 직접 올린 파일을 JSON 한 개로 보관합니다. 다른 기기에서 백업을 복원할 수 있지만 공동 사용·자동 동기화가 되지는 않습니다.</p><div class="actions">'+button('원본 포함 백업 받기','backup')+button('백업 복원','restore')+'</div><p class="muted">시연판 합계 30MB까지 지원합니다. 저장 장치에 내려받은 파일은 별도로 보관하세요.</p>');
}
function answer(q){
 const m=daily(state,date);
 if(/입금|정산/.test(q)){const pending=m.unsettled;return '기준일 '+date+'까지 미정산·금액 차이가 있는 기록은 '+pending.length+'건입니다.\n'+pending.map(s=>s.provider+' ('+s.date+'): 예상 '+money(expected(s))+', 기록 '+money(received(state,s.id))+' · '+saleStatus(state,s,date)).join('\n')+'\n매출과 입금 화면에서 정산서·통장 원본과 비교하세요.';}
 if(/지급|나갈|미지급/.test(q))return '기준일부터 7일 이내와 이전 미지급 합계는 '+money(m.upcoming)+'입니다.\n'+m.due.map(e=>e.due+' '+e.merchant+' '+money(e.amount-paid(state,e.id))).join('\n')+'\n실제 잔액·자동 이체 여부는 은행에서 확인해야 합니다.';
 if(/증빙|영수증/.test(q))return '원본 파일이 없는 지출은 '+m.missing.length+'건입니다.\n'+m.missing.map(e=>e.merchant+' '+money(e.amount)).join('\n');
 if(/재고|식자재|유통|소비기한/.test(q))return '기준 이하 재고: '+(m.low.map(i=>i.name+' '+i.quantity+i.unit).join(', ')||'없음')+'\n2일 안에 기한 확인: '+(m.expiring.map(i=>i.name+' '+i.expiry).join(', ')||'없음')+'\n재고는 직접 입력한 수량이며 판매와 자동 연결되지 않습니다.';
 if(/매출|얼마.*팔|오늘/.test(q))return date+' 순매출 기록은 '+money(m.net)+', 오늘 실제 입금 기록은 '+money(m.receipts)+'입니다.\n매출과 정산 입금의 날짜가 달라 두 금액은 같지 않을 수 있습니다.';
 return '현재는 등록 자료로 매출, 정산·입금 차이, 지급 예정, 증빙 누락, 식자재를 조회합니다. “이번 주 나갈 돈 알려줘”처럼 물어보세요. 세액·순이익 판단과 자유로운 업무 실행은 지원하지 않습니다.';
}
function assistant(){
 return head('사장님 도우미','가게에 입력한 숫자와 미처리 항목을 찾아줍니다.')+
 '<div class="notice">현재는 규칙 기반 조회입니다. 외부 AI·POS·은행 자료를 호출하거나 메일을 보내지 않습니다.</div>'+
 '<div class="prompt-row">'+['오늘 매출 얼마야?','입금 차이 확인해 줘','이번 주 나갈 돈 알려줘','누락 증빙 알려줘','부족한 식자재 알려줘'].map(q=>'<button class="button" data-question="'+esc(q)+'">'+q+'</button>').join('')+'</div>'+
 '<form id="assistant-form" class="ask-form"><label for="question">궁금한 가게 현황</label><div><input id="question" name="question" maxlength="500" placeholder="예: 오늘 매출과 입금은?" required><button class="button primary">조회</button></div></form><section class="panel"><h2>조회 결과</h2><div id="assistant-answer" class="answer">'+esc(answer('오늘 매출'))+'</div></section>';
}
function tutorial(){
 return head('사장님을 위한 5분 사용 가이드','예시 자료로 기록부터 결과 확인까지 따라 해 보세요.')+
 '<section class="guide-intro"><h2>장사 끝나고 이 순서만 확인하세요</h2><p>매출 입력 → 입금 비교 → 지출·증빙 → 시재 마감 → 월간 자료 전달</p><button class="button primary" data-nav="dashboard">오늘 가게로 시작</button></section>'+
 '<div class="guide-steps">'+[
 ['1','매출을 기록해요','매출과 입금에서 정산처별 하루 매출·취소액·공제액을 입력하세요. 예시 매장 카드 62만원 − 취소 2만원 − 공제 9천원 = 예상 입금 59만1천원입니다.','sales'],
 ['2','실제 들어온 돈을 비교해요','전날 카드 매출의 예상 입금은 39만4천원, 예시 실제 입금은 38만9천원입니다. 5천원 차이가 왜 났는지 정산서로 확인하세요. 입금 기록은 이체 실행이 아닙니다.','sales'],
 ['3','식자재·고정비를 챙겨요','지출과 지급에서 원두 매입 13만2천원과 지급 기한을 확인하세요. 실제 영수증을 연결하고 통장 내역을 본 뒤 지급 기록을 남기세요.','expenses'],
 ['4','부족한 식자재를 확인해요','원두는 수량 기준 이하, 우유는 기한 확인 대상으로 시작합니다. 품목별 수량을 수정하고 폐기하면 수량이 줄어듭니다.','stock'],
 ['5','현금을 세고 마감해요','시작 현금 5만원 + 현금 매출 8만5천원 − 현금 지급 4만4천원 = 예상 시재 9만1천원입니다. 실제 센 금액과 비교하고 확인 항목을 체크해 기록하세요.','closing'],
 ['6','세무사에게 검토받을 목록을 받아요','기준일을 바꾸면 해당 월의 CSV를 받을 수 있습니다. 원본 포함 백업을 별도로 보관하세요. 앱에서 세금 신고나 회계 전표 확정은 하지 않습니다.','documents']
 ].map(([n,title,body,r])=>'<article class="guide-step"><span>'+n+'</span><div><h2>'+title+'</h2><p>'+body+'</p><button class="button" data-nav="'+r+'">해당 화면 열기</button></div></article>').join('')+'</div>'+
 panel('이전 기업용 시연 자료','<p>기존 기업용 시연 데이터는 다른 저장 키에 그대로 남겨 두었습니다. 가게용 화면에 회사 예시 거래를 섞어 넣지 않습니다. 이전 데이터는 설정에서 JSON 원본으로 내려받을 수 있습니다.</p>');
}
function settings(){
 return head('가게 설정과 연결','체험용 직접 입력과 앞으로 연결할 서비스를 구분합니다.')+
 panel('가게 정보','<form id="profile-form">'+field('가게 이름','name','text',state.profile.name,'maxlength="80" required')+'<button class="button primary">저장</button></form>')+
 panel('연결 상태',table(['대상','현재 상태','다음 구현'],[['POS·배달앱','미연결','한 업체의 공식 API 또는 내보내기 양식부터 검증'],['은행·카드','미연결','읽기 권한으로 입금 대사부터 구현'],['Gmail','미연결','서버 인증·수신·첨부 처리·답장 검토'],['직원 공동 사용','미구현','가게별 계정·권한·서버 저장·복구'],['AI·OCR','미연결','핵심 금액·일자·거래처를 사람이 검토한 뒤 반영']]))+
 panel('기록 보관','<div class="actions">'+button('원본 포함 백업 받기','backup')+button('백업 복원','restore')+button('이전 기업용 자료 받기','legacy-backup')+'</div><p class="muted">이 앱의 확인 기록은 공식 결재·회계 원장·신고·지급을 대신하지 않습니다. 브라우저 저장 공간이 부족하면 저장되지 않을 수 있습니다.</p>')+
 panel('최근 작업 기록',state.audit.length?'<div class="audit-list">'+state.audit.slice(0,12).map(a=>'<p>'+esc(a.text)+'<small>'+esc(new Date(a.at).toLocaleString('ko-KR'))+'</small></p>').join('')+'</div>':empty('아직 기록한 작업이 없습니다.'));
}
const views={dashboard,sales,expenses,stock,closing,documents,assistant,tutorial,settings};
function field(label,name,type,value='',attrs=''){
 const id='f-'+name;
 return '<div class="field"><label for="'+id+'">'+label+'</label>'+(type==='textarea'?'<textarea id="'+id+'" name="'+name+'" '+attrs+'>'+esc(value)+'</textarea>':'<input id="'+id+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>')+'</div>';
}
function select(label,name,options,value=''){
 return '<div class="field"><label for="f-'+name+'">'+label+'</label><select id="f-'+name+'" name="'+name+'">'+options.map(o=>'<option value="'+esc(o)+'" '+(o===value?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></div>';
}
function modal(title,content){
 dialogReturn=document.activeElement;
 $('#overlay').innerHTML='<div class="backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><h2 id="modal-title">'+title+'</h2><button type="button" class="close" data-action="close" aria-label="닫기">×</button></header>'+content+'</section></div>';
 document.body.style.overflow='hidden';$('#overlay input, #overlay button')?.focus();
}
function closeModal(){$('#overlay').innerHTML='';document.body.style.overflow='';dialogReturn?.isConnected&&dialogReturn.focus();}
function form(title,id,body,submit='저장'){modal(title,'<form id="'+id+'">'+body+'<p id="form-error" role="alert"></p><button class="button primary" type="submit">'+submit+'</button></form>');}
function saleForm(id){
 const s=state.sales.find(s=>s.id===id)||{date,channel:'매장 카드',provider:'',gross:'',refunds:0,fees:0,due:dayAdd(date,2)};
 form(id?'매출 수정':'일별 매출 입력','sale-form','<p>정산서·POS와 같은 범위의 하루 합계입니다. 현금은 수납 기록이 함께 생성됩니다.</p><input type="hidden" name="id" value="'+esc(id||'')+'"><div class="form-grid">'+field('매출일','date','date',s.date,'required')+select('결제 구분','channel',CHANNELS,s.channel)+field('정산처 · 예: 매장 단말기, 배달 A','provider','text',s.provider,'maxlength="100" required')+field('취소 전 매출 (원)','gross','number',s.gross,'min="0" step="1" required')+field('취소액 (원)','refunds','number',s.refunds,'min="0" step="1" required')+field('수수료·공제액 합계 (원)','fees','number',s.fees,'min="0" step="1" required')+field('입금 예정일','due','date',s.due,'required')+'</div>');
}
function expenseForm(id){
 const e=state.expenses.find(e=>e.id===id)||{date,merchant:'',amount:'',category:'식자재',due:date,reference:'',note:''};
 form(id?'지출 수정':'지출 입력','expense-form','<input type="hidden" name="id" value="'+esc(id||'')+'"><div class="form-grid">'+field('거래일','date','date',e.date,'required')+field('거래처','merchant','text',e.merchant,'maxlength="100" required')+select('비용 구분','category',CATEGORIES,e.category)+field('금액 (원)','amount','number',e.amount,'min="1" step="1" required')+field('지급 기한','due','date',e.due,'required')+field('증빙·거래 구분번호','reference','text',e.reference,'maxlength="100" placeholder="영수증번호 또는 가게 관리번호" required')+'</div>'+field('메모','note','textarea',e.note,'maxlength="1000"')+'<p class="muted">같은 거래처·구분번호의 중복만 차단합니다. 같은 청구서에 다른 번호를 쓰는 경우는 직접 확인해야 합니다. 수정하면 사장님 확인 상태가 풀립니다.</p>');
}
function receiptForm(id){
 const s=state.sales.find(s=>s.id===id);if(!s)return;
 form('실제 입금 기록','receipt-form','<input type="hidden" name="id" value="'+s.id+'"><p>'+esc(s.provider)+' · 예상 '+money(expected(s))+' / 누적 기록 '+money(received(state,id))+'</p>'+field('입금일','date','date',date,'required')+field('실제 입금액 (원)','amount','number',Math.max(0,expected(s)-received(state,id)),'min="1" step="1" required')+field('입금 구분번호','reference','text','','placeholder="은행 거래번호 또는 가게 관리번호" maxlength="100" required')+'<label class="checkline"><input type="checkbox" name="final" checked> 이 정산의 마지막 입금으로 확인했어요</label><p class="muted">나누어 입금될 예정이면 체크를 해제하세요. 마지막 입금인데 예상액과 다르면 금액 차이로 표시합니다.</p>','입금 기록 저장');
}
function paymentForm(id){
 const e=state.expenses.find(e=>e.id===id);if(!e)return;
 form('지급 내역 기록','payment-form','<input type="hidden" name="id" value="'+e.id+'"><p>'+esc(e.merchant)+' · 남은 금액 '+money(e.amount-paid(state,id))+'</p>'+field('지급일','date','date',date,'required')+field('기록할 금액 (원)','amount','number',e.amount-paid(state,id),'min="1" step="1" required')+select('지급 방법','method',['계좌·카드','현금'])+field('지급 구분번호','reference','text','','placeholder="거래번호 또는 가게 관리번호" maxlength="100" required')+'<p class="muted">실제 지급을 마친 뒤 통장·영수증을 보고 남기는 기록입니다. 이 앱에서 송금되지 않습니다.</p>','지급 기록 저장');
}
function stockForm(id){
 const i=state.stock.find(i=>i.id===id)||{name:'',quantity:0,min:0,unit:'개',expiry:''};
 form(id?'식자재 수정':'식자재 추가','stock-form','<input type="hidden" name="id" value="'+esc(id||'')+'"><div class="form-grid">'+field('품목명','name','text',i.name,'maxlength="100" required')+field('현재 수량','quantity','number',i.quantity,'min="0" step="0.001" required')+field('확인 기준 수량','min','number',i.min,'min="0" step="0.001" required')+field('단위','unit','text',i.unit,'maxlength="15" required')+field('소비·유통기한 (선택)','expiry','date',i.expiry)+'</div>');
}
const db=new Promise((resolve,reject)=>{const request=indexedDB.open('clerk-shop-files-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('files',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('파일 저장소를 열지 못했습니다.'));});
db.catch(()=>{}); // attach a handler even before a user opens documents
async function fileDB(mode,fn){
 const database=await db;return new Promise((resolve,reject)=>{const tx=database.transaction('files',mode),req=fn(tx.objectStore('files'));let result;req.onsuccess=()=>result=req.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('파일 저장을 완료하지 못했습니다.'));tx.onabort=()=>reject(Error('파일 처리가 취소되었습니다.'));});
}
const MIME=['application/pdf','image/png','image/jpeg','text/plain','text/csv'];
function uploadForm(id){
 const options='<option value="">나중에 연결</option>'+state.expenses.map(e=>'<option value="'+e.id+'" '+(e.id===id?'selected':'')+'>'+esc(e.merchant)+' · '+money(e.amount)+' · '+esc(e.reference)+'</option>').join('');
 form('증빙 원본 올리기','upload-form','<div class="field"><label for="evidence-file">원본 파일 · 최대 10MB</label><input id="evidence-file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.csv" required></div><div class="field"><label for="expense-link">연결할 지출</label><select id="expense-link" name="expenseId">'+options+'</select></div><p class="muted">파일 내용을 자동 판독하지 않습니다. 업로드 뒤 금액·거래처·사용 목적을 직접 확인하세요.</p>','원본 저장');
}
function download(name,data,type){
 const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
async function showDocument(id){
 const d=state.documents.find(x=>x.id===id);if(!d)return;
 if(d.sample){modal('가상 예시 증빙','<div class="sample-doc"><strong>신선유업 · 우유 매입</strong><p>금액 44,000원</p><p>실제 영수증·세금계산서가 아닌 체험용 미리보기입니다.</p></div>');return;}
 const f=await fileDB('readonly',store=>store.get(id));if(!f)throw Error('원본을 찾을 수 없습니다. 백업과 원본 보관 위치를 확인해 주세요.');
 download(d.name,f.blob,MIME.includes(d.mime)?d.mime:'application/octet-stream');
}
const toBase64=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('파일을 읽지 못했습니다.'));reader.readAsDataURL(blob);});
async function backup(){
 const files=[];let size=0;
 for(const d of state.documents.filter(d=>!d.sample)){const f=await fileDB('readonly',store=>store.get(d.id));if(!f)throw Error(d.name+' 원본이 없어 백업을 중단했습니다.');size+=f.blob.size;if(size>30*1024*1024)throw Error('원본 합계가 30MB를 넘습니다. 파일을 별도 보관해 주세요.');files.push({id:d.id,data:await toBase64(f.blob)});}
 download('클러크_가게백업_'+today()+'.json',JSON.stringify({format:'clerk-shop-backup',version:1,exportedAt:new Date().toISOString(),state,files}),'application/json');
 toast('원본 포함 백업을 내려받았습니다. 파일이 저장됐는지 확인하세요.');
}
function restoreForm(){form('가게 백업 복원','restore-form','<p>이 브라우저의 가게 자료를 백업 내용으로 바꿉니다. 현재 자료를 먼저 백업해 주세요. 기존 파일은 지우지 않고 유지합니다.</p><div class="field"><label for="backup-file">클러크 가게 백업 JSON (최대 45MB)</label><input id="backup-file" type="file" name="file" accept=".json" required></div><label class="checkline"><input type="checkbox" name="confirm" required> 현재 가게 자료가 교체되는 것을 확인했어요</label>','백업 검사·복원');}
async function restore(file){
 if(file.size>45*1024*1024)throw Error('백업 파일이 너무 큽니다.');
 const bundle=JSON.parse(await file.text());
 if(bundle.format!=='clerk-shop-backup'||bundle.version!==1||!Array.isArray(bundle.files))throw Error('클러크 가게 백업이 아닙니다.');
 validateState(bundle.state);const candidate=structuredClone(bundle.state);const validClosings=new Set(Object.keys(candidate.closings).filter(d=>closingStatus(candidate,d)==='마감 기록 완료'));const blobs=[],ids=new Set();let bytes=0;
 for(const d of bundle.state.documents.filter(d=>!d.sample)){
  const f=bundle.files.find(x=>x.id===d.id);
  if(!f||ids.has(f.id)||typeof f.data!=='string'||f.data.length>14*1024*1024||!MIME.includes(d.mime))throw Error('백업 원본 파일을 확인해 주세요.');
  ids.add(f.id);const binary=atob(f.data);bytes+=binary.length;
  if(binary.length!==d.size||binary.length>10*1024*1024||bytes>30*1024*1024)throw Error('원본 크기가 올바르지 않습니다.');
  const newId=uid();candidate.documents.find(x=>x.id===d.id).id=newId;
  blobs.push({id:newId,blob:new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:d.mime})});
 }
 const database=await db;
 if(blobs.length)await new Promise((resolve,reject)=>{const tx=database.transaction('files','readwrite');for(const f of blobs)tx.objectStore('files').put(f);tx.oncomplete=resolve;tx.onerror=()=>reject(Error('원본을 복원하지 못했습니다.'));tx.onabort=()=>reject(Error('원본 복원 취소'));});
 for(const d of validClosings)candidate.closings[d].digest=dayDigestForRestore(candidate,d);
 // Persist before replacing the active state; storage failure leaves the current records intact.
 localStorage.setItem(KEY,JSON.stringify(candidate));state=candidate;loadError=false;stale=false;log('백업 자료 복원');return state;
}
async function action(a){
 const [name,id]=a.split(':');
 if(name==='close')return closeModal();
 if(name==='sale-new'||name==='sale-edit')return saleForm(id);
 if(name==='expense-new'||name==='expense-edit')return expenseForm(id);
 if(name==='stock-new'||name==='stock-edit')return stockForm(id);
 if(name==='receipt')return receiptForm(id);
 if(name==='pay')return paymentForm(id);
 if(name==='upload')return uploadForm(id);
 if(name==='document')return showDocument(id);
 if(name==='task-new')return form('가게 할 일 추가','task-form',field('할 일','title','text','','maxlength="150" required')+field('담당자','owner','text','사장님','maxlength="50" required')+field('기한','due','date',date,'required'));
 if(name==='waste'){const i=state.stock.find(x=>x.id===id);return form('폐기 수량 기록','waste-form','<input type="hidden" name="id" value="'+id+'"><p>'+esc(i.name)+' · 현재 '+i.quantity+' '+esc(i.unit)+'</p>'+field('기록일','date','date',date,'required')+field('폐기 수량','quantity','number','','min="0.001" step="0.001" required')+field('폐기 사유','reason','text','','maxlength="200" required'));}
 if(name==='expense-check'){
  const e=state.expenses.find(x=>x.id===id);if(!hasEvidence(state,id))throw Error('증빙을 먼저 연결해 주세요.');
  return form('지출 내용 확인 기록','check-form','<input type="hidden" name="id" value="'+id+'"><p>'+esc(e.merchant)+' · '+money(e.amount)+'</p><label class="checkline"><input type="checkbox" name="confirm" required> 원본의 거래처·금액·가게 사용 목적을 직접 확인했어요</label><p class="muted">이 브라우저의 확인 기록입니다. 인증된 결재자의 승인이나 세무 판단을 뜻하지 않습니다.</p>','확인 기록');
 }
 if(name==='receipt-remove'||name==='payment-remove')return form('입력한 기록 취소','remove-form','<input type="hidden" name="kind" value="'+name+'"><input type="hidden" name="id" value="'+id+'"><p>잘못 입력한 기록을 목록에서 제외합니다. 실제 입금·지급은 취소되지 않습니다. 취소 전에 백업을 보관해 주세요.</p><label class="checkline"><input type="checkbox" required> 기록 취소를 확인했어요</label>','기록 취소');
 if(name==='export-csv'){const rows=exportRows(state,month());return download('클러크_검토자료_'+month()+'.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
 if(name==='backup')return backup();
 if(name==='restore')return restoreForm();
 if(name==='legacy-backup'){const data=localStorage.getItem('clerk-workspace-v1');if(!data)throw Error('이 브라우저에 이전 기업용 자료가 없습니다.');return download('클러크_이전자료.json',data,'application/json');}
 if(name==='raw-backup')return download('클러크_읽기실패_저장원본.json',localStorage.getItem(KEY)||'{}','application/json');
}
document.addEventListener('click',async e=>{
 const nav=e.target.closest('[data-nav]');if(nav)return go(nav.dataset.nav);
 const question=e.target.closest('[data-question]');if(question){$('#assistant-answer').textContent=answer(question.dataset.question);return;}
 const el=e.target.closest('[data-action]');if(el){try{await action(el.dataset.action);}catch(err){toast(err.message);}}
});
document.addEventListener('change',e=>{
 if(e.target.id==='view-date'){if(dateOK(e.target.value)){date=e.target.value;render();}return;}
 if(e.target.matches('[data-task]')){if(loadError||stale){e.target.checked=!e.target.checked;toast('기존 자료 보호를 위해 새로고침해 주세요.');return;}const t=state.tasks.find(t=>t.id===e.target.dataset.task);t.done=e.target.checked;log(t.title+' · '+(t.done?'완료':'미완료'));return;}
 if(e.target.closest('#sale-form')&&['channel','date'].includes(e.target.name)){
 const f=$('#sale-form');if(f.elements.channel.value==='현금'){f.elements.fees.value=0;f.elements.due.value=f.elements.date.value;}
 }
});
function cashPreview(){
 const f=$('#closing-form');if(!f)return;
 const opening=Number(f.elements.opening.value||0),deposit=Number(f.elements.deposit.value||0),book=cashBook(state,date,opening,deposit),counted=f.elements.counted.value;
 $('#cash-preview').textContent='예상 시재 '+money(book.expected)+' = 시작 '+money(opening)+' + 현금 매출 '+money(book.sales)+' − 현금 지급 '+money(book.out)+' − 인출 '+money(deposit)+(counted!==''?' / 차이 '+money(Number(counted)-book.expected):'');
}
document.addEventListener('input',e=>{if(e.target.closest('#closing-form'))cashPreview();});
document.addEventListener('submit',async e=>{
 const f=e.target;e.preventDefault();const data=Object.fromEntries(new FormData(f));const submit=f.querySelector('button[type=submit],button:not([type])');if(submit)submit.disabled=true;
 try{
  if((loadError||stale)&&!['restore-form','assistant-form'].includes(f.getAttribute('id')))throw Error('기존 자료를 보호하기 위해 원본 저장값을 보관하고 백업을 복원해 주세요.');
  let message='';
  if(f.getAttribute('id')==='sale-form'){putSale(state,data,data.id||undefined);message='일별 매출 저장';}
  else if(f.getAttribute('id')==='expense-form'){putExpense(state,data,data.id||undefined);message='지출 저장';}
  else if(f.getAttribute('id')==='receipt-form'){addReceipt(state,data.id,data);message='실제 입금 내역 기록';}
  else if(f.getAttribute('id')==='payment-form'){addPayment(state,data.id,data);message='지급 내역 기록';}
  else if(f.getAttribute('id')==='stock-form'){putStock(state,data,data.id||undefined);message='식자재 수량·기한 저장';}
  else if(f.getAttribute('id')==='waste-form'){recordWaste(state,data.id,data);message='식자재 폐기 수량 기록';}
  else if(f.getAttribute('id')==='task-form'){addTask(state,data);message='가게 할 일 등록';}
  else if(f.getAttribute('id')==='closing-form'){closeDay(state,date,data);message=date+' 마감 기록';}
  else if(f.getAttribute('id')==='profile-form'){const n=data.name.trim();if(!n||n.length>80)throw Error('가게 이름을 확인해 주세요.');state.profile.name=n;message='가게 이름 저장';}
  else if(f.getAttribute('id')==='check-form'){if(!data.confirm)throw Error('확인 항목을 체크해 주세요.');state.expenses.find(x=>x.id===data.id).checked=true;message='지출 원본 내용 확인 기록';}
  else if(f.getAttribute('id')==='remove-form'){
   if(data.kind==='receipt-remove'){const r=state.receipts.find(r=>r.id===data.id);if(!r||state.sales.find(s=>s.id===r.saleId)?.channel==='현금')throw Error('현금 수납은 매출에서 정정해 주세요.');state.receipts=state.receipts.filter(x=>x.id!==data.id);state.sales.find(s=>s.id===r.saleId).closed=false;}
   else state.payments=state.payments.filter(x=>x.id!==data.id);
   message='잘못 입력한 '+(data.kind==='receipt-remove'?'입금':'지급')+' 기록 취소';
  }
  else if(f.getAttribute('id')==='assistant-form'){$('#assistant-answer').textContent=answer(data.question);return;}
  else if(f.getAttribute('id')==='upload-form'){
   const file=data.file;if(!(file instanceof File)||!file.size||file.size>10*1024*1024||!MIME.includes(file.type))throw Error('PDF·PNG·JPG·TXT·CSV 원본을 10MB 이하로 선택해 주세요.');
   if(data.expenseId&&!state.expenses.some(x=>x.id===data.expenseId))throw Error('연결할 지출을 찾지 못했습니다.');
   const id=uid();await fileDB('readwrite',store=>store.put({id,blob:file}));
   state.documents.push({id,name:file.name.slice(0,200),date,expenseId:data.expenseId,size:file.size,mime:file.type,sample:false});
   if(data.expenseId)state.expenses.find(x=>x.id===data.expenseId).checked=false;
   message='증빙 원본 저장';
  }
  else if(f.getAttribute('id')==='restore-form'){if(!data.confirm)throw Error('자료 교체를 확인해 주세요.');await restore(data.file);closeModal();render();toast('백업을 복원했습니다. 기록과 원본 파일을 확인하세요.');return;}
  else return;
  log(message);closeModal();render();if(route==='closing')cashPreview();toast(message+' 완료');
 }catch(err){const target=f.querySelector('#form-error');if(target)target.textContent=err.message;else toast(err.message);}finally{if(submit?.isConnected)submit.disabled=false;}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeModal();
 if(e.key==='Tab'&&$('#overlay .modal')){const items=[...$('#overlay').querySelectorAll('button,input,textarea,select,a')].filter(x=>!x.disabled&&x.type!=='hidden');const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
});
$('#overlay').addEventListener('click',e=>{if(e.target.classList.contains('backdrop'))closeModal();});
window.addEventListener('storage',e=>{if(e.key===KEY){stale=true;toast('다른 탭에서 자료가 바뀌었습니다. 덮어쓰지 않도록 새로고침해 주세요.');}});
render();
if(route==='closing')cashPreview();
