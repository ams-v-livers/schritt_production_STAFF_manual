// =====================================================
// 00 / 必須ファイルの読み込み（ES Modules） ▽
// =====================================================
import "./staff-config.js";
import "./booth-tool.js";
import { initStaffLibrary } from "./staff-library.js";

(() => {
  "use strict";
  // =====================================================
  // 01 / 接続設定・共通変数 ▽
  // =====================================================
  const $=id=>document.getElementById(id);
  const cfg=window.STAFF_CONFIG||{};
  let url="",
  key="",
  session=null,
  member=null,
  theme="system",
  started=false,
  refreshing=null;
  const revisions=new Map(),
  urls=new Map(),
  pendingFiles=new Map();
  const media=matchMedia("(prefers-color-scheme: dark)");
  const errMsg=e=>e?.message||"通信に失敗しました。";
  // ログインIDを内部認証用アドレスへ変換する。
  // 既存の @schritt.local 付きIDも使用可能。
  function normalizeLoginId(value) {
    const id = String(value ?? "").trim().toLowerCase().replace(/@schritt\.local$/, "");
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(id)) {
      throw new Error("ログインIDは英数字で始め、英数字・._- の64文字以内で入力してください。");
    }
    return id + "@schritt.local";
  }

  function status(s) {
    $("auth-status").textContent=s;
  }
  // =====================================================
  // 02 / Supabase接続設定の確認 ▽
  // =====================================================
  function checkConfig() {
    try {
      const u=new URL(cfg.url);
      if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname))return false;
      url=u.origin;
    }catch {
      return false;
    }
    key=String(cfg.publishableKey||"").trim();
    if(key.startsWith("sb_publishable_")) return true;
    try {
      const p=JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return p.role==="anon";
    }catch {
      return false;
    }
  }
  // =====================================================
  // 03 / API通信・ログインセッション ▽
  // =====================================================
  async function request(path, {
    method="GET",
    body,
    auth=true,
    headers={},
    binary=false,
    raw=false
  }
  ={}) {
    if(auth) await refresh();
    const h= {
      apikey:key,
      ...headers
    };
    if(auth)h.Authorization="Bearer "+session.access_token;
    if(body!==undefined&&!raw) {
      h["Content-Type"]="application/json";
      body=JSON.stringify(body);
    }
    const res=await fetch(url+path, {
      method,
      headers:h,
      body,
      cache:"no-store",
      referrerPolicy:"no-referrer"
    });
    if(!res.ok) {
      let e={};
      try {
        e=await res.json();
      } catch {}
      const error = new Error(e.msg || e.message || e.error_description || "通信エラー " + res.status);
      error.code = e.error_code || e.code || "";
      error.httpStatus = res.status;
      throw error;
    }
    if(binary)return res.blob();
    const t=await res.text();
    return t?JSON.parse(t):null;
  }
  function setSession(s) {
    if(!s?.access_token||!s.refresh_token||!s.user?.id)throw new Error("ログイン情報を取得できません。");
    session= {
      ...s,
      until:Date.now()+Math.max(0, Number(s.expires_in||3600)-60)*1000
    };
  }
  async function refresh() {
    if(!session)throw new Error("ログインしてください。");
    if(Date.now()<session.until)return;
    if(!refreshing)refreshing=(async()=> {
      try {
        setSession(await request("/auth/v1/token?grant_type=refresh_token", {
          method:"POST",
          body: {
            refresh_token:session.refresh_token
          },
          auth:false
        }));
      }catch(e) {
        location.reload();
        throw e;
      }finally {
        refreshing=null;
      }
    })();
    await refreshing;
  }
  const rest=(table, query="", opts={})=>request("/rest/v1/"+table+query, opts);
  const eq=(field, v)=>field+"=eq."+encodeURIComponent(v);
  // =====================================================
  // 04 / スタッフのアクセス権限 ▽
  // =====================================================
  async function confirmMember() {
    const rows=await rest("staff_members", "?select=user_id,display_name,enabled,role&"+eq("user_id", session.user.id));
    if(!rows?.length||!rows[0].enabled)throw new Error("このアカウントに運営資料室の利用権限がありません。");
    return rows[0];
  }
  // =====================================================
  // 05 / 個人別テーマ設定 ▽
  // =====================================================
  function actualTheme() {
    return theme==="system"?(media.matches?"dark":"light"):theme;
  }
  function applyTheme() {
    document.documentElement.dataset.staffTheme=actualTheme();
    $("staff-theme").value=theme;
    const frame=$("booth-frame");
    if(frame?.contentWindow)frame.contentWindow.postMessage({
      type:"staff-theme",
      theme:actualTheme()
    }, "*");
  }
  media.addEventListener("change", ()=> {
    if(theme==="system")applyTheme();
  });
  // =====================================================
  // 06 / 共有資料の取得 ▽
  // =====================================================
  async function loadDocs() {
    const documents=[];
    for(let offset=0; ; offset+=100) {
      const rows=await rest("staff_documents", "?select=id,payload,revision&order=id.asc&limit=100&offset="+offset);
      if(!Array.isArray(rows))throw new Error("資料を取得できません。");
      for(const row of rows) {
        if(row.payload?.id!==row.id)throw new Error("資料データの形式が不正です。");
        revisions.set(row.id, row.revision);
        documents.push(row.payload);
      }
      if(rows.length<100)break;
    }
    return documents;
  }
  // =====================================================
  // 07 / 非公開画像・添付ファイル ▽
  // =====================================================
  const tokenPattern=/staff-file:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;
  const validToken=/^staff-file:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
  async function uploadData(data) {
    const m=/^data:(image\/(?:png|jpeg|webp|gif)|application\/octet-stream);base64,([A-Za-z0-9+/=]+)$/i.exec(data);
    if(!m)throw new Error("対応していないファイル形式です。");
    const bytes=Uint8Array.from(atob(m[2]), c=>c.charCodeAt(0));
    if(bytes.length>(m[1].startsWith("image/")?5:10)*1024*1024)throw new Error("ファイル容量の上限を超えています。");
    const id=crypto.randomUUID();
    await request("/storage/v1/object/staff-files/"+id, {
      method:"POST",
      body:bytes,
      raw:true,
      headers: {
        "Content-Type":m[1],
        "x-upsert":"false"
      }
    });
    return "staff-file:"+id;
  }
  // =====================================================
  // 08 / 資料の保存・削除 ▽
  // =====================================================
  async function saveDocument(doc) {
    const copy=JSON.parse(JSON.stringify(doc));
    // 新しい添付データは非公開ストレージに保存し、資料にはファイルIDだけを記録する。
    const matches=[...new Set(copy.content.match(/data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+/gi)||[])];
    for(const data of matches)copy.content=copy.content.split(data).join(await uploadData(data));
    for(const f of copy.attachments||[]) {
      if(f.data?.startsWith("data:"))f.data=await uploadData(f.data);
    }
    if(new TextEncoder().encode(JSON.stringify(copy)).length>1900000)throw new Error("本文が大きすぎます。");
    const revision=revisions.get(copy.id);
    const opts= {
      method:revision===undefined?"POST":"PATCH",
      headers: {
        Prefer:"return=representation"
      },
      body: {
        id:copy.id,
        payload:copy,
        revision:revision===undefined?1:revision+1
      }
    };
    const rows=await rest("staff_documents", revision===undefined?"":"?"+eq("id", copy.id)+"&"+eq("revision", revision), opts);
    if(!rows?.length)throw new Error("他のスタッフが更新したか、権限が変更されました。編集内容を控えて再ログインしてください。");
    revisions.set(copy.id, rows[0].revision);
    return copy;
  }
  async function deleteDocument(id) {
    const rev=revisions.get(id);
    const rows=await rest("staff_documents", "?"+eq("id", id)+"&"+eq("revision", rev), {
      method:"DELETE",
      headers: {
        Prefer:"return=representation"
      }
    });
    if(!rows?.length)throw new Error("他のスタッフが更新したか、権限が変更されました。再ログインしてください。");
    revisions.delete(id);
  }
  // =====================================================
  // 09 / 非公開ファイルの取得 ▽
  // =====================================================
  async function fetchPrivate(token) {
    if(urls.has(token))return;
    if(pendingFiles.has(token))return pendingFiles.get(token);
    const m=validToken.exec(token);
    if(!m)return;
    const task=(async()=> {
      try {
        const blob=await request("/storage/v1/object/authenticated/staff-files/"+m[1], {
          binary:true
        });
        urls.set(token, {
          url:URL.createObjectURL(blob),
          type:blob.type
        });
      }finally {
        pendingFiles.delete(token);
      }
    })();
    pendingFiles.set(token, task);
    return task;
  }
  async function prepareDocument(doc) {
    const tokens=new Set([...(doc.content||"").matchAll(tokenPattern)].map(x=>x[0]));
    for(const f of doc.attachments||[])if(validToken.test(f.data||""))tokens.add(f.data);
    await Promise.allSettled([...tokens].map(fetchPrivate));
  }
  function resolveFile(token, mode) {
    const f=urls.get(token);
    if(!f)return "";
    if(mode==="image"&&!/^image\/(?:png|jpeg|webp|gif)$/i.test(f.type))return "";
    return f.url;
  }
  // =====================================================
  // 10 / BOOTH業務ツール ▽
  // =====================================================
  function calculator(frame) {
    // 計算ツールには認証情報・内部資料を渡さない。
    frame.addEventListener("load", ()=>frame.contentWindow?.postMessage({
      type:"staff-theme",
      theme:actualTheme()
    }, "*"));
    frame.srcdoc=window.STAFF_BOOTH_HTML;
  }
  window.staffPortal= {
    saveDocument,
    deleteDocument,
    prepareDocument,
    resolveFile,
    calculator
  };
  // =====================================================
  // 11 / ログイン・ログアウト ▽
  // =====================================================
  $("auth-form").addEventListener("submit", async e=> {
    e.preventDefault();
    if(started)return;
    started=true;
    $("auth-submit").disabled=true;
    let stage = "接続設定";
    status("認証しています…");
    try {
      if(!checkConfig())throw new Error("管理者によるSupabase接続設定が必要です。");
      stage = "ID・パスワード認証";
      setSession(await request("/auth/v1/token?grant_type=password", {
        method:"POST",
        auth:false,
        body: {
          email:normalizeLoginId($("auth-email").value),
          password:$("auth-password").value
        }
      }));
      $("auth-password").value="";
      stage = "スタッフ権限確認";
      member=await confirmMember();
      stage = "個人設定の取得";
      const pref=await rest("staff_preferences", "?select=theme&"+eq("user_id", member.user_id));
      theme=["light", "dark", "system"].includes(pref?.[0]?.theme)?pref[0].theme:"system";
      stage = "資料データの取得";
      const documents=await loadDocs();
      stage = "画面の初期化";
      $("staff-name").textContent=member.display_name;
      $("staff-admin-open").hidden=member.role!=="admin"||session.user.email!=="admin@schritt.local";
      applyTheme();
      initStaffLibrary(documents);
      $("auth-view").hidden=true;
      $("staff-shell").hidden=false;
      status("");
      setInterval(async()=> {
        try {
          await confirmMember();
        }catch {
          location.reload();
        }
      }, 60000);
    }catch(e) {
      session=null;
      member=null;
      const detail = e.code === "invalid_credentials"
        ? "ログインIDまたはパスワードが一致しません。"
        : e.code === "email_not_confirmed"
          ? "アカウントが確認済みになっていません。"
          : errMsg(e);
      status("ログイン失敗 / " + stage + "：" + detail);
      started=false;
      $("auth-submit").disabled=false;
      $("auth-password").value="";
    }
  });
  $("staff-theme").addEventListener("change", async e=> {
    const prior=theme;
    theme=e.target.value;
    applyTheme();
    e.target.disabled=true;
    try {
      await rest("staff_preferences", "?on_conflict=user_id", {
        method:"POST",
        headers: {
          Prefer:"resolution=merge-duplicates,return=minimal"
        },
        body: {
          user_id:member.user_id,
          theme
        }
      });
    }
    catch(error) {
      theme=prior;
      applyTheme();
      alert("テーマを保存できませんでした。"+errMsg(error));
    }
    finally {
      e.target.disabled=false;
    }
  });
  $("staff-logout").addEventListener("click", async()=> {
    $("staff-shell").hidden=true;
    for(const f of urls.values())URL.revokeObjectURL(f.url);
    try {
      await request("/auth/v1/logout", {
        method:"POST"
      });
    }catch{}
    session=null;
    location.reload();
  });
  // =====================================================
  // 12 / 管理者専用スタッフ管理 ▽
  // =====================================================
  let selectedStaff=null;
  let staffListBusy=false;
  let staffSaveBusy=false;
  const adminCall=(body)=>request("/functions/v1/staff-admin", {
    method:"POST",
    body
  });
  function adminStatus(s) {
    $("staff-admin-status").textContent=s;
  }
  function selectStaff(row) {
    selectedStaff=row?.user_id||null;
    $("staff-admin-form-title").textContent=row?"スタッフ情報を編集":"新規スタッフ";
    $("staff-admin-name").value=row?.display_name||"";
    $("staff-admin-email").value=(row?.email||"").replace(/@schritt\.local$/i, "");
    $("staff-admin-password").value="";
    $("staff-admin-password").required=!row;
    $("staff-admin-enabled").value=String(row?.enabled??true);
    $("staff-admin-enabled").disabled=!row;
  }
  async function staffList() {
    if(staffListBusy)return;
    staffListBusy=true;
    try {
      const r=await adminCall({
        action:"list"
      });
      const rows=r.members.map(m=> {
        const wrap=document.createElement("div");
        wrap.className="attachment-edit";
        const desc=document.createElement("span"),
        title=document.createElement("b"),
        detail=document.createElement("small");
        title.textContent=m.display_name;
        detail.textContent=(m.email||"").replace(/@schritt\.local$/i, "")+" / "+(m.enabled?"有効":"停止")+(m.role==="admin"?" / 管理者":"");
        desc.append(title, detail);
        wrap.append(desc);
        if(m.role!=="admin"&&m.email!=="admin@schritt.local") {
          const btn=document.createElement("button");
          btn.type="button";
          btn.className="button small secondary";
          btn.textContent="編集";
          btn.addEventListener("click", ()=> {
            if(!staffSaveBusy) {
              selectStaff(m);
              adminStatus("");
            }
          });
          wrap.append(btn);
        }
        return wrap;
      });
      $("staff-admin-list").replaceChildren(...rows);
    }finally {
      staffListBusy=false;
    }
  }
  $("staff-admin-open").addEventListener("click", async()=> {
    if(member?.role!=="admin")return;
    selectStaff(null);
    adminStatus("読み込んでいます…");
    $("staff-admin-dialog").showModal();
    try {
      await staffList();
      adminStatus("");
    }catch(e) {
      adminStatus(errMsg(e));
    }
  });
  $("staff-admin-close").addEventListener("click", ()=> {
    if(!staffSaveBusy) {
      $("staff-admin-password").value="";
      $("staff-admin-dialog").close();
    }
  });
  $("staff-admin-dialog").addEventListener("cancel", e=> {
    if(staffSaveBusy)e.preventDefault();
    else $("staff-admin-password").value="";
  });
  $("staff-admin-new").addEventListener("click", ()=> {
    if(!staffSaveBusy) {
      selectStaff(null);
      adminStatus("");
    }
  });
  // =====================================================
  // 13 / スタッフ登録・更新 ▽
  // =====================================================
  $("staff-admin-form").addEventListener("submit", async e=> {
    e.preventDefault();
    if(staffSaveBusy)return;
    staffSaveBusy=true;
    const btn=$("staff-admin-save");
    btn.disabled=true;
    adminStatus("保存中…");
    const payload= {
      action:selectedStaff?"update":"create",
      user_id:selectedStaff,
      display_name:$("staff-admin-name").value,
      email:$("staff-admin-email").value,
      password:$("staff-admin-password").value,
      enabled:$("staff-admin-enabled").value==="true"
    };
    try {
      payload.email = normalizeLoginId(payload.email);
      await adminCall(payload);
      selectStaff(null);
      adminStatus("保存しました。");
      await staffList();
    }
    catch(e) {
      adminStatus(errMsg(e));
    }
    finally {
      $("staff-admin-password").value="";
      btn.disabled=false;
      staffSaveBusy=false;
    }
  });
  if (!checkConfig()) {
    status("初期設定待ち：管理者がSupabaseの接続設定を行ってください。");
  } else {
    status("");
    $("auth-submit").disabled = false;
  }
})();
