import {uid,today,dateOK,amount} from './shop-domain.js?v=0.9.0';
export const OP_CHANNELS={store:'매장',baemin:'배민',coupang:'쿠팡이츠',other:'기타 판매'};
export const SERVICES={dinein:'매장 식사',takeout:'매장 포장',delivery:'배달'};
const idOK=x=>typeof x==='string'&&/^[\w-]{1,100}$/.test(x);
const text=(v,label,max=100)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error(label+'을 확인해 주세요.');return v.trim();};
const qty=(v,zero=false,max=1000000000)=>{const n=Number(v);if(v===''||v==null||!Number.isSafeInteger(n)||n<(zero?0:1)||n>max)throw Error('수량은 기본 단위의 정수로 입력해 주세요.');return n;};
const date=d=>{if(!dateOK(d))throw Error('날짜를 확인해 주세요.');return d;};
const sum=xs=>xs.reduce((n,x)=>n+x,0);
const stamp=()=>new Date().toISOString();
const signature=x=>JSON.stringify({date:x.date,channel:x.channel,externalId:x.externalId,service:x.service,payment:x.payment,items:x.items,discount:x.discount,fees:x.fees,...(x.feesKnown===false?{feesKnown:false}:{})});
export const formatQty=(n,unit)=>unit==='g'&&Math.abs(n)>=1000?(n/1000).toLocaleString('ko-KR')+' kg':unit==='mL'&&Math.abs(n)>=1000?(n/1000).toLocaleString('ko-KR')+' L':n.toLocaleString('ko-KR')+' '+unit;
const feeSum=f=>sum(Object.values(f));
function ops(state){if(!state.operations)throw Error('가상 가게를 먼저 시작해 주세요.');return state.operations;}
function editable(state){const o=ops(state);if(o.orders.length>=10000||o.movements.length>=40000||o.events.length>=30000)throw Error('연습 기록이 많아요. 백업 후 저장 방식을 점검해 주세요.');return o;}
export function startOperations(state,day=today()){
 if(state.operations)throw Error('이미 가상 가게가 있어요. 기존 기록을 그대로 사용해 주세요.');date(day);
 const material=(id,name,unit,onHand,reorderPoint,packSize,packCost,kind='food')=>({id,name,unit,onHand,reorderPoint,packSize,packCost,kind,baseline:onHand,countedOn:day});
 const ingredients=[material('beans','원두','g',2000,500,1000,22000),material('milk','우유','mL',10000,3000,1000,3000),material('bread','식빵','개',40,10,20,4000),material('cheese','치즈','개',30,8,20,5000),material('cup','일회용 컵','개',100,30,100,12000,'packaging'),material('lid','컵 뚜껑','개',100,30,100,4000,'packaging'),material('wrap','샌드위치 포장지','개',50,15,100,5000,'packaging'),material('bag','배달 봉투','개',50,15,100,6000,'packaging')];
 const coffeePack={dinein:[],takeout:[{ingredientId:'cup',quantity:1},{ingredientId:'lid',quantity:1}],delivery:[{ingredientId:'cup',quantity:1},{ingredientId:'lid',quantity:1},{ingredientId:'bag',quantity:1}]};
 const menu=(id,name,prices,recipe,packaging)=>({id,name,prices,recipe,packaging:structuredClone(packaging),revision:1});
 const menus=[menu('americano','아메리카노',{store:4500,baemin:5000,coupang:5000,other:4500},[{ingredientId:'beans',quantity:18}],coffeePack),menu('latte','카페라테',{store:5500,baemin:6000,coupang:6000,other:5500},[{ingredientId:'beans',quantity:18},{ingredientId:'milk',quantity:200}],coffeePack),menu('sandwich','치즈 샌드위치',{store:7500,baemin:8000,coupang:8000,other:7500},[{ingredientId:'bread',quantity:2},{ingredientId:'cheese',quantity:1}],{dinein:[],takeout:[{ingredientId:'wrap',quantity:1}],delivery:[{ingredientId:'wrap',quantity:1},{ingredientId:'bag',quantity:1}]})];
 state.operations={version:1,mode:'simulation',startedOn:day,ingredients,menus,orders:[],movements:[],events:[],policies:{store:{platformBps:0,paymentBps:200,delivery:0},baemin:{platformBps:1000,paymentBps:300,delivery:2500},coupang:{platformBps:1200,paymentBps:300,delivery:2300},other:{platformBps:0,paymentBps:0,delivery:0}}};
 return state.operations;
}
export function feePreview(state,channel,payment,gross,discount=0){const p=ops(state).policies[channel];if(!p)throw Error('판매 경로를 확인해 주세요.');const base=amount(gross,true)-amount(discount,true);if(base<0)throw Error('할인이 판매금액보다 커요.');return {platform:Math.round(base*p.platformBps/10000),payment:channel==='store'&&payment==='cash'?0:Math.round(base*p.paymentBps/10000),delivery:p.delivery,advertising:0};}
function normalizeOrder(o,input){
 const channel=input.channel;if(!OP_CHANNELS[channel])throw Error('판매 경로를 확인해 주세요.');
 const service=input.service;if(!SERVICES[service]||(['baemin','coupang'].includes(channel)&&!['delivery','takeout'].includes(service))||(channel==='store'&&service==='delivery'))throw Error('매장·포장·배달 구분을 확인해 주세요.');
 if(!['card','cash','platform','other'].includes(input.payment))throw Error('결제 구분을 확인해 주세요.');
 if(channel==='store'&&!['card','cash'].includes(input.payment)||['baemin','coupang'].includes(channel)&&input.payment!=='platform')throw Error('판매 경로와 결제 구분이 달라요.');
 const d=date(input.date);if(d<o.startedOn)throw Error('가상 가게 시작일보다 이전 주문은 반영할 수 없어요.');
 if(!Array.isArray(input.items)||!input.items.length||input.items.length>50)throw Error('주문 메뉴를 확인해 주세요.');
 const items=input.items.map(item=>{if(!o.menus.some(m=>m.id===item.menuId))throw Error('연결되지 않은 메뉴가 있어요. 메뉴·레시피를 먼저 확인해 주세요.');return {menuId:item.menuId,quantity:qty(item.quantity,false,1000),unitPrice:amount(item.unitPrice,true),sourceName:text(item.sourceName||o.menus.find(m=>m.id===item.menuId).name,'원본 메뉴명'),...(item.lineTotal===undefined?{}:{lineTotal:amount(item.lineTotal,true)})};});
 const gross=sum(items.map(i=>i.lineTotal??i.quantity*i.unitPrice));amount(gross,true);const discount=amount(input.discount??0,true);if(discount>gross)throw Error('할인이 판매금액보다 커요.');
 const f=input.fees||{},fees={platform:amount(f.platform??0,true),payment:amount(f.payment??0,true),delivery:amount(f.delivery??0,true),advertising:amount(f.advertising??0,true),other:amount(f.other??0,true)};amount(feeSum(fees),true);
 return {date:d,channel,service,payment:input.payment,externalId:text(input.externalId,'원본 주문번호'),items,gross,discount,fees,...(input.feesKnown===false?{feesKnown:false}:{})};
}
export function stageOrders(state,inputs){
 const current=editable(state);if(!Array.isArray(inputs)||!inputs.length||inputs.length>1000||current.orders.length+inputs.length>10000)throw Error('주문은 한 번에 1,000건까지 넣어주세요.');
 const rows=inputs.map(x=>normalizeOrder(current,x)),seen=new Set(),next=structuredClone(current);let added=0,duplicates=0;
 for(const row of rows){const key=JSON.stringify([row.channel,row.externalId]);if(seen.has(key))throw Error('묶음 안에 같은 주문번호가 두 번 있어요.');seen.add(key);const old=next.orders.find(x=>x.key===key);if(old){if(old.signature!==signature(row))throw Error('같은 주문번호의 내용이 달라요. 기존 주문을 취소·확인해 주세요.');duplicates++;continue;}
  next.orders.push({...row,id:uid(),key,signature:signature(row),status:'pending',sourceStatus:'completed',createdAt:stamp(),snapshot:null,cancellation:null});added++;
 }
 state.operations=next;return {added,duplicates};
}
export function sampleOrders(state,day=today()){
 const o=ops(state);const one=(id,channel,service,payment,items,discount=0,advertising=0)=>{const lines=items.map(([menuId,quantity,alias])=>({menuId,quantity,unitPrice:o.menus.find(m=>m.id===menuId).prices[channel],sourceName:alias||o.menus.find(m=>m.id===menuId).name}));const gross=sum(lines.map(l=>l.quantity*l.unitPrice)),fees=feePreview(state,channel,payment,gross,discount);fees.advertising=advertising;return {externalId:'DEMO-'+day+'-'+id,date:day,channel,service,payment,items:lines,discount,fees};};
 return [one('STORE-CARD','store','takeout','card',[['latte',2]]),one('STORE-CASH','store','dinein','cash',[['americano',2]]),one('BAEMIN-1','baemin','delivery','platform',[['latte',2,'아이스 카페라떼'],['sandwich',1]],1000,300),one('COUPANG-1','coupang','delivery','platform',[['latte',2,'카페라테 ICE'],['sandwich',1]],500,500),one('OTHER-1','other','takeout','other',[['sandwich',2,'단체 샌드위치']])];
}
function recipeSnapshot(o,order){
 const usage=new Map(),menus=[];let costComplete=order.feesKnown!==false;
 for(const line of order.items){const m=o.menus.find(m=>m.id===line.menuId);if(!m)throw Error('메뉴가 없어 반영할 수 없어요.');if(m.costConfirmed===false||m.trackInventory===false)costComplete=false;menus.push({id:m.id,name:m.name,revision:m.revision,costConfirmed:m.costConfirmed!==false&&m.trackInventory!==false,quantity:line.quantity,unitPrice:line.unitPrice});
  for(const item of [...m.recipe,...m.packaging[order.service]])usage.set(item.ingredientId,(usage.get(item.ingredientId)||0)+item.quantity*line.quantity);
 }
 const materials=[...usage].map(([id,quantity])=>{const i=o.ingredients.find(i=>i.id===id);if(!i)throw Error('레시피 재료가 없어 반영할 수 없어요.');return {ingredientId:id,name:i.name,unit:i.unit,kind:i.kind,quantity,packSize:i.packSize,packCost:i.packCost,cost:Math.round(quantity*i.packCost/i.packSize)};});
 const foodCost=sum(materials.filter(i=>i.kind==='food').map(i=>i.cost)),packagingCost=sum(materials.filter(i=>i.kind==='packaging').map(i=>i.cost));amount(foodCost,true);amount(packagingCost,true);
 return {menus,materials,costComplete,foodCost,packagingCost,fees:feeSum(order.fees),netSales:order.gross-order.discount,contribution:order.gross-order.discount-feeSum(order.fees)-foodCost-packagingCost};
}
export function previewOrders(state,ids){
 const o=ops(state);if(!Array.isArray(ids)||!ids.length||ids.length>1000||new Set(ids).size!==ids.length)throw Error('반영할 주문을 골라주세요.');
 const chosen=ids.map(id=>{const order=o.orders.find(x=>x.id===id);if(!order||order.status!=='pending')throw Error('대기 중인 완료 주문만 반영할 수 있어요.');return {order,snapshot:recipeSnapshot(o,order)};});
 const needs=new Map();for(const r of chosen)for(const i of r.snapshot.materials)needs.set(i.ingredientId,(needs.get(i.ingredientId)||0)+i.quantity);
 const shortages=[...needs].filter(([id,q])=>o.ingredients.find(i=>i.id===id).onHand<q).map(([id,q])=>{const i=o.ingredients.find(i=>i.id===id);return {id,name:i.name,unit:i.unit,available:i.onHand,needed:q,after:i.onHand-q};});return {chosen,shortages};
}
export function fulfillOrders(state,ids,{confirmShortage=false}={}){
 const o=editable(state),preview=previewOrders(state,ids);if(preview.shortages.length&&!confirmShortage){const e=Error('완료 주문을 반영하면 추정 재고가 부족해져요. 재고 재확인을 선택해 주세요.');e.code='SHORTAGE';throw e;}
 const next=structuredClone(o);for(const r of preview.chosen){const row=next.orders.find(x=>x.id===r.order.id),at=stamp();for(const material of r.snapshot.materials){const item=next.ingredients.find(i=>i.id===material.ingredientId);item.onHand-=material.quantity;next.movements.push({id:uid(),date:row.date,at,kind:'sale',ingredientId:item.id,delta:-material.quantity,orderId:row.id,note:'완료 주문의 표준 사용량'});}
  row.status='fulfilled';row.snapshot={...r.snapshot,appliedAt:at};next.events.push({id:uid(),date:row.date,kind:'sale',orderId:row.id,channel:row.channel,gross:row.gross,discount:row.discount,refund:0,fees:r.snapshot.fees,foodCost:r.snapshot.foodCost,packagingCost:r.snapshot.packagingCost});}
 state.operations=next;return {count:preview.chosen.length,shortages:preview.shortages};
}
export function cancelOrder(state,id,{date:cancelDate=today(),reason,disposition='used',feeRefund=0}={}){
 const o=editable(state),order=o.orders.find(x=>x.id===id);if(!order||!['pending','fulfilled'].includes(order.status))throw Error('이미 취소한 주문이거나 주문을 찾을 수 없어요.');const why=text(reason,'취소·환불 이유',200);date(cancelDate);if(cancelDate<order.date)throw Error('환불일은 주문일 이후로 골라주세요.');
 if(!['unused','used'].includes(disposition))throw Error('재료 사용 여부를 확인해 주세요.');const refund=amount(feeRefund,true);if(refund>(order.snapshot?.fees||0))throw Error('공제 환급액은 원래 공제액을 넘을 수 없어요.');
 const next=structuredClone(o),row=next.orders.find(x=>x.id===id),at=stamp();row.cancellation={date:cancelDate,reason:why,disposition,feeRefund:refund,at};
 if(row.status==='pending'){row.status='cancelled';}
 else {row.status='refunded';const back=disposition==='unused';if(back)for(const material of row.snapshot.materials){const item=next.ingredients.find(i=>i.id===material.ingredientId);item.onHand+=material.quantity;next.movements.push({id:uid(),date:cancelDate,at,kind:'return',ingredientId:item.id,delta:material.quantity,orderId:row.id,note:why});}
 next.events.push({id:uid(),date:cancelDate,kind:'refund',orderId:row.id,channel:row.channel,gross:0,discount:0,refund:row.snapshot.netSales,fees:-refund,foodCost:back?-row.snapshot.foodCost:0,packagingCost:back?-row.snapshot.packagingCost:0});}
 state.operations=next;return row;
}
export function changeInventory(state,id,{kind,quantity,packCost,note,date:day=today()}){
 const o=editable(state),next=structuredClone(o),i=next.ingredients.find(x=>x.id===id);if(!i)throw Error('재료를 찾을 수 없어요.');date(day);if(day<o.startedOn)throw Error('가상 가게 시작 이후 날짜를 골라주세요.');const why=text(note,'재고 변경 이유',200);let delta=0,wasteCost=0;
 if(kind==='receive'){const packs=qty(quantity,false,10000);delta=packs*i.packSize;if(packCost!==undefined&&packCost!=='')i.packCost=amount(packCost,true);}
 else if(kind==='count'){if(o.orders.some(x=>x.status==='pending'))throw Error('대기 중인 완료 주문을 먼저 반영·취소한 뒤 실사해 주세요.');delta=qty(quantity,true)-i.onHand;i.countedOn=day;}
 else if(kind==='waste'){const q=qty(quantity);if(q>i.onHand)throw Error('현재 남은 수량보다 많이 폐기할 수 없어요.');delta=-q;wasteCost=Math.round(q*i.packCost/i.packSize);}
 else throw Error('입고·실사·폐기를 골라주세요.');
 i.onHand+=delta;if(Math.abs(i.onHand)>1000000000)throw Error('재고 수량 한도를 넘었어요.');next.movements.push({id:uid(),date:day,at:stamp(),kind,ingredientId:id,delta,orderId:'',note:why,wasteCost});state.operations=next;return i;
}
export function updateIngredient(state,id,{packCost,reorderPoint,date:day=today()}){
 const o=editable(state),next=structuredClone(o),i=next.ingredients.find(x=>x.id===id);if(!i)throw Error('재료를 찾을 수 없어요.');date(day);if(day<o.startedOn)throw Error('가게 시작 이후 날짜를 골라주세요.');
 const oldCost=i.packCost;i.packCost=amount(packCost,true);i.reorderPoint=qty(reorderPoint,true);next.movements.push({id:uid(),date:day,at:stamp(),kind:'cost',ingredientId:id,delta:0,orderId:'',note:'기준 단가 '+oldCost+'원 → '+i.packCost+'원 · 이후 판매부터 적용'});state.operations=next;return i;
}
export function updatePolicies(state,policies){
 const o=editable(state),next=structuredClone(o);for(const c of Object.keys(OP_CHANNELS)){const p=policies[c];if(!p)throw Error('경로별 가정 공제를 확인해 주세요.');next.policies[c]={platformBps:qty(p.platformBps,true,10000),paymentBps:qty(p.paymentBps,true,10000),delivery:amount(p.delivery,true)};}state.operations=next;return next.policies;
}
export function updateMenu(state,id,fields){
 const o=editable(state),next=structuredClone(o);if(id&&!next.menus.some(m=>m.id===id))throw Error('메뉴를 찾을 수 없어요.');if(!id&&o.menus.length>=100)throw Error('연습 메뉴는 100개까지 만들 수 있어요.');
 const prices=Object.fromEntries(Object.keys(OP_CHANNELS).map(c=>[c,amount(fields.prices?.[c],true)]));
 const clean=(items,kind)=>{if(!Array.isArray(items)||items.length>100)throw Error('레시피를 확인해 주세요.');const seen=new Set();return items.map(x=>{const item=o.ingredients.find(i=>i.id===x.ingredientId);if(!item||item.kind!==kind||seen.has(item.id))throw Error('재료 연결과 중복을 확인해 주세요.');seen.add(item.id);return {ingredientId:item.id,quantity:qty(x.quantity,false,1000000)};});};
 const recipe=clean(fields.recipe,'food');if(!recipe.length&&fields.trackInventory!==false)throw Error('기본 식재료를 하나 이상 넣어주세요.');const packaging={dinein:[],takeout:clean(fields.packaging?.takeout||[],'packaging'),delivery:clean(fields.packaging?.delivery||[],'packaging')};
 const existing=next.menus.find(m=>m.id===id),row={id:id||uid(),name:text(fields.name,'메뉴명'),prices,recipe,packaging,trackInventory:fields.trackInventory!==false,costConfirmed:fields.trackInventory===false?false:fields.costConfirmed!==false,revision:(existing?.revision||0)+1};if(next.menus.some(m=>m.id!==id&&m.name===row.name))throw Error('같은 이름의 메뉴가 있어요.');if(existing)Object.assign(existing,row);else next.menus.push(row);state.operations=next;return row;
}
export function operationSummary(state,day=today(),period='day'){
 const o=ops(state),orderIndex=new Map(o.orders.map(r=>[r.id,r])),inPeriod=d=>period==='month'?d.startsWith(day.slice(0,7)):d===day,events=o.events.filter(e=>inPeriod(e.date));
 const channels=Object.keys(OP_CHANNELS).map(channel=>{const rows=events.filter(e=>e.channel===channel),gross=sum(rows.map(e=>e.gross)),discount=sum(rows.map(e=>e.discount)),refunds=sum(rows.map(e=>e.refund)),fees=sum(rows.map(e=>e.fees)),foodCost=sum(rows.map(e=>e.foodCost)),packagingCost=sum(rows.map(e=>e.packagingCost));const incomplete=new Set(rows.filter(e=>orderIndex.get(e.orderId)?.snapshot.costComplete===false).map(e=>e.orderId)).size;return {channel,name:OP_CHANNELS[channel],incomplete,orders:rows.filter(e=>e.kind==='sale').length,refundCount:rows.filter(e=>e.kind==='refund').length,gross,discount,refunds,netSales:gross-discount-refunds,fees,foodCost,packagingCost,contribution:gross-discount-refunds-fees-foodCost-packagingCost};});
 return {channels,incomplete:sum(channels.map(c=>c.incomplete)),netSales:sum(channels.map(c=>c.netSales)),fees:sum(channels.map(c=>c.fees)),foodCost:sum(channels.map(c=>c.foodCost)),packagingCost:sum(channels.map(c=>c.packagingCost)),contribution:sum(channels.map(c=>c.contribution)),orders:sum(channels.map(c=>c.orders)),refunds:sum(channels.map(c=>c.refunds)),pending:o.orders.filter(x=>x.status==='pending'),low:o.ingredients.filter(i=>i.onHand<=i.reorderPoint),wasteCost:sum(o.movements.filter(x=>x.kind==='waste'&&inPeriod(x.date)).map(x=>x.wasteCost||0))};
}
export function validateOperations(state){
 if(!state.operations)return state;const o=state.operations;if(o.version!==1||!['simulation','files'].includes(o.mode)||!dateOK(o.startedOn))throw Error('가상 가게 형식을 확인해 주세요.');
 for(const [key,limit] of [['ingredients',100],['menus',100],['orders',10000],['movements',40000],['events',30000]]){if(!Array.isArray(o[key])||o[key].length>limit)throw Error('가상 운영 목록 오류: '+key);const ids=new Set();for(const r of o[key]){if(!idOK(r?.id)||ids.has(r.id))throw Error('가상 운영 기록번호 오류');ids.add(r.id);}}
 const orderIds=new Set(o.orders.map(r=>r.id)),ingredientIds=new Set(o.ingredients.map(i=>i.id));
 const keys=new Set();for(const i of o.ingredients){text(i.name,'재료명');if(!['g','mL','개'].includes(i.unit)||!['food','packaging'].includes(i.kind)||!Number.isSafeInteger(i.onHand)||Math.abs(i.onHand)>1000000000)throw Error('재료 단위·수량 오류');qty(i.baseline,true);qty(i.reorderPoint,true);qty(i.packSize);amount(i.packCost,true);date(i.countedOn);}
 for(const c of Object.keys(OP_CHANNELS)){const p=o.policies?.[c];if(!p)throw Error('가정 공제 설정 오류');qty(p.platformBps,true,10000);qty(p.paymentBps,true,10000);amount(p.delivery,true);}
 for(const m of o.menus){text(m.name,'메뉴명');qty(m.revision);for(const c of Object.keys(OP_CHANNELS))amount(m.prices?.[c],true);for(const list of [m.recipe,m.packaging?.dinein,m.packaging?.takeout,m.packaging?.delivery]){if(!Array.isArray(list)||list.length>100)throw Error('레시피 형식 오류');const seen=new Set();for(const r of list){if(!o.ingredients.some(i=>i.id===r.ingredientId)||seen.has(r.ingredientId))throw Error('레시피 연결 오류');seen.add(r.ingredientId);qty(r.quantity);}}if(!m.recipe.length&&m.trackInventory!==false)throw Error('레시피 재료 없음');if(m.trackInventory===false&&m.recipe.length)throw Error('재고 미추적 메뉴 레시피 오류');}
 const saleMap=new Map(),returnMap=new Map();for(const e of o.events){date(e.date);if(!['sale','refund'].includes(e.kind)||!OP_CHANNELS[e.channel]||!orderIds.has(e.orderId))throw Error('판매 이력 연결 오류');for(const k of ['gross','discount','refund'])amount(e[k],true);for(const k of ['fees','foodCost','packagingCost'])if(!Number.isSafeInteger(e[k])||Math.abs(e[k])>100000000000)throw Error('판매 원가 오류');const map=e.kind==='sale'?saleMap:returnMap;if(map.has(e.orderId))throw Error('중복 판매 이력');map.set(e.orderId,e);}
 const moveIndex=new Map(),orderMoves=new Map();
 const balances=new Map(o.ingredients.map(i=>[i.id,i.baseline]));for(const m of o.movements){date(m.date);text(m.note,'재고 변경 이유',200);if(!balances.has(m.ingredientId)||!Number.isSafeInteger(m.delta)||Math.abs(m.delta)>1000000000||!['sale','return','receive','count','waste','cost'].includes(m.kind))throw Error('재고 이력 오류');if(m.orderId&&!orderIds.has(m.orderId))throw Error('재고 주문 연결 오류');if(m.kind==='waste')amount(m.wasteCost,true);balances.set(m.ingredientId,balances.get(m.ingredientId)+m.delta);if(m.orderId){const key=JSON.stringify([m.orderId,m.ingredientId,m.kind]);moveIndex.set(key,[...(moveIndex.get(key)||[]),m]);orderMoves.set(m.orderId,[...(orderMoves.get(m.orderId)||[]),m]);}}
 for(const i of o.ingredients)if(balances.get(i.id)!==i.onHand)throw Error('재고 수량과 변경 이력이 달라요.');
 for(const r of o.orders){const normalized=normalizeOrder(o,r);if(r.key!==JSON.stringify([r.channel,r.externalId])||keys.has(r.key)||r.signature!==signature(normalized)||r.gross!==normalized.gross||!['pending','fulfilled','cancelled','refunded'].includes(r.status))throw Error('주문 원본·중복 오류');keys.add(r.key);
  const sale=saleMap.get(r.id),back=returnMap.get(r.id);if(['fulfilled','refunded'].includes(r.status)){
   const s=r.snapshot;if(!s||!Array.isArray(s.materials)||s.materials.length>100||!Array.isArray(s.menus))throw Error('반영 당시 레시피 오류');if(!s.materials.length&&s.costComplete!==false)throw Error('미확인 원가 오류');if(s.costComplete!==undefined&&(typeof s.costComplete!=='boolean'||s.costComplete!==(r.feesKnown!==false&&s.menus.every(m=>m.costConfirmed!==false))))throw Error('원가 확인 상태 오류');for(const v of s.materials){if(!ingredientIds.has(v.ingredientId)||!['food','packaging'].includes(v.kind))throw Error('원가 재료 연결 오류');qty(v.quantity);qty(v.packSize);amount(v.packCost,true);if(v.cost!==Math.round(v.quantity*v.packCost/v.packSize))throw Error('원가 계산 오류');const moves=(moveIndex.get(JSON.stringify([r.id,v.ingredientId,'sale']))||[]);if(moves.length!==1||moves[0].delta!==-v.quantity)throw Error('판매 재고 차감 오류');}
   if(new Set(s.materials.map(v=>v.ingredientId)).size!==s.materials.length||(orderMoves.get(r.id)||[]).length!==s.materials.length*(r.status==='refunded'&&r.cancellation?.disposition==='unused'?2:1))throw Error('중복·추가 재고 이력 오류');
   const food=sum(s.materials.filter(v=>v.kind==='food').map(v=>v.cost)),pack=sum(s.materials.filter(v=>v.kind==='packaging').map(v=>v.cost));if(!sale||s.foodCost!==food||s.packagingCost!==pack||s.fees!==feeSum(r.fees)||s.netSales!==r.gross-r.discount||s.contribution!==s.netSales-s.fees-food-pack||sale.date!==r.date||sale.channel!==r.channel||sale.gross!==r.gross||sale.discount!==r.discount||sale.fees!==s.fees||sale.foodCost!==food||sale.packagingCost!==pack||sale.refund!==0)throw Error('판매 합계 오류');
  }else if(sale||r.snapshot||(orderMoves.get(r.id)||[]).length)throw Error('반영 전 주문이 장부·재고에 섞였어요.');
  if(r.status==='refunded'){const c=r.cancellation,s=r.snapshot;if(!c||!['unused','used'].includes(c.disposition)||!dateOK(c.date)||c.date<r.date)throw Error('환불 기록 오류');text(c.reason,'환불 이유',200);const fee=amount(c.feeRefund,true);if(fee>s.fees||!back||back.date!==c.date||back.channel!==r.channel||back.gross!==0||back.discount!==0||back.refund!==s.netSales||back.fees!==-fee||back.foodCost!==(c.disposition==='unused'?-s.foodCost:0)||back.packagingCost!==(c.disposition==='unused'?-s.packagingCost:0))throw Error('환불 합계 오류');for(const v of s.materials){const moves=(moveIndex.get(JSON.stringify([r.id,v.ingredientId,'return']))||[]);if(c.disposition==='unused'?(moves.length!==1||moves[0].delta!==v.quantity):moves.length!==0)throw Error('환불 재고 복원 오류');}}
  else if(back)throw Error('환불 이력과 상태가 달라요.');
 }
 return state;
}

export function addIngredient(state,{name,unit,kind,packSize,packCost,onHand=0,reorderPoint=0,date:day=today()}){
 const o=editable(state),next=structuredClone(o);if(next.ingredients.length>=100)throw Error('재료는 100개까지 관리해요.');date(day);if(day<o.startedOn)throw Error('가게 시작 이후 날짜를 골라주세요.');
 const label=text(name,'재료 이름');if(next.ingredients.some(i=>i.name===label))throw Error('같은 이름의 재료가 있어요. 공통 재료를 함께 사용해 주세요.');if(!['g','mL','개'].includes(unit)||!['food','packaging'].includes(kind))throw Error('기본 단위와 재료 종류를 확인해 주세요.');
 const item={id:uid(),name:label,unit,kind,packSize:qty(packSize),packCost:amount(packCost,true),onHand:qty(onHand,true),baseline:0,reorderPoint:qty(reorderPoint,true),countedOn:day};next.ingredients.push(item);next.movements.push({id:uid(),date:day,at:stamp(),kind:'count',ingredientId:item.id,delta:item.onHand,orderId:'',note:'새 재료 시작 수량 실사',wasteCost:0});state.operations=next;return item;
}
