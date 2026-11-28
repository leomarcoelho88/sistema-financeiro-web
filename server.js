const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Armazenamento em memória para acesso direto e testes
const transactions = [];
const defaultUser = {
  id: 'public-visitor-1',
  name: 'Acesso Direto',
  email: 'acesso@livre.local',
  role: 'admin',
  active: true
};

// Rotas de autenticação mantidas apenas para compatibilidade
app.post('/api/auth/register', (req, res) => {
  return res.status(201).json({ user: defaultUser, requiresConfirmation: false });
});

app.post('/api/auth/login', (req, res) => {
  return res.json({ user: defaultUser });
});

app.post('/api/auth/forgot-password', (req, res) => {
  return res.json({ message: 'Acesso direto ativado: não é necessária autenticação.' });
});

app.post('/api/auth/logout', (req, res) => {
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  return res.status(200).json({ user: defaultUser });
});

app.get('/api/transactions', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || '10', 10)));
  const type = req.query.type || 'all';
  const category = req.query.category || 'all';
  const search = String(req.query.search || '').trim().toLowerCase();

  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expense += tx.amount;
  }

  const filtered = transactions.filter((tx) => {
    if (type !== 'all' && tx.type !== type) return false;
    if (category !== 'all' && tx.category !== category) return false;
    if (search && !String(tx.description).toLowerCase().includes(search)) return false;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return res.json({
    items,
    page: safePage,
    totalPages,
    total,
    summary: {
      income,
      expense,
      balance: income - expense
    }
  });
});

app.post('/api/transactions', (req, res) => {
  const { description, amount, type, category, date } = req.body || {};
  const numericAmount = Number(amount);
  if (!description || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Preencha uma descrição e um valor válido maior que zero.' });
  }
  const tx = {
    id: crypto.randomUUID(),
    description: String(description).trim(),
    amount: numericAmount,
    type: type === 'expense' ? 'expense' : 'income',
    category: String(category || 'Geral'),
    date: date || new Date().toISOString().split('T')[0]
  };
  transactions.unshift(tx);
  return res.status(201).json(tx);
});

app.put('/api/transactions/:id', (req, res) => {
  const idx = transactions.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Transação não encontrada.' });

  const { description, amount, type, category, date } = req.body || {};
  const numericAmount = Number(amount);
  if (!description || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Preencha uma descrição e um valor válido maior que zero.' });
  }

  transactions[idx] = {
    ...transactions[idx],
    description: String(description).trim(),
    amount: numericAmount,
    type: type === 'expense' ? 'expense' : 'income',
    category: String(category || 'Geral'),
    date: date || transactions[idx].date
  };
  return res.json(transactions[idx]);
});

app.delete('/api/transactions/:id', (req, res) => {
  const idx = transactions.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Transação não encontrada.' });
  transactions.splice(idx, 1);
  return res.json({ ok: true });
});

app.get('/api/admin/users', (req, res) => {
  return res.json({ users: [defaultUser] });
});

app.get('/api/admin/audit-logs', (req, res) => {
  return res.json({ logs: [] });
});

app.patch('/api/admin/users/:id/status', (req, res) => {
  return res.json({ ok: true });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
}

module.exports = app;
