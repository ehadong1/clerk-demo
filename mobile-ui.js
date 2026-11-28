export function installMobileUI(ctx){
 let prompt=null,registration=null,waiting=false,offlineReady=false;
 const {modal,toast}=ctx;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;});
 window.addEventListener('appinstalled',()=>{prompt=null;toast('홈 화면에 추가했어요. 이 기기의 자료로 열려요.');});
 function help(){
  const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  modal('휴대폰에서도 바로 열어요','<div class="mobile-help"><p>휴대폰에서 같은 시연 주소를 열어 홈 화면에 추가할 수 있어요.</p>'+
   (standalone?'<div class="notice">지금 홈 화면 웹앱으로 열려 있어요.</div>':prompt?'<button class="button primary" data-mobile="install">이 기기의 홈 화면에 추가</button>':'')+
   '<p class="small-note">오프라인 화면 저장: '+(offlineReady?'이 브라우저에서 준비됐어요':'브라우저가 준비 중이거나 지원하지 않아요')+'</p><h3>아이폰</h3><p>Safari에서 열기 → 공유 → 홈 화면에 추가 → 웹 앱으로 열기(표시되는 경우) → 추가</p><h3>안드로이드</h3><p>Chrome에서 열기 → 메뉴 → 앱 설치 또는 홈 화면에 추가</p>'+
   '<div class="notice">홈 화면에 추가해도 노트북 자료가 자동으로 옮겨지지는 않아요. 현재 자료는 기기·브라우저별로 저장돼요. PC와 휴대폰을 함께 쓰는 기능에는 가게 로그인·공유 서버가 필요해요.</div>'+
   '<p class="small-note">앱을 닫아 둔 동안의 자동 수집·알림은 아직 없어요. 오프라인에서는 저장해 둔 화면과 기기 자료만 볼 수 있어요. 정산의 최신 상태를 뜻하지 않아요.</p>'+
   (waiting?'<button class="button" data-mobile="update">새 버전으로 다시 열기</button>':'')+'</div>');
 }
 document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-mobile]');if(!el)return;
  try{
   if(el.dataset.mobile==='help')help();
   if(el.dataset.mobile==='install'){if(!prompt)return help();const saved=prompt;prompt=null;await saved.prompt();await saved.userChoice;}
   if(el.dataset.mobile==='update'&&registration?.waiting){let reload=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reload){reload=true;location.reload();}},{once:true});registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});}
  }catch{toast('브라우저 메뉴의 홈 화면 추가를 이용해 주세요.');}
 });
 if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./service-worker.js',{scope:'./',updateViaCache:'none'}).then(r=>{
   registration=r;waiting=!!r.waiting;navigator.serviceWorker.ready.then(()=>{offlineReady=true;});
   r.addEventListener('updatefound',()=>{r.installing?.addEventListener('statechange',()=>{if(r.waiting&&navigator.serviceWorker.controller){waiting=true;toast('새 버전이 준비됐어요. 설정의 휴대폰 사용 안내에서 다시 열 수 있어요.');}});});
  }).catch(()=>{ /* The online app remains usable when this browser disallows service workers. */ });
 }
 window.addEventListener('offline',()=>toast('인터넷 연결이 없어요. 이 기기에 저장한 자료를 보고 있어요.'));
 return {help};
}
