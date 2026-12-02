import {installSalesFileUI} from './sales-file-ui.js?v=0.9.0';
import {activeOperationsState,mergeOperationsState,validateSalesFiles} from './sales-file-domain.js?v=0.9.0';
import {installOperationsUI} from './operations-ui.js?v=0.9.0';
import {validateOperations} from './operations-domain.js?v=0.9.0';
import {installPurchaseUI} from './purchase-ui.js?v=0.9.0';
import {validatePurchases} from './purchase-domain.js?v=0.9.0';
import {installIntakeUI} from './intake-ui.js?v=0.9.0';
import {validateIntakeState,ensureIntake} from './shop-intake.js?v=0.9.0';
import {installMobileUI} from './mobile-ui.js?v=0.9.0';
import {CHANNELS,CATEGORIES,uid,money,today,dateOK,dayAdd,fresh,netSale,expected,received,paid,hasEvidence,saleStatus,putSale,addReceipt,putExpense,addPayment,putStock,recordWaste,addTask,cashBook,daily,dayDigest as dayDigestForRestore,closingStatus,closeDay,exportRows,csvCell,validateState,shopSummary,recordExpense} from './shop-domain.js?v=0.9.0';
const KEY='clerk-shop-v1', $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,loadError=false;
try {const raw=localStorage.getItem(KEY);state=raw?validateSalesFiles(validateOperations(validatePurchases(validateIntakeState(validateState(JSON.parse(raw)))))):fresh();}catch {state=fresh();loadError=true;}
let date=today(),route=location.hash.slice(1)||'dashboard',saveError=false,dialogReturn=null,stale=false;
const pages={dashboard:'가게 한눈에',orders:'모든 판매 주문',menus:'메뉴·레시피',sales_files:'판매 파일 넣기',sales:'판 돈·들어온 돈',expenses:'쓴 돈·낼 돈',stock:'재료·재고',closing:'하루 마무리',purchases:'식자재 매입 정리',intake:'내역 가져오기',documents:'영수증·자료',assistant:'물어보기',tutorial:'쉬운 사용법',settings:'설정',records:'이전 장부 한눈에',stock_records:'이전 직접기록 재고'};
if(!pages[route])route='dashboard';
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
const PRIMARY=['dashboard','orders','stock','purchases','expenses'];
const MOBILE_NAMES={dashboard:'한눈에',orders:'주문',stock:'재료',purchases:'매입',expenses:'비용'};
const closeText=v=>v==='마감 기록 완료'?'오늘 기록을 마쳤어요':v==='변경됨·재확인 필요'?'바뀐 기록을 확인해 주세요':'아직 마무리 전이에요';
const paths={orders:'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5',menus:'M4 4h7v16H4z M13 4h7v16h-7 M7 8h1 M16 8h1',purchases:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',intake:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',dashboard:'M3 10 12 3l9 7 M5 9v12h14V9 M9 21v-7h6v7',sales:'M4 19V9 M10 19V5 M16 19v-7 M2 21h20',expenses:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',stock:'M3 7l9-4 9 4v13H3z M3 7l9 4 9-4 M12 11v9',closing:'M5 3h14v18H5z M8 8h8 M8 13l2 2 5-5',documents:'M3 5h7l2 3h9v13H3z',assistant:'M4 4h16v12H9l-5 4z M8 8h8 M8 12h5',tutorial:'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',plus:'M12 5v14 M5 12h14',camera:'M3 7h5l2-3h4l2 3h5v14H3z M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0',check:'M5 12l4 4L20 5',clock:'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'};
function svg(name,size=20){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.documents)+'"/></svg>';}
function helpful(title,body){return '<details class="help-note"><summary>'+svg('tutorial',17)+title+'</summary><div>'+body+'</div></details>';}
function number(n){return new Intl.NumberFormat('ko-KR').format(n);}
function head(title,description,actions=''){return '<div class="page-head"><div><p class="eyebrow">장사는 바쁘게, 경리는 가볍게</p><h1>'+title+'</h1><p>'+description+'</p></div><div class="actions">'+actions+'</div></div>';}
function metric(label,value,caption,r,ic){return '<button class="metric" data-nav="'+r+'"><span class="metric-title">'+svg(ic||r,19)+label+'</span><strong>'+value+'</strong><small>'+caption+'</small><span class="metric-open">자세히 보기</span></button>';}
function panel(title,body,action=''){return '<section class="panel"><div class="panel-head"><h2>'+title+'</h2>'+action+'</div>'+body+'</section>';}
function table(headers,rows){return '<div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function render(){
 const nav=id=>'<button data-nav="'+id+'" class="'+(route===id?'active':'')+'"'+(route===id?' aria-current="page"':'')+'>'+svg(id)+'<span>'+pages[id]+'</span></button>';
 const secondary=Object.keys(pages).filter(id=>!PRIMARY.includes(id));
 $('#app').innerHTML='<aside class="sidebar"><a href="#dashboard" class="brand"><span class="brand-mark">'+svg('expenses',24)+'</span><span>우리가게 경리<small>사장님의 쉬운 돈 관리</small></span></a><div class="store">'+svg('dashboard',20)+'<strong>'+esc(state.profile.name)+'</strong></div><nav aria-label="주요 메뉴">'+PRIMARY.map(nav).join('')+'</nav><div class="nav-label">도움과 자료</div><nav aria-label="도움과 자료">'+secondary.map(nav).join('')+'</nav><div class="sidebar-foot"><span class="mode-label">체험판 · 이 기기에 저장</span><p>하루에 조금씩,<br>밀리지 않게 챙겨요.</p></div></aside>'+
 '<div class="shell"><header class="topbar"><span class="desktop-label">'+esc(pages[route])+'</span><a class="mobile-brand" href="#dashboard">우리가게 경리</a><div class="top-controls"><span class="mode-label">체험판 · 직접 기록</span><label class="date-control"><span>보는 날짜</span><input type="date" id="view-date" value="'+date+'"></label><details class="more-menu"><summary aria-label="도움과 자료 메뉴">메뉴</summary><nav>'+secondary.map(nav).join('')+'</nav></details></div></header>'+
 '<main id="main">'+(saveError?'<div class="notice error">기기에 저장하지 못했어요. 설정에서 자료 사본을 받아 보관해 주세요.</div>':'')+(loadError?'<div class="notice error">저장된 자료를 읽지 못했어요. 기존 자료를 보호하고 있어요. '+button('원래 자료 받기','raw-backup')+'</div>':'')+views[route]()+'</main><footer>연습용 앱 · 은행·POS 자동 연결 없음 · 입력한 자료는 이 브라우저에만 저장돼요.</footer></div>'+
 '<nav class="mobile-nav" aria-label="빠른 메뉴">'+PRIMARY.map(id=>'<button data-nav="'+id+'" aria-label="'+pages[id]+'" class="'+(route===id?'active':'')+'" '+(route===id?'aria-current="page"':'')+'>'+svg(id,22)+'<span>'+MOBILE_NAMES[id]+'</span></button>').join('')+'</nav>';
 if(route==='closing')cashPreview();
 if(route==='orders')operationsUI.setupQuick();
}
function trendView(m){
 const max=Math.max(...m.trend.map(d=>d.amount),1);
 return '<div class="trend-summary"><strong>'+money(m.monthSales)+'</strong><span>'+Number(date.slice(5,7))+'월에 판 돈 · 취소한 금액 제외</span></div><div class="sales-trend" role="img" aria-label="최근 7일 동안 판 돈. '+esc(m.trend.map(d=>short(d.date)+' '+(d.recorded?money(d.amount):'기록 없음')).join(', '))+'">'+m.trend.map(d=>'<div class="trend-day '+(d.date===date?'selected':'')+'"><span class="trend-amount">'+(d.recorded?number(d.amount):'미기록')+'</span><div class="bar-space"><i class="'+(d.recorded?'':'unrecorded')+'" style="height:'+(d.recorded?Math.max(4,d.amount/max*90):4)+'px"></i></div><span>'+short(d.date)+'</span></div>').join('')+'</div><p class="small-note">최근 7일 · 적지 않은 날은 ‘미기록’으로 표시해요.</p>';
}
function legacyDashboard(){
 const m=shopSummary(state,date),dayLabel=date===today()?'오늘':short(date),isClosed=m.closing==='마감 기록 완료';
 const attention=m.attention;
 const attentionRows=rows=>rows.map(a=>'<button class="attention-row" data-nav="'+a.route+'"><span class="attention-icon '+a.kind+'">'+svg(a.kind==='stock'?'stock':a.kind==='receipt'?'documents':a.kind==='task'?'closing':'sales',19)+'</span><span class="attention-content"><strong>'+esc(a.title)+'</strong><small>'+esc(a.detail)+'</small></span><span class="row-action">'+a.action+'</span></button>').join('');
 const closingChecks=state.closings[date]?.checks?.filter(Boolean).length||0;
 return head('가게 일, 한눈에 챙겨요',esc(state.profile.name)+'의 '+short(date)+' 기록이에요. 지금 필요한 일부터 살펴보세요.')+
 '<div class="quick-actions"><button class="quick-action" data-nav="purchases">'+svg('purchases',24)+'<span><strong>명세서 정리하기</strong><small>식자재와 낸 돈을 연결해요</small></span>'+svg('plus',19)+'</button><button class="quick-action" data-action="expense-new">'+svg('expenses',24)+'<span><strong>비용 적기</strong><small>재료비·가게 비용을 적어요</small></span>'+svg('plus',19)+'</button><button class="quick-action" data-action="upload:">'+svg('camera',24)+'<span><strong>영수증 넣기</strong><small>사진·파일을 모아둬요</small></span>'+svg('plus',19)+'</button></div>'+
 '<div class="stats">'+metric(dayLabel+' 판 돈',money(m.net),'취소한 '+money(m.refunds)+'은 뺐어요','sales')+metric(dayLabel+' 들어온 돈',money(m.receipts),'받은 현금 + 통장 입금 기록','sales')+metric('일주일 안에 낼 돈',money(m.upcoming),'이미 내야 했던 돈도 포함해요','expenses')+metric('이번 달 가게 비용',money(m.expenses),'등록한 비용 · 아직 안 낸 돈 포함','expenses')+'</div>'+
 '<div class="overview-grid"><div>'+panel('지금 챙길 일',attention.length?'<div class="attention-list">'+attentionRows(attention.slice(0,4))+'</div>'+(attention.length>4?'<details class="remaining-tasks"><summary>나머지 '+(attention.length-4)+'건도 보기</summary><div class="attention-list">'+attentionRows(attention.slice(4))+'</div></details>':''):'<div class="all-clear">'+svg('check',26)+'<h3>입력한 기록에서 급한 일은 없어요</h3><p>오늘의 매출과 비용이 빠짐없이 적혔는지 확인해 주세요.</p></div>','<span class="count-label">'+attention.length+'건</span>')+'</div><div class="shop-side">'+
 panel('가게 준비는 괜찮나요?','<div class="shop-check"><button data-nav="stock"><span>'+svg('stock')+'부족한 재료</span><strong>'+m.low.length+'개</strong></button><button data-nav="stock"><span>'+svg('clock')+'기한 확인할 재료</span><strong>'+m.expiring.length+'개</strong></button><button data-nav="documents"><span>'+svg('documents')+'챙길 영수증</span><strong>'+m.missing.length+'건</strong></button></div>')+
 '<section class="close-card '+(isClosed?'done':'')+'"><div>'+svg(isClosed?'check':'closing',23)+'<span>하루 마무리</span><b>'+closingChecks+'/3</b></div><h2>'+closeText(m.closing)+'</h2><p>현금을 세고 세 가지만 확인하면 돼요.</p><button class="button '+(isClosed?'':'primary')+'" data-nav="closing">'+(isClosed?'마무리한 내용 보기':'하루 마무리하기')+'</button></section></div></div>'+
 '<div class="dashboard-columns">'+panel('얼마나 팔고 있나요?',trendView(m),'<button class="text-button" data-nav="sales">매출 전체 보기</button>')+
 panel('곧 낼 돈을 미리 봐요',m.due.length?'<div class="bill-list">'+m.due.slice().sort((a,b)=>a.due.localeCompare(b.due)).slice(0,4).map(e=>'<button data-nav="expenses"><span><strong>'+esc(e.merchant)+'</strong><small>'+short(e.due)+'까지'+(e.due<date?' · 날짜가 지났어요':'')+'</small></span><b>'+money(e.amount-paid(state,e.id))+'</b></button>').join('')+'</div>':empty('일주일 안에 낼 돈은 아직 없어요.'),'<button class="text-button" data-nav="expenses">비용 전체 보기</button>')+'</div>'+
 '<div class="gentle-help"><div>'+svg('tutorial',24)+'<span><strong>처음이라면, 하나씩 같이 해봐요</strong><small>매출 적기부터 하루 마무리까지 예시로 안내해요.</small></span></div><button class="button" data-nav="tutorial">쉬운 사용법 보기</button></div><p class="small-note">등록한 자료를 계산한 값이에요. 통장 잔액·최종 이익과는 달라요.</p>';
}
function sales(){
 const rows=state.sales.filter(s=>s.date.startsWith(month())).sort((a,b)=>b.date.localeCompare(a.date));
 const gross=sum(rows.map(netSale)),fees=sum(rows.map(s=>s.fees));
 return head('판 돈과 들어온 돈','얼마 팔았는지 적고, 통장에 들어온 돈과 비교해요.',button('매출 적기','sale-new','primary'))+
 '<div class="stats three">'+metric('이번 달 판 돈',money(gross),'취소한 금액은 뺐어요','sales')+metric('수수료 등 빠질 돈',money(fees),'정산서에서 확인해 적은 금액','sales')+metric('받을 돈 합계',money(gross-fees),'판 돈에서 수수료 등을 뺀 금액','sales')+'</div>'+
 helpful('판 돈과 들어온 돈, 왜 다른가요?','카드·배달 매출은 며칠 뒤 수수료 등을 뺀 금액으로 들어올 수 있어요. POS에 이미 포함된 배달 매출을 다시 적지 않도록 확인해 주세요.')+
 '<div class="record-list">'+(rows.length?rows.map(s=>'<article class="record-card"><div class="record-head"><div><h2>'+esc(s.provider)+'</h2><p>'+short(s.date)+' · '+esc(s.channel)+'</p></div>'+pill(saleStatus(state,s,date),saleStatus(state,s,date).includes('차이')?'warn':'')+'</div><div class="record-numbers"><div><span>판 돈</span><strong>'+money(netSale(s))+'</strong><small>수수료 등 '+money(s.fees)+'</small></div><div><span>받을 돈</span><strong>'+money(expected(s))+'</strong></div><div><span>들어온 돈</span><strong>'+money(received(state,s.id))+'</strong><small>'+short(s.due)+' 입금 예정</small></div></div><div class="record-actions">'+button('매출 고치기','sale-edit:'+s.id)+(s.channel==='현금'?'<span class="small-note">현금은 매출을 적을 때 받은 돈으로 기록해요.</span>':button('들어온 돈 적기','receipt:'+s.id,'primary'))+'</div></article>').join(''):empty('이 달의 매출이 아직 없어요. 첫 매출을 적어보세요.'))+'</div>'+
 '<details class="history-panel"><summary>들어온 돈 기록 자세히 보기</summary>'+table(['들어온 날','어디서','금액','기록번호','고치기'],state.receipts.filter(r=>r.date.startsWith(month())).map(r=>[r.date,esc(state.sales.find(s=>s.id===r.saleId)?.provider||''),money(r.amount),esc(r.reference),r.reference.startsWith('현금자동-')||r.id==='r-cash'?'매출에서 고쳐요':button('기록 취소','receipt-remove:'+r.id)]))+'</details><p class="small-note">통장 내역을 보고 직접 적는 기능이에요. 은행에 자동 연결되지는 않아요.</p>';
}
function expenses(){
 const list=state.expenses.filter(e=>e.date.startsWith(month())).sort((a,b)=>a.due.localeCompare(b.due));
 const pending=sum(list.map(e=>e.amount-paid(state,e.id))),all=sum(list.map(e=>e.amount));
 return head('쓴 돈과 앞으로 낼 돈','재료비부터 월세까지. 어디에 썼고, 얼마를 더 내야 하는지 챙겨요.',button('비용 적기','expense-new','primary'))+
 (state.operations?'<div class="ops-mode"><strong>아래는 기존 직접기록 장부예요</strong><span>가상 판매의 레시피 원가와 합산하지 않아요. 채널별 판매 원가는 가게 한눈에에서 확인해 주세요.</span></div>':'')+
 '<div class="stats three">'+metric('이번 달 등록한 비용',money(all),'아직 안 낸 비용도 포함해요','expenses')+metric('돈을 낸 기록',money(all-pending),'이 달 비용에 대해 낸 누적 금액','expenses')+metric('아직 안 낸 돈',money(pending),'이 달 비용 중 남은 금액','expenses')+'</div>'+
 '<div class="record-list">'+(list.length?list.map(e=>{const rest=e.amount-paid(state,e.id);return '<article class="record-card"><div class="record-head"><div><h2>'+esc(e.merchant)+'</h2><p>'+short(e.date)+' · '+esc(e.category)+'</p></div>'+pill(rest?short(e.due)+'까지 내기':'돈을 냈어요',rest&&e.due<date?'warn':'')+'</div><div class="record-numbers"><div><span>가게 비용</span><strong>'+money(e.amount)+'</strong></div><div><span>이미 낸 돈</span><strong>'+money(paid(state,e.id))+'</strong></div><div><span>앞으로 낼 돈</span><strong>'+money(rest)+'</strong></div></div><div class="evidence-line">'+svg('documents',17)+(hasEvidence(state,e.id)?'영수증이 있어요':'영수증을 넣어 주세요')+'<span>'+esc(e.checked?'내용도 확인했어요':'내용은 아직 확인 전')+'</span></div><div class="record-actions">'+(rest?button('낸 돈 적기','pay:'+e.id,'primary'):'')+button('영수증 넣기','upload:'+e.id)+button('비용 고치기','expense-edit:'+e.id)+(hasEvidence(state,e.id)?button('내용 확인','expense-check:'+e.id):'')+'</div></article>';}).join(''):empty('아직 적은 비용이 없어요. 가게에서 산 것을 하나 적어보세요.'))+'</div>'+
 '<details class="history-panel"><summary>돈을 낸 기록 자세히 보기</summary>'+table(['돈을 낸 날','어디에','얼마·방법','기록번호','고치기'],state.payments.filter(p=>p.date.startsWith(month())).map(p=>[p.date,esc(state.expenses.find(e=>e.id===p.expenseId)?.merchant||''),money(p.amount)+'<small>'+esc(p.method)+'</small>',esc(p.reference),button('기록 취소','payment-remove:'+p.id)]))+'</details>';
}
function legacyStock(){
 return head('재료, 모자라기 전에 챙겨요','수량과 기한을 적어두면, 먼저 확인할 재료를 보여드려요.',button('재료 추가','stock-new','primary'))+
 '<div class="stock-grid">'+state.stock.map(i=>{const low=i.quantity<=i.min,soon=i.expiry&&i.expiry<=dayAdd(date,2);return '<section class="panel stock-card"><div class="panel-head"><h2>'+esc(i.name)+'</h2>'+pill(low?'채울 때가 됐어요':soon?'기한을 확인해요':'수량이 있어요',low||soon?'warn':'')+'</div><strong class="stock-qty">'+i.quantity+' <small>'+esc(i.unit)+' 남음</small></strong><p>'+i.min+' '+esc(i.unit)+' 이하면 알려드려요<br>'+(i.expiry?'적어둔 기한 '+i.expiry:'기한은 아직 적지 않았어요')+'</p><div class="actions">'+button('수량·기한 고치기','stock-edit:'+i.id)+button('버린 양 적기','waste:'+i.id)+'</div></section>';}).join('')+'</div>'+
 helpful('재료 수량은 어떻게 바뀌나요?','현재 수량은 직접 고쳐주세요. 버린 양을 적으면 그만큼 줄어들어요. 판매량과 자동 연결되지는 않아요. 제품에 적힌 소비·유통기한과 보관 상태도 함께 확인해 주세요.')+
 '<details class="history-panel"><summary>버린 재료 기록 보기</summary>'+(state.waste.length?table(['언제','재료','버린 양','이유'],state.waste.slice(0,30).map(w=>[w.date,esc(w.name),w.quantity+' '+esc(w.unit),esc(w.reason)])):empty('버린 재료 기록은 아직 없어요.'))+'</details>';
}
function closing(){
 const c=state.closings[date]||{},tasks=state.tasks.slice().sort((a,b)=>a.due.localeCompare(b.due));
 return head('문 닫기 전, 세 가지만 확인해요','오늘 기록을 살펴보고, 실제 남은 현금을 세어보세요.',button('할 일 적기','task-new'))+
 '<div class="dashboard-columns closing-columns">'+panel('오늘 기록 마무리','<div class="closing-state">'+pill(closeText(closingStatus(state,date)))+'<span id="closing-count"></span></div><form id="closing-form">'+
 '<h3 class="form-section">남은 현금이 맞나요?</h3><div class="form-grid">'+
 field('장사 시작할 때 있던 현금 (원)','opening','number',c.opening??50000,'min="0" step="1" required')+
 field('통장에 넣거나 금고에서 뺀 현금 (원)','deposit','number',c.deposit??0,'min="0" step="1" required')+'</div>'+
 field('지금 직접 세어본 현금 (원)','counted','number',c.counted??'','min="0" step="1" placeholder="가게에 남아 있는 현금을 세어 적어요" required')+
 '<div id="cash-preview" class="cash-preview" aria-live="polite"></div><h3 class="form-section">확인한 것에 표시해 주세요</h3><div class="checklist">'+
 [['pos','판 돈을 맞춰봤어요','POS 마감 금액과 적어둔 매출을 비교해요.'],['receipts','들어온 돈을 살펴봤어요','카드·배달 입금에 차이가 있는지 확인해요.'],['expenses','낼 돈과 영수증을 챙겼어요','빠진 비용이나 영수증이 있는지 살펴봐요.']].map(([name,label,help],i)=>'<label><input type="checkbox" name="'+name+'" '+(c.checks?.[i]?'checked':'')+'><span><b>'+label+'</b><small>'+help+'</small></span></label>').join('')+'</div>'+
 field('남겨둘 메모 (현금이 다르면 이유를 적어요)','note','textarea',c.note||'','placeholder="예: 거스름돈 1,000원 차이, 내일 다시 확인"')+
 '<button class="button primary wide" type="submit">오늘 기록 마무리</button></form>'+
 helpful('마무리한 뒤 기록을 고치면요?','금액이나 영수증이 바뀌면 다시 확인하라고 알려드려요. 이 기록이 세무 신고나 공식 결산을 확정하는 것은 아니에요.'))+
 panel('가게에서 할 일',tasks.length?'<div class="task-list">'+tasks.map(t=>'<label class="task-row"><input type="checkbox" data-task="'+t.id+'" '+(t.done?'checked':'')+'><span><strong>'+esc(t.title)+'</strong><small>'+esc(t.owner)+' · '+short(t.due)+'까지'+(t.due<date&&!t.done?' · 날짜가 지났어요':'')+'</small></span></label>').join('')+'</div>':empty('새로 적어둔 할 일이 없어요.'))+'</div>';
}
function documents(){
 const docs=state.documents.filter(d=>d.date.startsWith(month()));
 return head('영수증, 한곳에 모아둬요','사진과 파일을 비용에 연결하고, 세무사에게 줄 목록도 받아요.',button('영수증 넣기','upload:','primary')+button('세무사에게 줄 목록 받기','export-csv'))+
 panel('이 달에 모은 영수증',docs.length?'<div class="document-list">'+docs.map(d=>'<div><span class="file-icon">'+svg('documents',23)+'</span><span class="document-info"><strong>'+esc(d.name)+'</strong><small>'+esc(state.expenses.find(e=>e.id===d.expenseId)?.merchant||'아직 비용에 연결하지 않았어요')+' · '+short(d.date)+(d.sample?' · 가상 예시':'')+'</small></span>'+button(d.sample?'예시 보기':'파일 받기','document:'+d.id)+'</div>').join('')+'</div>':empty('이 달에 모아둔 영수증이 없어요. 사진이나 파일을 넣어보세요.'))+
 panel('이 비용의 영수증을 챙겨 주세요',daily(state,date).missing.length?'<div class="attention-list">'+daily(state,date).missing.map(e=>'<button class="attention-row" data-action="upload:'+e.id+'"><span class="attention-content"><strong>'+esc(e.merchant)+'</strong><small>'+money(e.amount)+' · '+short(e.date)+'</small></span><span class="row-action">영수증 넣기</span></button>').join('')+'</div>':empty('적어둔 비용에 파일이 모두 연결됐어요. 내용도 직접 확인해 주세요.'))+
 helpful('세무사에게 줄 목록은 어떤 파일인가요?','엑셀에서 열 수 있는 CSV 목록이에요. 매출·비용·들어온 돈·낸 돈을 구분해 적어두었어요. 모두 합치면 중복될 수 있어요. 세금 신고서가 아니므로 원본과 함께 세무사에게 검토받으세요.')+
 '<details class="history-panel"><summary>내 자료 따로 보관하기·복원하기</summary><p>직접 올린 파일과 기록을 한 개의 자료 사본으로 받아둘 수 있어요. 자동으로 다른 기기에 공유되는 것은 아니에요.</p><div class="actions">'+button('파일까지 모두 보관하기','backup')+button('보관한 자료 불러오기','restore')+'</div><p class="small-note">원본 파일 합계 30MB까지 지원해요.</p></details>';
}
function answer(q){
 const m=shopSummary(state,date);
 if(/챙길|할 일|할일|무엇부터/.test(q))return m.attention.length?'지금 챙길 일은 '+m.attention.length+'건이에요.\n'+m.attention.slice(0,6).map(a=>'• '+a.title+'\n  '+a.detail).join('\n'):'적어둔 기록에서 급히 챙길 일은 없어요. 오늘의 매출과 비용이 빠지지 않았는지 확인해 주세요.';
 if(/입금|정산|들어온/.test(q))return '아직 받을 돈이나 입금 차이가 있는 기록은 '+m.unsettled.length+'건이에요.\n'+m.unsettled.map(s=>s.provider+' ('+short(s.date)+'): 받을 돈 '+money(expected(s))+', 들어온 돈 '+money(received(state,s.id))).join('\n')+'\n통장과 정산서를 보고 확인해 주세요.';
 if(/지급|나갈|미지급|낼\s?돈/.test(q))return '일주일 안에 낼 돈과 기한이 지난 돈은 '+money(m.upcoming)+'이에요.\n'+m.due.map(e=>short(e.due)+'까지 '+e.merchant+' '+money(e.amount-paid(state,e.id))).join('\n')+'\n통장 잔액과 자동이체 여부는 은행에서 확인해 주세요.';
 if(/증빙|영수증/.test(q))return '영수증 파일이 없는 비용은 '+m.missing.length+'건이에요.\n'+m.missing.map(e=>e.merchant+' '+money(e.amount)).join('\n');
 if(/재고|식자재|재료|유통|소비기한/.test(q))return '부족한 재료: '+(m.low.map(i=>i.name+' '+i.quantity+i.unit).join(', ')||'없어요')+'\n기한을 확인할 재료: '+(m.expiring.map(i=>i.name+' '+i.expiry).join(', ')||'없어요')+'\n직접 적어둔 수량과 기한을 기준으로 알려드려요.';
 if(/매출|판\s?돈|얼마.*팔|오늘/.test(q))return short(date)+'에 판 돈은 '+money(m.net)+', 이날 들어온 돈 기록은 '+money(m.receipts)+'이에요.\n카드·배달 매출은 다른 날 들어올 수 있어 두 금액이 다를 수 있어요.';
 return '적어둔 자료에서 판 돈, 들어온 돈, 낼 돈, 영수증, 재료를 찾아드려요. 아래 예시 질문을 눌러보세요. 세금·최종 이익 계산과 자동 업무 실행은 아직 하지 않아요.';
}
function assistant(){
 return head('무엇이 궁금하세요?','가게에 적어둔 자료에서 필요한 내용을 찾아봐요.')+
 '<div class="prompt-row">'+['지금 무엇부터 챙길까?','오늘 얼마 팔았지?','들어온 돈 확인해 줘','일주일 안에 낼 돈은?','부족한 재료 알려줘'].map(q=>'<button class="button" data-question="'+esc(q)+'">'+q+'</button>').join('')+'</div>'+
 '<form id="assistant-form" class="ask-form"><label for="question">궁금한 점을 적어보세요</label><div><input id="question" name="question" maxlength="500" placeholder="예: 챙길 영수증이 있어?" required><button class="button primary">찾아보기</button></div></form><section class="panel"><h2>찾아봤어요</h2><div id="assistant-answer" class="answer">'+esc(answer('챙길 일'))+'</div></section><p class="small-note">등록한 기록을 정해진 규칙으로 찾아보는 기능이에요. 외부 AI·은행·메일에는 연결되지 않았어요.</p>';
}
function tutorial(){
 return panel('매장·배달 판매부터 함께 정리해요','<p>가게 한눈에에서 가상 가게를 시작하고, 완료 주문 5건을 한 번에 반영해 보세요. 매장 카드·현금·배민·쿠팡이츠·기타 판매가 같은 레시피를 사용해요. 주문을 반영하면 재료가 줄고 경로별로 남는 금액을 비교할 수 있어요.</p><button class="button primary" data-nav="dashboard">가상 가게 운영 연습</button>')+head('처음이어도 괜찮아요','하루에 조금씩 적으면, 나중에 한꺼번에 정리할 일이 줄어요.')+
 '<section class="guide-intro"><h2>오늘은 두 가지만 시작해 보세요</h2><p>얼마 팔았는지, 어디에 비용을 썼는지만 적어보세요. 그다음 챙길 일은 첫 화면에서 확인할 수 있어요.</p><div class="actions">'+button('매출부터 적어보기','sale-new','primary')+button('비용부터 적어보기','expense-new')+'</div></section>'+
 panel('식자재 명세서와 낸 돈을 정리하려면','<p>명세서 사진·PDF·엑셀·텍스트를 읽고, 지급 내역을 가져와 후보를 확인하세요. 같은 구매를 이미 적었다면 기존 비용에 연결하고, 금액·날짜를 확인한 뒤 반영해요.</p><button class="button primary" data-nav="purchases">명세서 정리 연습</button>')+
 panel('한 번에 가져오고 싶다면','<p>도움과 자료의 내역 가져오기에서 가상 내역을 채우고 확인 대기로 넣어보세요. 매출은 원본을 확인하고, 통장 내역은 어떤 매출·비용인지 고른 뒤 반영해요. 업체별 자동 연결은 아직 없어요.</p><button class="button primary" data-nav="intake">가져오기 연습</button>')+
 '<div class="guide-steps">'+[
 ['1','얼마 팔았나요?','“매출 적기”에서 결제 방법과 금액을 적어요. 돌려준 돈과 수수료가 있으면 펼쳐서 추가해요. 예시 카드 매출은 62만원에서 취소 2만원·수수료 등 9천원을 빼면 받을 돈이 59만1천원이에요.','sales'],
 ['2','돈이 들어왔나요?','카드·배달 매출은 나중에 들어올 수 있어요. 통장을 보고 “들어온 돈 적기”로 기록하면 받을 돈과 다른지 알 수 있어요. 이 버튼이 실제 이체를 실행하지는 않아요.','sales'],
 ['3','가게 비용이 생겼나요?','“비용 적기”에 어디에 얼마를 썼는지 적어요. 이미 냈는지 나중에 낼지도 선택해요. 영수증은 지금 넣어도, 나중에 모아서 넣어도 돼요.','expenses'],
 ['4','내일 쓸 재료는 충분한가요?','현재 수량과 기한을 적어두면 부족한 재료를 첫 화면에서 볼 수 있어요. 판매에 따라 수량이 자동으로 줄어들지는 않아요.','stock'],
 ['5','문 닫기 전에 마무리해요','가게에 남은 현금을 세고 세 가지 확인란을 체크해요. 예시는 시작 현금 5만원 + 받은 현금 8만5천원 − 낸 현금 4만4천원 = 9만1천원이에요.','closing']
 ].map(([n,title,body,r])=>'<article class="guide-step"><span>'+n+'</span><div><h2>'+title+'</h2><p>'+body+'</p><button class="button" data-nav="'+r+'">해당 화면 열기</button></div></article>').join('')+'</div>'+
 helpful('체험판에서는 어디까지 할 수 있나요?','직접 입력한 기록으로 금액·재고·할 일을 확인하는 연습용 앱이에요. POS·은행 자동 연결, 실제 이체·세금 신고·직원 간 자료 공유는 아직 없어요. 기존에 입력한 자료는 이름과 화면을 바꾸어도 유지돼요.');
}
function settings(){
 return head('가게 설정','가게 이름과 자료 보관, 연결 상태를 확인해요.')+
 panel('어떤 가게인가요?','<form id="profile-form">'+field('가게 이름','name','text',state.profile.name,'maxlength="80" required')+'<button class="button primary">이름 저장</button></form>')+
 panel('휴대폰에서도 써보세요','<p>홈 화면에 추가하면 앱처럼 열 수 있어요. 현재는 기기별 자료이며 PC와 자동 동기화되지는 않아요.</p><button class="button primary" type="button" data-mobile="help">휴대폰 사용 안내</button>')+
 panel('직접 기록하는 체험판이에요','<p>지금은 가게에 직접 적은 자료로 계산해요. 은행·POS·배달앱·메일과 자동으로 연결되지 않았어요.</p><p>이 브라우저에만 자료가 저장돼요. 직원들과 같은 자료를 보는 기능과 자동 송금·세금 신고는 아직 없어요.</p>')+
 panel('내 자료 보관','<div class="actions">'+button('파일까지 모두 보관하기','backup')+button('보관한 자료 불러오기','restore')+'</div><p class="small-note">브라우저 자료를 지우기 전에 사본을 내려받아 보관해 주세요.</p>')+
 '<details class="history-panel"><summary>최근 수정 내역·이전 버전 자료</summary><div class="audit-list">'+state.audit.slice(0,12).map(a=>'<p>'+esc(a.text)+'<small>'+esc(new Date(a.at).toLocaleString('ko-KR'))+'</small></p>').join('')+'</div>'+button('이전 기업용 자료 받기','legacy-backup')+'</details>';
}
function intake(){return intakeUI.view();}
function purchases(){return purchaseUI.view();}
function dashboard(){return operationsUI.overview(date);}
function orders(){return operationsUI.orders(date);}
function menus(){return operationsUI.menus();}
function stock(){return operationsUI.inventory(date);}
const views={sales_files:()=>salesFileUI.view(),purchases,intake,dashboard,orders,menus,sales,expenses,stock,closing,documents,assistant,tutorial,settings,records:legacyDashboard,stock_records:legacyStock};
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
 const s=state.sales.find(s=>s.id===id)||{date,channel:'매장 카드',provider:'매장 단말기',gross:'',refunds:0,fees:0,due:dayAdd(date,2)};
 form(id?'적어둔 매출 고치기':'얼마 팔았나요?','sale-form','<input type="hidden" name="id" value="'+esc(id||'')+'"><p class="form-intro">하루 동안 판 금액을 결제 방법별로 적어주세요.</p><div class="form-grid">'+select('어떻게 받았나요?','channel',CHANNELS,s.channel)+field('매출 날짜','date','date',s.date,'required')+'</div>'+
 field('어디서 판 매출인가요?','provider','text',s.provider,'maxlength="100" placeholder="예: 매장 단말기, 배달 A" required')+
 field('취소하기 전 판 금액 (원)','gross','number',s.gross,'min="0" step="1" inputmode="numeric" placeholder="예: 150000" required')+
 '<details class="form-extra" '+((s.refunds||s.fees)?'open':'')+'><summary>취소한 돈·수수료·입금일도 적기</summary><div class="form-grid">'+field('손님에게 돌려준 돈 (원)','refunds','number',s.refunds,'min="0" step="1" inputmode="numeric" required')+field('수수료 등 빠질 돈 (원)','fees','number',s.fees,'min="0" step="1" inputmode="numeric" required')+'</div>'+field('통장에 들어올 예정일','due','date',s.due,'required')+'<p class="small-note">수수료와 예정일은 카드·배달 정산서에서 확인해 주세요. 입력하지 않은 수수료는 0원으로 계산돼요.</p></details><div id="sale-existing"></div><div class="form-summary" id="sale-preview" aria-live="polite">금액을 적으면 받을 돈을 계산해 드려요.</div>','매출 적어두기');
 salePreview();
}
function expenseForm(id){
 const e=state.expenses.find(e=>e.id===id)||{date,merchant:'',amount:'',category:'식자재',due:date,reference:'',note:''};
 form(id?'적어둔 비용 고치기':'어디에 얼마를 썼나요?','expense-form','<input type="hidden" name="id" value="'+esc(id||'')+'">'+
 field('어디에 썼나요?','merchant','text',e.merchant,'maxlength="100" placeholder="예: 동네 마트, 원두 가게" required')+
 field('얼마인가요? (원)','amount','number',e.amount,'min="1" step="1" inputmode="numeric" placeholder="예: 32000" required')+
 '<details class="form-extra" '+(id?'open':'')+'><summary><span id="expense-meta-text">'+esc(e.category)+' · '+short(e.date)+'</span> 비용 (종류·날짜 바꾸기)</summary><div class="form-grid">'+select('무엇을 위한 비용인가요?','category',CATEGORIES,e.category)+field('비용이 생긴 날짜','date','date',e.date,'required')+'</div></details>'+
 (!id?'<fieldset class="payment-choice"><legend>돈은 이미 냈나요?</legend><label><input type="radio" name="paidNow" value="later" checked><span>아직 안 냈어요<small>낼 돈으로 챙겨둘게요</small></span></label><label><input type="radio" name="paidNow" value="paid"><span>이미 냈어요<small>낸 돈도 함께 기록해요</small></span></label></fieldset><div id="paid-method" hidden>'+select('어떤 방법으로 냈나요?','method',['계좌·카드','현금'])+'</div>':'<p class="small-note">이미 낸 돈 '+money(paid(state,e.id))+'은 그대로 유지돼요. 추가로 냈다면 비용 화면에서 따로 기록해 주세요.</p>')+
 '<div id="payment-due">'+field('언제까지 내면 되나요?','due','date',e.due,'required')+'</div>'+
 '<details class="form-extra"><summary>메모·영수증번호 더 적기 (선택)</summary>'+field('영수증번호·가게 관리번호 (있으면)','reference','text',e.reference,'maxlength="100" placeholder="없으면 비워두세요"')+field('남겨둘 메모','note','textarea',e.note,'maxlength="1000"')+'</details><div id="similar-expense" class="similar-expense" hidden><label class="checkline"><input type="checkbox" name="confirmSeparate">같은 금액이지만 다른 구매가 맞아요</label></div><p class="small-note">영수증은 나중에 넣어도 괜찮아요.</p>','비용 적어두기');
}
function receiptForm(id){
 const s=state.sales.find(s=>s.id===id);if(!s)return;
 form('통장에 얼마 들어왔나요?','receipt-form','<input type="hidden" name="id" value="'+s.id+'"><div class="form-summary">'+esc(s.provider)+'<br>받을 돈 '+money(expected(s))+' · 지금까지 '+money(received(state,id))+'</div>'+
 field('들어온 금액 (원)','amount','number',Math.max(0,expected(s)-received(state,id)),'min="1" step="1" inputmode="numeric" required')+
 field('통장에 들어온 날','date','date',date,'required')+
 '<label class="checkline"><input type="checkbox" name="final" checked>이 매출의 돈은 이제 다 들어왔어요</label><p class="small-note">나누어 더 들어올 돈이 있다면 체크를 풀어주세요. 마지막 금액이 예상과 다르면 차이를 알려드려요.</p><details class="form-extra"><summary>통장 거래번호도 남기기 (선택)</summary>'+field('입금 구분번호','reference','text','','maxlength="100" placeholder="없으면 자동으로 기록번호를 붙여요"')+'</details>','들어온 돈 적어두기');
}
function paymentForm(id){
 const e=state.expenses.find(e=>e.id===id);if(!e)return;
 form('실제로 낸 돈을 적어요','payment-form','<input type="hidden" name="id" value="'+e.id+'"><div class="form-summary">'+esc(e.merchant)+' · 아직 낼 돈 '+money(e.amount-paid(state,id))+'</div>'+
 field('얼마를 냈나요? (원)','amount','number',e.amount-paid(state,id),'min="1" step="1" inputmode="numeric" required')+
 '<div class="form-grid">'+field('돈을 낸 날','date','date',date,'required')+select('어떻게 냈나요?','method',['계좌·카드','현금'])+'</div>'+
 '<details class="form-extra"><summary>거래번호도 남기기 (선택)</summary>'+field('지급 구분번호','reference','text','','maxlength="100" placeholder="없으면 자동으로 기록번호를 붙여요"')+'</details><p class="small-note">실제 돈을 낸 뒤에 적어주세요. 이 버튼으로 송금되지는 않아요.</p>','낸 돈 적어두기');
}
function stockForm(id){
 const i=state.stock.find(i=>i.id===id)||{name:'',quantity:0,min:0,unit:'개',expiry:''};
 form(id?'재료가 얼마나 남았나요?':'어떤 재료를 챙길까요?','stock-form','<input type="hidden" name="id" value="'+esc(id||'')+'">'+field('재료 이름','name','text',i.name,'maxlength="100" placeholder="예: 우유, 원두, 종이컵" required')+'<div class="form-grid">'+field('지금 남은 양','quantity','number',i.quantity,'min="0" step="0.001" required')+field('단위','unit','text',i.unit,'maxlength="15" placeholder="예: 팩, kg, 개" required')+'</div>'+field('얼마 이하로 남으면 챙길까요?','min','number',i.min,'min="0" step="0.001" required')+field('소비·유통기한 (선택)','expiry','date',i.expiry),'재료 적어두기');
}
function salePreview(){
 const f=$('#sale-form');if(!f)return;
 const amount=Number(f.elements.gross.value)-Number(f.elements.refunds.value)-Number(f.elements.fees.value);
 $('#sale-preview').textContent=Number.isFinite(amount)&&amount>=0?'이 매출에서 받을 돈 '+money(amount):'금액과 돌려준 돈·수수료를 확인해 주세요.';
 const clean=v=>v.trim().toLowerCase().replace(/\s+/g,' ');
 const existing=!f.elements.id.value&&state.sales.find(s=>s.date===f.elements.date.value&&s.channel===f.elements.channel.value&&clean(s.provider)===clean(f.elements.provider.value));
 if($('#sale-existing'))$('#sale-existing').innerHTML=existing?'<div class="existing-note"><p>이날 '+esc(existing.provider)+' 매출은 이미 적혀 있어요.</p>'+button('기존 매출 고치기','sale-edit:'+existing.id)+'</div>':'';
}
const db=new Promise((resolve,reject)=>{const request=indexedDB.open('clerk-shop-files-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('files',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('파일 저장소를 열지 못했습니다.'));});
db.catch(()=>{}); // attach a handler even before a user opens documents
async function fileDB(mode,fn){
 const database=await db;return new Promise((resolve,reject)=>{const tx=database.transaction('files',mode),req=fn(tx.objectStore('files'));let result;req.onsuccess=()=>result=req.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('파일 저장을 완료하지 못했습니다.'));tx.onabort=()=>reject(Error('파일 처리가 취소되었습니다.'));});
}
const MIME=['application/pdf','image/png','image/jpeg','image/webp','text/plain','text/csv','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
function uploadForm(id){
 const options='<option value="">나중에 고를게요</option>'+state.expenses.map(e=>'<option value="'+e.id+'" '+(e.id===id?'selected':'')+'>'+esc(e.merchant)+' · '+money(e.amount)+' · '+short(e.date)+'</option>').join('');
 form('영수증을 넣어둘까요?','upload-form','<div class="field"><label for="evidence-file">영수증 사진·파일 (10MB까지)</label><input id="evidence-file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.csv" required></div><div class="field"><label for="expense-link">어떤 비용의 영수증인가요?</label><select id="expense-link" name="expenseId">'+options+'</select></div><p class="muted">사진·파일을 보관하는 기능이에요. 내용은 직접 확인해 주세요.</p>','영수증 보관하기');
}
function download(name,data,type){
 const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
async function showDocument(id){
 const d=state.documents.find(x=>x.id===id);if(!d)return;
 if(d.sample){modal('연습용 영수증','<div class="sample-doc"><strong>신선유업 · 우유 구매</strong><p>금액 44,000원</p><p>실제 영수증·세금계산서가 아닌 체험용 미리보기입니다.</p></div>');return;}
 const f=await fileDB('readonly',store=>store.get(id));if(!f)throw Error('원본을 찾을 수 없습니다. 백업과 원본 보관 위치를 확인해 주세요.');
 download(d.name,f.blob,MIME.includes(d.mime)?d.mime:'application/octet-stream');
}
const toBase64=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('파일을 읽지 못했습니다.'));reader.readAsDataURL(blob);});
async function backup(){
 const files=[];let size=0;
 for(const d of state.documents.filter(d=>!d.sample)){const f=await fileDB('readonly',store=>store.get(d.id));if(!f)throw Error(d.name+' 원본이 없어 백업을 중단했습니다.');size+=f.blob.size;if(size>30*1024*1024)throw Error('원본 합계가 30MB를 넘습니다. 파일을 별도 보관해 주세요.');files.push({id:d.id,data:await toBase64(f.blob)});}
 download('우리가게경리_가게백업_'+today()+'.json',JSON.stringify({format:'clerk-shop-backup',version:1,exportedAt:new Date().toISOString(),state,files}),'application/json');
 toast('원본 포함 백업을 내려받았습니다. 파일이 저장됐는지 확인하세요.');
}
function restoreForm(){form('가게 백업 복원','restore-form','<p>이 브라우저의 가게 자료를 백업 내용으로 바꿉니다. 현재 자료를 먼저 백업해 주세요. 기존 파일은 지우지 않고 유지합니다.</p><div class="field"><label for="backup-file">가게 자료 사본 JSON (최대 45MB)</label><input id="backup-file" type="file" name="file" accept=".json" required></div><label class="checkline"><input type="checkbox" name="confirm" required> 현재 가게 자료가 교체되는 것을 확인했어요</label>','백업 검사·복원');}
async function restore(file){
 if(file.size>45*1024*1024)throw Error('백업 파일이 너무 큽니다.');
 const bundle=JSON.parse(await file.text());
 if(bundle.format!=='clerk-shop-backup'||bundle.version!==1||!Array.isArray(bundle.files))throw Error('가게 자료 사본이 아닙니다.');
 validateSalesFiles(validateOperations(validatePurchases(validateIntakeState(validateState(bundle.state)))));const candidate=structuredClone(bundle.state);const validClosings=new Set(Object.keys(candidate.closings).filter(d=>closingStatus(candidate,d)==='마감 기록 완료'));const blobs=[],ids=new Set();let bytes=0;
 for(const d of bundle.state.documents.filter(d=>!d.sample)){
  const f=bundle.files.find(x=>x.id===d.id);
  if(!f||ids.has(f.id)||typeof f.data!=='string'||f.data.length>14*1024*1024||!MIME.includes(d.mime))throw Error('백업 원본 파일을 확인해 주세요.');
  ids.add(f.id);const binary=atob(f.data);bytes+=binary.length;
  if(binary.length!==d.size||binary.length>10*1024*1024||bytes>30*1024*1024)throw Error('원본 크기가 올바르지 않습니다.');
  const newId=uid();candidate.documents.find(x=>x.id===d.id).id=newId;
  for(const row of candidate.purchases?.drafts||[])if(row.documentId===d.id)row.documentId=newId;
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
  const e=state.expenses.find(x=>x.id===id);if(!hasEvidence(state,id))throw Error('영수증을 먼저 넣어주세요.');
  return form('영수증 내용을 확인했나요?','check-form','<input type="hidden" name="id" value="'+id+'"><p>'+esc(e.merchant)+' · '+money(e.amount)+'</p><label class="checkline"><input type="checkbox" name="confirm" required> 영수증의 가게 이름·금액·사용 목적을 직접 확인했어요</label><p class="muted">이 기기에 확인한 내용을 남겨요. 공식 결재나 세무 확인을 대신하지는 않아요.</p>','확인 기록');
 }
 if(name==='receipt-remove'||name==='payment-remove')return form('입력한 기록 취소','remove-form','<input type="hidden" name="kind" value="'+name+'"><input type="hidden" name="id" value="'+id+'"><p>잘못 입력한 기록을 목록에서 제외합니다. 실제 입금·지급은 취소되지 않습니다. 취소 전에 백업을 보관해 주세요.</p><label class="checkline"><input type="checkbox" required> 기록 취소를 확인했어요</label>','기록 취소');
 if(name==='export-csv'){const rows=exportRows(state,month());return download('우리가게경리_검토자료_'+month()+'.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
 if(name==='backup')return backup();
 if(name==='restore')return restoreForm();
 if(name==='legacy-backup'){const data=localStorage.getItem('clerk-workspace-v1');if(!data)throw Error('이 브라우저에 이전 기업용 자료가 없습니다.');return download('우리가게경리_이전자료.json',data,'application/json');}
 if(name==='raw-backup')return download('우리가게경리_읽기실패_저장원본.json',localStorage.getItem(KEY)||'{}','application/json');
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
 const f=$('#sale-form'),defaults={'매장 카드':'매장 단말기','현금':'매장 현금','배달앱':'배달앱','계좌이체':'계좌이체'};
 if(e.target.name==='channel'&&Object.values(defaults).includes(f.elements.provider.value))f.elements.provider.value=defaults[f.elements.channel.value];
 if(f.elements.channel.value==='현금'){f.elements.fees.value=0;f.elements.due.value=f.elements.date.value;}
 else if(f.elements.due.value<f.elements.date.value)f.elements.due.value=f.elements.date.value;
 salePreview();
 }
 if(e.target.closest('#expense-form')){
 const f=$('#expense-form'),isPaid=f.elements.paidNow?.value==='paid';
 if($('#expense-meta-text'))$('#expense-meta-text').textContent=f.elements.category.value+' · '+short(f.elements.date.value);
 if($('#paid-method'))$('#paid-method').hidden=!isPaid;
 if($('#payment-due'))$('#payment-due').hidden=isPaid;
 if(isPaid||f.elements.due.value<f.elements.date.value)f.elements.due.value=f.elements.date.value;
 }
 if(e.target.closest('#closing-form'))cashPreview();
});
function cashPreview(){
 const f=$('#closing-form');if(!f)return;
 const opening=Number(f.elements.opening.value||0),deposit=Number(f.elements.deposit.value||0),book=cashBook(state,date,opening,deposit),counted=f.elements.counted.value;
 const difference=Number(counted)-book.expected;
 $('#cash-preview').innerHTML='<span>가게에 남아 있어야 할 현금</span><strong>'+money(book.expected)+'</strong><small>시작 현금 + 현금으로 판 돈 − 현금으로 낸 돈 − 따로 뺀 돈</small>'+(counted!==''?'<b class="'+(difference?'cash-different':'cash-matched')+'">'+(difference?'실제 센 돈과 '+money(Math.abs(difference))+' 차이가 나요':'실제 센 돈과 맞아요')+'</b>':'');
 if($('#closing-count'))$('#closing-count').textContent=[...f.querySelectorAll('.checklist input')].filter(i=>i.checked).length+'/3 확인';
}
document.addEventListener('input',e=>{if(e.target.closest('#closing-form'))cashPreview();if(e.target.closest('#sale-form'))salePreview();});
document.addEventListener('submit',async e=>{
 const f=e.target;e.preventDefault();const data=Object.fromEntries(new FormData(f));const submit=f.querySelector('button[type=submit],button:not([type])');if(submit)submit.disabled=true;
 try{
  if((loadError||stale)&&!['restore-form','assistant-form'].includes(f.getAttribute('id')))throw Error('기존 자료를 보호하기 위해 원본 저장값을 보관하고 백업을 복원해 주세요.');
  let message='';
  if(f.getAttribute('id')==='sale-form'){putSale(state,data,data.id||undefined);message='매출을 적어뒀어요';}
  else if(f.getAttribute('id')==='expense-form'){recordExpense(state,data,data.id||undefined);message='가게 비용을 적어뒀어요';}
  else if(f.getAttribute('id')==='receipt-form'){addReceipt(state,data.id,{...data,reference:data.reference.trim()||'입금기록-'+uid()});message='들어온 돈을 적어뒀어요';}
  else if(f.getAttribute('id')==='payment-form'){addPayment(state,data.id,{...data,reference:data.reference.trim()||'지급기록-'+uid()});message='낸 돈을 적어뒀어요';}
  else if(f.getAttribute('id')==='stock-form'){putStock(state,data,data.id||undefined);message='식자재 수량·기한 저장';}
  else if(f.getAttribute('id')==='waste-form'){recordWaste(state,data.id,data);message='식자재 폐기 수량 기록';}
  else if(f.getAttribute('id')==='task-form'){addTask(state,data);message='가게 할 일 등록';}
  else if(f.getAttribute('id')==='closing-form'){closeDay(state,date,data);message='오늘 기록을 마무리했어요';}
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
   if(data.expenseId&&!state.expenses.some(x=>x.id===data.expenseId))throw Error('연결할 비용을 찾지 못했어요.');
   const id=uid();await fileDB('readwrite',store=>store.put({id,blob:file}));
   state.documents.push({id,name:file.name.slice(0,200),date,expenseId:data.expenseId,size:file.size,mime:file.type,sample:false});
   if(data.expenseId)state.expenses.find(x=>x.id===data.expenseId).checked=false;
   message='증빙 원본 저장';
  }
  else if(f.getAttribute('id')==='restore-form'){if(!data.confirm)throw Error('자료 교체를 확인해 주세요.');await restore(data.file);closeModal();render();toast('백업을 복원했습니다. 기록과 원본 파일을 확인하세요.');return;}
  else return;
  log(message);closeModal();render();if(route==='closing')cashPreview();toast(message);
 }catch(err){if(err.code==='SIMILAR_EXPENSE'&&$('#similar-expense'))$('#similar-expense').hidden=false;const target=f.querySelector('#form-error');if(target)target.textContent=err.message;else toast(err.message);}finally{if(submit?.isConnected)submit.disabled=false;}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeModal();
 if(e.key==='Tab'&&$('#overlay .modal')){const items=[...$('#overlay').querySelectorAll('button,input,textarea,select,a')].filter(x=>!x.disabled&&x.type!=='hidden');const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
});
$('#overlay').addEventListener('click',e=>{if(e.target.classList.contains('backdrop'))closeModal();});
window.addEventListener('storage',e=>{if(e.key===KEY){stale=true;toast('다른 탭에서 자료가 바뀌었습니다. 덮어쓰지 않도록 새로고침해 주세요.');}});
function commitPurchase(next,text){
 if(loadError||stale)throw Error('자료가 바뀌었어요. 새로고침 후 다시 시도해 주세요.');
 if((next.savedAt??null)!==(state.savedAt??null))throw Error('처리 중 자료가 바뀌었어요. 새로고침 후 다시 시도해 주세요.');
 validateSalesFiles(validateOperations(validatePurchases(validateIntakeState(validateState(next)))));
 next.audit.unshift({id:uid(),text,at:new Date().toISOString()});next.audit=next.audit.slice(0,1000);next.savedAt=new Date().toISOString();
 localStorage.setItem(KEY,JSON.stringify(next));state=next;saveError=false;
}
const operationsUI=installOperationsUI({esc,getState:()=>activeOperationsState(state),getDate:()=>date,commit:(next,text)=>commitPurchase(mergeOperationsState(state,next),text),modal,closeModal,render,toast,isWritable:()=>!loadError&&!stale});
const salesFileUI=installSalesFileUI({esc,getState:()=>state,getDate:()=>date,commit:commitPurchase,modal,closeModal,render,toast,isWritable:()=>!loadError&&!stale});
const purchaseUI=installPurchaseUI({esc,getState:()=>state,commit:commitPurchase,modal,closeModal,render,toast,fileDB,isWritable:()=>!loadError&&!stale});
const intakeUI=installIntakeUI({esc,getState:()=>state,modal,closeModal,render,log,toast,download,isWritable:()=>!loadError&&!stale});
const mobileUI=installMobileUI({modal,toast});
render();
if(route==='closing')cashPreview();

document.addEventListener('click',e=>{const button=e.target.closest('[data-ops-view]');if(!button)return;try{const next=structuredClone(state);next.operationsView=button.dataset.opsView;if(next.operationsView==='files'&&!next.fileOperations){go('sales_files');return;}commitPurchase(next,'운영 장부 보기 변경');render();}catch(error){toast(error.message);}});
