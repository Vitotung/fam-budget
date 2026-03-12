import { useState, useEffect, useCallback } from "react";
import { db } from "./firebase";
import { doc, onSnapshot, setDoc, getDoc } from "firebase/firestore";

// ─── Firestore helpers ─────────────────────────────────────────────────────
const DOC_REF = () => doc(db, "budget", "shared");

async function saveData(data) {
  try {
    await setDoc(DOC_REF(), data);
  } catch (e) {
    console.error("Save failed", e);
  }
}

const DEFAULT_DATA = { transactions: [], wishes: [] };

// ─── Helpers ───────────────────────────────────────────────────────────────
function calcBalance(transactions) {
  return transactions.reduce(
    (sum, t) => (t.type === "deposit" ? sum + t.amount : sum - t.amount),
    0
  );
}

function sortedWishes(wishes) {
  return [...wishes].sort((a, b) => {
    const sa = (a.scoreMe || 0) + (a.scorePartner || 0);
    const sb = (b.scoreMe || 0) + (b.scorePartner || 0);
    return sb - sa;
  });
}

const STATUS_LABEL = {
  pending: "待評分",
  queued: "排隊中",
  done: "已購買",
};

const STATUS_COLOR = {
  pending: "#f59e0b",
  queued: "#6366f1",
  done: "#94a3b8",
};

// ─── Main App ──────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    // Real-time listener — auto updates on any device
    const unsub = onSnapshot(DOC_REF(), (snap) => {
      if (snap.exists()) {
        setData(snap.data());
      } else {
        setData(DEFAULT_DATA);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const update = useCallback(async (fn) => {
    setSyncing(true);
    setData((prev) => {
      const next = fn(prev);
      saveData(next).finally(() => setSyncing(false));
      return next;
    });
  }, []);

  if (loading)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          background: "#fdf8f3",
          fontFamily: "'Noto Serif TC', serif",
          color: "#b07c4f",
          fontSize: 18,
        }}
      >
        載入中…
      </div>
    );

  const balance = calcBalance(data.transactions);
  const activeWishes = sortedWishes(
    data.wishes.filter((w) => w.status === "queued")
  ).slice(0, 3);
  const topWish = activeWishes[0];

  return (
    <div
      style={{
        fontFamily: "'Noto Serif TC', 'Georgia', serif",
        background: "#fdf8f3",
        minHeight: "100vh",
        maxWidth: 480,
        margin: "0 auto",
        paddingBottom: 80,
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input, textarea, select { font-family: inherit; }
        button { cursor: pointer; font-family: inherit; }
        .card { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 2px 12px rgba(160,120,60,0.08); margin-bottom: 14px; }
        .tag { display: inline-block; padding: 2px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; }
        .input { width: 100%; border: 1.5px solid #e8ddd0; border-radius: 10px; padding: 10px 14px; font-size: 14px; background: #fdfaf7; outline: none; transition: border 0.2s; }
        .input:focus { border-color: #c8935a; }
        .btn { border: none; border-radius: 10px; padding: 10px 20px; font-size: 14px; font-weight: 600; transition: all 0.15s; }
        .btn-primary { background: #c8935a; color: #fff; }
        .btn-primary:hover { background: #b07c4f; }
        .btn-ghost { background: transparent; color: #b07c4f; border: 1.5px solid #e8ddd0; }
        .btn-ghost:hover { background: #fdf0e8; }
        .star { cursor: pointer; font-size: 20px; transition: transform 0.1s; }
        .star:hover { transform: scale(1.2); }
        .nav-btn { flex: 1; border: none; background: transparent; padding: 12px 0 8px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 11px; color: #b0987a; transition: color 0.15s; }
        .nav-btn.active { color: #c8935a; }
        .progress-bar { height: 8px; background: #f0e6d8; border-radius: 4px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #c8935a, #e8b070); border-radius: 4px; transition: width 0.5s ease; }
        .wish-card { background: #fff; border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(160,120,60,0.07); margin-bottom: 10px; border-left: 4px solid #e8ddd0; }
        .wish-card.top { border-left-color: #c8935a; }
        .section-title { font-size: 13px; font-weight: 700; color: #b07c4f; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 12px; }
        .amount-badge { background: #fdf0e8; color: #c8935a; border-radius: 8px; padding: 3px 10px; font-size: 13px; font-weight: 700; }
        .tx-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid #f5ede3; }
        .tx-row:last-child { border-bottom: none; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(80,50,20,0.35); display: flex; align-items: flex-end; justify-content: center; z-index: 100; }
        .modal { background: #fdf8f3; border-radius: 24px 24px 0 0; padding: 24px 20px 32px; width: 100%; max-width: 480px; max-height: 90vh; overflow-y: auto; }
        .modal-title { font-size: 18px; font-weight: 700; color: #6b4a2a; margin-bottom: 20px; }
        .label { font-size: 13px; color: #8a6a4a; font-weight: 600; margin-bottom: 6px; display: block; }
        .field { margin-bottom: 14px; }
        .sync-dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; display: inline-block; margin-left: 6px; animation: pulse 1s infinite; }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
      `}</style>

      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #6b4a2a 0%, #c8935a 100%)",
          padding: "28px 20px 20px",
          color: "#fff",
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: "0.15em",
            opacity: 0.75,
            marginBottom: 4,
            display: "flex",
            alignItems: "center",
          }}
        >
          家庭小金庫
          {syncing && <span className="sync-dot" />}
        </div>
        <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>
          NT$ {balance.toLocaleString()}
        </div>
        <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>當前餘額</div>
      </div>

      {/* Tab content */}
      <div style={{ padding: "16px 16px 0" }}>
        {tab === "dashboard" && (
          <Dashboard
            data={data}
            balance={balance}
            activeWishes={activeWishes}
            topWish={topWish}
            update={update}
            setTab={setTab}
          />
        )}
        {tab === "wallet" && (
          <Wallet data={data} balance={balance} update={update} />
        )}
        {tab === "wishes" && (
          <Wishes data={data} balance={balance} update={update} />
        )}
      </div>

      {/* Bottom Nav */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "100%",
          maxWidth: 480,
          background: "#fff",
          borderTop: "1px solid #f0e6d8",
          display: "flex",
          zIndex: 50,
        }}
      >
        {[
          { key: "dashboard", icon: "🏠", label: "總覽" },
          { key: "wallet", icon: "💰", label: "錢包" },
          { key: "wishes", icon: "✨", label: "願望" },
        ].map((n) => (
          <button
            key={n.key}
            className={`nav-btn ${tab === n.key ? "active" : ""}`}
            onClick={() => setTab(n.key)}
          >
            <span style={{ fontSize: 22 }}>{n.icon}</span>
            {n.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Dashboard ─────────────────────────────────────────────────────────────
function Dashboard({ data, balance, activeWishes, topWish, update, setTab }) {
  const monthlyDeposit = (() => {
    const now = new Date();
    return data.transactions
      .filter(
        (t) =>
          t.type === "deposit" &&
          new Date(t.date).getMonth() === now.getMonth() &&
          new Date(t.date).getFullYear() === now.getFullYear()
      )
      .reduce((s, t) => s + t.amount, 0);
  })();

  const avgMonthly = (() => {
    if (data.transactions.length === 0) return 0;
    const months = {};
    data.transactions
      .filter((t) => t.type === "deposit")
      .forEach((t) => {
        const key = t.date.slice(0, 7);
        months[key] = (months[key] || 0) + t.amount;
      });
    const vals = Object.values(months);
    return vals.length
      ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
      : 0;
  })();

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: "#b07c4f", fontWeight: 700, marginBottom: 6 }}>本月存入</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#6b4a2a" }}>NT$ {monthlyDeposit.toLocaleString()}</div>
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: "#b07c4f", fontWeight: 700, marginBottom: 6 }}>月均存入</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#6b4a2a" }}>NT$ {avgMonthly.toLocaleString()}</div>
        </div>
      </div>

      {topWish && (
        <div className="card" style={{ background: "linear-gradient(135deg, #fdf0e0, #fff8f0)", border: "1.5px solid #e8c898" }}>
          <div className="section-title">🎯 下一個目標</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#6b4a2a", marginBottom: 6 }}>{topWish.name}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <span className="amount-badge">NT$ {Number(topWish.price).toLocaleString()}</span>
            {topWish.url && (
              <a href={topWish.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#c8935a", textDecoration: "none" }}>🔗 查看商品</a>
            )}
          </div>
          {topWish.price > 0 && (
            <>
              <div className="progress-bar" style={{ marginBottom: 6 }}>
                <div className="progress-fill" style={{ width: `${Math.min(100, (balance / topWish.price) * 100)}%` }} />
              </div>
              <div style={{ fontSize: 12, color: "#b07c4f" }}>
                {balance >= topWish.price
                  ? "🎉 存夠了！可以購買"
                  : avgMonthly > 0
                  ? `還差 NT$ ${(topWish.price - balance).toLocaleString()}，約 ${Math.ceil((topWish.price - balance) / avgMonthly)} 個月`
                  : `還差 NT$ ${(topWish.price - balance).toLocaleString()}`}
              </div>
            </>
          )}
        </div>
      )}

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div className="section-title" style={{ margin: 0 }}>✨ Top 3 願望</div>
          <button className="btn btn-ghost" style={{ padding: "4px 12px", fontSize: 12 }} onClick={() => setTab("wishes")}>全部</button>
        </div>
        {activeWishes.length === 0 ? (
          <div style={{ color: "#c0a882", fontSize: 14, textAlign: "center", padding: "12px 0" }}>還沒有願望，快去新增！</div>
        ) : (
          activeWishes.map((w, i) => (
            <div key={w.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: i < activeWishes.length - 1 ? "1px solid #f5ede3" : "none" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", background: i === 0 ? "#c8935a" : "#e8ddd0", color: i === 0 ? "#fff" : "#b07c4f", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#4a3020", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.name}</div>
                <div style={{ fontSize: 12, color: "#b07c4f" }}>NT$ {Number(w.price).toLocaleString()} · ⭐ {(w.scoreMe || 0) + (w.scorePartner || 0)} 分</div>
              </div>
              <span className="tag" style={{ background: STATUS_COLOR[w.status] + "22", color: STATUS_COLOR[w.status] }}>{STATUS_LABEL[w.status]}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Wallet ────────────────────────────────────────────────────────────────
function Wallet({ data, balance, update }) {
  const EMPTY_FORM = { type: "deposit", who: "me", amount: "", note: "" };
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const openAdd = () => { setEditingId(null); setForm(EMPTY_FORM); setShowModal(true); };
  const openEdit = (t) => {
    setEditingId(t.id);
    setForm({ type: t.type, who: t.who, amount: String(t.amount), note: t.note || "" });
    setShowModal(true);
  };

  const submit = () => {
    if (!form.amount || isNaN(Number(form.amount))) return;
    update((prev) => ({
      ...prev,
      transactions: editingId
        ? prev.transactions.map((t) =>
            t.id === editingId
              ? { ...t, type: form.type, who: form.who, amount: Number(form.amount), note: form.note }
              : t
          )
        : [
            ...prev.transactions,
            { id: Date.now(), type: form.type, who: form.who, amount: Number(form.amount), note: form.note, date: new Date().toISOString() },
          ],
    }));
    setShowModal(false);
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const deleteTransaction = (id) => {
    update((prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== id) }));
    setShowModal(false);
  };

  const recent = [...data.transactions].reverse().slice(0, 30);

  return (
    <div>
      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 13, color: "#b07c4f", marginBottom: 4 }}>目前餘額</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: "#6b4a2a" }}>NT$ {balance.toLocaleString()}</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ 記錄</button>
      </div>

      <div className="card">
        <div className="section-title">交易紀錄</div>
        {recent.length === 0 ? (
          <div style={{ color: "#c0a882", fontSize: 14, textAlign: "center", padding: "16px 0" }}>還沒有紀錄</div>
        ) : (
          recent.map((t) => (
            <div key={t.id} className="tx-row" onClick={() => openEdit(t)} style={{ cursor: "pointer" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#4a3020" }}>
                  {t.type === "deposit" ? "💰" : "🛒"} {t.note || (t.type === "deposit" ? "存入" : "支出")}
                </div>
                <div style={{ fontSize: 12, color: "#b0987a", marginTop: 2 }}>
                  {t.who === "me" ? "我" : "老婆"} · {new Date(t.date).toLocaleDateString("zh-TW")}
                  <span style={{ marginLeft: 8, color: "#c8b090" }}>點擊編輯</span>
                </div>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: t.type === "deposit" ? "#10b981" : "#ef4444" }}>
                {t.type === "deposit" ? "+" : "-"}NT$ {t.amount.toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-title">{editingId ? "編輯交易" : "記錄交易"}</div>
            <div className="field">
              <label className="label">類型</label>
              <div style={{ display: "flex", gap: 8 }}>
                {[["deposit", "💰 存入"], ["expense", "🛒 支出"]].map(([v, l]) => (
                  <button key={v} className={`btn ${form.type === v ? "btn-primary" : "btn-ghost"}`} style={{ flex: 1 }} onClick={() => setForm((f) => ({ ...f, type: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="label">誰</label>
              <div style={{ display: "flex", gap: 8 }}>
                {[["me", "我"], ["partner", "老婆"]].map(([v, l]) => (
                  <button key={v} className={`btn ${form.who === v ? "btn-primary" : "btn-ghost"}`} style={{ flex: 1 }} onClick={() => setForm((f) => ({ ...f, who: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="label">金額（NT$）</label>
              <input className="input" type="number" placeholder="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">備註（選填）</label>
              <input className="input" placeholder="例：三月份存入" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {editingId && (
                <button className="btn btn-ghost" style={{ flex: 1, color: "#ef4444", borderColor: "#fca5a5" }} onClick={() => deleteTransaction(editingId)}>刪除</button>
              )}
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowModal(false)}>取消</button>
              <button className="btn btn-primary" style={{ flex: 2 }} onClick={submit}>{editingId ? "儲存" : "確認記錄"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Wishes ────────────────────────────────────────────────────────────────
function Wishes({ data, balance, update }) {
  const [showAdd, setShowAdd] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [filter, setFilter] = useState("active");
  const [form, setForm] = useState({ name: "", price: "", reason: "", who: "me", url: "" });
  const [purchaseWish, setPurchaseWish] = useState(null);
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseError, setPurchaseError] = useState("");

  const addWish = () => {
    if (!form.name) return;
    update((prev) => ({
      ...prev,
      wishes: [
        ...prev.wishes,
        {
          id: Date.now(),
          name: form.name,
          price: Number(form.price) || 0,
          reason: form.reason,
          who: form.who,
          url: form.url,
          scoreMe: 0,
          scorePartner: 0,
          status: "pending",
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setShowAdd(false);
    setForm({ name: "", price: "", reason: "", who: "me", url: "" });
  };

  const scoreWish = (id, key, value) => {
    update((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => w.id === id ? { ...w, [key]: value } : w),
    }));
  };

  const joinQueue = (id) => {
    update((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => w.id === id ? { ...w, status: "queued" } : w),
    }));
  };

  const initiatePurchase = (wish) => {
    setPurchaseWish(wish);
    setPurchaseAmount(String(wish.price || ""));
    setPurchaseError("");
  };

  const confirmPurchase = () => {
    if (!purchaseWish) return;
    const amount = Number(purchaseAmount) || 0;
    if (amount > balance) {
      setPurchaseError(`餘額不足！目前只有 NT$ ${balance.toLocaleString()}，再等等不要衝動 😅`);
      return;
    }
    update((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) =>
        w.id === purchaseWish.id ? { ...w, status: "done", actualPrice: amount } : w
      ),
      transactions: amount > 0
        ? [...prev.transactions, {
            id: Date.now(),
            type: "expense",
            who: "me",
            amount,
            note: `購買：${purchaseWish.name}`,
            date: new Date().toISOString(),
          }]
        : prev.transactions,
    }));
    setPurchaseWish(null);
    setShowDetail(null);
  };

  const deleteWish = (id) => {
    update((prev) => ({ ...prev, wishes: prev.wishes.filter((w) => w.id !== id) }));
    setShowDetail(null);
  };

  const displayed = sortedWishes(
    filter === "active"
      ? data.wishes.filter((w) => w.status !== "done")
      : data.wishes.filter((w) => w.status === "done")
  );

  const detailWish = showDetail ? data.wishes.find((w) => w.id === showDetail) : null;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {[["active", "進行中"], ["done", "已購買"]].map(([v, l]) => (
            <button key={v} className={`btn ${filter === v ? "btn-primary" : "btn-ghost"}`} style={{ padding: "6px 14px", fontSize: 13 }} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
        <button className="btn btn-primary" style={{ padding: "6px 16px" }} onClick={() => setShowAdd(true)}>+ 新增</button>
      </div>

      {displayed.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 20px", color: "#c0a882" }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>✨</div>
          <div>{filter === "active" ? "還沒有願望，快來新增！" : "還沒有購買的願望"}</div>
        </div>
      ) : (
        displayed.map((w, i) => (
          <div key={w.id} className={`wish-card ${i === 0 && filter === "active" && w.status === "queued" ? "top" : ""}`} onClick={() => setShowDetail(w.id)} style={{ cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                  {i === 0 && filter === "active" && w.status === "queued" && (
                    <span style={{ fontSize: 11, background: "#c8935a", color: "#fff", borderRadius: 4, padding: "1px 6px", fontWeight: 700 }}>TOP</span>
                  )}
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#4a3020" }}>{w.name}</div>
                </div>
                <div style={{ fontSize: 12, color: "#b0987a" }}>{w.who === "me" ? "我" : "老婆"}提議 · NT$ {Number(w.price).toLocaleString()}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#c8935a", marginBottom: 2 }}>⭐ {(w.scoreMe || 0) + (w.scorePartner || 0)}</div>
                <span className="tag" style={{ background: STATUS_COLOR[w.status] + "22", color: STATUS_COLOR[w.status] }}>{STATUS_LABEL[w.status]}</span>
              </div>
            </div>
            {w.reason && <div style={{ fontSize: 12, color: "#9a7a5a", fontStyle: "italic", marginTop: 4 }}>「{w.reason}」</div>}
            {w.price > 0 && filter === "active" && w.status === "queued" && (
              <div className="progress-bar" style={{ marginTop: 8 }}>
                <div className="progress-fill" style={{ width: `${Math.min(100, (balance / w.price) * 100)}%` }} />
              </div>
            )}
          </div>
        ))
      )}

      {/* Add modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
          <div className="modal">
            <div className="modal-title">新增願望 ✨</div>
            <div className="field">
              <label className="label">名稱 *</label>
              <input className="input" placeholder="例：掃地機器人" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">估計金額（NT$）</label>
              <input className="input" type="number" placeholder="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">誰提議的</label>
              <div style={{ display: "flex", gap: 8 }}>
                {[["me", "我"], ["partner", "老婆"]].map(([v, l]) => (
                  <button key={v} className={`btn ${form.who === v ? "btn-primary" : "btn-ghost"}`} style={{ flex: 1 }} onClick={() => setForm((f) => ({ ...f, who: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="label">購買連結（選填）</label>
              <input className="input" type="url" placeholder="https://..." value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">理由（選填）</label>
              <input className="input" placeholder="例：夏天客廳很悶，想讓家裡更舒服" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowAdd(false)}>取消</button>
              <button className="btn btn-primary" style={{ flex: 2 }} onClick={addWish}>新增</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {detailWish && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowDetail(null)}>
          <div className="modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div className="modal-title" style={{ margin: 0 }}>{detailWish.name}</div>
              <button onClick={() => setShowDetail(null)} style={{ border: "none", background: "none", fontSize: 22, color: "#b07c4f", lineHeight: 1 }}>×</button>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              <span className="amount-badge">NT$ {Number(detailWish.price).toLocaleString()}</span>
              <span className="tag" style={{ background: STATUS_COLOR[detailWish.status] + "22", color: STATUS_COLOR[detailWish.status] }}>{STATUS_LABEL[detailWish.status]}</span>
              <span className="tag" style={{ background: "#f0e8f8", color: "#7c5a9a" }}>{detailWish.who === "me" ? "我提議" : "老婆提議"}</span>
            </div>

            {detailWish.reason && (
              <div style={{ background: "#fdf5e8", border: "1px solid #e8ddd0", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 14, color: "#6b4a2a", fontStyle: "italic" }}>
                「{detailWish.reason}」
              </div>
            )}

            {detailWish.url && (
              <a href={detailWish.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", background: "#f0f8ff", border: "1px solid #c8e0f0", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 13, color: "#3a7ac8", textDecoration: "none", wordBreak: "break-all" }}>
                🔗 {detailWish.url}
              </a>
            )}

            {/* Scoring — only show if not yet purchased */}
            {detailWish.status !== "done" && (
              <div style={{ marginBottom: 16 }}>
                <div className="label">評分</div>
                {detailWish.status === "pending" && !(detailWish.scoreMe > 0 && detailWish.scorePartner > 0) && (
                  <div style={{ fontSize: 12, color: "#f59e0b", marginBottom: 8 }}>⚠️ 兩人都評分後，可以加入排隊</div>
                )}
                {detailWish.status === "pending" && detailWish.scoreMe > 0 && detailWish.scorePartner > 0 && (
                  <div style={{ fontSize: 12, color: "#10b981", marginBottom: 8 }}>✅ 兩人都評分了，可以加入排隊！</div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {[["scoreMe", "我的評分"], ["scorePartner", "老婆的評分"]].map(([key, label]) => (
                    <div key={key} style={{ background: "#fdf5e8", borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 12, color: "#b07c4f", marginBottom: 6 }}>{label}</div>
                      <div style={{ display: "flex", gap: 2 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span key={n} className="star" onClick={() => scoreWish(detailWish.id, key, n)}>
                            {n <= (detailWish[key] || 0) ? "⭐" : "☆"}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Already purchased info */}
            {detailWish.status === "done" && detailWish.actualPrice > 0 && (
              <div style={{ background: "#f0faf4", border: "1px solid #a7f0c4", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 14, color: "#2d6a4f" }}>
                ✅ 實際花費：NT$ {Number(detailWish.actualPrice).toLocaleString()}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button className="btn btn-ghost" style={{ flex: 1, color: "#ef4444", borderColor: "#fca5a5" }} onClick={() => deleteWish(detailWish.id)}>刪除</button>
              {detailWish.status === "pending" && !(detailWish.scoreMe > 0 && detailWish.scorePartner > 0) && (
                <button className="btn btn-ghost" style={{ flex: 2 }} onClick={() => setShowDetail(null)}>關閉</button>
              )}
              {detailWish.status === "pending" && detailWish.scoreMe > 0 && detailWish.scorePartner > 0 && (
                <button className="btn btn-primary" style={{ flex: 2 }} onClick={() => { joinQueue(detailWish.id); setShowDetail(null); }}>加入排隊</button>
              )}
              {detailWish.status === "queued" && (
                <button className="btn btn-primary" style={{ flex: 2 }} onClick={() => initiatePurchase(detailWish)}>購買</button>
              )}
              {detailWish.status === "done" && (
                <button className="btn btn-ghost" style={{ flex: 2 }} onClick={() => setShowDetail(null)}>關閉</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Purchase confirmation modal */}
      {purchaseWish && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-title">🛒 確認購買</div>
            <div style={{ background: "#fdf5e8", border: "1px solid #e8ddd0", borderRadius: 10, padding: 12, marginBottom: 20, fontSize: 14, color: "#6b4a2a" }}>
              <strong>{purchaseWish.name}</strong>
              <div style={{ fontSize: 12, color: "#b07c4f", marginTop: 4 }}>預估金額：NT$ {Number(purchaseWish.price).toLocaleString()}</div>
              <div style={{ fontSize: 12, color: "#b07c4f", marginTop: 2 }}>目前餘額：NT$ {balance.toLocaleString()}</div>
            </div>
            <div className="field">
              <label className="label">實際花費（NT$）</label>
              <input
                className="input"
                type="number"
                value={purchaseAmount}
                onChange={(e) => { setPurchaseAmount(e.target.value); setPurchaseError(""); }}
                style={{ fontSize: 18, fontWeight: 700, color: "#6b4a2a" }}
              />
              {purchaseError
                ? <div style={{ fontSize: 12, color: "#ef4444", marginTop: 6, fontWeight: 600 }}>{purchaseError}</div>
                : <div style={{ fontSize: 12, color: "#b07c4f", marginTop: 6 }}>確認後會自動新增一筆支出紀錄</div>
              }
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setPurchaseWish(null)}>取消</button>
              <button className="btn btn-primary" style={{ flex: 2 }} onClick={confirmPurchase}>確認購買</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
