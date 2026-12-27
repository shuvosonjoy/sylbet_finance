export const P = ['Sonjoy', 'Ashraful'];
// key: [icon, label, question about the owner]
export const T = {
  stock: ['🗄️', 'Products already in store', ''], sale: ['📦', 'Customer order delivered', 'Who paid transport?'],
  pay: ['🚚', 'Steadfast paid us', 'Who received it?'], ads: ['📣', 'Paid for Meta ads', 'Who paid?'],
  other: ['🛺', 'Daily expense', 'Who paid?'], courier: ['🏷️', 'Courier charge', 'Who paid?'],
  pbuy: ['🎁', 'Bought packaging', 'Who paid?'], dep: ['🏭', 'Paid a factory', 'Who paid?'],
  got: ['🪑', 'Got products from factory', ''], fund: ['💰', 'Put in own money', 'Whose money?'],
  back: ['↩️', 'Took own money back', 'Who took it?'], send: ['🤝', 'Sent to other owner', 'Who sent it?'],
  open: ['🏦', 'Money already held', 'Who has it?'] };
export const tk = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('en-IN') + ' Tk';
export const orderProfit = r => (+r.amount || 0) - (+r.cost || 0) - (+r.pack || 0) - (+r.trans || 0) - (+r.ship || 0);
// Add or edit your factory names here
export const FACTORIES = ['DADA', 'DELU', 'NAHID', 'FLOWER CHAIR SUMON'];
export function summarize(rows, month) {
  const hold = { Sonjoy: 0, Ashraful: 0 }, owe = { Sonjoy: 0, Ashraful: 0 }, fac = {};
  let due = 0, stock = 0, sales = 0, costs = 0;
  for (const r of rows) {
    const n = +r.amount || 0, t = r.type, w = r.who;
    const add = (p, v) => { if (p in hold) hold[p] += v; };
    if (t === 'sale') { due += n - (+r.ship || 0); add(w, -(+r.trans || 0)); stock -= +r.cost || 0; }
    if (t === 'stock' || t === 'got') stock += n;
    if (t === 'pay') { due -= n; add(w, n); }
    if (t === 'courier' && w === 'Steadfast') due -= n;
    if (['ads', 'courier', 'other', 'pbuy', 'dep', 'back', 'send'].includes(t)) add(w, -n);
    if (t === 'send') add(P.find(p => p !== w), n);
    if (t === 'fund' || t === 'open') add(w, n);
    if (t === 'fund') owe[w] += n;
    if (t === 'back') owe[w] -= n;
    if (t === 'dep' || t === 'got') { const k = (r.factory || 'Unnamed').trim(); fac[k] = (fac[k] || 0) + (t === 'dep' ? n : -n); }
    if (r.date.startsWith(month)) {
      if (t === 'sale') { sales += n; costs += n - orderProfit(r); }
      if (['ads', 'courier', 'other'].includes(t)) costs += n;
    }
  }
  const f = Object.values(fac);
  const money = hold.Sonjoy + hold.Ashraful, owners = owe.Sonjoy + owe.Ashraful;
  const advance = f.filter(x => x > 0).reduce((a, b) => a + b, 0), facDue = -f.filter(x => x < 0).reduce((a, b) => a + b, 0);
  const value = money + stock + advance + Math.max(due, 0) - facDue;
  return { hold, owe, fac, due, stock, sales, costs, money, owners, advance, facDue, value };
}

// How much one entry changes one figure: 'due', 'hold', 'owe' or 'fac'
export function delta(r, key, p) {
  const n = +r.amount || 0, t = r.type, w = r.who;
  if (key === 'due') return t === 'sale' ? n - (+r.ship || 0) : t === 'pay' || (t === 'courier' && w === 'Steadfast') ? -n : 0;
  if (key === 'fac') return (r.factory || 'Unnamed').trim() === p ? (t === 'dep' ? n : t === 'got' ? -n : 0) : 0;
  if (key === 'owe') return w !== p ? 0 : t === 'fund' ? n : t === 'back' ? -n : 0;
  let x = 0;
  if (w === p) {
    if (t === 'sale') x -= +r.trans || 0;
    if (['pay', 'fund', 'open'].includes(t)) x += n;
    if (['ads', 'courier', 'other', 'pbuy', 'dep', 'back', 'send'].includes(t)) x -= n;
  }
  if (t === 'send' && p === P.find(o => o !== w)) x += n;
  return x;
}
