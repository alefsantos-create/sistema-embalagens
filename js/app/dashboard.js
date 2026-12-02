function scheduleDashboardDraw(){let token=++chartDrawToken;requestAnimationFrame(()=>{if(token!==chartDrawToken||!$('dashboard').classList.contains('active'))return;dashboard()})}
function dashboardRequestShift(x){
    let s=String(x.executorShift||'').trim();
    if(!s&&x.requesterMatricula){
        let e=employees.find(y=>String(y.matricula||'')===String(x.requesterMatricula||''));
        s=String(e?.shift||'').trim()
    }
    if(/^1/.test(s))return '1';
    if(/^2/.test(s))return '2';
    return ''
}
function updateDashboardMonthFields(){
 let mode=$('dashboardPeriod')?.value,show=mode==='months',showDay=mode==='specific';
 $('dashboardMonthStartField')?.classList.toggle('hidden',!show);
 $('dashboardMonthEndField')?.classList.toggle('hidden',!show);
 $('dashboardSpecificDateField')?.classList.toggle('hidden',!showDay);
 if(show){
   let now=new Date(),cur=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
   if(!$('dashboardMonthStart')?.value)$('dashboardMonthStart').value=cur;
   if(!$('dashboardMonthEnd')?.value)$('dashboardMonthEnd').value=cur;
 }
 if(showDay&&!$('dashboardSpecificDate')?.value)$('dashboardSpecificDate').value=productionDateKey(new Date());
}
function dashboardMonthBounds(monthValue){
 let m=String(monthValue||'');
 if(!/^\d{4}-\d{2}$/.test(m))return null;
 let [y,mo]=m.split('-').map(Number),start=new Date(y,mo-1,1),end=new Date(y,mo,0);
 return {start:dateKeyLocal(start),end:dateKeyLocal(end)}
}
function dashboardDataQueryAction(){let r=dashboardPeriodRange();return {requests:'listDashboardRequests&start='+encodeURIComponent(r.start)+'&end='+encodeURIComponent(r.end),advances:'listDashboardAdvances&start='+encodeURIComponent(r.start)+'&end='+encodeURIComponent(r.end)}}
async function reloadDashboardData(){let q=dashboardDataQueryAction();try{const [req,adv]=await Promise.all([apiCall(q.requests),apiCall(q.advances)]);requests=req||[];advances=adv||[];detectNewRequests(requests);dashboard(true)}catch(e){console.error('Falha ao carregar o Dashboard por período:',e);dashboard(true)}}
function dashboardPeriodRange(){
    let mode=$('dashboardPeriod')?.value||'day',now=new Date(),start,end;if(now.getHours()*60+now.getMinutes()<=90)now.setDate(now.getDate()-1);
    let local=(d)=>dateKeyLocal(d);
    if(mode==='specific'){let key=$('dashboardSpecificDate')?.value||productionDateKey(new Date());return {mode,start:key,end:key}}
    if(mode==='months'){
        let a=dashboardMonthBounds($('dashboardMonthStart')?.value),
            b=dashboardMonthBounds($('dashboardMonthEnd')?.value);
        if(!a||!b){
            start=new Date(now.getFullYear(),now.getMonth(),1);
            end=new Date(now.getFullYear(),now.getMonth()+1,0)
        }else{
            let startKey=a.start,endKey=b.end;
            if(startKey>endKey){
                let tmp=startKey;startKey=b.start;endKey=a.end;
            }
            return {mode,start:startKey,end:endKey}
        }
    }else if(mode==='month'){
        start=new Date(now.getFullYear(),now.getMonth(),1);
        end=new Date(now.getFullYear(),now.getMonth()+1,0)
    }else if(mode==='week'){
        let day=now.getDay(),delta=day===0?-6:1-day;
        start=new Date(now.getFullYear(),now.getMonth(),now.getDate()+delta);
        end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+6)
    }else{
        start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
        end=new Date(start)
    }
    return {mode,start:local(start),end:local(end)}
}
function dashboardDateInRange(value,range){
    let k=productionDateKey(value);
    return !!k&&k>=range.start&&k<=range.end
}
function dashboardAdvanceShift(x){
    let s=String(x.shift||'').replace(/[^0-9]/g,'');
    return s==='1'||s==='2'?s:''
}
function dashboardFilterRequest(x,range,selected,dateField='createdAt'){
    if(selected!=='all'&&dashboardRequestShift(x)!==selected)return false;
    return dashboardDateInRange(x[dateField]||x.createdAt,range)
}
function dashboardFilterAdvance(x,range,selected){
    if(selected!=='all'&&dashboardAdvanceShift(x)!==selected)return false;
    return dashboardDateInRange(x.forDate||x.createdAt,range)
}
function dashboardStaffRank(rows,advRows,type){
    let map={};
    rows.filter(x=>String(x.requestType||'').toLowerCase()===type&&x.status==='concluido').forEach(x=>{
        let name=x.executorName||x.executorMatricula||'Sem identificação';
        map[name]=(map[name]||0)+1
    });
    advRows.filter(x=>String(x.type||'').toLowerCase()===type).forEach(x=>{
        let name=x.preparedByName||x.preparedByMatricula||'Sem identificação';
        map[name]=(map[name]||0)+1
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]))).slice(0,10)
}
function renderDashboardRanking(id,rank,unit){
    let box=$(id);if(!box)return;
    box.innerHTML=rank.length?rank.map((r,i)=>`<div class="dashboard-rank-row"><span class="dashboard-rank-position">${i+1}º</span><div><b>${escHtml(r[0])}</b><small>${r[1]} ${unit}</small></div><strong>${r[1]}</strong></div>`).join(''):'<div class="dashboard-empty">Sem dados para este filtro.</div>'
}
function drawStampModeByShift(rows,selected){
    let shift1={maquina:0,manual:0},shift2={maquina:0,manual:0};
    rows.filter(x=>String(x.requestType||'').toLowerCase()==='embalagem'&&x.status==='concluido').forEach(x=>{
        let s=dashboardRequestShift(x),m=String(x.stampMethod||'').toLowerCase();
        if(!['maquina','manual'].includes(m)||!['1','2'].includes(s))return;
        (s==='1'?shift1:shift2)[m]++
    });
    let labels=[],machine=[],manual=[];
    if(selected==='1'){labels=['1º Turno'];machine=[shift1.maquina];manual=[shift1.manual]}
    else if(selected==='2'){labels=['2º Turno'];machine=[shift2.maquina];manual=[shift2.manual]}
    else{labels=['1º Turno','2º Turno'];machine=[shift1.maquina,shift2.maquina];manual=[shift1.manual,shift2.manual]}
    drawGroupedBar('chartStampModeShift',labels,machine,manual);
    let legend=$('stampModeLegend');if(legend)legend.innerHTML=`<span><i class="stamp-machine-dot"></i> Máquina: <b>${machine.reduce((a,b)=>a+b,0)}</b></span><span><i class="stamp-manual-dot"></i> Manual: <b>${manual.reduce((a,b)=>a+b,0)}</b></span>`
}
function drawGroupedBar(id,labels,seriesA,seriesB){
    let q=canvasCtx(id);if(!q)return;let {ctx,w,h}=q,total=[...seriesA,...seriesB];
    if(!total.some(v=>v>0)){ctx.fillStyle='#637d93';ctx.font='13px Arial';ctx.textAlign='center';ctx.fillText('Sem dados de máquina/manual no filtro',w/2,h/2);return}
    let max=Math.max(1,...total),left=45,right=20,top=28,bottom=45,plotH=h-top-bottom,groupW=(w-left-right)/labels.length,barW=Math.min(65,groupW*.28);
    ctx.strokeStyle='#d4e1e9';ctx.beginPath();ctx.moveTo(left,top+plotH);ctx.lineTo(w-right,top+plotH);ctx.stroke();
    labels.forEach((lab,i)=>{
        let cx=left+groupW*i+groupW/2,aH=(seriesA[i]/max)*plotH,bH=(seriesB[i]/max)*plotH;
        let ax=cx-barW-3,bx=cx+3;
        ctx.fillStyle='#397eb0';ctx.fillRect(ax,top+plotH-aH,barW,aH);
        ctx.fillStyle='#d49a38';ctx.fillRect(bx,top+plotH-bH,barW,bH);
        ctx.fillStyle='#153b61';ctx.font='700 12px Arial';ctx.textAlign='center';
        ctx.fillText(seriesA[i],ax+barW/2,Math.max(14,top+plotH-aH-7));
        ctx.fillText(seriesB[i],bx+barW/2,Math.max(14,top+plotH-bH-7));
        ctx.fillStyle='#637d93';ctx.font='11px Arial';ctx.fillText(lab,cx,h-14)
    })
}
function drawDashboardDays(rows,range){
    let q=canvasCtx('chartDays');if(!q)return;let {ctx,w,h}=q,days={};
    rows.forEach(x=>{let k=productionDateKey(x.createdAt);if(k)days[k]=(days[k]||0)+1});
    let cursor=new Date(range.start+'T12:00:00'),last=new Date(range.end+'T12:00:00'),keys=[];
    while(cursor<=last){keys.push(dateKeyLocal(cursor));cursor.setDate(cursor.getDate()+1)}
    let vals=keys.map(k=>days[k]||0);
    if(!keys.length){ctx.fillStyle='#637d93';ctx.textAlign='center';ctx.fillText('Sem dados para exibir',w/2,h/2);return}
    let max=Math.max(1,...vals),left=42,right=18,top=22,bottom=40,pw=w-left-right,ph=h-top-bottom;
    ctx.strokeStyle='#c5d6e0';ctx.beginPath();ctx.moveTo(left,top+ph);ctx.lineTo(w-right,top+ph);ctx.stroke();
    let pts=vals.map((v,i)=>({x:left+(keys.length===1?pw/2:i*pw/(keys.length-1)),y:top+ph-(v/max)*ph}));
    ctx.strokeStyle='#287db8';ctx.lineWidth=3;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
    pts.forEach((p,i)=>{ctx.fillStyle='#69a9d3';ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();if(vals[i]>0){ctx.fillStyle='#153b61';ctx.font='11px Arial';ctx.textAlign='center';ctx.fillText(vals[i],p.x,p.y-9)}});
    ctx.fillStyle='#637d93';ctx.font='10px Arial';ctx.textAlign='center';
    let step=Math.max(1,Math.ceil(keys.length/8));keys.forEach((k,i)=>{if(i%step===0||i===keys.length-1)ctx.fillText(k.slice(5).replace('-','/'),pts[i].x,h-14)})
}
function dashboardDeliveryData(records,range,selected){
 const daily={sal:new Map(),bobina:new Map()},staff=new Map();
 for(const x of records){
  const type=String(x.requestType||'').toLowerCase();
  if(x.status!=='concluido'||!['sal','bobina'].includes(type)||!x.finishedAt)continue;
  const time=new Date(x.finishedAt);if(!Number.isFinite(time.getTime()))continue;
  const day=productionDateKey(time),shift=advanceShiftKey(x.finalizerShift||x.executorShift)||advanceShiftWindow(time).shift;
  if(day<range.start||day>range.end||(selected!=='all'&&shift!==selected))continue;
  const key=day+'|'+shift,label=day.split('-').reverse().join('/')+' • '+(shift?shift+'º turno':'Sem turno');
  const d=daily[type].get(key)||{key,label,shift,bobina:0,sal:0};d[type]++;daily[type].set(key,d);
  const mat=String(x.finalizerMatricula||x.executorMatricula||'').trim(),name=x.finalizerName||x.executorName||mat||'Sem identificação',personKey=mat||name;
  const p=staff.get(personKey)||{label:name+(mat?' • '+mat:''),bobina:0,sal:0};p[type]++;staff.set(personKey,p);
 }
 return {sal:[...daily.sal.values()].sort((a,b)=>a.key.localeCompare(b.key)),bobina:[...daily.bobina.values()].sort((a,b)=>a.key.localeCompare(b.key)),staff:[...staff.values()].sort((a,b)=>(b.bobina+b.sal)-(a.bobina+a.sal)||a.label.localeCompare(b.label))};
}
function drawDeliveryBars(id,rows,type){
 const c=$(id);if(!c||c.clientWidth<50)return;
 const w=Math.max(260,c.clientWidth),h=Math.max(130,rows.length*44+35),ratio=Math.min(2,window.devicePixelRatio||1);
 c.style.height=h+'px';c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
 const ctx=c.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.font='12px Arial';
 if(!rows.length){ctx.fillStyle='#637d93';ctx.textAlign='center';ctx.fillText('Nenhuma entrega concluída no período.',w/2,65);return}
 const left=Math.min(w*.46,type?190:300),width=w-left-45,max=Math.max(1,...rows.map(r=>r.bobina+r.sal));
 rows.forEach((r,i)=>{
  const y=i*44+12;ctx.fillStyle='#34536d';ctx.textAlign='right';
  let label=r.label;while(label.length>3&&ctx.measureText(label).width>left-12)label=label.slice(0,-2)+'…';ctx.fillText(label,left-10,y+16);
  const blue=r.bobina/max*width,red=r.sal/max*width;
  ctx.fillStyle='#edf4f8';ctx.fillRect(left,y,width,24);
  ctx.fillStyle=type==='bobina'&&r.shift==='2'?'#75b9e8':'#287bb8';ctx.fillRect(left,y,blue,24);
  ctx.fillStyle=type==='sal'&&r.shift==='2'?'#ee9494':'#d94b4b';ctx.fillRect(left+blue,y,red,24);
  ctx.fillStyle='#173e60';ctx.textAlign='left';ctx.fillText(String(r.bobina+r.sal),left+blue+red+6,y+16);
  if(!type){ctx.textAlign='center';ctx.fillStyle='#fff';if(blue>25)ctx.fillText(String(r.bobina),left+blue/2,y+16);if(red>25)ctx.fillText(String(r.sal),left+blue+red/2,y+16)}
 });
}
function drawDeliveryDashboard(range,selected){const data=dashboardDeliveryData(requests,range,selected);drawDeliveryBars('chartSaltDeliveries',data.sal,'sal');drawDeliveryBars('chartRollDeliveries',data.bobina,'bobina');drawDeliveryBars('chartDeliveryStaff',data.staff,'');}
function dashboard(force=false){
    let range=dashboardPeriodRange(),selected=$('dashboardShift')?.value||'all';
    const timeShift=$('dashboardTimeShift')?.value||'all';
    const signature=JSON.stringify([range.start,range.end,range.mode,selected,timeShift,$('dashboard').clientWidth,window.innerHeight]);
    if(!dashboardShouldUpdate(signature,force===true))return;
    if($('dashboardUpdatedAt'))$('dashboardUpdatedAt').textContent='Atualizado às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+(appSettings.dashboardRefreshMode==='realtime'?' • em tempo real.':' • atualização automática a cada '+(Number(appSettings.dashboardRefreshMinutes)||30)+' minutos.');
    drawDeliveryDashboard(range,selected);
    let periodRequests=requests.filter(x=>dashboardFilterRequest(x,range,selected,'createdAt'));
    let completedRequests=requests.filter(x=>x.status==='concluido'&&dashboardFilterRequest(x,range,selected,'finishedAt'));
    let periodAdvances=advances.filter(x=>dashboardFilterAdvance(x,range,selected));
    let packageAdv=periodAdvances.filter(x=>String(x.type||'').toLowerCase()==='embalagem');
    let labelAdv=periodAdvances.filter(x=>String(x.type||'').toLowerCase()==='etiqueta');
    let packageDone=completedRequests.filter(x=>String(x.requestType||'').toLowerCase()==='embalagem');
    let labelDone=completedRequests.filter(x=>String(x.requestType||'').toLowerCase()==='etiqueta');
    let machine=packageDone.filter(x=>String(x.stampMethod||'').toLowerCase()==='maquina').length;
    let manual=packageDone.filter(x=>String(x.stampMethod||'').toLowerCase()==='manual').length;

    $('mDashboardTotal').textContent=periodRequests.length;
    $('mDashboardPackages').textContent=packageDone.length+packageAdv.length;
    $('mDashboardLabels').textContent=labelDone.length+labelAdv.length;
    $('mDashboardMachine').textContent=machine;
    $('mDashboardManual').textContent=manual;
    let saltDelivered=completedRequests.filter(x=>String(x.requestType||'').toLowerCase()==='sal').reduce((sum,x)=>sum+Math.max(0,Number(x.quantity)||0),0);
    if($('mDashboardSaltDelivered'))$('mDashboardSaltDelivered').textContent=saltDelivered.toLocaleString('pt-BR');

    let timeCompletedRequests=requests.filter(x=>x.status==='concluido'&&dashboardDateInRange(x.finishedAt||x.createdAt,range)&&(timeShift==='all'||dashboardRequestShift(x)===timeShift));
    let labelsDone=timeCompletedRequests.filter(x=>String(x.requestType||'').toLowerCase()==='etiqueta');
    let packagesDone=timeCompletedRequests.filter(x=>String(x.requestType||'embalagem').toLowerCase()==='embalagem');
    let avgForType=rows=>({wait:avgMin(rows.filter(x=>x.startedAt).map(x=>sec(x.createdAt,x.startedAt))),exec:avgMin(rows.filter(x=>x.finishedAt&&x.startedAt).map(x=>sec(x.startedAt,x.finishedAt)))});
    let labelTimes=avgForType(labelsDone),packageTimes=avgForType(packagesDone);
    $('avgWaitLabels').textContent=labelTimes.wait;$('avgExecLabels').textContent=labelTimes.exec;
    $('avgWaitPackages').textContent=packageTimes.wait;$('avgExecPackages').textContent=packageTimes.exec;

    let packageRank=dashboardStaffRank(completedRequests,periodAdvances,'embalagem');
    let labelRank=dashboardStaffRank(completedRequests,periodAdvances,'etiqueta');
    renderDashboardRanking('rankingPackages',packageRank,'pacote(s)');
    renderDashboardRanking('rankingLabels',labelRank,'etiqueta(s)');
    drawBar('chartPackageStaff',packageRank.map(x=>x[0]),packageRank.map(x=>x[1]),{horizontal:true});
    drawBar('chartLabelsStaff',labelRank.map(x=>x[0]),labelRank.map(x=>x[1]),{horizontal:true});
    drawStampModeByShift(completedRequests,selected);

    let statusCounts={
        wait:periodRequests.filter(x=>x.status==='aguardando').length,
        exec:periodRequests.filter(x=>x.status==='em-execucao').length,
        done:periodRequests.filter(x=>x.status==='concluido').length,
        cancelled:periodRequests.filter(x=>x.status==='cancelado').length
    };
    drawPie('chartStatus',['Aguardando','Execução','Concluídas','Canceladas'],[statusCounts.wait,statusCounts.exec,statusCounts.done,statusCounts.cancelled],{colors:['#d25a5a','#d7a13c','#4a9a72','#7d93a7']});


    drawDashboardDays(periodRequests,range);

    let periodNames={day:'Hoje',week:'Semana atual',month:'Mês atual',months:'Meses selecionados',specific:'Dia selecionado'},info=$('dashboardPeriodInfo');
    if(info)info.innerHTML=`<b>${periodNames[range.mode]}</b> • ${formatDateOnly(range.start)} até ${formatDateOnly(range.end)} • <b>${selected==='all'?'Todos os turnos':selected+'º Turno'}</b>`;
    
}
function updatePriorityField(){
    let yes=$('isPriority')?.value==='true';
    $('priorityField')?.classList.toggle('hidden',!yes);
    if(!yes){
        document.querySelectorAll('input[name=priorityReason]').forEach(x=>x.checked=false);
        if($('prioritySupervisorMat'))$('prioritySupervisorMat').value='';
        if($('priorityPassword'))$('priorityPassword').value='';
    }
}

function escHtml(v){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function maskedBadge(v){return String(v??'').trim()?'****':'-'}
function canvasCtx(id){let c=$(id);if(!c||!c.isConnected||c.clientWidth<50)return null;let d=Math.min(2,window.devicePixelRatio||1),w=Math.max(260,Math.floor(c.clientWidth)),h=window.innerWidth>=1600&&window.innerHeight>=800?320:window.innerWidth<=700?220:260;c.width=Math.floor(w*d);c.height=Math.floor(h*d);c.style.height=h+'px';let ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);return {c,ctx,w,h}}
function drawBar(id,labels,vals,opts={}){let q=canvasCtx(id);if(!q)return;let {ctx,w,h}=q;if(!vals.length||!vals.some(v=>v>0)){ctx.fillStyle='#637d93';ctx.font='13px Arial';ctx.textAlign='center';ctx.fillText('Sem dados para exibir',w/2,h/2);return}let vertical=opts.horizontal||labels.length>5,max=Math.max(1,...vals);ctx.font='12px Arial';if(vertical){
 let labelWidths=labels.map(l=>ctx.measureText(String(l||'')).width),maxLabel=Math.max(0,...labelWidths);
 let left=Math.max(120,Math.min(Math.max(190,maxLabel+22),Math.min(300,w*.46)));
 let top=14,row=Math.max(28,(h-28)/labels.length);
 function fitLabel(txt,maxWidth){txt=String(txt||'');if(ctx.measureText(txt).width<=maxWidth)return txt;let out=txt;while(out.length>3&&ctx.measureText(out+'…').width>maxWidth)out=out.slice(0,-1);return out+'…'}
 labels.forEach((lab,i)=>{let y=top+i*row,bw=(vals[i]/max)*Math.max(50,w-left-45);ctx.fillStyle=opts.colors?.[i]||['#4f97c8','#79b2d8','#2d78ad','#9bc8e5','#20699d'][i%5];ctx.fillRect(left,y+4,bw,Math.min(18,row-8));ctx.fillStyle='#153b61';ctx.textAlign='right';ctx.fillText(fitLabel(lab,left-16),left-8,y+17);ctx.textAlign='left';ctx.fillText(vals[i],left+bw+7,y+17)})}else{let left=38,bottom=36,top=18,plotH=h-bottom-top,gap=18,bw=Math.max(28,(w-left-20-gap*(labels.length-1))/labels.length);labels.forEach((lab,i)=>{let bh=(vals[i]/max)*plotH,x=left+i*(bw+gap),y=top+plotH-bh;ctx.fillStyle=opts.colors?.[i]||['#4f97c8','#79b2d8','#2d78ad','#9bc8e5','#20699d'][i%5];ctx.fillRect(x,y,bw,bh);ctx.fillStyle='#153b61';ctx.textAlign='center';ctx.fillText(vals[i],x+bw/2,Math.max(12,y-7));ctx.fillStyle='#637d93';ctx.fillText(String(lab).slice(0,16),x+bw/2,h-12)})}}
function drawPie(id,labels,vals,opts={}){let q=canvasCtx(id);if(!q)return;let {ctx,w,h}=q,colors=opts.colors||['#2f7fb6','#69a9d3','#8dc1df','#176ca8','#aacfe8'],items=labels.map((label,i)=>({label,value:Number(vals[i]||0),color:colors[i%colors.length]})).filter(x=>x.value>0),total=items.reduce((sum,x)=>sum+x.value,0);if(!total){ctx.fillStyle='#637d93';ctx.font='13px Arial';ctx.textAlign='center';ctx.fillText('Sem dados para exibir',w/2,h/2);return}let radius=Math.min(78,h*.34,w*.21),cx=Math.max(radius+14,Math.min(w*.27,118)),cy=h/2,start=-Math.PI/2;items.forEach(x=>{let end=start+x.value/total*Math.PI*2;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,radius,start,end);ctx.closePath();ctx.fillStyle=x.color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();start=end});ctx.beginPath();ctx.arc(cx,cy,radius*.5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.fillStyle='#153b61';ctx.textAlign='center';ctx.font='800 21px Arial';ctx.fillText(total,cx,cy+2);ctx.fillStyle='#637d93';ctx.font='11px Arial';ctx.fillText('total',cx,cy+19);let lx=cx+radius+20,ly=Math.max(24,cy-items.length*22);ctx.textAlign='left';items.forEach((x,i)=>{let y=ly+i*44,pct=Math.round(x.value/total*100);ctx.fillStyle=x.color;ctx.fillRect(lx,y,12,12);ctx.fillStyle='#153b61';ctx.font='700 12px Arial';ctx.fillText(String(x.label).slice(0,20),lx+19,y+11);ctx.fillStyle='#637d93';ctx.font='11px Arial';ctx.fillText(`${x.value} • ${pct}%`,lx+19,y+27)})}
function drawLineDays(){let q=canvasCtx('chartDays');if(!q)return;let {ctx,w,h}=q,days={};requests.forEach(x=>{let k=(x.createdAt||'').slice(0,10);if(k)days[k]=(days[k]||0)+1});let keys=Object.keys(days).sort().slice(-14),vals=keys.map(k=>days[k]);if(!keys.length){ctx.fillStyle='#637d93';ctx.textAlign='center';ctx.fillText('Sem dados para exibir',w/2,h/2);return}let max=Math.max(1,...vals),left=40,right=18,top=22,bottom=38,pw=w-left-right,ph=h-top-bottom;ctx.strokeStyle='#b8cede';ctx.beginPath();ctx.moveTo(left,top+ph);ctx.lineTo(w-right,top+ph);ctx.stroke();let pts=vals.map((v,i)=>({x:left+(keys.length===1?pw/2:i*pw/(keys.length-1)),y:top+ph-(v/max)*ph}));ctx.strokeStyle='#287db8';ctx.lineWidth=3;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();pts.forEach((p,i)=>{ctx.fillStyle='#69a9d3';ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#153b61';ctx.textAlign='center';ctx.fillText(vals[i],p.x,p.y-9)});ctx.fillStyle='#637d93';ctx.font='10px Arial';keys.forEach((k,i)=>{if(keys.length<=7||i%2===0){let x=left+(keys.length===1?pw/2:i*pw/(keys.length-1));ctx.fillText(k.slice(5).replace('-','/'),x,h-14)}})}

window.addEventListener('resize',()=>{if(me&&can('dashboard')&&$('dashboard').classList.contains('active')){clearTimeout(window._dashResize);window._dashResize=setTimeout(scheduleDashboardDraw,180)}});
window.addEventListener('resize',()=>{if(window.innerWidth>1180)closeNav()});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(document.querySelector('.layout')?.classList.contains('open'))closeNav();else if($('modal')?.classList.contains('show'))closeModal()});
