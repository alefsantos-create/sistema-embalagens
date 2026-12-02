const firebaseConfig={apiKey:"AIzaSyBl5yJpYFi4lNWl7zJeliPj627uPCQKkts",authDomain:"sistema-embalagens-2c2e4.firebaseapp.com",databaseURL:"https://sistema-embalagens-2c2e4-default-rtdb.firebaseio.com",projectId:"sistema-embalagens-2c2e4",storageBucket:"sistema-embalagens-2c2e4.firebasestorage.app",messagingSenderId:"1002661604792",appId:"1:1002661604792:web:11e5fcfe91e46744a2734d"};
firebase.initializeApp(firebaseConfig);
const FB=firebase.database(), FBA=firebase.auth();
const FBMAP={
 list:'requests',listAdvances:'advances',listUsers:'profiles',listEmployees:'employees',employeeDirectory:'employee_directory',
 listProducts:'products',listMaterialMap:'material_map',listWms:'wms',listTrainings:'trainings',listBirthdays:'birthdays',
 listReminders:'reminders',listPersonalReminders:'reminders',listTeamTasks:'team_tasks',listPcp:'pcp',
 staffMeta:'employees',getSettings:'settings',listCodes:'codes'
};
const fbArr=v=>!v?[]:(Array.isArray(v)?v.filter(Boolean):Object.values(v));
const fbObj=v=>v||{};
const fbNorm=v=>String(v??'').trim();
const fbCode=v=>fbNorm(v).replace(/\D/g,'').replace(/^0+(?=\d)/,'');
const fbNow=()=>new Date().toISOString();
let fbSystemUser=null;
