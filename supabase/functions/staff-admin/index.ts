// Supabase Edge Function. Deploy with JWT gateway verification disabled; this
// handler verifies the access token and the administrator role itself.
// =====================================================
// 01 / サーバー接続設定・許可オリジン ▽
// =====================================================
const url = Deno.env.get("SUPABASE_URL")!;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const origin = "https://ams-v-livers.github.io";
const cors = {
  "Access-Control-Allow-Origin":origin,
  "Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Vary":"Origin",
  "Cache-Control":"no-store"
};
const reply = (data:unknown, status=200)=>Response.json(data, {
  status,
  headers:cors
});
class Problem extends Error {
  constructor(public status:number, message:string) {
    super(message);
  }
}
// =====================================================
// 02 / 管理者API通信 ▽
// =====================================================
async function api(path:string, method="GET", body?:unknown, token=service) {
  const r=await fetch(url+path, {
    method,
    headers: {
      apikey:service,
      Authorization:"Bearer "+token,
      "Content-Type":"application/json",
      Prefer:"return=representation"
    },
    body:body===undefined?undefined:JSON.stringify(body)
  });
  if(!r.ok)throw new Problem(r.status===401?401:r.status===409||r.status===422?409:502, "アカウント処理に失敗しました。登録済みIDや設定を確認してください。");
  const t=await r.text();
  return t?JSON.parse(t):null;
}
// =====================================================
// 03 / スタッフID・入力値検証 ▽
// =====================================================
const members="/rest/v1/staff_members";
const authUsers="/auth/v1/admin/users";
const eq=(id:string)=>"?user_id=eq."+encodeURIComponent(id);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reserved="admin@schritt.local";
function email(v:unknown) {
  const s=String(v??"").trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9._-]{0,63}@schritt\.local$/.test(s)||s===reserved)throw new Problem(400, "管理者以外の @schritt.local ID を指定してください。");
  return s;
}
function name(v:unknown) {
  const s=String(v??"").trim();
  if(!s||s.length>100)throw new Problem(400, "表示名は1〜100文字です。");
  return s;
}
function password(v:unknown) {
  if(typeof v!=="string"||v.length<12||v.length>128||!/[a-z]/i.test(v)||!/[0-9]/.test(v))throw new Problem(400, "パスワードは英字・数字を含む12〜128文字で設定してください。");
  return v;
}
// =====================================================
// 04 / スタッフ一覧 ▽
// =====================================================
async function list() {
  const all=[];
  for(let offset=0; ; offset+=100) {
    const rows=await api(members+"?select=user_id,display_name,enabled,role&order=user_id&limit=100&offset="+offset);
    all.push(...rows);
    if(rows.length<100)break;
  }
  const users=new Map();
  for(let page=1; ; page++) {
    const res=await api(authUsers+"?page="+page+"&per_page=100");
    for(const u of res.users||[])users.set(u.id, u.email);
    if((res.users||[]).length<100)break;
  }
  return all.map(m=>({
    ...m,
    email:users.get(m.user_id)||""
  }));
}
// =====================================================
// 05 / 管理者認証・新規発行・情報変更 ▽
// =====================================================
Deno.serve(async req=> {
  if(req.method==="OPTIONS")return new Response(null, {
    status:204,
    headers:cors
  });
  if(req.method!=="POST")return reply({
    message:"POST only"
  }, 405);
  try {
    if(req.headers.get("origin")!==origin)throw new Problem(403, "許可されていないアクセスです。");
    const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token)throw new Problem(401, "ログインしてください。");
    const user=await api("/auth/v1/user", "GET", undefined, token);
    const rows=await api(members+eq(user.id)+"&select=role,enabled");
    if(user.email!==reserved||rows?.[0]?.role!=="admin"||!rows[0].enabled)throw new Problem(403, "管理者のみ操作できます。");
    if(Number(req.headers.get("content-length")||0)>16000)throw new Problem(413, "入力が長すぎます。");
    const raw=await req.text();
    if(raw.length>16000)throw new Problem(413, "入力が長すぎます。");
    const b=JSON.parse(raw);
    if(b.action==="list")return reply({
      members:await list()
    });
    if(b.action==="create") {
      const em=email(b.email),
      dn=name(b.display_name),
      pw=password(b.password);
      const created=await api(authUsers, "POST", {
        email:em,
        password:pw,
        email_confirm:true
      });
      try {
        await api(members, "POST", {
          user_id:created.id,
          display_name:dn,
          role:"staff",
          enabled:true
        });
      }
      catch(e) {
        try {
          await api(authUsers+"/"+created.id, "DELETE");
        }catch {
          /* disabled orphan has no member row */
        }
        throw e;
      }
      return reply({
        ok:true
      });
    }
    if(b.action!=="update"||typeof b.user_id!=="string"||!uuid.test(b.user_id))throw new Problem(400, "不正な操作です。");
    const id=b.user_id,
    target=(await api(members+eq(id)+"&select=role,enabled"))?.[0];
    const targetUser=await api(authUsers+"/"+id);
    if(!target||target.role!=="staff"||targetUser.email===reserved||id===user.id)throw new Problem(403, "管理者アカウントは変更できません。");
    if(typeof b.enabled!=="boolean")throw new Problem(400, "利用状態を確認してください。");
    const dn=name(b.display_name),
    em=email(b.email);
    const authUpdate:Record<string,
    unknown>={};
    if(em!==targetUser.email) {
      authUpdate.email=em;
      authUpdate.email_confirm=true;
    }
    if(b.password!==undefined&&b.password!=="")authUpdate.password=password(b.password);
    if(!b.enabled)await api(members+eq(id), "PATCH", {
      enabled:false
    });
    if(Object.keys(authUpdate).length)await api(authUsers+"/"+id, "PUT", authUpdate);
    await api(members+eq(id), "PATCH", {
      display_name:dn,
      enabled:b.enabled
    });
    return reply({
      ok:true
    });
  }catch(e) {
    return reply({
      message:e instanceof Problem?e.message:"処理できませんでした。入力内容を確認してください。"
    }, e instanceof Problem?e.status:400);
  }
});
