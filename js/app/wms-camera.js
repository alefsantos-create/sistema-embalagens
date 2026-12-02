let wmsCameraSession=null,wmsCameraLibraryPromise=null;
function loadWmsCameraLibrary(){
 if(window.ZXingBrowser)return Promise.resolve(window.ZXingBrowser);
 if(wmsCameraLibraryPromise)return wmsCameraLibraryPromise;
 wmsCameraLibraryPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';script.async=true;
  const timeout=setTimeout(()=>fail(),20000);
  function fail(){clearTimeout(timeout);script.remove();wmsCameraLibraryPromise=null;reject(new Error('Não foi possível carregar o leitor. Confira a conexão e tente novamente.'));}
  script.onerror=fail;script.onload=()=>{clearTimeout(timeout);if(window.ZXingBrowser)resolve(window.ZXingBrowser);else fail();};document.head.appendChild(script);
 });return wmsCameraLibraryPromise;
}
function stopWmsCameraCapture(session){
 if(!session)return;
 try{const stopped=session.controls?.stop();stopped?.catch?.(()=>{});}catch(e){}
 session.stream?.getTracks().forEach(track=>track.stop());session.stream=null;
 const video=session.video;if(video)video.srcObject=null;
}
function closeWmsCamera(){
 const session=wmsCameraSession;wmsCameraSession=null;
 if(session){session.closed=true;stopWmsCameraCapture(session);}
 $('wmsCameraOverlay')?.remove();session?.trigger?.focus();
}
async function openWmsCamera(mode,trigger){
 if(!can('wms'))return alert('Você não possui liberação para esta tela.');
 if(mode!=='search'&&mode!=='withdraw')return;
 if(wmsMutationBusy||wmsQuickBusy||$('wmsWithdrawBtn')?.disabled)return;
 closeWmsCamera();
 const session={mode,trigger,closed:false,code:'',controls:null,stream:null};wmsCameraSession=session;
 const overlay=document.createElement('div');overlay.id='wmsCameraOverlay';overlay.className='wms-camera-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','wmsCameraTitle');overlay.onclick=event=>{if(event.target===overlay)closeWmsCamera();};
 overlay.innerHTML=`<div class="wms-camera-box"><div class="wms-camera-head"><h2 id="wmsCameraTitle">📷 ${mode==='search'?'Pesquisar barra palete':'Ler barra para baixa'}</h2><button class="btn" type="button" onclick="closeWmsCamera()" aria-label="Fechar câmera">×</button></div><p>Aponte a câmera para o código de barras da barra palete.</p><video id="wmsCameraVideo" autoplay muted playsinline></video><p id="wmsCameraStatus" role="status" aria-live="polite">Abrindo câmera...</p><div id="wmsCameraRead" class="hidden"><label for="wmsCameraCode">Confira a barra palete lida</label><input id="wmsCameraCode" readonly><button id="wmsCameraUse" class="btn primary" type="button" onclick="useWmsCameraCode()">${mode==='search'?'PESQUISAR':'CONTINUAR BAIXA'}</button></div><button id="wmsCameraRetry" class="btn" type="button" onclick="retryWmsCamera()">LER NOVAMENTE</button></div>`;
 document.body.appendChild(overlay);session.video=$('wmsCameraVideo');overlay.querySelector('button').focus();
 try{
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('Abra o sistema pelo endereço HTTPS e use um navegador com acesso à câmera.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
  if(session.closed||wmsCameraSession!==session){stream.getTracks().forEach(track=>track.stop());return;}session.stream=stream;
  const library=await loadWmsCameraLibrary();if(session.closed||wmsCameraSession!==session)return;
  $('wmsCameraStatus').textContent='Posicione o código inteiro na câmera e mantenha o celular firme.';
  const reader=new library.BrowserMultiFormatReader(undefined,{delayBetweenScanAttempts:150,delayBetweenScanSuccess:500});
  const controls=await reader.decodeFromStream(stream,session.video,(result,error,control)=>{
   if(session.closed||wmsCameraSession!==session){control?.stop();return;}
   if(!result||session.code)return;
   const code=String(result.getText()||'').trim();if(!code||code.length>200)return;
   session.code=code;session.controls=control;stopWmsCameraCapture(session);
   $('wmsCameraCode').value=code;$('wmsCameraRead').classList.remove('hidden');$('wmsCameraStatus').textContent='Código lido. Confira antes de continuar.';$('wmsCameraUse').focus();
  });
  if(session.closed||session.code||wmsCameraSession!==session){Promise.resolve(controls.stop()).catch(()=>{});return;}session.controls=controls;
 }catch(error){
  stopWmsCameraCapture(session);if(session.closed||wmsCameraSession!==session)return;
  const messages={NotAllowedError:'Permita o acesso à câmera nas configurações do navegador e tente novamente.',NotFoundError:'Nenhuma câmera foi encontrada neste aparelho.',NotReadableError:'A câmera está ocupada. Feche outros aplicativos que estejam usando a câmera.'};
  $('wmsCameraStatus').textContent=messages[error.name]||error.message||'Não foi possível abrir a câmera. Você pode digitar a barra no campo.';
 }
}
function retryWmsCamera(){
 const session=wmsCameraSession;if(session)openWmsCamera(session.mode,session.trigger);
}
function useWmsCameraCode(){
 const session=wmsCameraSession;if(!session||!session.code||session.closed)return;
 const {mode,code}=session;closeWmsCamera();
 if(mode==='search'){$('wmsSearch').value=code;renderWms();$('wmsSearchResult')?.scrollIntoView({behavior:'smooth',block:'nearest'});}
 else{$('wmsWithdrawBar').value=code;withdrawWmsByBar();}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)closeWmsCamera();});
window.addEventListener('pagehide',closeWmsCamera);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!wmsCameraSession&&$('modal')?.classList.contains('show'))closeModal();});
document.addEventListener('keydown',event=>{if(!wmsCameraSession)return;if(event.key==='Escape'){event.preventDefault();closeWmsCamera();return;}if(event.key==='Tab'){const items=[...$('wmsCameraOverlay').querySelectorAll('button,input')].filter(el=>!el.closest('.hidden')&&!el.disabled);const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
