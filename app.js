'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const launch = $('launch');
  const destination = launch.href;
  let maintenance = false, fresh = false, request = 0, promptEvent = null;
  const set = (id, value, state='unknown') => { $(id).textContent=value; $(id).dataset.state=state; };
  const gate = () => {
    const disabled = maintenance || !navigator.onLine;
    if (disabled) { launch.removeAttribute('href'); launch.setAttribute('aria-disabled','true'); launch.tabIndex=0; }
    else { launch.href=destination; launch.removeAttribute('aria-disabled'); launch.removeAttribute('tabindex'); }
    $('maintenance').hidden = !maintenance && navigator.onLine && fresh;
    $('maintenance').textContent = maintenance ? 'Maintenance portal aktif. Hubungi pengelola sebelum membuka CRM.' : !navigator.onLine ? 'Perangkat offline. Portal dan checklist tersedia dari cache; CRM memerlukan koneksi.' : 'Status maintenance belum terverifikasi. Akses CRM langsung masih tersedia; gunakan sesuai arahan pengelola.';
  };
  launch.addEventListener('click', e => { if (maintenance || !navigator.onLine) e.preventDefault(); });
  const update = async () => {
    const id=++request; fresh=false;
    set('network', navigator.onLine?'Online (indikasi perangkat)':'Offline', navigator.onLine?'good':'warn');
    gate(); $('refresh').disabled=true;
    set('hosting','Memeriksa…');
    const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(), 6000);
    try {
      const res=await fetch(new URL('status.json', location.href),{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      if (!res.ok) throw new Error('HTTP '+res.status);
      const s=await res.json();
      if(s.schema!==1 || typeof s.maintenance!=='boolean' || typeof s.crmVersionReported!=='string' || s.crmVersionReported.length>60 || typeof s.message!=='string' || s.message.length>300 || s.backendStatus!=='unverified') throw new Error('Invalid status');
      if(id!==request) return;
      fresh=true; maintenance=s.maintenance;
      set('hosting','Respons HTTP '+res.status+' diterima','good');
      $('crmVersion').textContent=s.crmVersionReported;
      $('checked').textContent='Diperiksa '+new Date().toLocaleTimeString('id-ID');
      gate(); if(maintenance && s.message) $('maintenance').textContent='Maintenance portal: '+s.message;
    } catch (err) {
      if(id!==request) return;
      set('hosting',navigator.onLine?'Tidak dapat diverifikasi':'Tidak tersedia offline','warn');
      $('checked').textContent='Percobaan '+new Date().toLocaleTimeString('id-ID');
      gate();
    } finally { clearTimeout(timer); if(id===request) $('refresh').disabled=false; }
  };
  $('refresh').addEventListener('click',update);
  window.addEventListener('online',update);window.addEventListener('offline',update);
  window.addEventListener('pageshow',update);
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;$('install').hidden=false;});
  $('install').addEventListener('click',async()=>{if(!promptEvent)return;const p=promptEvent;promptEvent=null;$('install').hidden=true;try{await p.prompt();await p.userChoice;}catch{ $('installHelp').textContent='Gunakan menu instalasi pada browser.'; }});
  window.addEventListener('appinstalled',()=>{$('install').hidden=true;$('installHelp').textContent='Portal telah dipasang pada perangkat.';});
  if(matchMedia('(display-mode: standalone)').matches) $('installHelp').textContent='Portal dibuka dalam mode aplikasi.';
  if(navigator.serviceWorker){
    const readyTimeout=setTimeout(()=>set('offlineCache','Belum dapat diverifikasi','warn'),12000);
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(async()=>{
      const registration=await navigator.serviceWorker.ready; clearTimeout(readyTimeout);
      const channel=new MessageChannel(); const timer=setTimeout(()=>set('offlineCache','Belum dapat diverifikasi','warn'),3000);
      channel.port1.onmessage=e=>{clearTimeout(timer);set('offlineCache',e.data?.ready?'Shell portal tersimpan':'Cache belum lengkap',e.data?.ready?'good':'warn');};
      registration.active.postMessage({type:'VERIFY_SHELL'},[channel.port2]);
    }).catch(()=>{clearTimeout(readyTimeout);set('offlineCache','Cache gagal disiapkan','warn');});
  } else set('offlineCache','Browser tidak mendukung','warn');
  const tasks=['Terima penugasan dan briefing','Periksa tindak lanjut pelanggan','Catat hasil kunjungan di CRM','Rekonsiliasi modem sesuai SOP','Periksa laporan dan sinkronisasi'];
  const day=()=>new Date().toLocaleDateString('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'});
  const key='ira-portal-checklist-v1'; let state={day:day(),done:[]}, storage=true;
  try{const old=JSON.parse(localStorage.getItem(key)||'null');if(old && old.day===state.day && Array.isArray(old.done))state.done=[...new Set(old.done.filter(i=>Number.isInteger(i)&&i>=0&&i<tasks.length))];}catch{storage=false;}
  function save(){try{localStorage.setItem(key,JSON.stringify(state));storage=true;}catch{storage=false;} $('workStatus').textContent=storage?'Checklist lokal tersimpan pada perangkat.':'Penyimpanan lokal tidak tersedia. Checklist hanya berlaku selama halaman terbuka.';}
  function render(){ $('workList').replaceChildren();tasks.forEach((t,i)=>{const label=document.createElement('label');label.className='task';const cb=document.createElement('input');cb.type='checkbox';cb.checked=state.done.includes(i);cb.addEventListener('change',()=>{if(state.day!==day())state={day:day(),done:[]};state.done=cb.checked?[...new Set([...state.done,i])]:state.done.filter(v=>v!==i);save();render();});label.append(cb,document.createTextNode(t));$('workList').append(label);});$('workCount').textContent=state.done.length+'/'+tasks.length;}
  $('resetWork').addEventListener('click',()=>{state={day:day(),done:[]};save();render();});render();if(!storage)$('workStatus').textContent='Penyimpanan lokal belum tersedia.';
  window.addEventListener('focus',()=>{if(state.day!==day()){state={day:day(),done:[]};save();render();} });
  update();
})();
