import {money,today,expected,received,paid,csvCell} from './shop-domain.js?v=0.6.0-r2';
import {ensureIntake,stageCSV,problem,reviewStatus,suggestions,applyIntake,excludeIntake,sampleCSV} from './shop-intake.js?v=0.6.0-r2';
export function installIntakeUI(ctx){
 const {esc,getState,modal,closeModal,render,log,toast,isWritable,download}=ctx;
 let sample=false;
 const state=()=>getState();
 const names={pos:'POS 일 매출',delivery:'배달 일 매출',bank:'통장 입출금'};
 function view(){
  const data=ensureIntake(state()),pending=data.records.filter(r=>['pending','conflict'].includes(r.status));
  return '<div class="page-head"><div><p class="eyebrow">한 번에 가져오고, 필요한 것만 확인해요</p><h1>내역 가져오기</h1><p>현재는 공통 양식의 파일·붙여넣기를 지원해요. 실제 업체 API는 연결 전이에요.</p></div></div>'+
  '<section class="panel"><h2>자동 연결 준비 상태</h2><div class="connection-grid">'+['POS','배달앱','은행'].map(x=>'<div><strong>'+x+'</strong><span class="pill">미연결</span><small>업체 선정·공식 이용 권한·서버 필요</small></div>').join('')+'</div><p class="small-note">화면의 연결 상태는 실제 API 상태예요. 예시나 CSV를 가져와도 연결 완료로 바뀌지 않아요.</p></section>'+
  '<section class="panel"><h2>여러 내역을 한 번에 넣어보세요</h2><p class="small-note">공통 양식으로 준비한 UTF-8 CSV·탭 구분 내용을 사용해요. 특정 POS·은행의 원본 엑셀을 바로 읽는 기능은 업체 선정 후 추가해요. 가상 자료로 먼저 연습해 보세요.</p>'+
  '<form id="intake-stage-form"><div class="form-grid"><div class="field"><label for="intake-kind">어떤 내역인가요?</label><select name="kind" id="intake-kind">'+Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></div><div class="field"><label for="intake-source">구분할 이름</label><input id="intake-source" name="source" value="연습용 자료" maxlength="80" required placeholder="예: 매장 POS, 가게 통장"></div></div>'+
  '<div class="field" id="coverage-field"><label for="intake-coverage">POS 합계에 배달 매출이 들어 있나요?</label><select id="intake-coverage" name="coverage"><option value="">먼저 확인해 주세요</option><option value="store-only">배달을 뺀 매장 매출이에요</option><option value="includes-delivery">배달 매출도 포함돼 있어요</option></select></div>'+
  '<div class="actions"><button type="button" class="button" data-intake="sample">가상 내역 채우기</button><button type="button" class="button" data-intake="template">양식 파일 받기</button></div>'+
  '<div class="field intake-file"><label for="intake-file">공통 양식 CSV 선택 (2MB까지·선택)</label><input type="file" id="intake-file" accept=".csv,.tsv,.txt"></div>'+
  '<div class="field"><label for="intake-text">또는 표 내용을 붙여넣기</label><textarea id="intake-text" name="text" rows="6" maxlength="2097152" placeholder="제목 줄과 내역을 함께 붙여넣으세요" required></textarea></div><p id="intake-message" role="status" aria-live="polite"></p>'+
  '<button class="button primary" type="submit">검사하고 확인 대기로 가져오기</button><p class="small-note">이 단계에서는 매출·입금 합계에 더하지 않아요. 중복을 검사하고 아래에서 건별로 확인해 반영해요. 매출은 주문별 자료가 아닌 정산처별 일 합계 양식이에요.</p></form></section>'+
  '<section class="panel"><div class="panel-head"><h2>사장님 확인을 기다려요</h2><span class="count-label">'+pending.length+'건</span></div>'+
  (pending.length?pending.slice().reverse().map(card).join(''):'<div class="empty">아직 확인할 내역이 없어요. 위에서 가상 내역으로 연습해 보세요.</div>')+'</section>'+
  '<details class="history-panel"><summary>가져온 이력·처리한 기록 보기</summary><div class="intake-history">'+data.batches.slice(0,10).map(b=>'<p>'+esc(names[b.kind])+' · '+esc(b.source)+'<small>'+esc(new Date(b.createdAt).toLocaleString('ko-KR'))+' · 새 내역 '+b.count+'건 · 중복 건너뜀 '+b.duplicate+'건 · 변경 확인 '+b.conflicts+'건</small></p>').join('')+'</div>'+data.records.filter(r=>['applied','excluded'].includes(r.status)).slice(-20).reverse().map(card).join('')+'</details>'+
  '<p class="small-note">실제 자동 수집·노트북↔휴대폰 동기화·알림에는 가게별 로그인과 서버 저장이 먼저 필요해요. 통장 내역을 반영해도 실제 이체가 실행되지는 않아요.</p>';
 }
 function card(r){
  const n=r.normalized,issue=problem(state(),r),status=reviewStatus(state(),r);
  return '<article class="intake-card"><div class="record-head"><div><h3>'+esc(r.kind==='bank'?n.memo:n.provider)+'</h3><small>'+esc(n.date)+' · '+esc(names[r.kind])+' · '+esc(r.source)+(r.origin==='sample'?' · 가상 예시':' · 파일/붙여넣기')+'</small></div><span class="pill '+(issue?'warn':'')+'">'+esc(status)+'</span></div><p>'+ (r.kind==='bank'?(n.income?'들어온 돈 '+money(n.income):'나간 돈 '+money(n.outgoing)):'취소 전 '+money(n.gross)+' · 취소 '+money(n.refunds)+' · 공제 '+money(n.fees))+'</p>'+
  (issue?'<p class="intake-warning">'+esc(issue)+'</p>':'')+'<div class="actions">'+(r.status==='pending'?'<button class="button primary" data-intake="review:'+r.id+'">'+(r.kind==='bank'?'어떤 돈인지 확인하기':'매출 반영 전 확인')+'</button>':'')+(['pending','conflict'].includes(r.status)?'<button class="button" data-intake="exclude:'+r.id+'">이번 기록에서 제외</button>':'')+'</div></article>';
 }
 function find(id){return ensureIntake(state()).records.find(r=>r.id===id);}
 function review(id){
  const r=find(id);if(!r)return;const n=r.normalized,issue=problem(state(),r);
  const proposals=suggestions(state(),r);
  let options='';
  if(r.kind==='bank'){
   const targets=n.income?state().sales.filter(s=>s.channel!=='현금'&&s.date<=n.date):state().expenses.filter(e=>e.date<=n.date&&e.amount>paid(state(),e.id));
   options='<div class="field"><label for="intake-target">어떤 '+(n.income?'매출에서 들어온 돈':'비용을 낸 돈')+'인가요?</label><select id="intake-target" name="targetId" required><option value="">직접 확인해 골라주세요</option>'+targets.map(x=>'<option value="'+x.id+'">'+esc(x.provider||x.merchant)+' · '+esc(x.date)+' · 남은 '+money(n.income?expected(x)-received(state(),x.id):x.amount-paid(state(),x.id))+(proposals.some(p=>p.id===x.id)?' (금액 일치 후보)':'')+'</option>').join('')+'</select></div><p class="small-note">금액이 같다는 것만으로 같은 거래는 아니에요. 대출·사장님 이체·보증금 등은 매출로 더하지 말고 제외하거나 별도 확인해 주세요.</p>'+(n.income?'<label class="checkline"><input type="checkbox" name="final">이 매출의 마지막 입금으로 확인했어요</label>':'');
  }
  modal('원본과 비교하고 반영해요','<form id="intake-apply-form"><input type="hidden" name="reviewId" value="'+r.id+'"><div class="form-summary">'+esc(r.source)+' · '+esc(n.date)+'<br>'+esc(n.memo||n.provider)+'<br>'+money(r.kind==='bank'?(n.income||n.outgoing):n.gross-n.refunds-n.fees)+'</div>'+options+
   (issue?'<p class="intake-warning">'+esc(issue)+'</p>':'')+'<label class="checkline"><input type="checkbox" required name="confirm">원본과 포함 범위를 확인했고 장부에 반영할게요</label><p id="intake-error" role="alert"></p><button class="button primary" type="submit" '+(issue?'disabled':'')+'>확인한 내역 반영</button></form>');
 }
 document.addEventListener('change',async e=>{
  if(e.target.id==='intake-kind'){sample=false;document.querySelector('#intake-text').value='';document.querySelector('#coverage-field').hidden=e.target.value!=='pos';document.querySelector('#intake-message').textContent='자료 종류가 바뀌어 이전 입력을 비웠어요.';}
  if(e.target.id==='intake-file'){
   try{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024)throw Error('2MB 이하 파일을 골라주세요.');const content=await file.text();const target=document.querySelector('#intake-text');if(target){target.value=content;sample=false;}}catch(error){toast(error.message);}
  }
 });
 document.addEventListener('input',e=>{if(e.target.id==='intake-text')sample=false;});
 document.addEventListener('click',e=>{
  const control=e.target.closest('[data-intake]');if(!control)return;
  const [action,id]=control.dataset.intake.split(':');
  try{
   if(action==='sample'){const kind=document.querySelector('#intake-kind').value;document.querySelector('#intake-text').value=sampleCSV(kind,today());document.querySelector('#intake-source').value='연습용 '+names[kind];if(kind==='pos')document.querySelector('#intake-coverage').value='store-only';sample=true;document.querySelector('#intake-message').textContent='가상 예시예요. 실제 업체에서 받은 내역이 아니에요.';}
   if(action==='template'){const kind=document.querySelector('#intake-kind').value;download('공통양식_'+kind+'.csv',sampleCSV(kind,today()),'text/csv;charset=utf-8');}
   if(action==='review')review(id);
   if(action==='exclude')modal('왜 제외하나요?','<form id="intake-exclude-form"><input type="hidden" name="reviewId" value="'+id+'"><div class="field"><label for="intake-reason">제외 이유</label><select id="intake-reason" name="reason"><option>매출·비용으로 처리할 돈이 아니에요</option><option>이미 다른 기록에 포함됐어요</option><option>원본을 고친 뒤 다시 확인할게요</option></select></div><p id="intake-error" role="alert"></p><button class="button primary">이유 남기고 제외</button></form>');
  }catch(error){toast(error.message);}
 });
 document.addEventListener('submit',e=>{
  const form=e.target,formId=form.getAttribute('id');if(!['intake-stage-form','intake-apply-form','intake-exclude-form'].includes(formId))return;e.preventDefault();
  const button=form.querySelector('button[type="submit"],button:not([type])');if(button)button.disabled=true;
  try{
   if(!isWritable())throw Error('기존 자료 보호를 위해 새로고침하거나 자료를 복원해 주세요.');
   const data=Object.fromEntries(new FormData(form));let message;
   if(formId==='intake-stage-form'){const result=stageCSV(state(),{...data,origin:sample?'sample':'file'});message='확인 대기 '+result.count+'건 · 중복 '+result.duplicate+'건 건너뜀';}
   if(formId==='intake-apply-form'){if(!data.confirm)throw Error('원본 확인란을 선택해 주세요.');applyIntake(state(),data.reviewId,data);message='확인한 내역을 장부에 반영했어요';}
   if(formId==='intake-exclude-form'){excludeIntake(state(),data.reviewId,data.reason);message='제외 이유를 남겼어요';}
   log(message);sample=false;closeModal();render();toast(message);
  }catch(error){const target=form.querySelector('#intake-message,#intake-error');if(target)target.textContent=error.message;else toast(error.message);}finally{if(button?.isConnected)button.disabled=false;}
 });
 return {view};
}
