async function fbRead(path){return (await FB.ref(path).once('value')).val()}
async function fbWrite(path,val){if(val&&typeof val==='object'){if(/^requests\//.test(String(path)))val=fbPreparePanelRequest(val);else if(/^advances\//.test(String(path)))val=fbPreparePanelAdvance(val)}await FB.ref(path).set(val);if(path==='employees'||path==='employee_directory')invalidateEmployeeLookup();return val}
async function fbPush(path,val){if(val&&typeof val==='object'){if(path==='requests')val=fbPreparePanelRequest(val);else if(path==='advances')val=fbPreparePanelAdvance(val)}let r=FB.ref(path).push();await r.set(val);return {...val,id:val.id||r.key}}
async function fbFind(path,id){
 if(id!==null&&id!==undefined&&String(id)&&!/[.#$\[\]\/]/.test(String(id))){let direct=await fbRead(path+'/'+String(id));if(direct&&typeof direct==='object'&&String(direct.id??id)===String(id))return {key:String(id),row:direct};}
 let v=await fbRead(path), entries=v&&typeof v==='object'?Object.entries(v):[];
 for(let [k,x] of entries) if(x&&String(x.id??k)===String(id)) return {key:k,row:x};
 return null;
}
