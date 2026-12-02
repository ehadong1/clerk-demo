import {uid,amount,dateOK} from './shop-domain.js?v=0.9.0';
import {parseCSV} from './shop-intake.js?v=0.9.0';
import {startOperations,stageOrders,previewOrders,fulfillOrders,validateOperations,updateMenu} from './operations-domain.js?v=0.9.0';

export const FILE_FIELDS={date:'판매 날짜',orderId:'주문·영수증 번호',lineId:'품목 줄 번호 (선택)',name:'메뉴 이름',option:'옵션·규격 (선택)',quantity:'판매 수량',lineGross:'품목 매출 · 할인 전',discount:'점주 부담 할인',fees:'수수료·배달 등 공제 합계',payment:'결제 방법',service:'식사·포장·배달',status:'주문 상태',channel:'판매 경로 (POS 확인용)'};
const SYNONYMS={date:['판매일','판매일시','주문일','주문일시','거래일','거래일자','매출일'],orderId:['주문번호','영수증번호','거래번호','주문id'],lineId:['품목번호','순번','상품순번'],name:['메뉴명','상품명','품목명','메뉴'],option:['옵션','선택옵션','규격','옵션명'],quantity:['수량','판매수량','주문수량'],lineGross:['품목매출','할인전품목금액','상품금액','품목금액'],discount:['점주할인','점주부담할인','할인액','할인금액'],fees:['공제합계','수수료공제','공제액','수수료배달비'],payment:['결제수단','결제방법','결제구분'],service:['이용방식','주문유형','판매방식'],status:['주문상태','상태','처리상태'],channel:['판매채널','채널','주문경로']};
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
const txt=(v,label,max=100)=>{const s=String(v??'').trim();if(!s||s.length>max)throw Error(label+'을 확인해 주세요.');return s;};
const num=(v,label,zero=true)=>{try{return amount(String(v??'').replace(/[₩원,\s]/g,''),zero);}catch{throw Error(label+'은 원 단위의 정수로 확인해 주세요.');}};
const integer=v=>{const n=Number(String(v??'').replace(/,/g,''));if(!Number.isSafeInteger(n)||n<1||n>1000)throw Error('수량은 1~1,000 사이 정수여야 해요. 일 합계·반품 수량은 가져올 수 없어요.');return n;};
const key=(channel,source,name,option)=>JSON.stringify([channel,norm(source),norm(name),norm(option)]);
export function activeOperationsState(state){return state.operationsView==='files'?{...state,operations:state.fileOperations}:state;}
export function mergeOperationsState(previous,next){if(previous.operationsView!=='files')return next;const result={...next,fileOperations:next.operations};if(previous.operations)result.operations=previous.operations;else delete result.operations;return result;}
export function createFileOperations(state,day){
 if(state.fileOperations)throw Error('파일 장부가 이미 있어요. 기존 자료를 이어서 사용하세요.');
 const temp={};startOperations(temp,day);const o=temp.operations;o.mode='files';
 for(const i of o.ingredients){i.onHand=0;i.baseline=0;i.countedOn=day;}
 for(const m of o.menus)m.costConfirmed=false;
 state.fileOperations=o;state.operationsView='files';state.salesImport={version:1,profiles:[],aliases:[],batches:[]};return o;
}
export function initialStock(state,values,confirmRecipes=false){
 const o=state.fileOperations;if(!o||o.orders.length||o.movements.length)throw Error('시작 수량은 첫 주문 전에만 설정할 수 있어요. 이후에는 재료 화면에서 실사해 주세요.');
 const next=structuredClone(o);for(const i of next.ingredients){const n=Number(values[i.id]);if(!Number.isSafeInteger(n)||n<0||n>1000000000)throw Error(i.name+' 시작 수량을 기본 단위 정수로 확인해 주세요.');i.baseline=n;i.onHand=n;}
 for(const m of next.menus)m.costConfirmed=!!confirmRecipes;
 state.fileOperations=next;
}
export function parseSalesText(text){const table=parseCSV(text);if(table.headers.length>60||table.rows.length>1000)throw Error('한 파일은 1,000행·60열까지 읽어요. 나눠서 가져와 주세요.');return table;}
export function suggestedColumns(headers){return Object.fromEntries(Object.keys(FILE_FIELDS).map(field=>[field,headers.find(h=>(SYNONYMS[field]||[]).includes(norm(h)))||'']));}
export function findProfile(state,channel,source,headers){return state.salesImport?.profiles.find(p=>p.channel===channel&&norm(p.source)===norm(source)&&JSON.stringify(p.headers)===JSON.stringify(headers));}
export function menuConnections(state,table,config){
 const o=state.fileOperations,seen=new Set(),rows=[];if(!o)throw Error('파일 장부를 먼저 준비해 주세요.');
 for(const row of table.rows){if(config.columns.status&&cancelled.has(norm(row[config.columns.status])))continue;const name=txt(row[config.columns.name],'메뉴 이름'),option=String(row[config.columns.option]||'').trim(),id=key(config.channel,config.source,name,option);if(seen.has(id))continue;seen.add(id);
 const saved=state.salesImport.aliases.find(a=>a.key===id);const simplified=norm(name).replace(/카페라떼/g,'카페라테').replace(/\b(ice|hot)\b/g,'').replace(/아이스|따뜻한|\[|\]|\(|\)/g,'');
 const suggestion=o.menus.find(m=>norm(m.name)===norm(name))||o.menus.find(m=>simplified.includes(norm(m.name))||norm(m.name).includes(simplified));
 rows.push({key:id,name,option,menuId:saved?.menuId||'',suggestion:suggestion?.id||'',remembered:!!saved});}
 return rows;
}
function saleDate(raw){const s=String(raw??'').trim().replace(/[./]/g,'-');const m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/);const d=m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):'';if(!dateOK(d))throw Error('판매 날짜를 확인해 주세요. YYYY-MM-DD 형식으로 변환할 수 있어야 해요.');return d;}
const payment=(v,c)=>{if(['baemin','coupang'].includes(c)){if(!['platform','앱결제','온라인결제','배달앱결제','바로결제'].includes(norm(v)))throw Error('배달앱의 만나서 결제·현금 등은 별도 확인이 필요해요. 앱 결제 주문만 가져와 주세요.');return 'platform';}const s=norm(v);if(['카드','신용카드','체크카드','card'].includes(s))return 'card';if(['현금','cash'].includes(s))return 'cash';if(c==='other'&&['기타','other','계좌이체'].includes(s))return 'other';throw Error('매장 결제 방법은 카드/현금을 구분해 주세요.');};
const service=(v,c)=>{if(['baemin','coupang'].includes(c)){if(['포장','매장포장','takeout','포장주문'].includes(norm(v)))return 'takeout';if(['배달','배달주문','delivery'].includes(norm(v)))return 'delivery';throw Error('배달앱의 배달/포장 방식을 확인해 주세요.');}const s=norm(v);if(['매장','매장식사','홀','dinein','식사'].includes(s))return 'dinein';if(['포장','매장포장','takeout'].includes(s))return 'takeout';if(c==='other'&&['배달','delivery'].includes(s))return 'delivery';throw Error('매장 식사/포장을 구분해 주세요.');};
const completed=new Set(['완료','판매','정상','결제완료','판매완료','배달완료','completed','paid']);
const cancelled=new Set(['취소','취소완료','환불','환불완료','cancelled','canceled','refunded']);
function configCheck(table,c){
 if(!['store','baemin','coupang','other'].includes(c.channel))throw Error('판매 경로를 골라주세요.');txt(c.source,'파일 출처 이름',60);
 for(const f of ['date','orderId','name','quantity','lineGross'])if(!c.columns?.[f]||!table.headers.includes(c.columns[f]))throw Error(FILE_FIELDS[f]+' 열을 연결해 주세요. 주문·메뉴·수량이 없는 합계 파일은 재고에 연결할 수 없어요.');
 const selected=Object.values(c.columns).filter(Boolean);if(new Set(selected).size!==selected.length||selected.some(h=>!table.headers.includes(h)))throw Error('같은 열을 두 항목에 연결하지 말고 제목을 확인해 주세요.');
 if(!c.wholeOrders)throw Error('각 주문의 전체 품목이 담긴 파일인지 확인해 주세요. 주문 일부만 나누어 반영하지 않아요.');
 if(!c.grossConfirmed)throw Error('품목 매출이 점주 할인 전 금액인지 확인해 주세요.');
 if(c.channel==='store'&&!c.storeOnly)throw Error('POS는 배달 매출을 제외한 매장 판매 파일만 넣어주세요.');
 if(!c.columns.status&&!c.completedOnly)throw Error('상태 열이 없으면 완료 판매만 담긴 파일임을 확인해 주세요.');
 if(!c.columns.discount&&!c.noDiscount)throw Error('할인 열이 없으면 점주 부담 할인이 없음을 확인해 주세요.');
 if(!['order','line'].includes(c.amountScope))throw Error('할인·공제 금액이 주문당 반복인지 품목별인지 확인해 주세요.');
 if((c.channel==='store'&&!c.columns.payment&&!c.defaultPayment)||(!c.columns.service&&!c.defaultService))throw Error('결제 방법과 이용 방식을 열 또는 기본값으로 확인해 주세요.');
}
export function prepareSalesImport(state,table,config,mappings,{filename='붙여넣기',hash=''}={}){
 configCheck(table,config);const next=structuredClone(state),o=next.fileOperations; if(!o)throw Error('파일 장부를 먼저 시작해 주세요.');
 const connections=menuConnections(next,table,config),choices=new Map(mappings.map(m=>[m.key,m.menuId])),pendingAliases=[],newMenuByName=new Map();
 for(const c of connections){let menuId=choices.get(c.key)||c.menuId;if(menuId==='__new__'){
  const label=c.name+(c.option?' · '+c.option:'');if(newMenuByName.has(label))menuId=newMenuByName.get(label);else {const existing=o.menus.find(m=>m.name===label);if(existing)menuId=existing.id;else {const temp={operations:o};menuId=updateMenu(temp,undefined,{name:label,prices:{store:0,baemin:0,coupang:0,other:0},recipe:[],packaging:{takeout:[],delivery:[]},trackInventory:false,costConfirmed:false}).id;next.fileOperations=temp.operations;}newMenuByName.set(label,menuId);}
 }
 if(!next.fileOperations.menus.some(m=>m.id===menuId))throw Error(c.name+'의 연결 메뉴를 선택해 주세요.');pendingAliases.push({...c,menuId});}
 const groups=new Map();let skipped=0;const cols=config.columns;
 if(cols.status){const statuses=new Map();for(const row of table.rows){const id=String(row[cols.orderId]),kind=cancelled.has(norm(row[cols.status]))?'cancel':'other';if(statuses.has(id)&&statuses.get(id)!==kind)throw Error('같은 주문의 판매·취소 상태가 섞여 있어요. 최종 상태를 확인한 파일로 나눠주세요.');statuses.set(id,kind);}}
 for(let index=0;index<table.rows.length;index++){
  const row=table.rows[index],at=index+2;try{
   if(config.channel==='store'&&cols.channel&&!['매장','pos','홀','포장','store'].includes(norm(row[cols.channel])))throw Error('배달/알 수 없는 판매 경로가 섞여 있어요. POS에서 매장 판매만 추출해 주세요.');
   const status=cols.status?norm(row[cols.status]):'completed';const ext=txt(row[cols.orderId],'원본 주문번호');
   if(cancelled.has(status)){if(o.orders.some(r=>r.channel===config.channel&&r.externalId===ext&&r.status==='fulfilled'))throw Error('이미 반영한 주문의 취소가 있어요. 주문 화면에서 제조 여부·공제 환급을 확인해 취소한 뒤 가져오세요.');skipped++;continue;}
   if(!completed.has(status))throw Error('완료/전액 취소 이외 상태예요. 부분 취소·진행 중 주문은 별도 확인해 주세요.');
   const day=saleDate(row[cols.date]),name=txt(row[cols.name],'메뉴 이름'),option=String(row[cols.option]||'').trim(),alias=pendingAliases.find(a=>a.key===key(config.channel,config.source,name,option));
   const q=integer(row[cols.quantity]),gross=num(row[cols.lineGross],'품목 매출'),d=cols.discount?num(row[cols.discount],'할인'):0,fee=cols.fees?num(row[cols.fees],'공제'):0,pay=payment(cols.payment?row[cols.payment]:config.defaultPayment||(['baemin','coupang'].includes(config.channel)?'platform':'기타'),config.channel),use=service(cols.service?row[cols.service]:config.defaultService||(['baemin','coupang'].includes(config.channel)?'배달':'포장'),config.channel);
   const id=JSON.stringify([config.channel,ext]);let g=groups.get(id);if(!g){g={date:day,channel:config.channel,externalId:ext,payment:pay,service:use,items:[],discount:0,fees:{other:0},feesKnown:!!cols.fees,lineKeys:new Set(),lastDiscount:d,lastFee:fee};groups.set(id,g);}
   if(g.date!==day||g.payment!==pay||g.service!==use)throw Error('같은 주문번호의 날짜·결제·이용 방식이 달라요.');
   if(config.amountScope==='order'&&(g.lastDiscount!==d||g.lastFee!==fee))throw Error('같은 주문에 반복된 할인·공제 금액이 달라요. 품목별 금액이면 합산 방식을 바꿔주세요.');
   const lineKey=cols.lineId?txt(row[cols.lineId],'품목 줄 번호'):JSON.stringify([name,option,q,gross]);if(g.lineKeys.has(lineKey))throw Error('같은 주문에 중복 품목 줄이 있어요. 실제 별도 품목이면 줄 번호를 구분해 주세요.');g.lineKeys.add(lineKey);
   g.items.push({menuId:alias.menuId,quantity:q,unitPrice:0,lineTotal:gross,sourceName:name+(option?' · '+option:'')});
   g.discount=config.amountScope==='line'?g.discount+d:d;g.fees.other=config.amountScope==='line'?g.fees.other+fee:fee;
  }catch(e){throw Error(at+'행: '+e.message);}
 }
 const orders=[...groups.values()].map(({lineKeys,lastDiscount,lastFee,...g})=>({...g,items:g.items.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))}));
 if(!orders.length)throw Error('반영할 완료 판매가 없어요. 취소·진행 상태와 파일을 확인해 주세요.');
 const wrapped={operations:next.fileOperations},before=new Set(wrapped.operations.orders.map(r=>r.id));const result=stageOrders(wrapped,orders);next.fileOperations=wrapped.operations;
 const ids=wrapped.operations.orders.filter(r=>!before.has(r.id)).map(r=>r.id),preview=ids.length?previewOrders(wrapped,ids):{chosen:[],shortages:[]};
 const profile={id:uid(),channel:config.channel,source:config.source.trim(),headers:table.headers,config:structuredClone(config)};
 next.salesImport.profiles=next.salesImport.profiles.filter(p=>!(p.channel===profile.channel&&norm(p.source)===norm(profile.source)&&JSON.stringify(p.headers)===JSON.stringify(profile.headers)));next.salesImport.profiles.push(profile);
 for(const a of pendingAliases){const existing=next.salesImport.aliases.find(x=>x.key===a.key);if(existing)existing.menuId=a.menuId;else next.salesImport.aliases.push({key:a.key,channel:config.channel,source:config.source.trim(),name:a.name,option:a.option,menuId:a.menuId});}
 next.salesImport.batches.unshift({id:uid(),filename:txt(filename,'파일 이름',200),hash,source:profile.source,channel:profile.channel,at:new Date().toISOString(),added:result.added,duplicates:result.duplicates,skipped,orderIds:ids});next.salesImport.batches=next.salesImport.batches.slice(0,100);next.operationsView='files';
 return {next,ids,preview,...result,skipped,remembered:connections.filter(c=>c.remembered).length,newConnections:connections.filter(c=>!c.remembered).length,netSales:preview.chosen.reduce((n,r)=>n+r.snapshot.netSales,0),incomplete:preview.chosen.filter(r=>!r.snapshot.costComplete).length};
}
export function finishSalesImport(prepared,{confirmShortage=false}={}){const next=structuredClone(prepared.next);if(prepared.ids.length){const s={operations:next.fileOperations};fulfillOrders(s,prepared.ids,{confirmShortage});next.fileOperations=s.operations;}validateSalesFiles(next);return next;}
export function validateSalesFiles(state){
 if(state.operationsView!==undefined&&!['practice','files'].includes(state.operationsView))throw Error('운영 화면 구분 오류');
 if(!state.fileOperations){if(state.operationsView==='files'||state.salesImport)throw Error('파일 장부 연결 오류');return state;}
 if(state.fileOperations.mode!=='files')throw Error('파일 장부 형식 오류');validateOperations({operations:state.fileOperations});
 const s=state.salesImport;if(s?.version!==1||!Array.isArray(s.profiles)||s.profiles.length>100||!Array.isArray(s.aliases)||s.aliases.length>5000||!Array.isArray(s.batches)||s.batches.length>100)throw Error('파일 연결 기록 오류');
 const aliasKeys=new Set();for(const a of s.aliases){if(a.key!==key(a.channel,a.source,a.name,a.option)||aliasKeys.has(a.key)||!state.fileOperations.menus.some(m=>m.id===a.menuId))throw Error('메뉴 연결 기록 오류');aliasKeys.add(a.key);}
 for(const p of s.profiles){if(!p.config||p.channel!==p.config.channel||p.source!==p.config.source||!Array.isArray(p.headers)||p.headers.length>60)throw Error('파일 열 연결 오류');configCheck({headers:p.headers},p.config);}
 for(const b of s.batches){txt(b.filename,'파일 이름',200);if(!Array.isArray(b.orderIds)||b.orderIds.some(id=>!state.fileOperations.orders.some(r=>r.id===id))||!Number.isSafeInteger(b.added)||b.added!==b.orderIds.length||!Number.isSafeInteger(b.duplicates)||b.duplicates<0)throw Error('파일 반영 이력 오류');}
 return state;
}
