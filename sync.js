/* ======================================================================
   sync.js — Engine Segerak Awan (Firebase Firestore)
   Guna bersama firebase-config.js (rujuk fail itu untuk setup).
   API: Sync.configured(), Sync.getCode(), Sync.setCode(code), Sync.clearCode(),
        Sync.setStatus(state), Sync.pull(), Sync.push(), Sync.manualSync(cb),
        Sync.syncOnLoad()
   ====================================================================== */
const Sync = (function(){

  const COLLECTION = "pos_stores";
  const CODE_KEY = "syncCode";

  const JSON_KEYS = ["products","categories","transactions","stockLog","activityLog"];
  const FLAT_KEYS = [
    "storeName","storeTagline","storeReg","storePhone","storeEmail","storeAddress",
    "currency","dateFormat","sysLang","lowStockThreshold","minPrice",
    "notifyLowStock","showInventoryValue","autoLogout","confirmLogout",
    "username","password"
  ];

  let db = null, ready = null, busy = false, debounceTimer = null, pollTimer = null;
  const origSetItem = localStorage.setItem.bind(localStorage);
  function rawSet(k, v){ origSetItem(k, v); }

  /* ---------- load Firebase SDK secara lazy ---------- */
  function loadScriptOnce(src){
    return new Promise((resolve, reject)=>{
      if(document.querySelector(`script[src="${src}"]`)){ resolve(); return; }
      const s = document.createElement("script");
      s.src = src;
      s.onload = ()=>resolve();
      s.onerror = ()=>reject(new Error("Gagal load " + src));
      document.head.appendChild(s);
    });
  }

  function configured(){
    return typeof FIREBASE_CONFIG !== "undefined" &&
      FIREBASE_CONFIG.apiKey && !String(FIREBASE_CONFIG.apiKey).startsWith("GANTI");
  }

  function ensureFirebase(){
    if(ready) return ready;
    ready = (async ()=>{
      if(!configured()) throw new Error("Firebase belum dikonfigurasi (lihat firebase-config.js)");
      await loadScriptOnce("https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js");
      await loadScriptOnce("https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore-compat.js");
      if(!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      db = firebase.firestore();
      return true;
    })();
    return ready;
  }

  /* ---------- kod stor ---------- */
  function getCode(){ return localStorage.getItem(CODE_KEY) || ""; }
  function setCode(code){
    rawSet(CODE_KEY, (code || "").trim());
    rawSet("syncAppliedVersion", "");
  }
  function clearCode(){
    rawSet(CODE_KEY, "");
    rawSet("syncAppliedVersion", "");
    setStatus("off");
  }
  function enabled(){ return configured() && !!getCode(); }

  /* ---------- kumpul / guna data ---------- */
  function collectData(){
    const data = {};
    JSON_KEYS.forEach(k => data[k] = localStorage.getItem(k) || "[]");
    FLAT_KEYS.forEach(k => data[k] = localStorage.getItem(k) || "");
    data._updatedAt = Date.now();
    return data;
  }
  function applyData(data){
    if(!data) return;
    JSON_KEYS.forEach(k => { if(data[k] !== undefined) rawSet(k, data[k]); });
    FLAT_KEYS.forEach(k => { if(data[k]) rawSet(k, data[k]); });
  }

  /* ---------- status UI (dot + label, header & settings) ---------- */
  function setStatus(state){
    const map = {
      off:     { color:"#c9bc9e", text:"Sync Off" },
      idle:    { color:"#7a9b6e", text:"Sync sedia" },
      syncing: { color:"#c2823f", text:"Menyegerak..." },
      synced:  { color:"#7a9b6e", text:"Disync" },
      error:   { color:"#b06a5a", text:"Sync gagal" }
    };
    const s = map[state] || map.off;
    document.querySelectorAll(".sync-dot").forEach(d=>{ d.style.background = s.color; });
    document.querySelectorAll(".sync-label").forEach(l=>{ l.textContent = s.text; l.style.color = s.color; });
  }

  /* ---------- PUSH ---------- */
  async function push(){
    if(!enabled() || busy) return false;
    busy = true;
    setStatus("syncing");
    try{
      await ensureFirebase();
      const data = collectData();
      await db.collection(COLLECTION).doc(getCode()).set(data, { merge:true });
      rawSet("syncAppliedVersion", String(data._updatedAt));
      rawSet("syncLastPush", new Date().toISOString());
      setStatus("synced");
      busy = false;
      return true;
    }catch(e){
      console.error("Sync push gagal:", e);
      setStatus("error");
      busy = false;
      return false;
    }
  }

  /* ---------- PULL (return true jika ada data baru diterapkan) ---------- */
  async function pull(){
    if(!enabled()) return false;
    setStatus("syncing");
    try{
      await ensureFirebase();
      const snap = await db.collection(COLLECTION).doc(getCode()).get();
      if(!snap.exists){
        setStatus("idle");
        return false;
      }
      const data = snap.data();
      const localVer = localStorage.getItem("syncAppliedVersion");
      const remoteVer = String(data._updatedAt || "");
      if(localVer !== remoteVer){
        applyData(data);
        rawSet("syncAppliedVersion", remoteVer);
        rawSet("syncLastPull", new Date().toISOString());
        setStatus("synced");
        return true;
      }
      setStatus("synced");
      return false;
    }catch(e){
      console.error("Sync pull gagal:", e);
      setStatus("error");
      return false;
    }
  }

  /* ---------- manual: push dahulu (hantar perubahan tempatan), pull selepas ---------- */
  function manualSync(cb){
    push().then(()=> pull()).then(()=>{ if(typeof cb === "function") cb(); });
  }

  /* ---------- auto push bila localStorage berubah (debounce 1.5s) ---------- */
  function attachAutoPush(){
    if(localStorage.setItem.__syncPatched) return;
    localStorage.setItem = function(key, val){
      origSetItem(key, val);
      if(JSON_KEYS.includes(key) || FLAT_KEYS.includes(key)){
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(()=> push(), 1500);
      }
    };
    localStorage.setItem.__syncPatched = true;
  }

  /* ---------- panggil pada window.onload setiap halaman utama ---------- */
  function syncOnLoad(){
    attachAutoPush();
    if(!configured()){ setStatus("off"); return; }
    if(!getCode()){ setStatus("off"); return; }
    setStatus("idle");

    pull().then(changed=>{
      if(changed) location.reload();
    });

    clearInterval(pollTimer);
    pollTimer = setInterval(()=>{
      pull().then(changed=>{ if(changed) location.reload(); });
    }, 25000);
  }

  return {
    configured, getCode, setCode, clearCode, enabled,
    setStatus, push, pull, manualSync, syncOnLoad
  };
})();