let me=null,requests=[],advances=[],advancePanelDate='',advancePanelShift='',advanceLoading=false,products=[],materialMap=[],users=[],employees=[],employeeDirectory=[],staffMeta=[],wmsData=[],trainings=[],birthdays=[],reminders=[],teamTaskRecords=[],teamTaskDashboardRecords=[],teamTaskOverdue=[],teamTaskDuplicates=[],teamTaskDashboard=null,pcpData={mode:'weeklyPlan',headers:[],days:[],rows:[],fileName:'',importedAt:''},reportRows=[],pcpCalcRows=[],filter='ativos',stockFilter='ativos',currentId=null,timer=null,editingEmployeeOriginal='',editingUserOriginal='',editingWmsLocation='',editingTrainingId='',editingBirthdayId='',chartDrawToken=0,reminderNoticeVisibleUntil=0,reminderNoticeHiddenUntil=0,reminderNoticeTimer=null,reminderNoticeSignature='',teamAlertVisibleUntil=0,teamAlertHiddenUntil=0,teamAlertTimer=null,teamAlertSignature='',teamAlertMutedSignature='',teamAlertBaselinePending=true,readyAlertTimer=null,labelRequestAlertTimer=null,notificationsNeedBaseline=true,deferredNewRequests=[],notificationWindowStartedAt=Date.now();let codeSet=new Set();const scannedBadgeValues=new Map();const api='./api.php',preferredSiteUrl='http://172.21.154.209/SITE/',serverApiPath='C:\\xampp\\htdocs\\SITE\\api.php';
let requestSubmitBusy=false;
let appSettings={panelRefreshSeconds:60,lateAlertMinutes:30,executionAlertMinutes:30,reminderVisibleMinutes:1,reminderRepeatMinutes:5,teamAlertVisibleSeconds:60,teamAlertRepeatMinutes:5,readyAlertVisibleSeconds:30,labelRequestAlertVisibleSeconds:30,carimboFifoEnabled:true,hidePackageQuantityUntilStart:true},autoRefreshTimer=null,knownRequestIds=null,soundContext=null;
const $=id=>document.getElementById(id);function fmt(d){return new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}function sec(a,b){return Math.max(0,Math.floor((new Date(b)-new Date(a))/1000))}function dur(s){let h=Math.floor(s/3600);s%=3600;let m=Math.floor(s/60),x=s%60;return [h,m,x].map(n=>String(n).padStart(2,'0')).join(':')}function nowDate(){return new Date().toISOString().slice(0,10)}
function clock(){let d=new Date();$('hora').textContent=d.toLocaleTimeString('pt-BR');$('data').textContent=d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});requests.forEach(x=>{});}
function apiAddress(action){
    const raw=String(action||'');
    const parts=raw.split('&');
    const actionName=parts.shift()||'';
    let url=api+'?action='+encodeURIComponent(actionName);
    for(const part of parts){
        if(!part)continue;
        const eq=part.indexOf('=');
        if(eq<0){url+='&'+encodeURIComponent(part);continue}
        const key=part.slice(0,eq),value=part.slice(eq+1);
        url+='&'+encodeURIComponent(key)+'='+value;
    }
    return url;
}
async function readApiResponse(r){let raw=await r.text(),j;try{j=raw?JSON.parse(raw):{}}catch(_){if(r.status===404)throw new Error('API não encontrada. Confirme o arquivo '+serverApiPath+' e abra o sistema por '+preferredSiteUrl);if(/^\s*</.test(raw))throw new Error('O servidor devolveu uma página HTML em vez de JSON. Confirme se o arquivo se chama somente api.php.');throw new Error('Resposta inválida do servidor. Verifique o api.php.')}if(!r.ok||j.ok===false)throw new Error(j.error||('Erro HTTP '+r.status));return j}
async function apiCall(action,method='GET',body=null){return firebaseApiCall(action,method,body)}
async function apiUpload(action,formData){return firebaseApiUpload(action,formData)}
