"""GitHub Actionsから管理者の初期発行・パスワード変更を行う。"""
import json
import os
import re
import urllib.request
import urllib.error

# =====================================================
# 01 / GitHub Secretsから取得する接続設定 ▽
# =====================================================
url = os.environ["SUPABASE_URL"].rstrip("/")
key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
password = os.environ["STAFF_ADMIN_PASSWORD"]
email = "admin@schritt.local"
if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", url):
    raise SystemExit("Invalid Supabase URL")
if len(password) < 12 or len(password) > 128 or not re.search(r"[A-Za-z]", password) or not re.search(r"[0-9]", password):
    raise SystemExit("Administrator password must contain letters and numbers and be 12–128 characters.")
if not key:
    raise SystemExit("Missing server-side key")

# =====================================================
# 02 / Supabase API通信 ▽
# =====================================================
def request(path, method="GET", data=None):
    req = urllib.request.Request(url + path, data=None if data is None else json.dumps(data).encode(), method=method,
        headers={"apikey":key,"Authorization":"Bearer " + key,"Content-Type":"application/json","Prefer":"return=representation"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw=resp.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raise SystemExit("Supabase request failed, HTTP " + str(e.code)) from None

# =====================================================
# 03 / 管理者アカウントの検索・発行 ▽
# =====================================================
page=1
matches=[]
while True:
    users=request("/auth/v1/admin/users?page="+str(page)+"&per_page=100")["users"]
    matches.extend(u for u in users if u.get("email","").lower()==email)
    if len(users)<100: break
    page+=1
if len(matches)>1: raise SystemExit("Duplicate administrator account")
if matches:
    user=matches[0]
    request("/auth/v1/admin/users/"+user["id"], "PUT", {"password":password,"email_confirm":True})
else:
    user=request("/auth/v1/admin/users","POST",{"email":email,"password":password,"email_confirm":True})
# =====================================================
# 04 / 管理者の権限登録 ▽
# =====================================================
uid=user["id"]
rows=request("/rest/v1/staff_members?user_id=eq."+uid+"&select=user_id")
if rows:
    request("/rest/v1/staff_members?user_id=eq."+uid,"PATCH",{"role":"admin","enabled":True})
else:
    request("/rest/v1/staff_members","POST",{"user_id":uid,"display_name":"管理者","role":"admin","enabled":True})
print("Administrator account provisioned. Credentials are not printed.")
