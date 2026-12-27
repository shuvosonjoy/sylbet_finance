import { useEffect, useRef, useState } from 'react';
import { P, T, tk, orderProfit, summarize, delta } from './logic.js';
import { FACTORIES } from './logic.js';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const blank = me => ({ date: today(), amount: '', cost: '', pack: '', trans: '', ship: '', who: me || P[0], factory: '', cust: '', prod: '', note: '' });
const Row = ({ a, b, children, onClick }) => <div className={onClick ? 'row tap' : 'row'} onClick={onClick}
  role={onClick && 'button'} tabIndex={onClick && 0} onKeyDown={onClick && (e => e.key === 'Enter' && onClick())}><span>{a}</span><b>{b}</b>{children}</div>;
const signed = x => (x > 0 ? '+' : '') + tk(x);

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [rows, setRows] = useState([]);
  const [view, setView] = useState('home');
  const [type, setType] = useState(null);
  const [form, setForm] = useState(blank);
  const [login, setLogin] = useState({ name: P[0], password: '' });
  const [month, setMonth] = useState(today().slice(0, 7));
  const [msg, setMsg] = useState('');
  const [warn, setWarn] = useState('');
  const [busy, setBusy] = useState(false);
  const modal = useRef(), book = useRef();
  const [ledger, setLedger] = useState(null);
  const [own, setOwn] = useState(false);
  const me = token ? JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).name : '';

  const logout = () => { localStorage.removeItem('token'); setToken(null); setRows([]); };
  async function api(path, method = 'GET', body) {
    const res = await fetch('/api' + path, { method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token } });
    const data = await res.json();
    if (res.status === 401 && path !== '/login') logout();
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  async function run(fn) {
    setBusy(true); setMsg('');
    try { await fn(); } catch (e) { setMsg(e.message); }
    setBusy(false);
  }
  const load = async () => setRows(await api('/entries'));
  useEffect(() => { if (token) run(load); }, [token]);

  if (!token) return (
    <main className="login"><h1>Sylbet Finance</h1><small>Money and profit for Sonjoy and Ashraful</small>
      <form onSubmit={e => { e.preventDefault(); run(async () => {
        const d = await api('/login', 'POST', login); localStorage.setItem('token', d.token); setToken(d.token); }); }}>
        <select value={login.name} onChange={e => setLogin({ ...login, name: e.target.value })}>{P.map(p => <option key={p}>{p}</option>)}</select>
        <input type="password" placeholder="Password" required value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} />
        <button className="go" disabled={busy}>Log in</button>
      </form><p>{msg}</p></main>
  );

  const s = summarize(rows, month), net = s.sales - s.costs, total = Math.max(s.sales, s.costs);
  const first = total ? (net < 0 ? s.sales : s.costs) / total * 100 : 0;
  const inMonth = rows.filter(r => r.date.startsWith(month));
  const open = (title, key, p) => () => { setLedger({ title, key, p }); book.current.showModal(); };
  let sum = 0;
  const lines = !ledger ? [] : [...rows].sort((a, b) => a.date.localeCompare(b.date)).flatMap(r => {
    const x = delta(r, ledger.key, ledger.p);
    return x ? [{ r, x, sum: (sum += x) }] : [];
  }).reverse();
  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setWarn(''); };
  const field = (k, label, kind = 'text', required = false) => (
    <label>{label}<input type={kind} required={required} min={kind === 'number' ? 0 : undefined} step={kind === 'number' ? 'any' : undefined}
      value={form[k]} onChange={e => set(k, e.target.value)} /></label>);
  const pick = t => {
    const last = rows.find(r => r.type === 'sale' && r.pack);
    setType(t); setWarn(''); setOwn(false); setForm({ ...blank(me), pack: t === 'sale' && last ? last.pack : '' });
  };

  async function save(ownPocket) {
    const n = +form.amount, who = T[type][2] ? form.who : '', have = s.hold[who] || 0;
    const spends = ['ads', 'other', 'courier', 'pbuy', 'dep', 'back', 'send'].includes(type) && who !== 'Steadfast';
    const canOwn = ['ads', 'other', 'courier', 'pbuy', 'dep', 'sale'].includes(type) && who !== 'Steadfast';
    const paidOwn = own && canOwn;
    const extra = paidOwn ? (type === 'sale' ? +form.trans || 0 : n) : ownPocket ? n - Math.max(have, 0) : 0;
    if (spends && n > have && !ownPocket && !paidOwn && !warn) return setWarn(`${who} has only ${tk(have)}, but this is ${tk(n)}.`);
    await run(async () => {
      if (extra > 0) await api('/entries', 'POST', { type: 'fund', date: form.date, amount: extra, who, note: 'Paid from own pocket' });
      await api('/entries', 'POST', { ...form, type, who });
      await load(); setMonth(form.date.slice(0, 7)); setType(null); setWarn(''); setView('home'); setMsg('Saved ✓');
    });
  }

  return (
    <><main>
      <header><div><h1>Sylbet Finance</h1><small>Logged in as {me}</small></div><button onClick={logout}>Log out</button></header>
      <p role="status">{msg}</p>

      {view === 'home' && <>
        <div className="dash">
          <div className="box total"><span>Total business money</span><b>{tk(s.money)}</b>
            <button className="worth" onClick={() => modal.current.showModal()}><span><small>Est. value</small><b>{tk(s.value)}</b></span><em>›</em></button></div>
          {P.map(p => <button type="button" className="box" key={p} onClick={open('Money with ' + p, 'hold', p)}><span>With {p} ›</span><b>{tk(s.hold[p])}</b></button>)}
        </div>
        <dialog ref={modal}>
          <h2>Estimated business value</h2>
          {[['Money in hand', s.money], ['Stock products (at cost)', s.stock], ['Advance in factories', s.advance],
            ['Steadfast still has to pay', Math.max(s.due, 0)], ['Minus: due to factories', s.facDue], ['Value of business', s.value],
            ['Minus: to return to owners', s.owners], ['Value after returning owners', s.value - s.owners]].map(([a, b]) => <Row key={a} a={a} b={tk(b)} />)}
          <button className="go" onClick={() => modal.current.close()}>Close</button>
        </dialog>

        <h2>Month</h2><input type="month" value={month} onChange={e => setMonth(e.target.value)} />
        <h2>Profit and loss</h2>
        <div className="box">
          {!total ? 'No sales or expenses in this month yet.' : <>
            <div className="ring" style={{ background: `conic-gradient(var(${net < 0 ? '--green' : '--cane'}) 0 ${first}%, var(${net < 0 ? '--red' : '--green'}) ${first}% 100%)` }}>
              <div className="mid"><span>{net < 0 ? 'Loss' : 'Profit'}</span><b>{tk(Math.abs(net))}</b></div></div>
            <Row a="Sales" b={tk(s.sales)} /><Row a="Total costs" b={tk(s.costs)} /></>}
        </div>
        <h2>Profit by customer</h2>
        <div className="box">{inMonth.filter(r => r.type === 'sale').map(r => (
          <details key={r._id}><summary>{r.cust}, {r.prod}: <b>{tk(orderProfit(r))}</b></summary>
            {[['Customer paid', r.amount], ['Product cost', r.cost], ['Packaging', r.pack], ['Transport', r.trans], ['Delivery charge', r.ship]]
              .map(([a, b]) => <Row key={a} a={a} b={tk(b || 0)} />)}
          </details>))}</div>
        <h2>Balances</h2>
        <div className="box">
          <Row a="Steadfast still has to pay" b={tk(s.due)} onClick={open('Steadfast still has to pay', 'due')} />
          {P.map(p => <Row key={p} a={'Business owes ' + p} b={tk(s.owe[p])} onClick={open('Business owes ' + p, 'owe', p)} />)}
          {Object.entries(s.fac).map(([k, v]) => <Row key={k} a={k + (v < 0 ? ' (you owe)' : ' (advance)')} b={tk(Math.abs(v))} onClick={open(k, 'fac', k)} />)}
        </div></>}

      {view === 'add' && (!type
        ? <>{[['Sales', ['sale', 'pay', 'courier']], ['Spending', ['ads', 'other', 'pbuy']], ['Factory and stock', ['dep', 'got', 'stock']], ['Our money', ['fund', 'back', 'send', 'open']]].map(([title, keys]) =>
          <section key={title}><h2>{title}</h2><div className="tiles">{keys.map(k =>
            <button className="tile" key={k} onClick={() => pick(k)}><i>{T[k][0]}</i>{T[k][1]}</button>)}</div></section>)}</>
        : <><h2>{T[type][1]}</h2>
          <form onSubmit={e => { e.preventDefault(); save(false); }}>
            {type === 'sale' && <>{field('cust', 'Customer name', 'text', true)}{field('prod', 'What they bought', 'text', true)}</>}
            {field('amount', type === 'sale' ? 'Money the customer paid (Tk)' : 'Amount (Tk)', 'number', true)}
            {type === 'sale' && <>{field('cost', 'Product cost (Tk)', 'number', true)}{field('pack', 'Packaging cost, rough (Tk)', 'number')}
              {field('trans', 'Transport to Steadfast (Tk)', 'number')}{field('ship', 'Steadfast delivery charge (Tk)', 'number')}
              <div className="box">Profit on this order: {tk(orderProfit(form))}</div></>}
            {T[type][2] && <div>{T[type][2]}<div className="seg">{(type === 'courier' ? [...P, 'Steadfast'] : P).map(p =>
              <button type="button" key={p} className={form.who === p ? 'on' : ''} onClick={() => set('who', p)}>{p}</button>)}</div></div>}
           {['dep', 'got'].includes(type) && (
  <label>Factory
    <select required value={form.factory} onChange={e => set('factory', e.target.value)}>
      <option value="">Select a factory</option>
      {FACTORIES.map(f => <option key={f} value={f}>{f}</option>)}
    </select>
  </label>
)}
            {field('date', 'Date', 'date', true)}{field('note', 'Note (optional)')}
            {['ads', 'other', 'courier', 'pbuy', 'dep', 'sale'].includes(type) && form.who !== 'Steadfast' &&
              <label className="own"><input type="checkbox" checked={own} onChange={e => { setOwn(e.target.checked); setWarn(''); }} /> Paid from own pocket (not business money)</label>}
            {warn && <p className="loss" role="alert">⚠️ {warn}</p>}
            {warn && !['back', 'send'].includes(type) && <button type="button" disabled={busy} onClick={() => save(true)}>Paid from own pocket</button>}
            <button className="go" disabled={busy}>{warn ? 'Save anyway' : 'Save'}</button>
            <button type="button" onClick={() => setType(null)}>Back</button>
          </form></>)}

      {view === 'history' && <><h2>Entries in {month}</h2><div className="box">{inMonth.map(r => (
        <Row key={r._id} a={<>{T[r.type][0]} {T[r.type][1]}<small>{[r.date, r.addedBy && 'entered by ' + (r.addedBy === me ? 'me' : r.addedBy), r.cust, r.prod, r.who, r.factory, r.note].filter(Boolean).join(', ')}</small></>} b={tk(r.amount)}>
          <button className="del" onClick={() => confirm('Delete this entry?') && run(async () => { await api('/entries/' + r._id, 'DELETE'); await load(); })}>Delete</button>
        </Row>))}</div>
        <p><button onClick={() => confirm('Delete ALL entries? This cannot be undone.') && run(async () => { await api('/entries', 'DELETE'); await load(); })}>Reset all data</button></p></>}
      <dialog ref={book}>
        <h2>{ledger?.title}</h2><b>Total: {tk(sum)}</b>
        {lines.map(({ r, x, sum }) => (
          <div className="row" key={r._id}>
            <span>{T[r.type][0]} {T[r.type][1]}<small>{[r.date, r.cust, r.prod, r.who, r.factory, r.note,
              r.addedBy && 'entered by ' + (r.addedBy === me ? 'me' : r.addedBy)].filter(Boolean).join(', ')}</small></span>
            <b className={x < 0 ? 'loss' : ''}>{signed(x)}<small>total {tk(sum)}</small></b>
          </div>))}
        {!lines.length && <p>No entries yet.</p>}
        <button className="go" onClick={() => book.current.close()}>Close</button>
      </dialog>
    </main>
    <nav>{[['home', '🏠 Home'], ['add', '➕ Add'], ['history', '📋 History']].map(([v, l]) =>
      <button key={v} className={view === v ? 'on' : ''} onClick={() => { setView(v); setType(null); setWarn(''); }}>{l}</button>)}</nav></>
  );
}
